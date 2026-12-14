#include "account.h"
#include <set>
#include <algorithm>
#include <map>
#include <vector>
#include "game.h"
#include <windows.h>
#include <winhttp.h>
#include <wincrypt.h>
#include <json.hpp>
#include <fstream>
#include <thread>
#include <mutex>
#include <atomic>
using J=nlohmann::json;
using std::runtime_error;
wstring wide(const string& s){
    wstring w(MultiByteToWideChar(CP_UTF8,0,s.data(),s.size(),nullptr,0),0);
    MultiByteToWideChar(CP_UTF8,0,s.data(),s.size(),w.data(),w.size());
    return w;
}
string utf(const wstring& w){
    string s(WideCharToMultiByte(CP_UTF8,0,w.data(),w.size(),nullptr,0,nullptr,nullptr),0);
    WideCharToMultiByte(CP_UTF8,0,w.data(),w.size(),s.data(),s.size(),nullptr,nullptr);
    return s;
}
fs::path home(){return fs::path(_wgetenv(L"LOCALAPPDATA"))/"YellowLauncher";}

namespace {
string hex(const BYTE* data,int n){
    string out;
    for(int i=0;i<n;i++){
        constexpr char digits[]="0123456789abcdef";
        out+=digits[data[i]>>4];
        out+=digits[data[i]&15];
    }
    return out;
}
string digest(std::istream& in){
    struct Hash{
        HCRYPTPROV provider{};
        HCRYPTHASH hash{};
        ~Hash(){if(hash)CryptDestroyHash(hash);if(provider)CryptReleaseContext(provider,0);}
    } h;
    if(!CryptAcquireContextW(&h.provider,nullptr,nullptr,PROV_RSA_AES,CRYPT_VERIFYCONTEXT)||
       !CryptCreateHash(h.provider,CALG_SHA1,0,0,&h.hash))throw runtime_error("Ошибка криптографии");
    BYTE buf[65536];
    while(in){
        in.read(reinterpret_cast<char*>(buf),sizeof buf);
        if(in.gcount()&&!CryptHashData(h.hash,buf,in.gcount(),0))throw runtime_error("Ошибка хеширования");
    }
    DWORD len=20;
    if(in.bad()||!CryptGetHashParam(h.hash,HP_HASHVAL,buf,&len,0))throw runtime_error("Ошибка проверки файла");
    return hex(buf,len);
}
struct Http{
    HINTERNET h;
    ~Http(){if(h)WinHttpCloseHandle(h);}
};
struct File{
    fs::path path;
    string url,sha;
};
File file(fs::path p,const J& j){return {p,j.at("url"),j.at("sha1")};}
bool valid(const File& f){
    std::ifstream in(f.path,std::ios::binary);
    return in&&!f.sha.empty()&&digest(in)==f.sha;
}
void download(const File& f,bool json=true){
    if(valid(f))return;
    fs::create_directories(f.path.parent_path());
    auto url=wide(f.url);
    auto split=url.find(L'/',8);
    if(!url.starts_with(L"https://")||split==wstring::npos)throw runtime_error("Неверный адрес файла");
    thread_local Http session{WinHttpOpen(L"YellowLauncher/1",WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY,nullptr,nullptr,0)};
    WinHttpSetTimeouts(session.h,5000,7000,15000,30000);
    Http connection{WinHttpConnect(session.h,url.substr(8,split-8).c_str(),443,0)};
    Http req{WinHttpOpenRequest(connection.h,L"GET",url.c_str()+split,nullptr,nullptr,nullptr,WINHTTP_FLAG_SECURE)};
    DWORD code=0,size=sizeof code;
    if(!req.h||!WinHttpSendRequest(req.h,nullptr,0,nullptr,0,0,0)||!WinHttpReceiveResponse(req.h,nullptr)||
       !WinHttpQueryHeaders(req.h,WINHTTP_QUERY_STATUS_CODE|WINHTTP_QUERY_FLAG_NUMBER,nullptr,&code,&size,nullptr)||code!=200)
        throw runtime_error("Не удалось скачать "+utf(f.path.filename())+" · "+std::to_string(code?code:GetLastError()));
    fs::path tmp=f.path.wstring()+L".part";
    std::ofstream out(tmp,std::ios::binary);
    char buf[65536];
    DWORD n;
    do{
        if(!WinHttpReadData(req.h,buf,sizeof buf,&n))throw runtime_error("Загрузка прервана");
        out.write(buf,n);
    }while(n);
    out.close();
    if(!out)throw runtime_error("Ошибка записи на диск");
    if(!f.sha.empty()&&!valid({tmp,f.url,f.sha}))throw runtime_error("Не совпадает SHA-1 · "+utf(f.path.filename()));
    if(f.sha.empty()&&json&&!J::accept(std::ifstream(tmp)))throw runtime_error("Некорректный манифест");
    fs::rename(tmp,f.path);
}
J read(const fs::path& p){return J::parse(std::ifstream(p));}
J metadata(const File& f,bool refresh=false){
    try{if(refresh||!f.sha.empty()||!fs::exists(f.path))download(f);}
    catch(...){if(!f.sha.empty()||!fs::exists(f.path))throw;}
    return read(f.path);
}
J releases(bool refresh){
    auto all=metadata({home()/"versions.json","https://piston-meta.mojang.com/mc/game/version_manifest_v2.json",""},refresh);
    return all.at("versions");
}
constexpr char prismBase[]="https://meta.prismlauncher.org/v1/";
constexpr char fabricUid[]="net.fabricmc.fabric-loader";
bool safePart(const string& value){
    return !value.empty()&&value!="."&&value!=".."&&value.find_first_not_of("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789._+-")==string::npos;
}
std::vector<string> coordinate(const string& name){
    std::vector<string> parts;
    size_t start=0;
    while(true){
        size_t end=name.find(':',start);
        parts.push_back(name.substr(start,end==string::npos?end:end-start));
        if(end==string::npos){break;}
        start=end+1;
    }
    if((parts.size()!=3&&parts.size()!=4)||!std::all_of(parts.begin(),parts.end(),safePart)){
        throw runtime_error("Invalid Maven coordinate");
    }
    return parts;
}
string libraryKey(const string& name){
    auto parts=coordinate(name);
    return parts[0]+":"+parts[1]+(parts.size()==4?":"+parts[3]:"");
}
bool sha1Text(const string& value){
    return value.size()==40&&value.find_first_not_of("0123456789abcdef")==string::npos;
}
File mavenFile(const J& lib){
    auto parts=coordinate(lib.at("name").get<string>());
    string group=parts[0];
    if(group.front()=='.'||group.back()=='.'||group.find("..")!=string::npos){
        throw runtime_error("Invalid Maven group");
    }
    std::replace(group.begin(),group.end(),'.','/');
    string path=group+"/"+parts[1]+"/"+parts[2]+"/"+parts[1]+"-"+parts[2]+(parts.size()==4?"-"+parts[3]:"")+".jar";
    string repository=lib.value("url",string("https://libraries.minecraft.net/"));
    if(repository!="https://maven.fabricmc.net/"&&repository!="https://libraries.minecraft.net/"&&repository!="https://repo.maven.apache.org/maven2/"){
        throw runtime_error("Untrusted Fabric library repository");
    }
    auto local=home()/"libraries"/path;
    auto checksum=fs::path(local.wstring()+L".sha1");
    string hash;
    if(fs::exists(checksum)){
        std::ifstream(checksum)>>hash;
    }
    if(!sha1Text(hash)){
        download({checksum,repository+path+".sha1",""},false);
        std::ifstream(checksum)>>hash;
    }
    if(!sha1Text(hash)){
        throw runtime_error("Invalid Maven SHA-1");
    }
    return {local,repository+path,hash};
}
string latestFabric(const string& minecraft){
    if(!safePart(minecraft)){throw runtime_error("Invalid Minecraft version");}
    auto cache=home()/"metadata";
    auto prism=metadata({cache/"prism"/"fabric.json",string(prismBase)+fabricUid+"/index.json",""},true);
    if(prism.at("formatVersion")!=1||prism.at("uid")!=fabricUid){
        throw runtime_error("Unsupported Prism metadata format");
    }
    std::set<string> published;
    for(const auto& entry:prism.at("versions")){
        if(entry.value("type",string())=="release"){
            published.insert(entry.at("version").get<string>());
        }
    }
    auto compatible=metadata({cache/"fabric"/(minecraft+".json"),"https://meta.fabricmc.net/v2/versions/loader/"+minecraft,""},true);
    // Fabric returns compatible loader versions in newest-first order.
    for(const auto& entry:compatible){
        const auto& loader=entry.at("loader");
        string version=loader.at("version");
        if(loader.value("stable",false)&&safePart(version)&&published.contains(version)){
            return version;
        }
    }
    throw runtime_error("No stable Fabric version available");
}
J fabricProfile(const string& minecraft,const fs::path& game){
    auto pin=game/"yellow-loader.json";
    string loader;
    if(fs::exists(pin)){
        try{
            auto data=read(pin);
            if(data.value("type",string())=="fabric"&&data.value("minecraft",string())==minecraft){
                loader=data.value("version",string());
            }
        }catch(const std::exception&){ /* Invalid pin; resolve a fresh version. */ }
    }
    if(!safePart(loader)){loader=latestFabric(minecraft);}
    if(!safePart(minecraft)){throw runtime_error("Invalid Minecraft version");}
    auto profile=metadata({home()/"metadata"/"fabric"/(minecraft+"-"+loader+"-profile.json"),
        "https://meta.fabricmc.net/v2/versions/loader/"+minecraft+"/"+loader+"/profile/json",""});
    if(profile.at("inheritsFrom")!=minecraft||!profile.at("libraries").is_array()||!profile.at("mainClass").is_string()){
        throw runtime_error("Invalid Fabric launch profile");
    }
    std::ofstream(pin)<<J{{"type","fabric"},{"minecraft",minecraft},{"version",loader}}.dump();
    return profile;
}
void applyFabric(J& base,const J& profile){
    std::set<string> replaced;
    J libraries=J::array();
    for(const auto& lib:profile.at("libraries")){
        replaced.insert(libraryKey(lib.at("name").get<string>()));
        libraries.push_back(lib);
    }
    for(const auto& lib:base.at("libraries")){
        if(!replaced.contains(libraryKey(lib.at("name").get<string>()))){
            libraries.push_back(lib);
        }
    }
    base["libraries"]=libraries;
    base["mainClass"]=profile.at("mainClass");
    base["id"]=profile.at("id");
    for(const char* key:{"jvm","game"}){
        for(const auto& argument:profile.value("arguments",J::object()).value(key,J::array())){
            base["arguments"][key].push_back(argument);
        }
    }
}
bool allowed(const J& item){
    if(!item.contains("rules"))return true;
    bool ok=false;
    for(auto& r:item.at("rules")){
        if(r.contains("features"))continue;
        auto os=r.value("os",J::object());
        if(os.value("name","windows")!="windows"||os.value("arch","x86_64")!="x86_64")continue;
        ok=r.at("action")=="allow";
    }
    return ok;
}
void batch(const std::vector<File>& files,const Send& send,string stage,int start,int end){
    std::atomic_size_t next{};
    std::atomic_bool stop{};
    std::mutex lock;
    size_t done=0;
    std::exception_ptr error;
    std::vector<std::jthread> workers;
    for(int i=0;i<8;i++)workers.emplace_back([&]{
        try{
            while(!stop){
                auto index=next++;
                if(index>=files.size())break;
                try{download(files[index]);}catch(...){download(files[index]);}
                std::lock_guard guard(lock);
                if(++done%10==0||done==files.size()||files.size()<200)
                    send(J{{"status",stage+" · "+std::to_string(done)+" / "+std::to_string(files.size())},
                        {"progress",start+(end-start)*done/files.size()}}.dump());
            }
        }catch(...){
            std::lock_guard guard(lock);
            stop=true;
            error=std::current_exception();
        }
    });
    workers.clear();
    if(error)std::rethrow_exception(error);
}
fs::path java(const string& component,const Send& send){
    auto root=home()/"runtime"/component;
    auto index=home()/"runtime.json";
    File catalog{index,"https://launchermeta.mojang.com/v1/products/java-runtime/2ec0cc96c44e5a76b9c8b7c39df7210883d12871/all.json",""};
    auto list=metadata(catalog);
    if(!list.at("windows-x64").contains(component))list=metadata(catalog,true);
    auto manifest=metadata(file(root/"manifest.json",list.at("windows-x64").at(component).at(0).at("manifest")));
    std::vector<File> files;
    for(auto& [name,entry]:manifest.at("files").items()){
        auto path=root/wide(name);
        if(entry.at("type")=="directory")fs::create_directories(path);
        if(entry.at("type")=="file")files.push_back(file(path,entry.at("downloads").at("raw")));
    }
    batch(files,send,"Java",3,30);
    return root/"bin/javaw.exe";
}

void play(const fs::path& game,const J& q,const J& ver,int ram,const Send& send){
    account::current();
    string id=ver.at("id");
    auto root=home(),assets=root/"assets",folder=root/"versions"/id;
    fs::create_directories(game);
    fs::create_directories(folder/"natives");
    send(J{{"status","Проверка версии "+id},{"progress",1}}.dump());
    auto v=metadata(file(folder/"version.json",ver));
    if(!v.contains("arguments")||!v.contains("javaVersion")||!v.contains("assetIndex")||!v.contains("libraries")||!v.contains("mainClass")){
        throw runtime_error("legacyUnsupported");
    }
    for(const auto& lib:v.at("libraries")){
        if(allowed(lib)&&lib.contains("natives")){
            throw runtime_error("legacyUnsupported");
        }
    }
    if(q.value("loader",string("vanilla"))=="fabric"){
        applyFabric(v,fabricProfile(id,game));
    }
    auto exe=java(v.at("javaVersion").at("component"),send);
    string cp;
    std::vector<File> libs;
    for(auto& lib:v.at("libraries")){
        string name=lib.at("name");
        if(!allowed(lib)||name.ends_with("natives-windows-arm64")||name.ends_with("natives-windows-x86"))continue;
        if(lib.contains("downloads")&&lib.at("downloads").contains("artifact")){
            const auto& a=lib.at("downloads").at("artifact");
            auto path=root/"libraries"/a.at("path").get<string>();
            cp+=utf(path)+";";
            libs.push_back(file(path,a));
        }else{
            auto artifact=mavenFile(lib);
            cp+=utf(artifact.path)+";";
            libs.push_back(artifact);
        }
    }
    auto jar=folder/"client.jar";
    cp+=utf(jar);
    libs.push_back(file(jar,v.at("downloads").at("client")));
    batch(libs,send,"Клиент и библиотеки",30,58);
    string index=v.at("assetIndex").at("id");
    auto objects=metadata(file(assets/"indexes"/(index+".json"),v.at("assetIndex")));
    std::vector<File> resources;
    std::set<string> seen;
    for(auto& obj:objects.at("objects")){
        string sha=obj.at("hash");
        if(!seen.insert(sha).second)continue;
        string path=sha.substr(0,2)+"/"+sha;
        resources.push_back({assets/"objects"/path,"https://resources.download.minecraft.net/"+path,sha});
    }
    batch(resources,send,"Ресурсы",58,99);
    auto session=account::current();
    std::map<string,string> vars{
        {"auth_player_name",session.name},{"auth_uuid",session.id},{"auth_access_token",session.token},
        {"auth_xuid",session.xuid},{"clientid",session.client},{"user_type","msa"},{"version_type",ver.at("type")},
        {"version_name",v.at("id")},{"assets_root",utf(assets)},{"assets_index_name",index},
        {"game_directory",utf(game)},{"natives_directory",utf(folder/"natives")},
        {"launcher_name","YellowLauncher"},{"launcher_version",YELLOW_VERSION},{"classpath",cp}
    };
    wstring cmd=L"\""+exe.wstring()+L"\" -Xmx"+std::to_wstring(ram)+L"M";
    auto add=[&](string s){
        size_t pos=0;
        while((pos=s.find("${",pos))!=string::npos){
            auto end=s.find('}',pos);
            auto& value=vars.at(s.substr(pos+2,end-pos-2));
            s.replace(pos,end-pos+1,value);
            pos+=value.size();
        }
        cmd+=L" \""+wide(s)+L"\"";
    };
    auto arguments=[&](const char* key){
        for(auto& a:v.at("arguments").at(key)){
            if(a.is_string())add(a);
            else if(allowed(a)){
                auto& value=a.at("value");
                if(value.is_array())for(auto& arg:value)add(arg);
                else add(value);
            }
        }
    };
    arguments("jvm");
    add(v.at("mainClass"));
    arguments("game");
    int width=q.value("width",0),height=q.value("height",0);
    if(width>=320&&height>=240&&width<=16384&&height<=16384){
        add("--width");add(std::to_string(width));add("--height");add(std::to_string(height));
    }
    STARTUPINFOW si{sizeof si};
    PROCESS_INFORMATION pi{};
    if(!CreateProcessW(exe.c_str(),cmd.data(),nullptr,nullptr,FALSE,0,nullptr,game.c_str(),&si,&pi))
        throw runtime_error("Не удалось запустить Java · "+std::to_string(GetLastError()));
    CloseHandle(pi.hThread);
    send(J{{"installedId",id},{"status","Minecraft запущен"},{"progress",100}}.dump());
    WaitForSingleObject(pi.hProcess,INFINITE);
    DWORD exitCode=0;
    GetExitCodeProcess(pi.hProcess,&exitCode);
    CloseHandle(pi.hProcess);
    if(exitCode)throw runtime_error("Игра завершилась с кодом "+std::to_string(exitCode)+". См. game/logs/latest.log");
}
}
namespace {
fs::path officialWallpaper(){
    const auto dir=home()/"wallpapers";
    const File png{dir/"Minecraft_DeepFreeze_NetWallpaper_2560x1440.png","",
        "a61ecd1e63424b07cccca8c96360f2f1e36caeeb"};
    if(valid(png))return png.path;
    const File archive{dir/"deep-freeze.zip",
        "https://www.minecraft.net/content/dam/minecraftnet/games/minecraft/software/wallpapers_deep_freeze_drop.zip",
        "af8475984ee8e4b4a8ee7e577a14789b06d47afa"};
    download(archive);
    // Extract only the expected landscape PNG from the verified archive.
    wchar_t system[MAX_PATH];
    UINT len=GetSystemDirectoryW(system,MAX_PATH);
    if(!len||len>=MAX_PATH)throw runtime_error("System directory");
    const auto tar=fs::path(system)/"tar.exe";
    wstring args=L"tar.exe -xf deep-freeze.zip "+png.path.filename().wstring();
    STARTUPINFOW si{sizeof si};
    PROCESS_INFORMATION pi{};
    if(!CreateProcessW(tar.c_str(),args.data(),nullptr,nullptr,FALSE,CREATE_NO_WINDOW,
                        nullptr,dir.c_str(),&si,&pi))throw runtime_error("tar.exe");
    CloseHandle(pi.hThread);
    auto result=WaitForSingleObject(pi.hProcess,30000);
    CloseHandle(pi.hProcess);
    if(result!=WAIT_OBJECT_0||!valid(png))throw runtime_error("Invalid wallpaper");
    return png.path;
}
}

