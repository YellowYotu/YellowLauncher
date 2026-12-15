#pragma once
namespace sharing {
using packs::check;
using packs::child;
using modrinth::identifier;

J scan(const fs::path& game){
    J files=J::array();
    auto dir=child(game,"mods");
    if(fs::exists(dir))for(auto& e:fs::directory_iterator(dir)){
        if(!packs::matches(e.path(),true))continue;
        packs::plain(e.path());
        if(!e.is_regular_file())continue;
        std::ifstream in(e.path(),std::ios::binary);
        check(bool(in));
        files.push_back({{"name",utf(e.path().filename())},{"hash",digest(in)}});
    }
    return files;
}

string loaderNumber(const fs::path& game,const string& loader,const string& mc){
    auto pin=pinnedLoader(game,loader,mc);
    if(!pin.empty())return pin;
    const auto& source=loaderSource(loader);
    if(!source.api.empty())return latestApiLoader(source,mc);
    string first;
    for(const auto& e:prismIndex(source,false)){
        string v=e.at("version");
        if(requiredMinecraft(e)!=mc||!safePart(v))continue;
        if(stableLoader(e))return v;
        if(first.empty())first=v;
    }
    check(!first.empty());
    return first;
}

void writePack(const fs::path& path,const J& index){
    auto text=index.dump(2);
    mz_zip_archive zip{};
    check(mz_zip_writer_init_heap(&zip,0,0));
    void* data=nullptr;
    size_t size=0;
    bool ok=mz_zip_writer_add_mem(&zip,"modrinth.index.json",text.data(),text.size(),MZ_DEFAULT_COMPRESSION)
        &&mz_zip_writer_finalize_heap_archive(&zip,&data,&size);
    mz_zip_writer_end(&zip);
    std::unique_ptr<void,decltype(&mz_free)> bytes(data,mz_free);
    check(ok&&size);
    auto tmp=path.wstring()+L"."+std::to_wstring(GetTickCount64())+L".tmp";
    HANDLE file=CreateFileW(tmp.c_str(),GENERIC_WRITE,0,nullptr,CREATE_NEW,FILE_ATTRIBUTE_NORMAL,nullptr);
    check(file!=INVALID_HANDLE_VALUE);
    DWORD written=0;
    ok=WriteFile(file,data,DWORD(size),&written,nullptr)&&written==size;
    CloseHandle(file);
    if(!ok||!MoveFileExW(tmp.c_str(),path.c_str(),MOVEFILE_REPLACE_EXISTING)){
        DeleteFileW(tmp.c_str());check(false);
    }
}
J save(const J& q){
    wchar_t file[32768]=L"YellowLauncher.mrpack";
    OPENFILENAMEW dlg{};
    dlg.lStructSize=sizeof dlg;dlg.lpstrFile=file;dlg.nMaxFile=32768;
    dlg.lpstrFilter=L"Modrinth (*.mrpack)\0*.mrpack\0";
    dlg.lpstrDefExt=L"mrpack";
    dlg.Flags=OFN_NOCHANGEDIR|OFN_OVERWRITEPROMPT|OFN_PATHMUSTEXIST;
    if(!GetSaveFileNameW(&dlg)){check(!CommDlgExtendedError());return {{"cancel",true}};}
    check(!_wcsicmp(fs::path(file).extension().c_str(),L".mrpack"));
    writePack(file,q.at("index"));
    return {{"saved",true}};
}

// Resolve trusted file URLs again from Modrinth. Codes never supply download locations.
J versions(const J& rows,const fs::path& temp){
    J map=J::object();
    for(size_t i=0;i<rows.size();i+=40){
        string url="https://api.modrinth.com/v2/versions?ids=%5B";
        for(size_t j=i;j<rows.size()&&j<i+40;j++){
            string id=rows[j].at("id");
            check(identifier(id));
            if(j!=i)url+="%2C";
            url+="%22"+id+"%22";
        }
        auto path=child(temp,"batch"+std::to_string(i)+".json");
        download({path,url+"%5D",""});
        for(auto& v:read(path))map[v.at("id").get<string>()]=v;
    }
    return map;
}

void apply(const fs::path& game,const J& q,Send send){
    const auto& rows=q.at("files");
    bool importing=q.at("op")=="import";
    check(rows.is_array()&&rows.size()<=1000);
    string mc=q.at("version"),loader=q.at("loader");
    auto parent=game.parent_path();
    fs::create_directories(parent);
    modrinth::Stage stage(parent);
    auto root=importing?child(stage.dir,"instance"):game;
    if(importing){
        check(!fs::exists(game));
        string pin=q.at("pin");
        check(safePart(pin)&&pin.size()<100);
        const auto& source=loaderSource(loader);
        bool published=false;
        if(source.api.empty()){
            for(const auto& e:prismIndex(source,true))
                if(e.at("version")==pin&&requiredMinecraft(e)==mc){published=true;break;}
        }else{
            auto path=child(stage.dir,"compatible.json");
            download({path,source.api+"loader/"+mc,""});
            for(const auto& e:read(path))
                if(e.at("loader").at("version")==pin){published=true;break;}
        }
        check(published);
        fs::create_directories(root);
        pinLoader(root,loader,mc,pin);
    }
    auto mods=child(root,"mods"),registry=child(root,".yellow-modrinth");
    auto off=child(child(root,".yellow-disabled"),"mods");
    auto batch=versions(rows,stage.dir);
    auto backup=child(stage.dir,"old");
    auto saved=child(root,".yellow-backups");
    using Move=std::pair<fs::path,fs::path>;
    std::vector<Move> archive,put;
    std::set<string> projects;
    int n=0;
    for(const auto& r:rows){
        send(J{{"shareProgress",++n}}.dump());
        string id=r.at("id"),hash=r.at("hash");
        const auto& v=batch.at(id);
        string project=v.at("project_id");
        check(identifier(project)&&projects.insert(project).second&&sha1Text(hash));
        const auto& loaders=v.at("loaders");
        const auto& games=v.at("game_versions");
        check(std::find(loaders.begin(),loaders.end(),loader)!=loaders.end()&&
              std::find(games.begin(),games.end(),mc)!=games.end());
        const auto& files=v.at("files");
        auto it=std::find_if(files.begin(),files.end(),[&](const J& f){return f.at("hashes").at("sha1")==hash;});
        check(it!=files.end());
        string name=it->at("filename"),url=it->at("url");
        check(url.starts_with("https://cdn.modrinth.com/data/"+project+"/"));
        auto dest=child(mods,name),tmp=child(stage.dir,name);
        check(packs::matches(dest,true)&&!fs::exists(tmp)&&!fs::exists(child(off,name)));
        fs::path old;
        if(!importing&&r.contains("old")){
            string prev=r.at("old").at("name"),sha=r.at("old").at("hash");
            old=child(mods,prev);
            check(packs::matches(old,true)&&sha1Text(sha)&&valid({old,"",sha}));
            archive.emplace_back(old,child(backup,prev));
        }
        check(!fs::exists(dest)||dest==old);
        download({tmp,url,hash});
        put.emplace_back(tmp,dest);
        auto record=child(registry,project+".json");
        if(fs::exists(record)){
            check(fs::is_regular_file(record));
            auto prev=read(record).at("name").get<string>();
            check(!fs::exists(child(off,prev))&&(!fs::exists(child(mods,prev))||child(mods,prev)==old));
            archive.emplace_back(record,child(backup,project+".json"));
        }
        auto meta=child(stage.dir,"record-"+project+".json");
        std::ofstream out(meta);
        out<<J{{"name",name},{"version",id}}.dump();out.close();check(bool(out));
        put.emplace_back(meta,record);
    }
    // Keep previous files outside the temporary directory even if Windows blocks rollback.
    if(!archive.empty()){
        auto permanent=child(saved,utf(stage.dir.filename()));
        check(!fs::exists(permanent));
        for(auto& m:archive)m.second=permanent/m.second.filename();
    }
    size_t a=0,b=0;
    try{
        for(auto& m:archive){packs::transfer(m.first,m.second,false);++a;}
        for(auto& m:put){packs::transfer(m.first,m.second,false);++b;}
        if(importing)check(MoveFileW(root.c_str(),game.c_str()));
    }catch(...){
        while(b){auto& m=put[--b];MoveFileW(m.second.c_str(),m.first.c_str());}
        while(a){auto& m=archive[--a];MoveFileW(m.second.c_str(),m.first.c_str());}
        throw;
    }
}
J run(const J& q,Send send){
    if(q.at("op")=="save")return save(q);
    string key=q.at("instance"),mc=q.at("version"),loader=q.at("loader");
    check(key.size()==36&&key.find_first_not_of("abcdef0123456789-")==string::npos&&safePart(mc));
    check(loader=="fabric"||loader=="forge"||loader=="neoforge"||loader=="quilt");
    auto game=packs::root(home(),key,mc);
    if(q.at("op")=="scan"){
        auto files=scan(game);
        string pin;
        if(!files.empty()&&q.value("pinNeeded",false)){
            packs::plain(game/"yellow-loader.json");
            pin=loaderNumber(game,loader,mc);
            if(!fs::exists(game/"yellow-loader.json"))pinLoader(game,loader,mc,pin);
        }
        return {{"files",files},{"pin",pin}};
    }
    check(q.at("op")=="import"||q.at("op")=="update");
    apply(game,q,send);
    return {{"ok",true}};
}
}
