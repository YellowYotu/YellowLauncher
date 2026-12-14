#include "src/account.h"
#include "src/update.h"
#include <windows.h>
#include <shlwapi.h>
#include <WebView2.h>
#include <thread>
#include <atomic>
#include <memory>
#include <json.hpp>
#include "src/game.h"

static HWND window;
static ICoreWebView2Controller* controller;
static ICoreWebView2* web;
static std::atomic_bool busy;
constexpr UINT reply=WM_APP+1;

void failure(){
    MessageBoxW(window,L"Не удалось открыть интерфейс. Проверьте WebView2 Runtime и папку ui.",L"YellowLauncher",MB_ICONERROR);
    DestroyWindow(window);
}

template<class I, class A, class B>
struct Callback final:I{
    using Fn=void(*)(A,B);
    Fn fn;
    explicit Callback(Fn f):fn(f){}
    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID id,void** out) override {
        *out=nullptr;
        if(id!=IID_IUnknown && id!=iid()) return E_NOINTERFACE;
        *out=static_cast<I*>(this);
        AddRef();
        return S_OK;
    }
    static const GUID& iid();
    // All three handlers have static lifetime.
    ULONG STDMETHODCALLTYPE AddRef() override{return 2;}
    ULONG STDMETHODCALLTYPE Release() override{return 1;}
    HRESULT STDMETHODCALLTYPE Invoke(A a,B b) override{fn(a,b);return S_OK;}
};
using Environment=Callback<ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler,HRESULT,ICoreWebView2Environment*>;
using Controller=Callback<ICoreWebView2CreateCoreWebView2ControllerCompletedHandler,HRESULT,ICoreWebView2Controller*>;
using Message=Callback<ICoreWebView2WebMessageReceivedEventHandler,ICoreWebView2*,ICoreWebView2WebMessageReceivedEventArgs*>;
template<> const GUID& Environment::iid(){static GUID g; CLSIDFromString(L"{4E8A3389-C9D8-4BD2-B6B5-124FEE6CC14D}",&g);return g;}
template<> const GUID& Controller::iid(){static GUID g; CLSIDFromString(L"{6C4819F3-C9B7-4260-8127-C9F5BDE7F68C}",&g);return g;}
template<> const GUID& Message::iid(){static GUID g; CLSIDFromString(L"{57213F19-00E6-49FA-8E07-898EA01ECBD2}",&g);return g;}

