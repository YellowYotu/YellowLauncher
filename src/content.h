#pragma once
#include <commdlg.h>
#include <shellapi.h>

namespace packs {
using Json=nlohmann::json;
void check(bool ok,const char* code="badFile"){
    if(!ok)throw std::runtime_error(code);
}
void plain(const fs::path& path){
    auto a=GetFileAttributesW(path.c_str());
    if(a==INVALID_FILE_ATTRIBUTES){
        auto err=GetLastError();
        check(err==ERROR_FILE_NOT_FOUND||err==ERROR_PATH_NOT_FOUND);
    }else check(!(a&FILE_ATTRIBUTE_REPARSE_POINT));
}
fs::path child(const fs::path& base,const string& name){
    check(!name.empty()&&name!="."&&name!=".."&&name.back()!='.'&&name.back()!=' '&&
          name.find_first_of("/\\:*?\"<>|")==string::npos&&name.find('\0')==string::npos);
    auto p=base/wide(name);
    plain(p);
    return p;
}
fs::path root(const fs::path& base,const string& id,const string& version){
    if(id=="legacy")return child(base,"game");
    if(!id.empty())return child(child(base,"instances"),id);
    check(!version.empty()&&version.size()<120);
    string key="mc-";
    for(unsigned char c:version){
        const char* h="0123456789abcdef";
        if(isalnum(c)||c=='.'||c=='-'||c=='_')key+=c;
        else {key+='%';key+=h[c>>4];key+=h[c&15];}
    }
    return child(child(base,"vanilla"),key);
}
bool matches(const fs::path& p,bool mod){
    auto ext=p.extension().wstring();
    return !_wcsicmp(ext.c_str(),mod?L".jar":L".zip");
}
fs::path choose(bool mod){
    wchar_t path[32768]{};
    OPENFILENAMEW of{};
    of.lStructSize=sizeof(of);
    HWND owner=GetForegroundWindow();
    DWORD pid=0;
    GetWindowThreadProcessId(owner,&pid);
    if(pid==GetCurrentProcessId())of.hwndOwner=owner;
    of.lpstrFilter=mod?L"Mods (*.jar)\0*.jar\0":L"Packs (*.zip)\0*.zip\0";
    of.lpstrFile=path;
    of.nMaxFile=32768;
    of.Flags=OFN_FILEMUSTEXIST|OFN_NOCHANGEDIR|OFN_PATHMUSTEXIST|OFN_DONTADDTORECENT;
    if(!GetOpenFileNameW(&of))check(!CommDlgExtendedError(),"fileError");
    return path;
}
void transfer(const fs::path& from,const fs::path& to,bool copy){
    plain(from);plain(to);
    check(fs::is_regular_file(from));
    check(!fs::exists(to),"fileExists");
    fs::create_directories(to.parent_path());
    if(copy)fs::copy_file(from,to);
    else check(MoveFileW(from.c_str(),to.c_str()),"fileError");
}
Json manage(const fs::path& game,const Json& q){
    string kind=q.at("kind"),op=q.at("op"),world=q.value("world","");
    bool mod=kind=="mods";
    check(mod||kind=="shaderpacks"||kind=="texturepacks"||kind=="resourcepacks"||kind=="datapacks");
    Json result={{"worlds",Json::array()},{"items",Json::array()}};
    plain(game);
    auto base=game;
    if(kind=="datapacks"){
        auto saves=child(game,"saves");
        if(fs::is_directory(saves))for(auto& entry:fs::directory_iterator(saves)){
            auto p=entry.path();
            if((GetFileAttributesW(p.c_str())&FILE_ATTRIBUTE_REPARSE_POINT)||!entry.is_directory())continue;
            if(fs::is_regular_file(p/"level.dat"))result["worlds"].push_back(utf(p.filename()));
        }
        if(world.empty()){
            check(op=="list");
            if(result["worlds"].empty())return result;
            world=result["worlds"][0];
        }
        check(std::find(result["worlds"].begin(),result["worlds"].end(),world)!=result["worlds"].end());
        result["world"]=world;
        base=child(saves,world);
    }
    auto active=child(base,kind),off=child(child(base,".yellow-disabled"),kind);
    if(op=="open"){
        fs::create_directories(active);
        check((INT_PTR)ShellExecuteW(nullptr,L"open",active.c_str(),nullptr,nullptr,SW_SHOWNORMAL)>32,"fileError");
    }else if(op=="add"){
        auto source=choose(mod);
        if(!source.empty()){
            check(matches(source,mod));
            auto name=utf(source.filename());
            check(!fs::exists(child(off,name)),"fileExists");
            transfer(source,child(active,name),true);
        }
    }else if(op!="list"){
        bool enabled=q.at("enabled");
        string name=q.at("name");
        auto path=child(enabled?active:off,name);
        check(matches(path,mod)&&fs::is_regular_file(path));
        if(op=="toggle")transfer(path,child(enabled?off:active,name),false);
        else if(op=="remove"){
            auto names=path.wstring();
            names.push_back(0);
            SHFILEOPSTRUCTW sh{};
            sh.wFunc=FO_DELETE;sh.pFrom=names.c_str();sh.fFlags=FOF_ALLOWUNDO|FOF_NOCONFIRMATION|FOF_NOERRORUI;
            check(!SHFileOperationW(&sh)&&!sh.fAnyOperationsAborted,"fileError");
        }else check(false);
    }
    for(auto dir:{active,off})if(fs::is_directory(dir))for(auto& e:fs::directory_iterator(dir)){
        if(matches(e.path(),mod)&&!(GetFileAttributesW(e.path().c_str())&FILE_ATTRIBUTE_REPARSE_POINT)&&e.is_regular_file())
            result["items"].push_back({{"name",utf(e.path().filename())},{"enabled",dir==active}});
    }
    return result;
}
}
