#pragma once
// Included beside the existing download and digest helpers in game.cpp.
namespace modrinth {
bool identifier(const string& s){
    return !s.empty()&&s.size()<=64&&s.find_first_not_of("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789")==string::npos;
}
struct Stage {
    fs::path dir;
    explicit Stage(const fs::path& game){
        fs::create_directories(game);
        dir=packs::child(game,".rinth-"+std::to_string(GetCurrentProcessId())+"-"+std::to_string(GetTickCount64()));
        packs::check(fs::create_directory(dir));
    }
    ~Stage(){std::error_code ec;fs::remove_all(dir,ec);}
};
void install(const fs::path& game,const J& q,Send send){
    using packs::check;
    using packs::child;
    const string loader=q.at("loader"),mc=q.at("version");
    check(loader=="fabric"||loader=="forge"||loader=="neoforge"||loader=="quilt");
    const auto& list=q.at("files");
    check(list.is_array()&&!list.empty()&&list.size()<=32);
    auto mods=child(game,"mods"),disabled=child(child(game,".yellow-disabled"),"mods");
    auto registry=child(game,".yellow-modrinth");
    Stage temp(game);
    std::vector<std::pair<fs::path,fs::path>> moves;
    std::set<string> seen;
    int count=0;
    for(const auto& row:list){
        string id=row.at("id"),project=row.at("project");
        check(identifier(id)&&identifier(project)&&seen.insert(project).second);
        send(J{{"rinthProgress",++count}}.dump());
        auto meta=child(temp.dir,id+".json");
        download({meta,"https://api.modrinth.com/v2/version/"+id,""});
        auto v=read(meta);
        check(v.at("id")==id&&v.at("project_id")==project);
        for(auto key:{"loaders","game_versions"}){
            const auto& items=v.at(key);
            check(std::find(items.begin(),items.end(),key==string("loaders")?loader:mc)!=items.end());
        }
        const auto& files=v.at("files");
        auto it=std::find_if(files.begin(),files.end(),[](const J& f){return f.value("primary",false);});
        const auto& f=it==files.end()?files.at(0):*it;
        string name=f.at("filename"),url=f.at("url"),sha=f.at("hashes").at("sha1");
        check(url.starts_with("https://cdn.modrinth.com/data/"+project+"/")&&sha1Text(sha));
        auto dest=child(mods,name);
        check(packs::matches(dest,true));
        check(!fs::exists(child(disabled,name)),"fileExists");
        auto record=child(registry,project+".json");
        if(fs::exists(record)){
            J old=read(record);
            string previous=old.at("name");
            if(previous!=name)check(!fs::exists(child(mods,previous))&&!fs::exists(child(disabled,previous)),"fileExists");
        }
        if(fs::exists(dest)){
            check(valid({dest,url,sha}),"fileExists");
            continue;
        }
        auto staged=child(temp.dir,name);
        check(!fs::exists(staged));
        download({staged,url,sha});
        moves.emplace_back(staged,dest);
        std::ofstream out(meta,std::ios::trunc);
        out<<J{{"name",name},{"version",id}}.dump();
        out.close();check(bool(out));
        fs::create_directories(registry);
        fs::rename(meta,record);
    }
    size_t done=0;
    try{
        for(auto& [from,to]:moves){packs::transfer(from,to,false);++done;}
    }catch(...){
        while(done){auto& move=moves[--done];MoveFileW(move.second.c_str(),move.first.c_str());}
        throw;
    }
}
}
