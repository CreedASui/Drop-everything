// Standalone Win32 host for the self-contained game. No external URL or native
// object is exposed to script. Guitar data flows only into the local game.
#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include <windows.h>
#include <shlobj.h>
#include <shlwapi.h>
#include <wrl.h>
#include <WebView2.h>
#include <WebView2EnvironmentOptions.h>
#include <filesystem>
#include <future>
#include <chrono>
#include "HidControllers.h"
#include "PsGuitar.h"
#include <memory>
#include <string>
#include <string_view>
#include "GuitarInput.h"

using Microsoft::WRL::Callback;
using Microsoft::WRL::ComPtr;
namespace fs = std::filesystem;

namespace {
constexpr auto origin = L"https://drop-everything.example/";
constexpr auto gameFile = L"Drop Everything.html";
constexpr std::wstring_view localOrigin = origin;

// Recognize only filenames produced by the game's folder build. No URLs,
// directory separators, streams, dot components or encoded paths in a name.
bool songScript(std::wstring_view route) {
    if (!route.starts_with(L"songs/") || !route.ends_with(L".js") ||
        route.size() <= 9 || route.size() > 160) return false;
    const auto name = route.substr(6, route.size()-9);
    return name.find_first_not_of(L"abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_") ==
           std::wstring_view::npos;
}

bool regularAsset(const fs::path& file, bool song) {
    if (song) {
        DWORD parent = GetFileAttributesW(file.parent_path().c_str());
        if (parent==INVALID_FILE_ATTRIBUTES || (parent & FILE_ATTRIBUTE_REPARSE_POINT)) return false;
    }
    DWORD attrs=GetFileAttributesW(file.c_str());
    return attrs!=INVALID_FILE_ATTRIBUTES && !(attrs & (FILE_ATTRIBUTE_REPARSE_POINT|FILE_ATTRIBUTE_DIRECTORY));
}
constexpr auto caption = L"Drop Everything";
constexpr auto cls = L"DropEverythingNativeHost";
constexpr auto disconnected =
    LR"({"type":"guitar","connected":false,"frets":0,"strum":0,"tilt":0,"whammy":0,"start":false,"select":false,"left":false,"right":false,"age":0})";

std::wstring take(LPWSTR data) {
    std::wstring result = data ? data : L"";
    CoTaskMemFree(data);
    return result;
}

class Host {
    HWND window{};
    ComPtr<ICoreWebView2Controller> controller;
    ComPtr<ICoreWebView2> page;
    GuitarInput guitar;
    PsGuitar ps;
    riffmaster::Changes psEvents;
    std::wstring xboxState = disconnected;
    std::vector<devices::Controller> gameList, hidList;
    std::future<std::vector<devices::Controller>> hidScan;
    ULONGLONG scanAt = 0;
    bool listDirty = true, replayList = true;
    std::wstring lastDevices;
    fs::path folder;
    std::wstring gameURL;
    std::wstring lastState = disconnected;
    bool full{false}, ready{false}, active{false}, test{false}, leaving{false};
    bool started{false}, refresh{false}, deviceSeen{false}, monitorMode{false};
    bool testingExit{false};
    WINDOWPLACEMENT previous{sizeof(WINDOWPLACEMENT)};
    int exitCode{0};

    void fail(const wchar_t* problem, HRESULT hr = E_FAIL) {
        if (leaving) return;
        leaving = true;
        exitCode = 1;
        wchar_t hex[24]{};
        swprintf_s(hex, L" (0x%08X)", static_cast<unsigned>(hr));
        if (!test) MessageBoxW(window, (std::wstring(problem)+hex).c_str(), caption, MB_ICONERROR);
        PostQuitMessage(1);
    }

    bool trusted() const {
        LPWSTR source = nullptr;
        return page && SUCCEEDED(page->get_Source(&source)) && take(source) == gameURL;
    }

    void send(const std::wstring& msg) {
        if (ready && trusted()) page->PostWebMessageAsJson(msg.c_str());
    }

    void input(const std::wstring& message) {
        if (message==lastState) return;
        lastState=message;
        if (active && !test && !refresh) send(lastState);
    }

