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
#include "GamePack.h"
#include "XInputGuitar.h"
#include "WinGuitar.h"
#include <memory>
#include <string>
#include <string_view>
#include "GuitarInput.h"
#include "KeyboardFocus.h"

using Microsoft::WRL::Callback;
using Microsoft::WRL::ComPtr;
namespace fs = std::filesystem;

namespace {
constexpr auto origin = L"https://drop-everything.example/";
constexpr std::wstring_view localOrigin = origin;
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
    XInputGuitar xi;
    riffmaster::InputRoute fallback;
    bool usingXi=false;
    WinGuitar wg;
    bool watchXbox=false, tryingWg=false, usingWg=false, showDiagnostics=false;
    ULONGLONG nextDiagnostic=0;
    std::wstring xboxState = disconnected;
    std::vector<devices::Controller> gameList, hidList;
    std::future<std::vector<devices::Controller>> hidScan;
    ULONGLONG scanAt = 0;
    bool listDirty = true, replayList = true;
    std::wstring lastDevices;
    GamePack pack;
    std::wstring gameURL;
    std::wstring lastState = disconnected;
    bool full{false}, ready{false}, active{false}, test{false}, leaving{false};
    bool started{false}, refresh{false}, deviceSeen{false}, monitorMode{false};
    bool testingExit{false};
    KeyboardFocus keyboard;
    bool keyboardPending=false, reportKeyboard=false;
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
                if (hidList!=result) {
                    hidList=std::move(result);
                    listDirty=true;
                    bool receiver=false;
                    for (const auto& d:hidList)
                        receiver |= riffmaster::Matches(d.vid,d.pid);
                    guitar.SetReceiverPresent(receiver);
                }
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
        watchXbox=false;
        for (const auto& d:merged) watchXbox |= riffmaster::Matches(d.vid,d.pid);
        if (usingWg) merged.push_back({L"RIFFMASTER buttons",0x0e6f,0x0248,L"wgi"});
        if (usingXi) merged.push_back({L"XInput guitar",0,0,L"xinput"});
        auto json=devices::snapshot(std::move(merged),started || guitar.Connected());
        if (replayList || json!=lastDevices) { send(json); lastDevices=std::move(json); }
        replayList=listDirty=false;
    }

    void leaveXInput() {
        if (!usingXi) return;
        usingXi=false;
        listDirty=true;
        xi.reset();
        if (auto packet=fallback.disconnect()) input(*packet);
    }

    void leaveWgi() {
        if (!tryingWg) return;
        wg.reset();
        tryingWg=false;
        if (!usingWg) return;
        usingWg=false;
        listDirty=true;
        if (auto packet=fallback.disconnect()) input(*packet);
    }

    void fallbackInput() {
        if (!active || ps.connected() || xboxState!=disconnected) return;
        using riffmaster::Source;
        if (!usingWg) {
            if (auto packet=fallback.offer(Source::XInput,xi.poll())) input(*packet);
            const bool live=fallback.source()==Source::XInput;
            if (live!=usingXi) { usingXi=live; listDirty=true; }
            if (live) leaveWgi();
        }
        if (usingXi) return;
        if (!watchXbox) { leaveWgi(); return; }
        tryingWg=true;
        if (auto packet=fallback.offer(Source::Buttons,wg.poll(window))) input(*packet);
        const bool live=fallback.source()==Source::Buttons;
        if (live!=usingWg) { usingWg=live; listDirty=true; }
    }

    bool inFront() const {
        const HWND foreground=GetForegroundWindow();
        return foreground && !IsIconic(window) &&
               (foreground==window || GetAncestor(foreground,GA_ROOT)==window);
    }

    // WebView2 focus callbacks are synchronous. Change focus only after the
    // callback returns, and verify the foreground again before moving it.
    void queueKeyboard(bool report=true) {
        if (test || leaving) return;
        reportKeyboard |= report;
        if (!keyboardPending) keyboardPending=!!PostMessageW(window,WM_APP+2,0,0);
    }

    void syncKeyboard() {
        keyboardPending=false;
        if (test || leaving || !ready || !controller) return;
        const bool foreground=active && inFront();
        // Notify the page before moving focus so its blur handler can tell
        // a deliberate handoff from an Alt+Tab out of the game.
        if (reportKeyboard) {
            reportKeyboard=false;
            send(keyboard.status(foreground));
        }
        if (!foreground) return;
        if (keyboard.hold()) {
            if (GetFocus()!=window) SetFocus(window);
        } else {
            controller->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);
        }
    }

    bool gameKey(UINT msg, WPARAM vk, LPARAM lp) {
        if (!ready || test || leaving || !active || GetFocus()!=window || !inFront()) return false;
        if (vk==VK_F11) {
            if (msg==WM_KEYDOWN && !(lp&(1LL<<30))) PostMessageW(window,WM_APP+1,0,0);
            return true;
        }
        // Do not turn OS shortcuts into game actions. WM_SYSKEY* (notably
        // Alt+F4) always follows the standard Win32 path. Keep key releases.
        if (msg==WM_KEYDOWN && ((GetKeyState(VK_CONTROL)|GetKeyState(VK_LWIN)|
            GetKeyState(VK_RWIN)|GetKeyState(VK_MENU))&0x8000)) return false;
        const auto packet=keyboard.key(msg,vk,lp,true,true);
        if (packet.empty()) return false;
        send(packet);
        return true;
    }

    void refreshFocus() {
        const bool focused=inFront();
        if (active!=focused) {
            active=focused;
            refresh=true;
            queueKeyboard();
        }
        if (!active) { leaveWgi(); leaveXInput(); }
    }

    void playStation(UINT msg, WPARAM wp, LPARAM lp) {
        ps.message(msg,wp,lp);
        if (xboxState!=disconnected) return;
        if (ps.connected()) { leaveWgi(); leaveXInput(); }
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
            self->queueKeyboard();
            return 0;
        case WM_KEYDOWN: case WM_KEYUP:
            if (self->gameKey(msg,wp,lp)) return 0;
            break;
        case WM_KILLFOCUS:
            if (self->keyboard.hold() && self->active) self->queueKeyboard(false);
            break;
        case WM_APP+1: self->toggleScreen(); return 0;
        case WM_APP+2: self->syncKeyboard(); return 0;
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
          let sawDevices=false,sawStats=false;
          const listener = e => {
            const g=e.data;
            if (g?.type==="guitar-diagnostics") {
              sawStats=g.main?.reads>=0 && g.main.samples>=0 && g.main.changes>=0 &&
                       typeof g.main.hr==="string" && g.focused===false;
              e.stopImmediatePropagation();
              return;
            }
            if (g?.type==="devices") {
              sawDevices=g.list?.[0]?.name==='Probe "G"' && g.list[0].vid==="0E6F" &&
                         g.list[0].pid==="0248" && g.list[0].raw && g.list[1]?.how==="hid";
              e.stopImmediatePropagation();
              return;
            }
            if (!sawStats || !sawDevices || g?.type!=="guitar" || g.frets!==21 || g.strum!==-1 || g.whammy!==0.5) return;
            chrome.webview.removeEventListener("message",listener,true);
            e.stopImmediatePropagation();
            // The embedded bootstrap is asynchronous. Verify game, song and
            // on-demand Windows diagnostics before acknowledging startup.
            function loaded() {
              const monitor=location.pathname==="/guitar.html";
              if (monitor ? !!document.getElementById("keys") : window.game &&
                  window.DROP && document.getElementById("view")?.classList.contains("on") &&
                  window.dropPcReady===true) {
                // No pointer event or keypress. A guitar-only player must
                // be able to start audio. No sound is connected to output.
                const audio = new AudioContext();
                audio.resume().then(() => {
                  if (audio.state==="running") {
                    if (monitor) chrome.webview.postMessage("bridge-ok");
                    else {
                      // Deliver a neutral menu-safe fret through the real
                      // page listener rather than only the bridge probe.
                      const verify=e=>{
                        if (e.data?.type!=="guitar" || e.data.frets!==4) return;
                        setTimeout(()=>{
                          if (window.game?.controls?.host?.frets!==4 ||
                              !window.game.controls.host.connected || !window.dropPcReady) return;
                          chrome.webview.postMessage("bridge-ok");
                          chrome.webview.postMessage({type:"quit"});
                        },10);
                      };
                      chrome.webview.addEventListener("message", verify);
                      chrome.webview.postMessage("test-fret");
                    }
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
                    send(guitar.Diagnostics(false,false));
                    send(devices::snapshot({{L"Probe \"G\"",0x0e6f,0x0248,L"gameinput",true},
                                            {L"Probe H",0x0e6f,0x0249,L"hid"}},started));
                    send(LR"({"type":"guitar","connected":true,"frets":21,"strum":-1,"tilt":0,"whammy":0.5,"start":false,"select":false,"left":false,"right":false,"age":0})");
                }
                return S_OK;
            }).Get());
        if (FAILED(hr)) fail(L"Cannot start bridge check.",hr);
    }

    // Only expose exact keys in this executable. Never serve the Downloads folder.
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
            script = route==L"game.js" || route.starts_with(L"songs/");
            if (uri==gameURL || script) {
                auto data=pack.read(script ? route : std::wstring_view(L"boot"));
                if (!data.empty()) bytes.Attach(SHCreateMemStream(data.data(),static_cast<UINT>(data.size())));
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
                    keyboard={monitorMode,false};
                    showDiagnostics=false;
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
            check(ctl->add_GotFocus(Callback<ICoreWebView2FocusChangedEventHandler>(
                [this](ICoreWebView2Controller*, IUnknown*) {
                    if (keyboard.hold()) queueKeyboard(false);
                    return S_OK;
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
                    if (FAILED(args->get_Source(&src)) || take(src)!=gameURL ||
                        FAILED(args->get_WebMessageAsJson(&msg))) return S_OK;
                    const auto request=take(msg);
                    // Startup messages may precede NavigationCompleted. Only a
                    // focus preference from the game's top-level page is latched.
                    if (!test && !monitorMode && keyboard.request(request)) {
                        queueKeyboard();
                        nextDiagnostic=0;
                        return S_OK;
                    }
                    if (!ready) return S_OK;
                    if (test && !monitorMode && request==LR"("test-fret")") {
                        // A v4 unnumbered Xbox report with the yellow fret down.
                        const std::array<uint8_t,28> sample{0x80,0,0,0,0,4};
                        riffmaster::Changes simulated;
                        if (auto state=riffmaster::Decode(0,sample))
                            if (auto simulatedPacket=simulated.Update(*state)) send(*simulatedPacket);
                    } else if (test && request==LR"("bridge-ok")") {
                        exitCode = !started ? 4 : (deviceSeen? 0:3);
                        if (monitorMode) PostQuitMessage(exitCode);
                        else testingExit=true; // The game test must now close via the real Exit message.
                    } else if (!leaving && !monitorMode && (test?testingExit:active) &&
                               request==LR"({"type":"quit"})" && trusted()) {
                        PostMessageW(window,WM_CLOSE,0,0);
                    } else if (!test && active && request==LR"({"type":"fullscreen"})")
                        PostMessageW(window,WM_APP+1,0,0);
                    else if (!test && request==LR"({"type":"guitar-ready"})") {
                        refresh=replayList=true;
                        send(keyboard.status(active && inFront()));
                    }
                    else if (!test && request==LR"({"type":"guitar-check-on"})") {
                        showDiagnostics=true;
                        nextDiagnostic=0;
                        scanAt=0;
                    } else if (!test && request==LR"({"type":"guitar-check-off"})") showDiagnostics=false;
                    return S_OK;
                }).Get(),&tok));
            check(page->add_NavigationCompleted(Callback<ICoreWebView2NavigationCompletedEventHandler>(
                [this](ICoreWebView2*, ICoreWebView2NavigationCompletedEventArgs* args) {
                    BOOL success=FALSE; args->get_IsSuccess(&success);
                    if (!success || !trusted()) { fail(L"Could not start Drop Everything.");return S_OK; }
                    ready=true;refresh=replayList=true;
                    if (test) selfTest();
                    else queueKeyboard();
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
        monitorMode=checkGuitar;
        if (!monitorMode && !pack.open(file)) {
            fail(L"This copy is incomplete. Download the full DropEverything.exe again.",HRESULT_FROM_WIN32(ERROR_BAD_FORMAT));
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
            if (!test) refreshFocus();
            guitar.SetGameFocused(!test && active);
            guitar.Poll([this](const std::wstring& msg) {
                if (msg==disconnected && xboxState==disconnected) return;
                if (msg!=disconnected) { leaveWgi(); leaveXInput(); }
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
            },usingWg || usingXi);
            if (!test) {
                fallbackInput();
                pollDevices();
                if (showDiagnostics && ready && GetTickCount64()>=nextDiagnostic) {
                    send(guitar.Diagnostics(active,usingWg,wg.status(),usingXi,GetFocus()==window));
                    nextDiagnostic=GetTickCount64()+300;
                }
            }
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
