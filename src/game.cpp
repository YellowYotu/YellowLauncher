#include "account.h"
#include <miniz.h>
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
#include <array>
#include <sstream>
#include "content.h"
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
string digest(std::istream& in,bool sha256=false){
    struct Hash{
        HCRYPTPROV provider{};
        HCRYPTHASH hash{};
        ~Hash(){if(hash)CryptDestroyHash(hash);if(provider)CryptReleaseContext(provider,0);}
    } h;
    if(!CryptAcquireContextW(&h.provider,nullptr,nullptr,PROV_RSA_AES,CRYPT_VERIFYCONTEXT)||
       !CryptCreateHash(h.provider,sha256?CALG_SHA_256:CALG_SHA1,0,0,&h.hash))throw runtime_error("Ошибка криптографии");
    BYTE buf[65536];
    while(in){
        in.read(reinterpret_cast<char*>(buf),sizeof buf);
        if(in.gcount()&&!CryptHashData(h.hash,buf,in.gcount(),0))throw runtime_error("Ошибка хеширования");
    }
    DWORD len=sha256?32:20;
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
    return in&&!f.sha.empty()&&digest(in,f.sha.size()==64)==f.sha;
}
#define YL_LITERAL(s) L##s
#define YL_WIDE(s) YL_LITERAL(s)
void download(const File& f,bool json=true){
    if(valid(f))return;
    fs::create_directories(f.path.parent_path());
    auto url=wide(f.url);
    auto split=url.find(L'/',8);
    if(!url.starts_with(L"https://")||split==wstring::npos)throw runtime_error("Неверный адрес файла");
    thread_local Http session{WinHttpOpen(L"YellowYotu/YellowLauncher/" YL_WIDE(YELLOW_VERSION),WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY,nullptr,nullptr,0)};
    WinHttpSetTimeouts(session.h,5000,7000,15000,30000);
    Http connection{WinHttpConnect(session.h,url.substr(8,split-8).c_str(),443,0)};
    Http req{WinHttpOpenRequest(connection.h,L"GET",url.c_str()+split,nullptr,nullptr,nullptr,WINHTTP_FLAG_SECURE)};
    DWORD code=0,size=sizeof code;
    if(!req.h||!WinHttpSendRequest(req.h,nullptr,0,nullptr,0,0,0)||!WinHttpReceiveResponse(req.h,nullptr)||
       !WinHttpQueryHeaders(req.h,WINHTTP_QUERY_STATUS_CODE|WINHTTP_QUERY_FLAG_NUMBER,nullptr,&code,&size,nullptr)||code!=200)
        throw runtime_error("Не удалось скачать "+utf(f.path.filename())+", "+std::to_string(code?code:GetLastError()));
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
    if(!f.sha.empty()&&!valid({tmp,f.url,f.sha}))throw runtime_error("Не совпадает SHA-1, "+utf(f.path.filename()));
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
struct LoaderSource{
    string name,uid,api;
};
const std::array<LoaderSource,5> loaderSources{{
    {"fabric","net.fabricmc.fabric-loader","https://meta.fabricmc.net/v2/versions/"},
    {"quilt","org.quiltmc.quilt-loader","https://meta.quiltmc.org/v3/versions/"},
    {"forge","net.minecraftforge",""},
    {"neoforge","net.neoforged",""},
    {"liteloader","com.mumfrey.liteloader",""}
}};
const LoaderSource& loaderSource(const string& name){
    for(const auto& source:loaderSources){
        if(source.name==name){return source;}
    }
    throw runtime_error("Unsupported loader");
}
bool safePart(const string& value){
    return !value.empty()&&value!="."&&value!=".."&&value.find_first_not_of("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789._+-")==string::npos;
}
std::vector<string> coordinate(const string& coordinateName){
    string name=coordinateName.substr(0,coordinateName.find('@'));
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
string mavenPath(const string& name){
    auto parts=coordinate(name);
    string group=parts[0];
    if(group.front()=='.'||group.back()=='.'||group.find("..")!=string::npos){
        throw runtime_error("Invalid Maven group");
    }
    std::replace(group.begin(),group.end(),'.','/');
    auto at=name.find('@');
    string extension=at==string::npos?"jar":name.substr(at+1);
    if(!safePart(extension)){throw runtime_error("Invalid Maven extension");}
    return group+"/"+parts[1]+"/"+parts[2]+"/"+parts[1]+"-"+parts[2]+(parts.size()==4?"-"+parts[3]:"")+"."+extension;
}
bool trustedArtifact(const string& url){
    for(const char* prefix:{"https://libraries.minecraft.net/","https://maven.fabricmc.net/","https://maven.quiltmc.org/","https://repo.maven.apache.org/maven2/","https://repo1.maven.org/maven2/","https://maven.minecraftforge.net/","https://maven.neoforged.net/","https://files.prismlauncher.org/","https://launcher.mojang.com/","https://piston-data.mojang.com/","https://maven.creeperhost.net/","https://maven.architectury.dev/"}){
        if(url.starts_with(prefix)){return true;}
    }
    return false;
}
File mavenFile(const J& lib){
    string name=lib.at("name");
    string path=mavenPath(name);
    if(lib.contains("downloads")&&lib.at("downloads").contains("artifact")){
        const auto& a=lib.at("downloads").at("artifact");
        string provided=a.value("path",path);
        string url=a.at("url"),hash=a.at("sha1");
        if(provided!=path||!sha1Text(hash)||!trustedArtifact(url)){
            throw runtime_error("Invalid or untrusted library artifact: "+name);
        }
        return {home()/"libraries"/path,url,hash};
    }
    string repository=lib.value("url",string("https://libraries.minecraft.net/"));
    if(!repository.ends_with('/')||!trustedArtifact(repository)){
        throw runtime_error("Untrusted library repository: "+repository);
    }
    // Legacy Forge profiles omit the modules group for these Scala artifacts.
    if(repository=="https://maven.minecraftforge.net/" &&
       (name.starts_with("org.scala-lang:scala-parser-combinators_2.11:") ||
        name.starts_with("org.scala-lang:scala-xml_2.11:"))){
        repository="https://repo.maven.apache.org/maven2/";
        path=mavenPath("org.scala-lang.modules"+name.substr(name.find(':')));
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
J prismIndex(const LoaderSource& source,bool refresh){
    auto index=metadata({home()/"metadata"/"prism"/(source.name+".json"),string(prismBase)+source.uid+"/index.json",""},refresh);
    if(index.at("formatVersion")!=1||index.at("uid")!=source.uid||!index.at("versions").is_array()){
        throw runtime_error("Unsupported Prism metadata format");
    }
    return index.at("versions");
}
string requiredMinecraft(const J& entry){
    for(const auto& requirement:entry.value("requires",J::array())){
        if(requirement.value("uid",string())=="net.minecraft"){
            return requirement.value("equals",string());
        }
    }
    return {};
}
bool stableLoader(const J& entry){
    return entry.value("type",string("release"))=="release";
}
J officialGames(const LoaderSource& source,bool refresh){
    auto games=metadata({home()/"metadata"/source.name/"games.json",source.api+"game",""},refresh);
    if(!games.is_array()){throw runtime_error("Invalid loader game catalog");}
    return games;
}
J compatibleGames(const LoaderSource& source,bool refresh){
    auto entries=prismIndex(source,refresh);
    std::set<string> ids;
    if(!source.api.empty()){
        if(std::none_of(entries.begin(),entries.end(),stableLoader)){return J::array();}
        for(const auto& game:officialGames(source,refresh)){
            string id=game.at("version");
            if(safePart(id)){ids.insert(id);}
        }
    }else{
        for(const auto& entry:entries){
            string id=requiredMinecraft(entry);
            if(safePart(id)){ids.insert(id);}
        }
    }
    return J(ids);
}
J loaderCatalog(J& failures){
    std::array<J,loaderSources.size()> values;
    std::array<bool,loaderSources.size()> failed{};
    std::vector<std::jthread> workers;
    for(size_t i=0;i<loaderSources.size();i++){
        workers.emplace_back([&,i]{
            try{
                values[i]=compatibleGames(loaderSources[i],true);
            }catch(const std::exception&){
                values[i]=J::array();
                failed[i]=true;
            }
        });
    }
    workers.clear();
    J result=J::object();
    for(size_t i=0;i<loaderSources.size();i++){
        result[loaderSources[i].name]=values[i];
        if(failed[i]){failures.push_back(loaderSources[i].name);}
    }
    return result;
}
string latestApiLoader(const LoaderSource& source,const string& minecraft){
    auto games=officialGames(source,false);
    if(std::none_of(games.begin(),games.end(),[&](const J& game){return game.at("version")==minecraft;})){
        throw runtime_error("incompatibleLoader");
    }
    std::set<string> published;
    for(const auto& entry:prismIndex(source,false)){
        if(stableLoader(entry)){published.insert(entry.at("version").get<string>());}
    }
    auto compatible=metadata({home()/"metadata"/source.name/(minecraft+".json"),source.api+"loader/"+minecraft,""},true);
    for(const auto& entry:compatible){
        const auto& loader=entry.at("loader");
        string version=loader.at("version");
        if(safePart(version)&&published.contains(version)){return version;}
    }
    throw runtime_error("incompatibleLoader");
}
string pinnedLoader(const fs::path& game,const string& type,const string& minecraft){
    auto pin=game/"yellow-loader.json";
    if(fs::exists(pin)){
        try{
            auto data=read(pin);
            if(data.value("type",string())==type&&data.value("minecraft",string())==minecraft){
                string version=data.value("version",string());
                if(safePart(version)){return version;}
            }
        }catch(const std::exception&){ /* Resolve a fresh version if the pin is invalid. */ }
    }
    return {};
}
void pinLoader(const fs::path& game,const string& type,const string& minecraft,const string& version){
    std::ofstream out(game/"yellow-loader.json");
    out<<J{{"type",type},{"minecraft",minecraft},{"version",version}}.dump();
    if(!out){throw runtime_error("Cannot save loader version");}
}
J apiProfile(const LoaderSource& source,const string& minecraft,const fs::path& game){
    if(!safePart(minecraft)){throw runtime_error("incompatibleLoader");}
    string version=pinnedLoader(game,source.name,minecraft);
    if(version.empty()){
        version=latestApiLoader(source,minecraft);
    }else{
        auto games=officialGames(source,false);
        if(std::none_of(games.begin(),games.end(),[&](const J& item){return item.at("version")==minecraft;})){
            throw runtime_error("incompatibleLoader");
        }
    }
    auto profile=metadata({home()/"metadata"/source.name/(minecraft+"-"+version+"-profile.json"),
        source.api+"loader/"+minecraft+"/"+version+"/profile/json",""});
    if(profile.at("inheritsFrom")!=minecraft||!profile.at("libraries").is_array()||!profile.at("mainClass").is_string()){
        throw runtime_error("Invalid loader launch profile");
    }
    pinLoader(game,source.name,minecraft,version);
    return profile;
}
J prismProfile(const LoaderSource& source,const string& minecraft,const fs::path& game){
    if(!safePart(minecraft)){throw runtime_error("incompatibleLoader");}
    string pinned=pinnedLoader(game,source.name,minecraft);
    auto entries=prismIndex(source,false);
    J first,stable,chosen;
    for(const auto& entry:entries){
        string version=entry.at("version");
        if(requiredMinecraft(entry)!=minecraft||!safePart(version)){continue;}
        if(first.is_null()){first=entry;}
        if(stable.is_null()&&stableLoader(entry)){stable=entry;}
        if(version==pinned){chosen=entry;break;}
    }
    if(chosen.is_null()){chosen=stable.is_null()?first:stable;}
    if(chosen.is_null()){throw runtime_error("incompatibleLoader");}
    string version=chosen.at("version"),hash=chosen.at("sha256");
    if(hash.size()!=64||hash.find_first_not_of("0123456789abcdef")!=string::npos){
        throw runtime_error("Invalid Prism profile checksum");
    }
    auto profile=metadata({home()/"metadata"/"prism"/source.name/(version+".json"),
        string(prismBase)+source.uid+"/"+version+".json",hash});
    if(profile.at("formatVersion")!=1||profile.at("uid")!=source.uid||profile.at("version")!=version||requiredMinecraft(profile)!=minecraft){
        throw runtime_error("Invalid Prism launch profile");
    }
    pinLoader(game,source.name,minecraft,version);
    return profile;
}
void applyLoader(J& base,const J& profile){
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
    if(profile.contains("id")){base["id"]=profile.at("id");}
    if(profile.contains("minecraftArguments")){
        J args=J::array();
        std::istringstream input(profile.at("minecraftArguments").get<string>());
        string argument;
        while(input>>argument){args.push_back(argument);}
        base["arguments"]["game"]=args;
    }
    for(const auto& tweaker:profile.value("+tweakers",J::array())){
        base["arguments"]["game"].push_back("--tweakClass");
        base["arguments"]["game"].push_back(tweaker);
    }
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
                    send(J{{"status",stage+", "+std::to_string(done)+" / "+std::to_string(files.size())},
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

#include "legacy.h"
void play(const fs::path& game,const J& q,const J& ver,int ram,const Send& send){
    account::current();
    string id=ver.at("id");
    auto root=home(),assets=root/"assets",folder=root/"versions"/id;
    fs::create_directories(game);
    fs::create_directories(folder/"natives");
    send(J{{"status","Проверка версии "+id},{"progress",1}}.dump());
    auto v=metadata(file(folder/"version.json",ver));
    normalizeVersion(v);
    if(!v.contains("arguments")||!v.contains("javaVersion")||!v.contains("assetIndex")||!v.contains("libraries")||!v.contains("mainClass")){
        throw runtime_error("legacyUnsupported");
    }
    string loader=q.value("loader",string("vanilla"));
    J loaderProfile=J::object();
    if(loader!="vanilla"){
        const auto& source=loaderSource(loader);
        loaderProfile=source.api.empty()?prismProfile(source,id,game):apiProfile(source,id,game);
        if(loader=="liteloader"||loaderProfile.contains("+jarMods")){
            throw runtime_error("legacyUnsupported");
        }
        applyLoader(v,loaderProfile);
        send(J{{"pinId",q.at("instance")},{"pin",{{"type",loader},{"minecraft",id},{"version",pinnedLoader(game,loader,id)}}}}.dump());
    }
    auto exe=java(v.at("javaVersion").at("component"),send);
    string cp;
    std::vector<File> libs,nativeArchives;
    fs::path installer;
    for(auto& lib:v.at("libraries")){
        string name=lib.at("name");
        if(!allowed(lib)||name.ends_with("natives-windows-arm64")||name.ends_with("natives-windows-x86"))continue;
        if(nativeFiles(lib,nativeArchives))continue;
        auto artifact=mavenFile(lib);
        cp+=utf(artifact.path)+";";
        libs.push_back(artifact);
    }
    for(const auto& lib:loaderProfile.value("mavenFiles",J::array())){
        if(!allowed(lib)){continue;}
        auto artifact=mavenFile(lib);
        if(lib.at("name").get<string>().ends_with(":installer")){installer=artifact.path;}
        libs.push_back(artifact);
    }
    const bool wrapped=v.at("mainClass")=="io.github.zekerzhayard.forgewrapper.installer.Main";
    if(wrapped&&installer.empty()){throw runtime_error("Missing Forge installer");}
    auto jar=folder/"client.jar";
    cp+=utf(jar);
    libs.push_back(file(jar,v.at("downloads").at("client")));
    libs.insert(libs.end(),nativeArchives.begin(),nativeArchives.end());
    fs::path logConfig;
    if((v.contains("minecraftArguments")||!nativeArchives.empty())&&v.contains("logging")&&v.at("logging").contains("client")){
        const auto& config=v.at("logging").at("client").at("file");
        logConfig=packs::child(assets/"log_configs",config.at("id"));
        libs.push_back(file(logConfig,config));
    }
    std::map<fs::path,File> unique;
    for(const auto& lib:libs){
        auto [it,inserted]=unique.emplace(lib.path,lib);
        if(!inserted&&it->second.sha!=lib.sha){throw runtime_error("Conflicting library checksums");}
    }
    libs.clear();
    for(const auto& [path,lib]:unique){libs.push_back(lib);}
    batch(libs,send,"Клиент и библиотеки",30,58);
    for(const auto& archive:nativeArchives)extractNatives(archive,folder/"natives");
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
    auto gameAssets=legacyAssets(assets,game,index,objects);
    if(q.value("downloadOnly",false))return;
    auto session=account::current();
    std::map<string,string> vars{
        {"game_assets",utf(gameAssets)},
        {"auth_player_name",session.name},{"auth_uuid",session.id},{"auth_access_token",session.token},
        {"auth_xuid",session.xuid},{"clientid",session.client},{"user_type","msa"},{"version_type",ver.at("type")},
        {"version_name",v.at("id")},{"assets_root",utf(assets)},{"assets_index_name",index},
        {"game_directory",utf(game)},{"natives_directory",utf(folder/"natives")},
        {"launcher_name","YellowLauncher"},{"launcher_version",YELLOW_VERSION},{"classpath",cp},
        {"library_directory",utf(root/"libraries")},{"classpath_separator",";"},{"user_properties","{}"},{"auth_session","token:"+session.token+":"+session.id}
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
    if(!logConfig.empty())add("-Dlog4j.configurationFile="+utf(logConfig));
    if(wrapped){
        add("-Dforgewrapper.librariesDir="+utf(root/"libraries"));
        add("-Dforgewrapper.installer="+utf(installer));
        add("-Dforgewrapper.minecraft="+utf(jar));
    }
    add(v.at("mainClass"));
    arguments("game");
    int width=q.value("width",0),height=q.value("height",0);
    if(width>=320&&height>=240&&width<=16384&&height<=16384){
        add("--width");add(std::to_string(width));add("--height");add(std::to_string(height));
    }
    STARTUPINFOW si{sizeof si};
    PROCESS_INFORMATION pi{};
    if(!CreateProcessW(exe.c_str(),cmd.data(),nullptr,nullptr,FALSE,0,nullptr,game.c_str(),&si,&pi))
        throw runtime_error("Не удалось запустить Java, "+std::to_string(GetLastError()));
    CloseHandle(pi.hThread);
    send(J{{"installedId",id},{"running",true},{"status","Minecraft запущен"},{"progress",100}}.dump());
    WaitForSingleObject(pi.hProcess,INFINITE);
    DWORD exitCode=0;
    GetExitCodeProcess(pi.hProcess,&exitCode);
    CloseHandle(pi.hProcess);
    if(exitCode)throw runtime_error("Игра завершилась с кодом "+std::to_string(exitCode)+". См. game/logs/latest.log");
}
}
namespace {
J officialSkins(){
    const string hash="30c73b1c5da787909b2f73340419fdf13b9def88";
    File client{home()/"versions"/"1.21.1"/"client.jar",
        "https://piston-data.mojang.com/v1/objects/"+hash+"/client.jar",hash};
    if(!valid(client)){
        client.path=home()/"cache"/"skins"/"1.21.1.jar";
        download(client,false);
    }
    std::ifstream in(client.path,std::ios::binary);
    std::vector<char> jar(26836906);
    if(!in.read(jar.data(),jar.size()))throw runtime_error("Invalid client");
    struct Reader{mz_zip_archive zip{};~Reader(){mz_zip_reader_end(&zip);}} reader;
    auto z=&reader.zip;
    if(!mz_zip_reader_init_mem(z,jar.data(),jar.size(),0))throw runtime_error("Invalid client archive");
    J skins=J::object();
    for(const string name:{"steve","alex","zuri","sunny","noor","makena","kai","efe","ari"}){
        for(const string variant:{"wide","slim"}){
            string path="assets/minecraft/textures/entity/player/"+variant+"/"+name+".png";
            mz_zip_archive_file_stat stat{};
            int i=mz_zip_reader_locate_file(z,path.c_str(),nullptr,0);
            if(i<0||!mz_zip_reader_file_stat(z,i,&stat)||stat.m_uncomp_size>65536)throw runtime_error("Invalid skin");
            std::vector<unsigned char> data(stat.m_uncomp_size);
            if(!mz_zip_reader_extract_to_mem(z,i,data.data(),data.size(),0))throw runtime_error("Invalid PNG");
            skins[name][variant]=data;
        }
    }
    return skins;
}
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

#include "modrinth.h"
#include "sharing.h"
void handle(string request,Send send){
    if(request.starts_with("auth:")){account::command(request.substr(5),send);return;}
    if(request=="defaultSkins"){
        try{send(J{{"defaultSkins",officialSkins()}}.dump());}
        catch(...){send(J{{"defaultSkins",nullptr}}.dump());}
        return;
    }
    if(request=="wallpaper"){
        try{send(J{{"wallpaper",utf(officialWallpaper().generic_wstring())}}.dump());}
        catch(...){send(J{{"wallpaper",nullptr}}.dump());}
        return;
    }
    try{
        auto q=J::parse(request);
        if(q.at("action")=="skin"){
            bool ok=false;
            try{
                auto bytes=q.at("png").get<std::vector<unsigned char>>();
                account::skin(string(bytes.begin(),bytes.end()),q.at("slim"),q.at("player"));
                ok=true;
            }catch(const std::exception&){}
            send(J{{"done",true},{"skinResult",ok}}.dump());
            return;
        }
        if(q.at("action")=="share"){
            J result;
            try{result=sharing::run(q,send);}
            catch(...){result={{"error",true}};}
            send(J{{"share",result},{"done",true}}.dump());
            return;
        }
        auto settings=home()/"profile.json";
        string key=q.value("instance","");
        if(key!="legacy"&&!key.empty()&&(key.size()!=36||key.find_first_not_of("abcdef0123456789-")!=string::npos))
            throw runtime_error("Invalid installation");
        if(q.at("action")=="modrinth"){
            string result="mrDone";
            try{
                packs::check(key.size()==36);
                modrinth::install(packs::root(home(),key,q.at("version")),q,send);
            }catch(const std::exception& e){result=string(e.what())=="fileExists"?"mrConflict":"mrFail";}
            send(J{{"rinth",result},{"done",true}}.dump());
            return;
        }
        if(q.at("action")=="content"){
            J data;
            try{data=packs::manage(packs::root(home(),key,q.at("version")),q);}
            catch(const runtime_error& e){data={{"error",string(e.what())=="fileExists"?"fileExists":"fileError"}};}
            catch(...){data={{"error","fileError"}};}
            send(J{{"content",data},{"done",true}}.dump());
            return;
        }
        auto game=q.at("action")=="init"?home():packs::root(home(),key,q.at("version"));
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
            J failures=J::array();
            auto loaders=loaderCatalog(failures);
            J pins=J::object();
            std::error_code ec;
            auto it=fs::directory_iterator(home()/"instances",ec);
            for(;!ec&&it!=fs::directory_iterator();it.increment(ec)){
                auto path=it->path();
                try{
                    auto pin=read(path/"yellow-loader.json");
                    string type=pin.at("type"),mc=pin.at("minecraft"),number=pin.at("version");
                    if(safePart(number))pins[path.filename().string()]={{"type",type},{"minecraft",mc},{"version",number}};
                }catch(const std::exception&){}
            }
            send(J{{"legacyGame",fs::is_directory(home()/"game")},{"pins",pins},{"versions",ids},{"versionTypes",types},{"loaders",loaders},{"loaderErrors",failures},{"installed",installed},{"profile",profile},{"status","Готов к игре"},{"done",true}}.dump());
            return;
        }
        string id=q.at("version");
        int ram=q.at("ram");
        string loader=q.value("loader",string("vanilla"));
        if(loader!="vanilla"){
            const auto& source=loaderSource(loader);
            if(key.empty()||key=="legacy"){throw runtime_error("Mod loaders require a separate installation");}
            auto compatible=compatibleGames(source,false);
            if(std::find(compatible.begin(),compatible.end(),J(id))==compatible.end()){
                throw runtime_error("incompatibleLoader");
            }
            if(loader=="liteloader"){throw runtime_error("legacyUnsupported");}
        }
        if(ram<1024||ram>16384)throw runtime_error("Проверьте объём памяти");
        for(auto& v:versions)if(v.at("id")==id){
            J profile={{"version",id},{"loader",loader},{"ram",ram},{"instance",key},{"width",q.value("width",0)},{"height",q.value("height",0)}};
            std::ofstream(settings)<<profile.dump();
            play(game,q,v,ram,send);
            if(q.value("downloadOnly",false))send(J{{"installedId",id},{"done",true},{"progress",100},{"status","versionReady"}}.dump());
            else send(J{{"done",true},{"status","Игра закрыта"}}.dump());
            return;
        }
        throw runtime_error("Версия не найдена");
    }catch(const std::exception& e){
        send(J{{"done",true},{"error",true},{"status",e.what()}}.dump(-1,' ',false,J::error_handler_t::replace));
    }
}
