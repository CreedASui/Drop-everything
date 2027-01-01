#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include "GipInput.h"
#include <windows.h>
#include <winrt/Windows.Foundation.h>
#include <winrt/Windows.System.h>
#include <winrt/Windows.Gaming.Input.h>
#include <winrt/Windows.Gaming.Input.Custom.h>
#include <atomic>
#include <mutex>
#include <thread>

using gip_detail::Queue;

void Queue::enable(bool value) noexcept {
    if (active==value) return;
    count=start=0;
    previous={};
    owner=nullptr;
    active=value;
}

void Queue::lost(const void* sender) noexcept {
    if (!active || !owner || owner!=sender) return;
    owner=nullptr;
    previous={};
    start=0;
    count=1;
    entries[0]={};
}

void Queue::report(const void* sender, uint8_t id, std::span<const uint8_t> bytes, uint64_t now) noexcept {
    if (!active || !sender || id!=0x20 || (owner && owner!=sender)) return;
    auto state=riffmaster::Decode(id,bytes);
    if (!state || *state==previous) return;
    // An idle receiver must not win over a working reader, even with tilt noise.
    if (!owner && !riffmaster::Pressed(*state)) return;
    if (count==entries.size()) {
        // After a long stall, release and resync on the next fresh press.
        lost(owner);
        return;
    }
    owner=sender;
    previous=*state;
    entries[(start+count++)%entries.size()]={*state,now};
}

std::optional<Queue::State> Queue::take(uint64_t now) noexcept {
    if (!active || !count) return {};
    const auto event=entries[start];
    start=(start+1)%entries.size();
    --count;
    if (event.state.connected && now>event.when && now-event.when>125) {
        // Don't play old strums when the renderer resumes. Release any
        // state already delivered, then keep only fresh events.
        while (count && now>entries[start].when && now-entries[start].when>125) {
            start=(start+1)%entries.size();
            --count;
        }
        if (!count) { owner=nullptr; previous={}; }
        return State{};
    }
    return event.state;
}

namespace {
namespace input=winrt::Windows::Gaming::Input;
namespace custom=input::Custom;
namespace foundation=winrt::Windows::Foundation;
namespace system_api=winrt::Windows::System;

struct Feed {
    std::mutex mutex;
    Queue queue;
    std::wstring_view phase=L"starting";
    void note(std::wstring_view word) noexcept {
        std::lock_guard guard(mutex);
        phase=word;
    }
};

// The custom component is only ever constructed by this process's
// hardware-specific factory. Windows passes message ID and sequence
// separately from the input payload. Never send messages to the guitar.
struct Guitar : winrt::implements<Guitar,custom::IGipGameControllerInputSink,
                                       custom::IGameControllerInputSink,input::IGameController> {
    std::weak_ptr<Feed> feed;
    explicit Guitar(std::weak_ptr<Feed> value) : feed(value) {}
    ~Guitar() { OnInputSuspended(0); }
    void OnInputResumed(uint64_t) noexcept {}
    void OnInputSuspended(uint64_t) noexcept {
        if (auto f=feed.lock()) {
            std::lock_guard guard(f->mutex);
            f->queue.lost(this);
        }
    }
    void OnKeyReceived(uint64_t,uint8_t,bool) noexcept {}
    void OnMessageReceived(uint64_t,custom::GipMessageClass,uint8_t id,uint8_t,
                           winrt::array_view<uint8_t const> data) noexcept {
        if (id!=0x20) return;
        if (auto f=feed.lock()) {
            std::lock_guard guard(f->mutex);
            if (!f->queue.active) return;
            f->phase=L"messages";
            f->queue.report(this,id,{data.data(),data.size()},GetTickCount64());
        }
    }
    // IGameController is only used as a lifecycle handle for this factory.
    // The game does not subscribe to headset or Windows user events.
    input::Headset Headset() const noexcept { return nullptr; }
    system_api::User User() const noexcept { return nullptr; }
    bool IsWireless() const noexcept { return true; }
    using AudioHandler=foundation::TypedEventHandler<input::IGameController,input::Headset>;
    using UserHandler=foundation::TypedEventHandler<input::IGameController,system_api::UserChangedEventArgs>;
    winrt::event_token HeadsetConnected(AudioHandler const&) noexcept { return {}; }
    winrt::event_token HeadsetDisconnected(AudioHandler const&) noexcept { return {}; }
    winrt::event_token UserChanged(UserHandler const&) noexcept { return {}; }
    void HeadsetConnected(winrt::event_token const&) noexcept {}
    void HeadsetDisconnected(winrt::event_token const&) noexcept {}
    void UserChanged(winrt::event_token const&) noexcept {}
};

struct Factory : winrt::implements<Factory,custom::ICustomGameControllerFactory> {
    std::weak_ptr<Feed> feed;
    explicit Factory(std::weak_ptr<Feed> value) : feed(value) {}
    foundation::IInspectable CreateGameController(const custom::IGameControllerProvider& provider) {
        auto target=feed.lock();
        if (!target || !provider || !riffmaster::Matches(provider.HardwareVendorId(),
            provider.HardwareProductId()) || !provider.try_as<custom::IGipGameControllerProvider>())
            return nullptr;
        target->note(L"receiver");
        return winrt::make<Guitar>(feed);
    }
    void OnGameControllerAdded(input::IGameController const&) noexcept {}
    void OnGameControllerRemoved(input::IGameController const& controller) {
        if (controller) {
            if (auto sink=controller.try_as<custom::IGipGameControllerInputSink>())
                sink.OnInputSuspended(0);
        }
    }
};
}

struct GipInput::Worker {
    std::shared_ptr<Feed> feed=std::make_shared<Feed>();
    std::atomic<bool> done{false};
    std::thread thread{[this] {
        try { winrt::init_apartment(winrt::apartment_type::multi_threaded); }
        catch (...) { feed->note(L"unavailable"); return; }
        try {
            auto factory=winrt::make<Factory>(feed);
            custom::GameControllerFactoryManager::RegisterCustomFactoryForHardwareId(factory,0x0e6f,0x0248);
            {
                std::lock_guard guard(feed->mutex);
                if (feed->phase==L"starting") feed->phase=L"listening";
            }
            done.wait(false);
        } catch (winrt::hresult_access_denied const&) { feed->note(L"denied"); }
          catch (...) { feed->note(L"unavailable"); }
        winrt::uninit_apartment();
    }};
    ~Worker() {
        done.store(true);
        done.notify_one();
        thread.join();
    }
};

GipInput::GipInput() noexcept = default;
GipInput::~GipInput() { setActive(false); }

void GipInput::setActive(bool enabled) noexcept {
    if (!worker && enabled && !failed) {
        try { worker=std::make_unique<Worker>(); }
        catch (...) { failed=true; }
    }
    if (!worker) return;
    auto& f=*worker->feed;
    std::lock_guard guard(f.mutex);
    f.queue.enable(enabled);
}

std::optional<riffmaster::State> GipInput::next() noexcept {
    if (!worker) return {};
    auto& f=*worker->feed;
    std::lock_guard guard(f.mutex);
    return f.queue.take(GetTickCount64());
}

std::wstring_view GipInput::status() const noexcept {
    if (!worker) return failed?L"unavailable":L"inactive";
    auto& f=*worker->feed;
    std::lock_guard guard(f.mutex);
    if (!f.queue.active) return L"inactive";
    return f.queue.owner?L"active":f.phase;
}
