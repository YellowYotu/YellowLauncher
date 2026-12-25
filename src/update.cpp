#include "update.h"
#include <windows.h>
#include <winhttp.h>
#include <wincred.h>
#include <bcrypt.h>
#include <json.hpp>
#include <miniz.h>
#include <fstream>
#include <atomic>
#include <mutex>
#include <vector>
#include <algorithm>
using J=nlohmann::json;
namespace updates {
namespace {
static std::vector<int> versionParts(const std::string& version){
    std::vector<int> result;
    if(version.empty()||version.size()>24||version.back()=='.')return {};
    for(size_t start=0;start<version.size();){
        auto end=version.find('.',start);
        auto part=version.substr(start,end-start);
        if(part.empty()||part.size()>9||part.find_first_not_of("0123456789")!=std::string::npos)return {};
        result.push_back(std::stoi(part));
        if(end==std::string::npos)break;
        start=end+1;
    }
    return result;
}
static bool supportedBuild(const std::vector<int>& version,int build){
    return !version.empty() && build>=(version>=std::vector<int>{612,25}?1:3);
}
bool supported(const J& meta){
    return supportedBuild(versionParts(meta.at("version")),meta.at("build"));
}
bool newer(const std::vector<int>& current,int build,const std::vector<int>& version,int next){
    return supportedBuild(version,next)&&(version>current||(version==current&&next>build));
}
const char* files[]={"YellowLauncher.exe","libgcc_s_seh-1.dll","libstdc++-6.dll","libwinpthread-1.dll",
 "WebView2Loader.dll","build.json","ui/index.html","ui/style.css","ui/app.js","ui/launcher.js",
 "ui/packs.js",
 "ui/home.js",
 "ui/walls.js",
 "ui/minecraft.png",
 "ui/edition.png",
 "ui/fabric.png",
 "ui/neoforge.png",
 "ui/quilt.png",
 "ui/forge.png",
 "ui/grass.svg",
 "ui/image.svg",
 "ui/settings.svg",
 "ui/user.svg",
 "ui/walls/3.png",
 "ui/walls/4.png",
 "ui/walls/5.png",
 "ui/walls/6.png",
 "ui/walls/7.png",
 "ui/walls/8.png",
 "ui/walls/9.png",
 "ui/walls/10.png",
 "ui/walls/11.png",
 "ui/walls/12.png",
 "ui/walls/13.png",
 "ui/walls/14.png",
 "ui/walls/15.png",
 "ui/walls/16.png",
 "ui/walls/17.png",
 "ui/walls/18.png",
 "ui/walls/19.png",
 "ui/walls/20.png",
 "ui/walls/21.png",
 "ui/walls/23.png"};
fs::path directory(){
    wchar_t path[32768];
    GetModuleFileNameW(nullptr,path,32768);
    return fs::path(path).parent_path();
}
const auto root=directory();
const auto cache=root/".yellow-updates";
std::atomic<bool> restarting=false;
std::mutex gate;
fs::path pending;
J candidate;
void require(bool ok,const char* error="invalid"){if(!ok)throw std::runtime_error(error);}
string read(const fs::path& file){
    std::ifstream in(file,std::ios::binary);
    require(bool(in),"disk");
    auto length=fs::file_size(file);
    require(length<128*1024*1024);
    string bytes(length,char{});
    require(bool(in.read(bytes.data(),length)),"disk");
    return bytes;
}
void write(const fs::path& file,const string& bytes){
    fs::create_directories(file.parent_path());
    std::ofstream out(file,std::ios::binary);
    out.write(bytes.data(),bytes.size());out.close();
    require(bool(out),"disk");
}
J info(const fs::path& dir){return J::parse(read(dir/"build.json"));}
string sha(const string& data){
    BCRYPT_ALG_HANDLE alg{};
    require(!BCryptOpenAlgorithmProvider(&alg,BCRYPT_SHA256_ALGORITHM,nullptr,0));
    BYTE digest[32];
    BCRYPT_HASH_HANDLE hash{};
    auto status=BCryptCreateHash(alg,&hash,nullptr,0,nullptr,0,0);
    if(!status)status=BCryptHashData(hash,(PUCHAR)data.data(),data.size(),0);
    if(!status)status=BCryptFinishHash(hash,digest,32,0);
    if(hash)BCryptDestroyHash(hash);
    BCryptCloseAlgorithmProvider(alg,0);
    require(!status);
    string result;
    for(auto b:digest){result+="0123456789abcdef"[b>>4];result+="0123456789abcdef"[b&15];}
    return result;
}
struct Http{HINTERNET h;~Http(){if(h)WinHttpCloseHandle(h);}};
string github(wstring url,bool binary){
    Http session{WinHttpOpen(L"YellowLauncher",WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY,nullptr,nullptr,0)};
    WinHttpSetTimeouts(session.h,6000,10000,15000,45000);
    for(int redirects=0;redirects<4;redirects++){
        require(url.starts_with(L"https://"));
        auto pos=url.find('/',8);
        require(pos!=wstring::npos);
        wstring host=url.substr(8,pos-8);
        bool api=host==L"api.github.com";
        require(api||host==L"release-assets.githubusercontent.com"||host==L"objects.githubusercontent.com");
        Http conn{WinHttpConnect(session.h,host.c_str(),443,0)};
        Http req{WinHttpOpenRequest(conn.h,L"GET",url.c_str()+pos,nullptr,nullptr,nullptr,WINHTTP_FLAG_SECURE)};
        DWORD policy=WINHTTP_OPTION_REDIRECT_POLICY_NEVER;
        require(req.h&&WinHttpSetOption(req.h,WINHTTP_OPTION_REDIRECT_POLICY,&policy,sizeof policy),"network");
        wstring headers=binary?L"Accept: application/octet-stream\r\n":L"Accept: application/vnd.github+json\r\n";
        PCREDENTIALW cred{};
        if(api&&CredReadW(L"YellowLauncher:GitHub",CRED_TYPE_GENERIC,0,&cred)){
            wstring token((wchar_t*)cred->CredentialBlob,cred->CredentialBlobSize/sizeof(wchar_t));
            CredFree(cred);
            require(token.find_first_of(L"\r\n")==wstring::npos,"access");
            headers+=L"Authorization: Bearer "+token+L"\r\n";
        }
        DWORD status=0,size=sizeof status;
        require(WinHttpSendRequest(req.h,headers.c_str(),-1L,nullptr,0,0,0)&&WinHttpReceiveResponse(req.h,nullptr)&&
            WinHttpQueryHeaders(req.h,WINHTTP_QUERY_STATUS_CODE|WINHTTP_QUERY_FLAG_NUMBER,nullptr,&status,&size,nullptr),"network");
        if(status==302||status==307||status==301){
            wchar_t location[16384];size=sizeof location;
            require(WinHttpQueryHeaders(req.h,WINHTTP_QUERY_LOCATION,nullptr,location,&size,nullptr));
            url=location;continue;
        }
        if(status==401||status==403||status==404)throw std::runtime_error("access");
        require(status==200,"network");
        string data; char buf[65536];DWORD count;
        do{
            require(WinHttpReadData(req.h,buf,sizeof buf,&count),"network");
            data.append(buf,count);
            require(data.size()< (binary?128:8)*1024*1024);
        }while(count);
        return data;
    }
    throw std::runtime_error("network");
}
const wstring api=L"https://api.github.com/repos/YellowYotu/YellowLauncher/releases";
J latest(const J& meta){
    auto current=versionParts(meta.at("version"));
    int build=meta.at("build");
    auto releases=J::parse(github(api+L"?per_page=50",false));
    J best=nullptr;
    for(auto& r:releases){
        if(r.at("draft")||r.at("prerelease"))continue;
        string tag=r.at("tag_name");
        auto sep=tag.rfind("-b");
        if(!tag.starts_with("v")||sep==string::npos||sep<4)continue;
        string ver=tag.substr(1,sep-1),number=tag.substr(sep+2);
        if(ver.find_first_not_of("0123456789.")!=string::npos||number.empty()||number.size()>9||
           number.find_first_not_of("0123456789")!=string::npos)continue;
        int next=std::stoi(number);
        // The original Skins release used the old global counter.
        if(tag=="v612.25-b7" && r.value("id",0ULL)==497493943ULL)continue;
        auto version=versionParts(ver);
        if(!newer(current,build,version,next))continue;
        for(auto& a:r.at("assets")){
            if(a.at("name")!="YellowLauncher-"+tag+"-win64.zip")continue;
            string digest=a.at("digest");
            require(digest.starts_with("sha256:")&&digest.size()==71);
            best={{"version",ver},{"build",next},{"asset",a.at("id")},{"hash",digest.substr(7)},
                {"notes",r["body"].is_string()?r["body"].get<string>().substr(0,3000):""}};
            current=version;build=next;break;
        }
    }
    return best;
}
void unpack(const string& data,const J& release,const fs::path& out){
    require(sha(data)==release.at("hash").get<string>());
    struct Archive{mz_zip_archive zip{};~Archive(){mz_zip_reader_end(&zip);}} archive;
    auto z=&archive.zip;
    require(mz_zip_reader_init_mem(z,data.data(),data.size(),0));
    size_t total=0;
    for(auto name:files){
        int i=mz_zip_reader_locate_file(z,name,nullptr,MZ_ZIP_FLAG_CASE_SENSITIVE);
        mz_zip_archive_file_stat stat{};
        require(i>=0&&mz_zip_reader_file_stat(z,i,&stat)&&stat.m_uncomp_size>0&&stat.m_uncomp_size<100*1024*1024);
        total+=stat.m_uncomp_size;require(total<180*1024*1024);
        string bytes(stat.m_uncomp_size,'\0');
        require(mz_zip_reader_extract_to_mem(z,i,bytes.data(),bytes.size(),0));
        write(out/name,bytes);
    }
    auto meta=info(out);
    require(meta.at("version")==release.at("version")&&meta.at("build")==release.at("build"));
    DWORD type;
    require(GetBinaryTypeW((out/files[0]).c_str(),&type)&&type==SCS_64BIT_BINARY);
}
void copySet(const fs::path& from,const fs::path& to){
    for(auto name:files){
        auto dest=to/name;
        fs::create_directories(dest.parent_path());
        if(fs::exists(dest)&&sha(read(dest))==sha(read(from/name)))continue;
        auto tmp=dest.wstring()+L".yl-new";
        fs::copy_file(from/name,tmp,fs::copy_options::overwrite_existing);
        if(!MoveFileExW(tmp.c_str(),dest.c_str(),MOVEFILE_REPLACE_EXISTING|MOVEFILE_WRITE_THROUGH))
            throw std::runtime_error("disk");
    }
}
J hashes(const fs::path& dir){
    J result;
    for(auto name:files)result[name]=sha(read(dir/name));
    return result;
}
fs::path previous(const fs::path& store){
    auto key=read(store/"previous");
    require(!key.empty()&&key.find_first_not_of("0123456789-")==string::npos);
    auto dir=store/key/"backup";
    require(hashes(dir)==J::parse(read(dir.parent_path()/"backup.json")));
    require(supported(info(dir)));
    return dir;
}
void prepare(const fs::path& transaction){
    auto backup=transaction/"backup";
    copySet(root,backup);
    write(transaction/"backup.json",hashes(backup).dump());
    write(transaction/"stage.json",hashes(transaction/"stage").dump());
    pending=transaction;
}
void replaceBuild(const fs::path& app,const fs::path& tx){
    auto backup=tx/"backup",stage=tx/"stage";
    require(hashes(backup)==J::parse(read(tx/"backup.json"))&&hashes(app)==hashes(backup));
    require(hashes(stage)==J::parse(read(tx/"stage.json")));
    require(supported(info(stage)));
    try{
        copySet(stage,app);
        require(hashes(stage)==hashes(app));
        write(tx/"pointer",utf(tx.filename()));
        fs::rename(tx/"pointer",tx.parent_path()/"previous");
    }catch(...){
        copySet(backup,app);
        throw;
    }
}
bool spawn(const fs::path& path,wstring args){
    wstring cmd=L"\""+path.wstring()+L"\" "+args;
    STARTUPINFOW si{sizeof si}; PROCESS_INFORMATION pi{};
    if(!CreateProcessW(path.c_str(),cmd.data(),nullptr,nullptr,FALSE,0,nullptr,path.parent_path().c_str(),&si,&pi))return false;
    CloseHandle(pi.hProcess);CloseHandle(pi.hThread);return true;
}
}
bool restart(){return restarting;}
bool worker(const wstring& args){
    if(!args.starts_with(L"--apply "))return false;
    try{
        auto tx=root.parent_path(),store=tx.parent_path(),app=store.parent_path();
        require(root.filename()=="backup"&&store.filename()==".yellow-updates");
        HANDLE parent=OpenProcess(SYNCHRONIZE,FALSE,std::stoul(args.substr(8)));
        if(parent){
            auto wait=WaitForSingleObject(parent,60000);CloseHandle(parent);
            require(wait==WAIT_OBJECT_0);
        }
        replaceBuild(app,tx);
        if(args.ends_with(L" restart"))require(spawn(app/files[0],L""));
    }catch(...){MessageBoxW(nullptr,L"Не удалось применить обновление. Проверьте папку .yellow-updates.",L"YellowLauncher",MB_ICONERROR);}
    return true;
}
void finish(){
    std::lock_guard guard(gate);
    if(pending.empty())return;
    if(!spawn(pending/"backup"/files[0],L"--apply "+std::to_wstring(GetCurrentProcessId())+(restarting?L" restart":L"")))
        MessageBoxW(nullptr,L"Не удалось запустить обновление",L"YellowLauncher",MB_ICONERROR);
}
void command(const string& action,Send send){
    std::lock_guard guard(gate);
    J out;
    try{
        auto meta=info(root);
        if(action=="info"){
            out={{"state","info"},{"meta",meta}};
            try{auto prev=info(previous(cache));out["previous"]=prev;}catch(...){}
        }else if(!pending.empty()){
            if(action=="install")restarting=true;
            out={{"state","staged"}};
        }else if(action=="check"){
            candidate=latest(meta);
            out={{"state",candidate.is_null()?"current":"available"},{"release",candidate}};
        }else{
            auto tx=cache/(std::to_string(GetCurrentProcessId())+"-"+std::to_string(GetTickCount64()));
            if(action=="rollback"){
                copySet(previous(cache),tx/"stage");
            }else{
                require((action=="install"||action=="stage")&&!candidate.is_null());
                auto data=github(api+L"/assets/"+std::to_wstring(candidate.at("asset").get<uint64_t>()),true);
                unpack(data,candidate,tx/"stage");
            }
            prepare(tx);
            restarting=action!="stage";
            out={{"state","staged"}};
        }
    }catch(const std::exception& e){
        string why=e.what();
        out={{"state",why=="access"||why=="network"?why:"invalid"}};
    }
    send(J{{"update",out}}.dump(-1,' ',false,J::error_handler_t::replace));
}
}




