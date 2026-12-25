#include "account.h"
#include <windows.h>
#include <wincred.h>
#include <winhttp.h>
#include <json.hpp>
#include <atomic>
#include <thread>
#include <chrono>
#include <regex>
#include <memory>
#include <algorithm>
#include <cctype>
using J=nlohmann::json;
namespace account {
namespace {
std::atomic_bool cancelled{};
Session active;
string skinUrl;
bool slimModel=false;
using Clock=std::chrono::steady_clock;
Clock::time_point expires;
string client(){
    auto env=_wgetenv(L"YELLOW_MS_CLIENT_ID");
    string id=env?utf(env):YELLOW_MS_CLIENT_ID;
    return std::regex_match(id,std::regex("[a-fA-F0-9]{8}(-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}"))?id:"";
}
wstring key(){return L"YellowLauncher:Microsoft:"+wide(client());}
string stored(){
    PCREDENTIALW c=nullptr;
    if(!CredReadW(key().c_str(),CRED_TYPE_GENERIC,0,&c))return {};
    string refresh((char*)c->CredentialBlob,c->CredentialBlobSize);
    CredFree(c);
    return refresh;
}
void save(string refresh){
    auto name=key();
    CREDENTIALW c{};
    c.Type=CRED_TYPE_GENERIC;c.TargetName=name.data();c.Persist=CRED_PERSIST_LOCAL_MACHINE;
    c.CredentialBlob=(BYTE*)refresh.data();c.CredentialBlobSize=(DWORD)refresh.size();
    if(refresh.empty()||!CredWriteW(&c,0))throw std::runtime_error("storage");
}
string encode(const string& s){
    string out;
    const char* digits="0123456789ABCDEF";
    for(unsigned char b:s){
        if(std::isalnum(b)||b=='-'||b=='_'||b=='.'||b=='~')out+=b;
        else {out+='%';out+=digits[b>>4];out+=digits[b&15];}
    }
    return out;
}
struct Http {HINTERNET h; ~Http(){if(h)WinHttpCloseHandle(h);}};
J call(const wchar_t* host,const wchar_t* path,const string& body={},const string& bearer={},bool form=false,const wstring& extra={}){
    auto check=[](bool ok){if(!ok)throw std::runtime_error("network");};
    Http s{WinHttpOpen(L"YellowLauncher",WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY,nullptr,nullptr,0)};
    check(s.h);WinHttpSetTimeouts(s.h,5000,8000,12000,18000);
    Http c{WinHttpConnect(s.h,host,443,0)};check(c.h);
    Http r{WinHttpOpenRequest(c.h,body.empty()?L"GET":L"POST",path,nullptr,nullptr,nullptr,WINHTTP_FLAG_SECURE)};
    check(r.h);
    DWORD policy=WINHTTP_OPTION_REDIRECT_POLICY_NEVER;
    check(WinHttpSetOption(r.h,WINHTTP_OPTION_REDIRECT_POLICY,&policy,sizeof(policy)));
    wstring headers=L"Accept: application/json\r\n";
    if(!bearer.empty())headers+=L"Authorization: Bearer "+wide(bearer)+L"\r\n";
    else headers+=form?L"Content-Type: application/x-www-form-urlencoded\r\n":L"Content-Type: application/json\r\n";
    headers+=extra;
    check(WinHttpSendRequest(r.h,headers.c_str(),-1L,(void*)body.data(),body.size(),body.size(),0));
    check(WinHttpReceiveResponse(r.h,nullptr));
    DWORD status=0,len=sizeof(status);
    check(WinHttpQueryHeaders(r.h,WINHTTP_QUERY_STATUS_CODE|WINHTTP_QUERY_FLAG_NUMBER,nullptr,&status,&len,nullptr));
    string data;char buf[8192];DWORD n;
    do{check(WinHttpReadData(r.h,buf,sizeof(buf),&n));data.append(buf,n);check(data.size()<1048576);}while(n);
    if(status==404&&!bearer.empty())throw std::runtime_error("noGame");
    if(status==403){
        throw std::runtime_error("HTTP 403: "+utf(host)+utf(path));
    }
    if(status!=200&&!(form&&status==400))throw std::runtime_error("authFailed");
    return J::parse(data);
}
J oauth(const wchar_t* path,const string& params){
    return call(L"login.microsoftonline.com",path,"client_id="+client()+"&"+params,"",true);
}
void exchange(const J& ms){
    if(!ms.contains("access_token"))throw std::runtime_error("authFailed");
    J xbl=call(L"user.auth.xboxlive.com",L"/user/authenticate",J{
        {"Properties",{{"AuthMethod","RPS"},{"SiteName","user.auth.xboxlive.com"},{"RpsTicket","d="+ms.at("access_token").get<string>()}}},
        {"RelyingParty","http://auth.xboxlive.com"},{"TokenType","JWT"}}.dump());
    J xsts=call(L"xsts.auth.xboxlive.com",L"/xsts/authorize",J{
        {"Properties",{{"SandboxId","RETAIL"},{"UserTokens",J::array({xbl.at("Token")})}}},
        {"RelyingParty","rp://api.minecraftservices.com/"},{"TokenType","JWT"}}.dump());
    auto claims=xsts.at("DisplayClaims").at("xui").at(0);
    string identity="XBL3.0 x="+claims.at("uhs").get<string>()+";"+xsts.at("Token").get<string>();
    auto mc=call(L"api.minecraftservices.com",L"/authentication/login_with_xbox",J{{"identityToken",identity}}.dump());
    string token=mc.at("access_token");
    auto rights=call(L"api.minecraftservices.com",L"/entitlements/mcstore","",token);
    const auto& items=rights.at("items");
    const bool ownsJava=std::any_of(items.begin(),items.end(),[](const J& item){
        const string name=item.value("name","");
        return name=="game_minecraft"||name=="product_minecraft";
    });
    if(!ownsJava){
        throw std::runtime_error("noGame");
    }
    auto profile=call(L"api.minecraftservices.com",L"/minecraft/profile","",token);
    Session next{profile.at("name"),profile.at("id"),token,claims.value("xid","0"),client()};
    if(!std::regex_match(next.name,std::regex("[a-zA-Z0-9_]{3,16}"))||!std::regex_match(next.id,std::regex("[a-fA-F0-9]{32}")))
        throw std::runtime_error("authFailed");
    if(cancelled){
        return;
    }
    if(ms.contains("refresh_token")){
        save(ms.at("refresh_token"));
    }
    skinUrl.clear();
    slimModel=false;
    for(const auto& skin:profile.value("skins",J::array())){
        if(skin.value("state","")=="ACTIVE"){
            skinUrl=skin.value("url","");
            slimModel=skin.value("variant","")=="SLIM";
        }
    }
    active=next;
    expires=Clock::now()+std::chrono::seconds(mc.value("expires_in",3600)-120);
}

constexpr auto tokenPath=L"/consumers/oauth2/v2.0/token";
void refresh(){
    auto secret=stored();
    if(secret.empty())throw std::runtime_error("authFailed");
    exchange(oauth(tokenPath,"grant_type=refresh_token&refresh_token="+encode(secret)));
}
void login(Send send){
    auto d=oauth(L"/consumers/oauth2/v2.0/devicecode","scope=XboxLive.signin%20offline_access");
    if(!d.contains("user_code"))throw std::runtime_error("authConfig");
    int delay=std::max(5,d.value("interval",5));
    auto end=Clock::now()+std::chrono::seconds(d.at("expires_in").get<int>());
    send(J{{"account","code"},{"code",d.at("user_code")}}.dump());
    while(Clock::now()<end){
        for(int i=0;i<delay*5&&!cancelled;i++)std::this_thread::sleep_for(std::chrono::milliseconds(200));
        if(cancelled)return;
        auto reply=oauth(tokenPath,"grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Adevice_code&device_code="+encode(d.at("device_code")));
        auto error=reply.value("error","");
        if(error=="authorization_pending")continue;
        if(error=="slow_down"){delay+=5;continue;}
        exchange(reply);return;
    }
    throw std::runtime_error("authFailed");
}
}
void cancel(){cancelled=true;}
Session current(){
    if(active.token.empty()){
        throw std::runtime_error("authRequired");
    }
    if(Clock::now()>=expires){
        try{
            cancelled=false;
            refresh();
        }catch(...){
            active={};
            throw;
        }
    }
    if(active.token.empty()||Clock::now()>=expires){
        active={};
        throw std::runtime_error("authRequired");
    }
    return active;
}
void skin(const string& png,bool slim,const string& player){
    auto session=current();
    if(player!=session.name||png.size()<33||png.size()>65536||
       png.compare(0,8,"\x89PNG\r\n\x1a\n",8)||png.compare(16,7,"\0\0\0\x40\0\0\0",7)||
       (png[23]!=64&&png[23]!=32))throw std::runtime_error("Invalid skin");
    const string boundary="YellowSkinForm7ec9f854";
    if(png.find(boundary)!=string::npos)throw std::runtime_error("Invalid skin");
    string body="--"+boundary+"\r\nContent-Disposition: form-data; name=\"variant\"\r\n\r\n"+
        (slim?"slim":"classic")+"\r\n--"+boundary+
        "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"skin.png\"\r\nContent-Type: image/png\r\n\r\n"+
        png+"\r\n--"+boundary+"--\r\n";
    call(L"api.minecraftservices.com",L"/minecraft/profile/skins",body,session.token,false,
         L"Content-Type: multipart/form-data; boundary="+wide(boundary)+L"\r\n");
}
void command(const string& action,Send send){
    cancelled=false;
    string status="signedOut";
    try{
        if(client().empty())status="authConfig";
        else if(action=="logout"){
            if(!CredDeleteW(key().c_str(),CRED_TYPE_GENERIC,0)&&GetLastError()!=ERROR_NOT_FOUND)
                throw std::runtime_error("storage");
            active={};
        }else if(action=="login"){
            active={};
            login(send);
        }else if(action=="restore"&&!stored().empty()){
            active={};
            refresh();
        }
        if(!active.token.empty())status="online";
    }catch(const std::runtime_error& e){
        active={};
        status=e.what();
        if(status!="network"&&status!="storage"&&status!="noGame"&&status!="authConfig"&&status!="denied"&&!status.starts_with("HTTP 403: ")){
            status="authFailed";
        }
    }catch(...){active={};status="authFailed";}
    send(J{{"account",status},{"name",active.name},{"skin",active.token.empty()?"":skinUrl},{"slim",slimModel}}.dump());
}
}
