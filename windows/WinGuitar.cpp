#define NOMINMAX
#define WIN32_LEAN_AND_MEAN
#include "WinGuitar.h"
#include <windows.h>
#include <winrt/Windows.Foundation.Collections.h>
#include <winrt/Windows.Gaming.Input.h>
#include <array>
#include <condition_variable>
#include <mutex>
#include <thread>

namespace wgi = winrt::Windows::Gaming::Input;
using Key = wgi::GameControllerButtonLabel;
using Hat = wgi::GameControllerSwitchPosition;
using Button = wgi::GamepadButtons;

riffmaster::State WinGuitar::Capture::readGamepad(Button buttons) noexcept {
    // The Gamepad view has named flags even on drivers that omit raw labels.
    constexpr std::array names{Key::XboxA, Key::XboxB, Key::XboxY, Key::XboxX, Key::XboxLeftBumper,
        Key::XboxUp, Key::XboxDown, Key::XboxLeft, Key::XboxRight, Key::XboxMenu, Key::XboxView};
    constexpr std::array flags{Button::A, Button::B, Button::Y, Button::X, Button::LeftShoulder,
        Button::DPadUp, Button::DPadDown, Button::DPadLeft, Button::DPadRight, Button::Menu, Button::View};
    static_assert(names.size()==flags.size());
    std::array<bool,flags.size()> pressed{};
    for (size_t i=0;i<flags.size();++i) pressed[i]=(buttons & flags[i])!=Button::None;
    return read(names,pressed,{});
}

riffmaster::State WinGuitar::Capture::read(std::span<const Key> labels,
    std::span<const bool> buttons, std::span<const Hat> hats) noexcept {
    if (labels.size() != buttons.size()) { active=false; return {}; }
    riffmaster::State state;
    bool up=false, down=false;
    for (size_t i=0;i<labels.size();++i) {
        if (!buttons[i]) continue;
        switch (labels[i]) {
        case Key::XboxA: state.frets |= 1; break;
        case Key::XboxB: state.frets |= 2; break;
        case Key::XboxY: state.frets |= 4; break;
        case Key::XboxX: state.frets |= 8; break;
        case Key::XboxLeftBumper: state.frets |= 16; break;
        case Key::XboxUp: up=true; break;
        case Key::XboxDown: down=true; break;
        case Key::XboxRight: state.right=true; break;
        case Key::XboxLeft: state.left=true; break;
        case Key::XboxMenu: case Key::XboxStart: state.start=true; break;
        case Key::XboxView: case Key::XboxBack: state.select=true; break;
        default: break;
        }
    }
    // Some drivers represent the directional pad as a hat instead of buttons.
    if (hats.size()==1) {
        const auto h=hats.front();
        up |= h==Hat::Up || h==Hat::UpLeft || h==Hat::UpRight;
        down |= h==Hat::Down || h==Hat::DownLeft || h==Hat::DownRight;
        state.left |= h==Hat::Left || h==Hat::UpLeft || h==Hat::DownLeft;
        state.right |= h==Hat::Right || h==Hat::UpRight || h==Hat::DownRight;
    }
    state.strum=int(down)-int(up);
    active |= state.frets || state.strum || state.left || state.right || state.start || state.select;
    state.connected=active;
    return state;
}

namespace {
// Keep all WinRT objects on the worker. Never touch the game window's STA.
struct Reader {
    wgi::RawGameController pad{nullptr};
    wgi::Gamepad gamepad{nullptr};
    WinGuitar::Capture named, labeled;
    bool hasLabels=false;
    std::wstring_view status=L"checking";
    ULONGLONG nextScan{};
    std::array<Key,128> labels{};
    std::array<bool,128> buttons{};
    std::array<Hat,16> hats{};
    std::array<double,64> axes{};
    uint32_t keys{},switches{},sticks{};

    bool prepareLabels(const wgi::RawGameController& d) {
        keys=static_cast<uint32_t>(d.ButtonCount());
        switches=static_cast<uint32_t>(d.SwitchCount());
        sticks=static_cast<uint32_t>(d.AxisCount());
        if (keys<5 || keys>buttons.size() || switches>hats.size() || sticks>axes.size()) return false;
        bool up=false,down=false;
        for (uint32_t i=0;i<keys;++i) {
            labels[i]=d.GetButtonLabel(static_cast<int32_t>(i));
            up |= labels[i]==Key::XboxUp;
            down |= labels[i]==Key::XboxDown;
        }
        // No guessed button indices. A playable collection needs all five frets and a strum.
        if (!(up && down) && switches!=1) return false;
        std::array<bool,128> all;
        all.fill(true);
        return WinGuitar::Capture{}.read(std::span(labels).first(keys),
            std::span(all).first(keys),{}).frets==31;
    }