    void pollDevices() {
        const auto now=GetTickCount64();
        if (guitar.TakeControllers(gameList)) {
            listDirty=true;
            scanAt=0;
        }
        if (hidScan.valid() && hidScan.wait_for(std::chrono::seconds(0))==std::future_status::ready) {
            try {
                auto result=hidScan.get();
                if (hidList!=result) { hidList=std::move(result); listDirty=true; }
            } catch (...) { /* Preserve the last good snapshot. */ }
        }
        if (!hidScan.valid() && now>=scanAt) {
            scanAt=now+8000;
            try { hidScan=std::async(std::launch::async,devices::enumerateHid); }
            catch (const std::system_error&) { /* GameInput is independent. */ }
        }
        if (!ready || test || (!listDirty && !replayList) || hidScan.valid()) return;
        auto merged=gameList;
        merged.insert(merged.end(),hidList.begin(),hidList.end());
        auto json=devices::snapshot(std::move(merged),started);
        if (replayList || json!=lastDevices) { send(json); lastDevices=std::move(json); }
        replayList=listDirty=false;
    }

    void playStation(UINT msg, WPARAM wp, LPARAM lp) {
        ps.message(msg,wp,lp);
        if (xboxState!=disconnected) return;
        for (const auto& state : ps.changes())
            if (auto packet=psEvents.Update(state)) input(*packet);
    }

    void resize() {
        RECT r{};
        if (controller && GetClientRect(window, &r)) controller->put_Bounds(r);
    }

    void toggleScreen() {
        if (!full) {
            GetWindowPlacement(window, &previous);
            MONITORINFO monitor{sizeof(MONITORINFO)};
            if (!GetMonitorInfoW(MonitorFromWindow(window, MONITOR_DEFAULTTONEAREST), &monitor)) return;
            const RECT r = monitor.rcMonitor;
            full = true;
            SetWindowLongPtrW(window, GWL_STYLE, WS_POPUP | WS_CLIPCHILDREN | (test?0:WS_VISIBLE));
            SetWindowPos(window, HWND_TOP, r.left, r.top, r.right-r.left, r.bottom-r.top,
                         SWP_NOOWNERZORDER | SWP_FRAMECHANGED);
        } else {
            full = false;
            SetWindowLongPtrW(window, GWL_STYLE, WS_OVERLAPPEDWINDOW | WS_CLIPCHILDREN | (test?0:WS_VISIBLE));
            if (test) previous.showCmd = SW_HIDE;
            SetWindowPlacement(window, &previous);
            SetWindowPos(window, nullptr, 0, 0, 0, 0,
                SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOOWNERZORDER | SWP_FRAMECHANGED);
        }
        resize();
    }

    static LRESULT CALLBACK procedure(HWND w, UINT msg, WPARAM wp, LPARAM lp) {
        Host* self = reinterpret_cast<Host*>(GetWindowLongPtrW(w,GWLP_USERDATA));
        if (msg == WM_NCCREATE) {
            self = static_cast<Host*>(reinterpret_cast<CREATESTRUCTW*>(lp)->lpCreateParams);
            self->window = w;
            SetWindowLongPtrW(w, GWLP_USERDATA, reinterpret_cast<LONG_PTR>(self));
        }
        if (self) switch (msg) {
        case WM_SIZE:
            if (self->controller) self->controller->put_IsVisible(wp != SIZE_MINIMIZED && !self->test);
            self->resize();
            return 0;
        case WM_DPICHANGED:
            if (const auto r = reinterpret_cast<RECT*>(lp)) {
                SetWindowPos(w, nullptr, r->left, r->top, r->right-r->left, r->bottom-r->top,
                             SWP_NOZORDER | SWP_NOACTIVATE);
            }
            return 0;
        case WM_DEVICECHANGE:
            self->scanAt=GetTickCount64()+160;
            break;
        case WM_INPUT_DEVICE_CHANGE:
            self->scanAt=GetTickCount64()+160;
            [[fallthrough]];
        case WM_INPUT:
            self->playStation(msg,wp,lp);
            break; // Windows consumes foreground WM_INPUT in DefWindowProc.
        case WM_ACTIVATE:
            self->active = LOWORD(wp) != WA_INACTIVE;
            self->refresh = true;
            self->playStation(msg,wp,lp);
            if (self->active && self->controller)
                self->controller->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);
            return 0;
        case WM_APP+1: self->toggleScreen(); return 0;
        case WM_CLOSE: self->leaving = true; PostQuitMessage(0); return 0;
        case WM_DESTROY: PostQuitMessage(0); return 0;
        }
        return DefWindowProcW(w, msg, wp, lp);
    }