wstring page;
Message messages([](ICoreWebView2*,ICoreWebView2WebMessageReceivedEventArgs* args){
    LPWSTR source=nullptr,raw=nullptr;
    args->get_Source(&source);
    bool local=source && page==source;
    CoTaskMemFree(source);
    if(!local || FAILED(args->TryGetWebMessageAsString(&raw))) return;
    auto request=utf(raw);
    CoTaskMemFree(raw);
    if(request=="auth:cancel"){account::cancel();return;}
    if(request=="auth:browser"){
        ShellExecuteW(nullptr,L"open",L"https://www.microsoft.com/link",nullptr,nullptr,SW_SHOWNORMAL);
        return;
    }
    if(request=="link:repo"||request=="link:issues"){
        ShellExecuteW(nullptr,L"open",request=="link:repo"?L"https://github.com/YellowYotu/YellowLauncher/releases":L"https://github.com/YellowYotu/YellowLauncher/issues/new",nullptr,nullptr,SW_SHOWNORMAL);
        return;
    }
    if(request.starts_with("update:")){
        std::thread([action=request.substr(7)]{
            updates::command(action,[](string result){
                auto data=new wstring(wide(result));
                if(!PostMessageW(window,reply,0,reinterpret_cast<LPARAM>(data)))delete data;
            });
            if(updates::restart()&&!busy)PostMessageW(window,WM_CLOSE,0,0);
        }).detach();
        return;
    }
    const bool art=request=="wallpaper";
    static std::atomic_bool fetching{};
    if((art?fetching:busy).exchange(true))return;
    std::thread([request,art]{
        string finalReply;
        auto deliver=[](const string& result){
            auto data=new wstring(wide(result));
            if(!PostMessageW(window,reply,0,reinterpret_cast<LPARAM>(data))){
                delete data;
            }
        };
        handle(request,[&](string result){
            const auto message=nlohmann::json::parse(result,nullptr,false);
            if(!message.is_discarded()&&(message.value("done",false)||
                (message.contains("account")&&message.value("account",string{})!="code"))){
                finalReply=std::move(result);
            }else{
                deliver(result);
            }
        });
        (art?fetching:busy)=false;
        if(!finalReply.empty()){
            deliver(finalReply);
        }
        if(!art&&updates::restart())PostMessageW(window,WM_CLOSE,0,0);
    }).detach();
});
void resize(){
    RECT bounds;
    GetClientRect(window,&bounds);
    if(controller)controller->put_Bounds(bounds);
}
Controller ready([](HRESULT hr,ICoreWebView2Controller* c){
    if(FAILED(hr)||!c)return failure();
    controller=c;
    c->AddRef();
    resize();
    c->get_CoreWebView2(&web);
    ICoreWebView2Settings* settings=nullptr;
    if(SUCCEEDED(web->get_Settings(&settings))){
        settings->put_AreDefaultContextMenusEnabled(FALSE);
        settings->put_AreDevToolsEnabled(FALSE);
        settings->put_IsStatusBarEnabled(FALSE);
        settings->Release();
    }
    EventRegistrationToken token{};
    web->add_WebMessageReceived(&messages,&token);
    if(FAILED(web->Navigate(page.c_str())))failure();
});
Environment created([](HRESULT hr,ICoreWebView2Environment* env){
    if(FAILED(hr)||!env||FAILED(env->CreateCoreWebView2Controller(window,&ready)))failure();
});
LRESULT CALLBACK proc(HWND h,UINT m,WPARAM w,LPARAM l){
    if(m==WM_SIZE)resize();
    if(m==reply){
        std::unique_ptr<wstring> data(reinterpret_cast<wstring*>(l));
        if(web)web->PostWebMessageAsJson(data->c_str());
        return 0;
    }
    if(m==WM_DESTROY){
        if(controller)controller->Close();
        PostQuitMessage(0);
        return 0;
    }
    return DefWindowProcW(h,m,w,l);
}
int WINAPI wWinMain(HINSTANCE instance,HINSTANCE,LPWSTR args,int){
    if(updates::worker(args))return 0;
    SetProcessDPIAware();
    CoInitializeEx(nullptr,COINIT_APARTMENTTHREADED);
    WNDCLASSEXW wc{}; wc.cbSize=sizeof(wc);
    wc.hInstance=instance;
    wc.lpfnWndProc=proc;
    wc.lpszClassName=L"YellowLauncher";
    wc.hCursor=LoadCursor(nullptr,IDC_ARROW);
    wc.hIcon=LoadIconW(instance,MAKEINTRESOURCEW(1));
    wc.hIconSm=(HICON)LoadImageW(instance,MAKEINTRESOURCEW(1),IMAGE_ICON,GetSystemMetrics(SM_CXSMICON),GetSystemMetrics(SM_CYSMICON),LR_SHARED);
    RegisterClassExW(&wc);
    window=CreateWindowW(wc.lpszClassName,wc.lpszClassName,WS_OVERLAPPEDWINDOW|WS_VISIBLE,
      CW_USEDEFAULT,CW_USEDEFAULT,1000,660,nullptr,nullptr,instance,nullptr);
    wchar_t exe[MAX_PATH],url[4096];
    DWORD size=4096;
    GetModuleFileNameW(nullptr,exe,MAX_PATH);
    auto dir=fs::path(exe).parent_path();
    auto html=dir/"ui/index.html";
    auto dll=LoadLibraryW((dir/"WebView2Loader.dll").c_str());
    auto create=reinterpret_cast<decltype(&CreateCoreWebView2EnvironmentWithOptions)>(
        GetProcAddress(dll,"CreateCoreWebView2EnvironmentWithOptions"));
    if(!create||!fs::exists(html)||FAILED(UrlCreateFromPathW(html.c_str(),url,&size,0)))failure();
    else{
        page=url;
        if(FAILED(create(nullptr,(home()/"webview").c_str(),nullptr,&created)))failure();
    }
    MSG msg;
    while(GetMessageW(&msg,nullptr,0,0)>0){TranslateMessage(&msg);DispatchMessageW(&msg);}
    if(web)web->Release();
    if(controller)controller->Release();
    CoUninitialize();
    updates::finish();
    return 0;
}