    riffmaster::State sample() {
        const auto now=GetTickCount64();
        if (!pad && now<nextScan) return {};
        const auto devices=wgi::RawGameController::RawGameControllers();
        if (pad) {
            uint32_t index{};
            if (!devices.IndexOf(pad,index)) { *this=Reader{}; return {}; }
        } else {
            nextScan=now+1000;
            status=L"not found";
            for (const auto& d:devices) {
                if (!riffmaster::Matches(d.HardwareVendorId(),d.HardwareProductId())) continue;
                status=L"unmapped";
                try { gamepad=wgi::Gamepad::FromGameController(d); }
                catch (const winrt::hresult_error&) { gamepad=nullptr; }
                try { hasLabels=prepareLabels(d); }
                catch (const winrt::hresult_error&) { hasLabels=false; }
                if (!gamepad && !hasLabels) continue;
                pad=d;
                break;
            }
            if (!pad) return {};
        }
        // A neutral Gamepad view must not block the labeled view. Once one
        // produces a press, keep it through releases and don't replay its mirror.
        if (gamepad && !labeled.active) {
            try {
                auto state=named.readGamepad(gamepad.GetCurrentReading().Buttons);
                status=named.active ? L"gamepad active" : L"gamepad idle";
                if (named.active || !hasLabels) return state;
            } catch (const winrt::hresult_error&) {
                if (named.active || !hasLabels) throw;
                gamepad=nullptr;
            }
        }
        try {
            pad.GetCurrentReading(winrt::array_view<bool>(buttons.data(),keys),
                                  winrt::array_view<Hat>(hats.data(),switches),
                                  winrt::array_view<double>(axes.data(),sticks));
        } catch (const winrt::hresult_error&) {
            if (labeled.active || !gamepad) throw;
            // The named view just returned a valid idle state. Continue
            // watching it even when this driver's raw view can't be read.
            hasLabels=false;
            return {};
        }
        auto state=labeled.read(std::span(labels).first(keys), std::span(buttons).first(keys),
                                std::span(hats).first(switches));
        status=labeled.active ? L"labels active" : gamepad ? L"both idle" : L"labels idle";
        return state;
    }
};

bool foreground(HWND host) {
    const HWND window=GetForegroundWindow();
    if (!window) return false;
    if (host) return window==host || GetAncestor(window,GA_ROOT)==host;
    DWORD pid=0;
    GetWindowThreadProcessId(window,&pid);
    return pid==GetCurrentProcessId();
}
}

struct WinGuitar::Worker {
    std::mutex mutex;
    std::condition_variable wake;
    bool done=false, request=false, clear=false;
    HWND host{};
    std::wstring_view status=L"checking";
    riffmaster::State state;
    std::thread thread;
    Worker() : thread([this]{ run(); }) {}
    ~Worker() {
        { std::lock_guard guard(mutex); done=true; }
        wake.notify_one();
        thread.join();
    }
    void run() noexcept {
        try { winrt::init_apartment(winrt::apartment_type::multi_threaded); }
        catch (...) { std::lock_guard guard(mutex); status=L"unavailable"; return; }
        {
            Reader reader;
            std::unique_lock guard(mutex);
            while (true) {
                wake.wait(guard,[this]{return request || done || clear;});
                if (done) break;
                const bool reset=clear, read=request;
                const HWND target=host;
                clear=request=false;
                guard.unlock();
                if (reset) reader=Reader{};
                riffmaster::State sample;
                const bool focused=read && foreground(target);
                if (focused) {
                    try { sample=reader.sample(); }
                    catch (...) { reader=Reader{}; reader.status=L"read error"; reader.nextScan=GetTickCount64()+500; }
                }
                guard.lock();
                if (!clear) {
                    state=sample;
                    status=focused ? reader.status : L"inactive";
                }
            }
        }
        winrt::uninit_apartment();
    }
};

WinGuitar::WinGuitar() = default;
WinGuitar::~WinGuitar() = default;

riffmaster::State WinGuitar::poll(HWND host) noexcept {
    if (!foreground(host)) { reset(); return {}; }
    if (!worker) {
        try { worker=std::make_unique<Worker>(); }
        catch (...) { return {}; }
    }
    std::lock_guard guard(worker->mutex);
    worker->host=host;
    worker->request=true;
    worker->wake.notify_one();
    return worker->state;
}

std::wstring_view WinGuitar::status() const noexcept {
    if (!worker) return L"inactive";
    std::lock_guard guard(worker->mutex);
    return worker->status;
}

void WinGuitar::reset() noexcept {
    if (!worker) return;
    std::lock_guard guard(worker->mutex);
    worker->clear=true;
    worker->request=false;
    worker->state={};
    worker->status=L"inactive";
    worker->wake.notify_one();
}
