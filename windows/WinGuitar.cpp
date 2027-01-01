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
    WinGuitar::Capture seen;
    ULONGLONG nextScan{};
    std::array<Key,128> labels{};
    std::array<bool,128> buttons{};
    std::array<Hat,16> hats{};
    std::array<double,64> axes{};
    uint32_t keys{},switches{},sticks{};

    riffmaster::State sample() {
        const auto now=GetTickCount64();
        if (!pad && now<nextScan) return {};
        const auto devices=wgi::RawGameController::RawGameControllers();
        if (pad) {
            uint32_t index{};
            if (!devices.IndexOf(pad,index)) { *this=Reader{}; return {}; }
        } else {
            nextScan=now+1000;
            for (const auto& d:devices) {
                if (!riffmaster::Matches(d.HardwareVendorId(),d.HardwareProductId())) continue;
                keys=static_cast<uint32_t>(d.ButtonCount());
                switches=static_cast<uint32_t>(d.SwitchCount());
                sticks=static_cast<uint32_t>(d.AxisCount());
                if (keys<5 || keys>buttons.size() || switches>hats.size() || sticks>axes.size()) continue;
                for (uint32_t i=0;i<keys;++i) labels[i]=d.GetButtonLabel(static_cast<int32_t>(i));
                // Only bind a collection that actually exposes all five fret labels.
                std::array<bool,128> all;
                all.fill(true);
                if (WinGuitar::Capture{}.read(std::span(labels).first(keys),
                        std::span(all).first(keys),{}).frets!=31) continue;
                pad=d;
                break;
            }
            if (!pad) return {};
        }
        pad.GetCurrentReading(winrt::array_view<bool>(buttons.data(),keys),
                              winrt::array_view<Hat>(hats.data(),switches),
                              winrt::array_view<double>(axes.data(),sticks));
        return seen.read(std::span(labels).first(keys), std::span(buttons).first(keys),
                         std::span(hats).first(switches));
    }
};

bool foreground() {
    DWORD pid=0;
    GetWindowThreadProcessId(GetForegroundWindow(),&pid);
    return pid==GetCurrentProcessId();
}
}

struct WinGuitar::Worker {
    std::mutex mutex;
    std::condition_variable wake;
    bool done=false, request=false, clear=false;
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
        catch (...) { return; }
        {
            Reader reader;
            std::unique_lock guard(mutex);
            while (true) {
                wake.wait(guard,[this]{return request || done || clear;});
                if (done) break;
                const bool reset=clear, read=request;
                clear=request=false;
                guard.unlock();
                if (reset) reader=Reader{};
                riffmaster::State sample;
                if (read && foreground()) {
                    try { sample=reader.sample(); }
                    catch (...) { reader=Reader{}; reader.nextScan=GetTickCount64()+500; }
                }
                guard.lock();
                if (!clear) state=sample;
            }
        }
        winrt::uninit_apartment();
    }
};

WinGuitar::WinGuitar() = default;
WinGuitar::~WinGuitar() = default;

riffmaster::State WinGuitar::poll() noexcept {
    if (!foreground()) { reset(); return {}; }
    if (!worker) {
        try { worker=std::make_unique<Worker>(); }
        catch (...) { return {}; }
    }
    std::lock_guard guard(worker->mutex);
    worker->request=true;
    worker->wake.notify_one();
    return worker->state;
}

void WinGuitar::reset() noexcept {
    if (!worker) return;
    std::lock_guard guard(worker->mutex);
    worker->clear=true;
    worker->request=false;
    worker->state={};
    worker->wake.notify_one();
}