void handle(string request,Send send){
    if(request.starts_with("auth:")){account::command(request.substr(5),send);return;}
    if(request=="wallpaper"){
        try{send(J{{"wallpaper",utf(officialWallpaper().generic_wstring())}}.dump());}
        catch(...){send(J{{"wallpaper",nullptr}}.dump());}
        return;
    }
    try{
        auto q=J::parse(request);
        auto settings=home()/"profile.json";
        string key=q.value("instance","");
        if(!key.empty()&&(key.size()!=36||key.find_first_not_of("abcdef0123456789-")!=string::npos))
            throw runtime_error("Invalid installation");
        auto game=key.empty()?home()/"game":home()/"instances"/key;
        if(q.at("action")=="folder"){
            fs::create_directories(game);
            ShellExecuteW(nullptr,L"open",game.c_str(),nullptr,nullptr,SW_SHOWNORMAL);
            return;
        }
        bool init=q.at("action")=="init";
        if(!init){
            if(q.at("action")!="play"){
                throw runtime_error("Unknown action");
            }
            account::current();
        }
        auto versions=releases(init);
        if(init){
            J ids=J::array(),types=J::object(),profile=J::object();
            J installed=J::array();
            for(auto& v:versions){
                string id=v.at("id");
                ids.push_back(id);
                types[id]=v.at("type");
                auto dir=home()/"versions"/id;
                try{
                    if(fs::exists(dir/"client.jar") && valid(file(dir/"version.json",v)) &&
                       valid(file(dir/"client.jar",read(dir/"version.json").at("downloads").at("client"))))
                        installed.push_back(id);
                }catch(const std::exception&){ /* Incomplete download */ }
            }
            if(fs::exists(settings)&&J::accept(std::ifstream(settings)))profile=read(settings);
            if(!profile.is_object()){
                profile=J::object();
            }
            profile.erase("nick");
            profile.erase("offlineNick");
            profile.erase("online");
            send(J{{"versions",ids},{"versionTypes",types},{"installed",installed},{"profile",profile},{"status","Готов к игре"},{"done",true}}.dump());
            return;
        }
        string id=q.at("version");
        int ram=q.at("ram");
        string loader=q.value("loader",string("vanilla"));
        if(loader!="vanilla"&&loader!="fabric"){throw runtime_error("Unsupported loader");}
        if(loader=="fabric"&&key.empty()){throw runtime_error("Fabric requires a separate installation");}
        if(ram<1024||ram>16384)throw runtime_error("Проверьте объём памяти");
        for(auto& v:versions)if(v.at("id")==id){
            J profile={{"version",id},{"loader",loader},{"ram",ram},{"instance",key},{"width",q.value("width",0)},{"height",q.value("height",0)}};
            std::ofstream(settings)<<profile.dump();
            play(game,q,v,ram,send);
            send(J{{"done",true},{"status","Игра закрыта"}}.dump());
            return;
        }
        throw runtime_error("Версия не найдена");
    }catch(const std::exception& e){
        send(J{{"done",true},{"error",true},{"status",e.what()}}.dump(-1,' ',false,J::error_handler_t::replace));
    }
}
