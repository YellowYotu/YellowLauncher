void normalizeVersion(J& v){
    if(!v.contains("arguments")&&v.contains("minecraftArguments")){
        std::istringstream stream(v.at("minecraftArguments").get<string>());
        string arg;
        J args=J::array();
        while(stream>>arg)args.push_back(arg);
        v["arguments"]={{"game",args},{"jvm",J::array({"-Djava.library.path=${natives_directory}","-cp","${classpath}"})}};
    }
    if(!v.contains("javaVersion"))v["javaVersion"]={{"component","jre-legacy"}};
}
bool nativeFiles(const J& lib,std::vector<File>& archives){
    if(!lib.contains("natives"))return false;
    const auto& downloads=lib.at("downloads");
    string type=lib.at("natives").value("windows","");
    if(!type.empty()){
        auto at=type.find("${arch}");
        if(at!=string::npos)type.replace(at,7,"64");
        const auto& a=downloads.at("classifiers").at(type);
        archives.push_back(mavenFile({{"name",lib.at("name").get<string>()+":"+type},{"downloads",{{"artifact",a}}}}));
    }
    return !downloads.contains("artifact");
}
void extractNatives(const File& f,const fs::path& dir){
    if(!valid(f)||fs::file_size(f.path)>128*1024*1024)throw runtime_error("Invalid native archive");
    std::ifstream input(f.path,std::ios::binary);
    std::vector<char> bytes(fs::file_size(f.path));
    if(!input.read(bytes.data(),bytes.size()))throw runtime_error("Cannot read native archive");
    struct Reader{mz_zip_archive zip{};~Reader(){mz_zip_reader_end(&zip);}} reader;
    auto z=&reader.zip;
    if(!mz_zip_reader_init_mem(z,bytes.data(),bytes.size(),0))throw runtime_error("Invalid native ZIP");
    for(mz_uint i=0;i<mz_zip_reader_get_num_files(z);++i){
        mz_zip_archive_file_stat stat{};
        if(!mz_zip_reader_file_stat(z,i,&stat))throw runtime_error("Invalid DLL entry");
        string name=stat.m_filename;
        if(!safePart(name)||!name.ends_with(".dll"))continue;
        if(!stat.m_uncomp_size||stat.m_uncomp_size>64*1024*1024)throw runtime_error("Invalid DLL size");
        std::vector<char> dll(stat.m_uncomp_size);
        if(!mz_zip_reader_extract_to_mem(z,i,dll.data(),dll.size(),0))throw runtime_error("Cannot extract "+name);
        auto dest=packs::child(dir,name);
        auto tmp=packs::child(dir,name+".part");
        std::ofstream out(tmp,std::ios::binary);
        out.write(dll.data(),dll.size());
        out.close();
        if(!out)throw runtime_error("Cannot write "+name);
        fs::rename(tmp,dest);
    }
}
fs::path legacyAssets(const fs::path& assets,const fs::path& game,const string& index,const J& objects){
    auto target=assets/"virtual"/index;
    bool virt=objects.value("virtual",false),resources=objects.value("map_to_resources",false);
    if(!virt&&!resources)return assets;
    for(const auto& [name,item]:objects.at("objects").items()){
        string sha=item.at("hash");
        if(!sha1Text(sha))throw runtime_error("Invalid asset hash");
        for(auto dir:{target,game/"resources"}){
            if(dir==target?!virt:!resources)continue;
            packs::plain(dir);
            std::istringstream parts(name);
            string part;
            while(std::getline(parts,part,'/'))dir=packs::child(dir,part);
            if(fs::exists(dir))continue;
            fs::create_directories(dir.parent_path());
            fs::copy_file(assets/"objects"/sha.substr(0,2)/sha,dir,fs::copy_options::skip_existing);
        }
    }
    return virt?target:game/"resources";
}