    // Hidden end-to-end test. A fixed frame is sent only in this mode. It is
    // consumed by the diagnostic listener and never reaches gameplay.
    void selfTest() {
        if (!GetClassLongPtrW(window,GCLP_HICON) || !GetClassLongPtrW(window,GCLP_HICONSM)) {
            fail(L"The game icon is missing.");return;
        }
        if (!full) { fail(L"Full screen did not start.");return; }
        toggleScreen();
        if (full || !(GetWindowLongPtrW(window,GWL_STYLE)&WS_CAPTION)) {
            fail(L"Window mode did not restore.");return;
        }
        toggleScreen();
        MONITORINFO info{sizeof(MONITORINFO)};
        RECT bounds{};
        if (!full || !GetMonitorInfoW(MonitorFromWindow(window,MONITOR_DEFAULTTONEAREST),&info) ||
            !GetWindowRect(window,&bounds) || !EqualRect(&info.rcMonitor,&bounds)) {
            fail(L"Full screen did not cover the monitor.");return;
        }
        const wchar_t* install = LR"JS((() => {
          if (!document.body || !document.scripts.length || !window.chrome?.webview) return false;
          let sawDevices=false;
          const listener = e => {
            const g=e.data;
            if (g?.type==="devices") {
              sawDevices=g.list?.[0]?.name==='Probe "G"' && g.list[0].vid==="0E6F" &&
                         g.list[0].pid==="0248" && g.list[0].raw && g.list[1]?.how==="hid";
              e.stopImmediatePropagation();
              return;
            }
            if (!sawDevices || g?.type!=="guitar" || g.frets!==21 || g.strum!==-1 || g.whammy!==0.5) return;
            chrome.webview.removeEventListener("message",listener,true);
            e.stopImmediatePropagation();
            // The folder bootstrap is asynchronous. Check both the game and
            // its unpacked song, so an empty shell cannot pass this test.
            function loaded() {
              const monitor=location.pathname==="/guitar.html";
              if (monitor ? !!document.getElementById("keys") : window.game &&
                  (!window.DROP || document.getElementById("view")?.classList.contains("on"))) {
                // No pointer event or keypress. A guitar-only player must
                // be able to start audio. No sound is connected to output.
                const audio = new AudioContext();
                audio.resume().then(() => {
                  if (audio.state==="running") {
                    chrome.webview.postMessage("bridge-ok");
                    if (!monitor) chrome.webview.postMessage({type:"quit"});
                  }
                  return audio.close();
                });
              } else setTimeout(loaded,80);
            }
            loaded();
          };
          chrome.webview.addEventListener("message",listener,true);
          return true;
        })())JS";
        HRESULT hr = page->ExecuteScript(install,
            Callback<ICoreWebView2ExecuteScriptCompletedHandler>(
            [this](HRESULT status, LPCWSTR result) -> HRESULT {
                if (FAILED(status) || !result || std::wstring_view(result)!=L"true")
                    fail(L"The game did not initialize in WebView2.", status);
                else {
                    send(devices::snapshot({{L"Probe \"G\"",0x0e6f,0x0248,L"gameinput",true},
                                            {L"Probe H",0x0e6f,0x0249,L"hid"}},started));
                    send(LR"({"type":"guitar","connected":true,"frets":21,"strum":-1,"tilt":0,"whammy":0.5,"start":false,"select":false,"left":false,"right":false,"age":0})");
                }
                return S_OK;
            }).Get());
        if (FAILED(hr)) fail(L"Cannot start bridge check.",hr);
    }

    // Only expose game assets. Mapping the entire containing directory
    // would let the page read unrelated files if opened from Downloads.
    HRESULT resource(ICoreWebView2Environment* env, ICoreWebView2WebResourceRequestedEventArgs* args) {
        ComPtr<ICoreWebView2WebResourceRequest> request;
        LPWSTR raw=nullptr;
        if (FAILED(args->get_Request(&request)) || FAILED(request->get_Uri(&raw))) return E_FAIL;
        const auto uri = take(raw);
        ComPtr<IStream> bytes;
        bool script = false;
        if (uri==gameURL && monitorMode) {
            auto r = FindResourceW(nullptr, MAKEINTRESOURCEW(103), RT_RCDATA);
            if (r) bytes.Attach(SHCreateMemStream(static_cast<const BYTE*>(LockResource(LoadResource(nullptr,r))),
                                                  SizeofResource(nullptr,r)));
        } else if (!monitorMode && uri.starts_with(localOrigin)) {
            const auto route = std::wstring_view(uri).substr(localOrigin.size());
            const bool song = songScript(route);
            script = route==L"game.js" || song;
            if (uri==gameURL || script) {
                const auto path = script ? folder/fs::path(route) : folder/gameFile;
                if (regularAsset(path,song))
                    SHCreateStreamOnFileEx(path.c_str(),STGM_READ|STGM_SHARE_DENY_WRITE,
                                       FILE_ATTRIBUTE_NORMAL,FALSE,nullptr,&bytes);
            }
        }
        ComPtr<ICoreWebView2WebResourceResponse> response;
        const auto headers = std::wstring(script?L"Content-Type: text/javascript":L"Content-Type: text/html") +
            L"; charset=utf-8\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff";
        auto hr=env->CreateWebResourceResponse(bytes.Get(),bytes?200:404,bytes?L"OK":L"Not Found",
                                               headers.c_str(),&response);
        return FAILED(hr)?hr:args->put_Response(response.Get());
    }

    HRESULT attach(ICoreWebView2Controller* ctl, ComPtr<ICoreWebView2Environment> env) {
        controller = ctl;
        auto check=[](HRESULT hr) { if (FAILED(hr)) throw hr; };
        try {
            check(ctl->get_CoreWebView2(&page));
            check(ctl->put_IsVisible(!test));
            ComPtr<ICoreWebView2Settings> settings;
            check(page->get_Settings(&settings));
            check(settings->put_AreHostObjectsAllowed(FALSE));
            check(settings->put_IsWebMessageEnabled(TRUE));
            check(settings->put_AreDefaultContextMenusEnabled(FALSE));
            check(settings->put_IsZoomControlEnabled(FALSE));
            check(settings->put_AreDevToolsEnabled(FALSE));
            EventRegistrationToken tok{};
            check(page->AddWebResourceRequestedFilter((std::wstring(origin)+L"*").c_str(),
                COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL));
            check(page->add_WebResourceRequested(Callback<ICoreWebView2WebResourceRequestedEventHandler>(
                [this,env](ICoreWebView2*, ICoreWebView2WebResourceRequestedEventArgs* args) {
                    return resource(env.Get(),args);
                }).Get(),&tok));
            check(page->add_NavigationStarting(Callback<ICoreWebView2NavigationStartingEventHandler>(
                [this](ICoreWebView2*, ICoreWebView2NavigationStartingEventArgs* args) {
                    LPWSTR u=nullptr;
                    if (FAILED(args->get_Uri(&u)) || take(u)!=gameURL) return args->put_Cancel(TRUE);
                    ready=false;
                    return S_OK;
                }).Get(),&tok));
            check(page->add_FrameNavigationStarting(Callback<ICoreWebView2NavigationStartingEventHandler>(
                [](ICoreWebView2*, ICoreWebView2NavigationStartingEventArgs* args) {
                    return args->put_Cancel(TRUE);
                }).Get(),&tok));
            check(page->add_NewWindowRequested(Callback<ICoreWebView2NewWindowRequestedEventHandler>(
                [](ICoreWebView2*, ICoreWebView2NewWindowRequestedEventArgs* args) {
                    return args->put_Handled(TRUE);
                }).Get(),&tok));
            check(page->add_PermissionRequested(Callback<ICoreWebView2PermissionRequestedEventHandler>(
                [](ICoreWebView2*, ICoreWebView2PermissionRequestedEventArgs* args) {
                    return args->put_State(COREWEBVIEW2_PERMISSION_STATE_DENY);
                }).Get(),&tok));
            check(ctl->add_AcceleratorKeyPressed(Callback<ICoreWebView2AcceleratorKeyPressedEventHandler>(
                [this](ICoreWebView2Controller*, ICoreWebView2AcceleratorKeyPressedEventArgs* args) {
                    UINT key{};COREWEBVIEW2_KEY_EVENT_KIND kind{};COREWEBVIEW2_PHYSICAL_KEY_STATUS ks{};
                    args->get_VirtualKey(&key);args->get_KeyEventKind(&kind);args->get_PhysicalKeyStatus(&ks);
                    if (key==VK_F11) {
                        args->put_Handled(TRUE);
                        if (kind==COREWEBVIEW2_KEY_EVENT_KIND_KEY_DOWN && !ks.WasKeyDown)
                            PostMessageW(window,WM_APP+1,0,0);
                    }
                    return S_OK;
                }).Get(),&tok));
            check(page->add_WebMessageReceived(Callback<ICoreWebView2WebMessageReceivedEventHandler>(
                [this](ICoreWebView2*, ICoreWebView2WebMessageReceivedEventArgs* args) {
                    LPWSTR src=nullptr;LPWSTR msg=nullptr;
                    if (!ready || FAILED(args->get_Source(&src)) || take(src)!=gameURL ||
                        FAILED(args->get_WebMessageAsJson(&msg))) return S_OK;
                    const auto request=take(msg);
                    if (test && request==LR"("bridge-ok")") {
                        exitCode = !started ? 4 : (deviceSeen? 0:3);
                        if (monitorMode) PostQuitMessage(exitCode);
                        else testingExit=true; // The game test must now close via the real Exit message.
                    } else if (!leaving && !monitorMode && (test?testingExit:active) &&
                               request==LR"({"type":"quit"})" && trusted()) {
                        PostMessageW(window,WM_CLOSE,0,0);
                    } else if (!test && active && request==LR"({"type":"fullscreen"})")
                        PostMessageW(window,WM_APP+1,0,0);
                    else if (!test && request==LR"({"type":"guitar-ready"})") refresh=replayList=true;
                    return S_OK;
                }).Get(),&tok));
            check(page->add_NavigationCompleted(Callback<ICoreWebView2NavigationCompletedEventHandler>(
                [this](ICoreWebView2*, ICoreWebView2NavigationCompletedEventArgs* args) {
                    BOOL success=FALSE; args->get_IsSuccess(&success);
                    if (!success || !trusted()) { fail(L"Could not load Drop Everything.html.");return S_OK; }
                    ready=true;refresh=replayList=true;
                    if (test) selfTest();
                    else if (active) controller->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);
                    return S_OK;
                }).Get(),&tok));
            resize();
            check(page->Navigate(gameURL.c_str()));
        } catch (HRESULT e) { fail(L"Could not open the game. Check the WebView2 runtime.",e); }
        return S_OK;
    }

public:
    int run(HINSTANCE instance, bool testing, bool checkGuitar) {
        test = testing;
        wchar_t file[32768]{};
        GetModuleFileNameW(nullptr,file,static_cast<DWORD>(std::size(file)));
        folder=fs::path(file).parent_path();
        std::error_code ec;
        monitorMode=checkGuitar || !fs::is_regular_file(folder/gameFile,ec);
        if (test && monitorMode && !checkGuitar) {
            fail(L"Put Drop Everything.html beside DropEverything.exe.",HRESULT_FROM_WIN32(ERROR_FILE_NOT_FOUND));
            return exitCode;
        }
        gameURL=std::wstring(origin)+(monitorMode?L"guitar.html":L"Drop%20Everything.html");
        PWSTR base=nullptr;
        if (FAILED(SHGetKnownFolderPath(FOLDERID_LocalAppData,0,nullptr,&base))) return 1;
        fs::path root=fs::path(take(base))/L"Drop Everything";
        fs::path data=root/(test?L"BridgeCheck":L"WebView2");
        WNDCLASSEXW wc{sizeof(WNDCLASSEXW)};
        wc.lpfnWndProc=procedure;wc.hInstance=instance;wc.lpszClassName=cls;
        wc.hIcon=LoadIconW(instance,MAKEINTRESOURCEW(1));
        wc.hIconSm=static_cast<HICON>(LoadImageW(instance,MAKEINTRESOURCEW(1),IMAGE_ICON,
            GetSystemMetrics(SM_CXSMICON),GetSystemMetrics(SM_CYSMICON),LR_SHARED));
        wc.hbrBackground=static_cast<HBRUSH>(GetStockObject(BLACK_BRUSH));
        wc.hCursor=LoadCursorW(nullptr,IDC_ARROW);
        if (!RegisterClassExW(&wc)) return 1;
        if (!CreateWindowExW(0,cls,caption,WS_OVERLAPPEDWINDOW|WS_CLIPCHILDREN,CW_USEDEFAULT,
                            CW_USEDEFAULT,1280,760,nullptr,nullptr,instance,this)) return 1;
        toggleScreen();
        if (!test) ShowWindow(window,SW_SHOWNORMAL);
        started=guitar.Start(root);
        if (!test) ps.start(window);
        auto options = Microsoft::WRL::Make<CoreWebView2EnvironmentOptions>();
        if (!options || FAILED(options->put_AdditionalBrowserArguments(
            L"--autoplay-policy=no-user-gesture-required --force_high_performance_gpu"))) {
            fail(L"Could not prepare WebView2 for guitar play.");
            DestroyWindow(window);
            return exitCode;
        }
        HRESULT hr=CreateCoreWebView2EnvironmentWithOptions(nullptr,data.c_str(),options.Get(),
            Callback<ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler>(
            [this](HRESULT status,ICoreWebView2Environment* env) {
                if (FAILED(status)||!env) {fail(L"Install Microsoft Edge WebView2 Runtime to play.",status);return S_OK;}
                const auto h=env->CreateCoreWebView2Controller(window,
                    Callback<ICoreWebView2CreateCoreWebView2ControllerCompletedHandler>(
                    [this,environment=ComPtr<ICoreWebView2Environment>(env)](HRESULT status2,ICoreWebView2Controller* ctl) {
                        if (FAILED(status2)||!ctl) {fail(L"Could not create the game window.",status2);return S_OK;}
                        return attach(ctl,environment);
                    }).Get());
                if (FAILED(h)) fail(L"Cannot start WebView2.",h);
                return S_OK;
            }).Get());
        if (FAILED(hr)) fail(L"Microsoft Edge WebView2 Runtime is required.",hr);

        HANDLE tick=CreateWaitableTimerExW(nullptr,nullptr,CREATE_WAITABLE_TIMER_HIGH_RESOLUTION,TIMER_ALL_ACCESS);
        LARGE_INTEGER due{};due.QuadPart=-40000;
        if (tick && !SetWaitableTimer(tick,&due,4,nullptr,nullptr,FALSE)) {CloseHandle(tick);tick=nullptr;}
        const auto since=GetTickCount64();
        bool done=false;
        while (!done) {
            MSG m{};
            while (PeekMessageW(&m,nullptr,0,0,PM_REMOVE)) {
                if (m.message==WM_QUIT) {done=true;break;}
                TranslateMessage(&m);DispatchMessageW(&m);
            }
            if (done) break;
            if (test && GetTickCount64()-since>25000) {exitCode=2;break;}
            const auto result=MsgWaitForMultipleObjectsEx(tick?1:0,tick?&tick:nullptr,
                tick?INFINITE:4,QS_ALLINPUT,MWMO_INPUTAVAILABLE);
            if ((tick && result!=WAIT_OBJECT_0) || (!tick && result!=WAIT_TIMEOUT)) continue;
            guitar.Poll([this](const std::wstring& msg) {
                if (msg==disconnected && xboxState==disconnected) return;
                if (msg!=disconnected && xboxState==disconnected && ps.connected()) {
                    input(disconnected);
                    psEvents.Update({});
                }
                xboxState=msg;
                if (msg!=disconnected || !ps.connected()) input(msg);
                else {
                    input(disconnected);
                    if (auto packet=psEvents.Update(ps.state())) input(*packet);
                }
            });
            if (!test) pollDevices();
            deviceSeen |= guitar.Connected() || ps.connected();
            if (ready && !test && refresh) {
                send(active?lastState:disconnected);
                refresh=false;
            }
        }
        if (tick) CloseHandle(tick);
        if (controller) controller->Close();
        page.Reset();controller.Reset();
        DestroyWindow(window);
        return exitCode;
    }
};
}

int WINAPI wWinMain(HINSTANCE app,HINSTANCE,LPWSTR args,int) {
    SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
    if (FAILED(CoInitializeEx(nullptr,COINIT_APARTMENTTHREADED))) return 1;
    int code;
    const std::wstring_view option(args);
    {Host host; code=host.run(app,option==L"--self-test" || option==L"--test-monitor",
                             option==L"--guitar-check" || option==L"--test-monitor");}
    CoUninitialize();
    return code;
}
