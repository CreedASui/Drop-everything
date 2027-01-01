#include "GuitarInput.h"
#include "GuitarMapping.h"

#include <windows.h>
#include <wrl/client.h>
#include <GameInput.h>

// v0 predates the versioned C++ namespaces. Keep its C declarations local
// and resolve only the Windows system DLL's own GameInputCreate export.
namespace inbox {
#include <v0/GameInput.h>
}
#undef GAMEINPUT_E_DEVICE_DISCONNECTED
#undef GAMEINPUT_E_REFERENCE_READING_TOO_OLD

#include <algorithm>
#include <array>
#include <tuple>
#include <vector>
#include <bit>
#include <cstring>
#include <chrono>
#include <future>
#include <utility>

using namespace GameInput::v4;
using Microsoft::WRL::ComPtr;

namespace {
constexpr auto raw = GameInputKindRawDeviceReport;
const GameInputKind controllerKinds = raw | GameInputKindController | GameInputKindGamepad |
    GameInputKindArcadeStick | GameInputKindFlightStick | GameInputKindRacingWheel;
namespace fs = std::filesystem;

// The v4 display name is a NUL-terminated UTF-8 string. Never expose PnP
// paths, per-device identifiers or serial numbers to the game page.
std::wstring FriendlyName(IGameInputDevice* device) {
    std::array<char,1024> name{};
    const auto size = device->GetDisplayName(static_cast<uint32_t>(name.size()), name.data());
    if (size > 1 && size <= name.size() && name[size - 1] == '\0') {
        std::array<wchar_t,1024> wide{};
        const int length = MultiByteToWideChar(CP_UTF8, MB_ERR_INVALID_CHARS, name.data(), -1,
                                               wide.data(), static_cast<int>(wide.size()));
        if (length > 1) return wide.data();
    }
    if (riffmaster::Matches(device->GetVendorId(), device->GetProductId())) return L"Xbox RIFFMASTER";
    return L"Game controller";
}

// The OS may only have GameInput v0. Use the pinned v4 files in this
// user's game cache, never a DLL in Downloads or the working directory.
// Keep a read lock on each file after verifying every byte of its resource.
class RuntimeFile {
    HANDLE file = INVALID_HANDLE_VALUE;
public:
    ~RuntimeFile() { if (file != INVALID_HANDLE_VALUE) CloseHandle(file); }
    bool prepare(const fs::path& path, WORD id) {
        auto res = FindResourceW(nullptr, MAKEINTRESOURCEW(id), RT_RCDATA);
        if (!res) return false;
        const auto size = SizeofResource(nullptr, res);
        const auto bytes = LockResource(LoadResource(nullptr, res));
        if (!size || !bytes) return false;
        HANDLE write = CreateFileW(path.c_str(), GENERIC_WRITE, 0, nullptr, CREATE_NEW,
                                   FILE_ATTRIBUTE_NORMAL, nullptr);
        if (write != INVALID_HANDLE_VALUE) {
            DWORD written{};
            bool ok = WriteFile(write, bytes, size, &written, nullptr) && written == size;
            CloseHandle(write);
            if (!ok) { DeleteFileW(path.c_str()); return false; }
        }
        file = CreateFileW(path.c_str(), GENERIC_READ, FILE_SHARE_READ, nullptr,
                           OPEN_EXISTING, FILE_FLAG_OPEN_REPARSE_POINT, nullptr);
        BY_HANDLE_FILE_INFORMATION info{};
        if (file == INVALID_HANDLE_VALUE || !GetFileInformationByHandle(file, &info) ||
            (info.dwFileAttributes & FILE_ATTRIBUTE_REPARSE_POINT) ||
            info.nFileSizeHigh || info.nFileSizeLow != size) return false;
        DWORD count{};
        std::vector<BYTE> disk(size);
        return ReadFile(file, disk.data(), size, &count, nullptr) && count == size &&
               std::memcmp(disk.data(), bytes, size) == 0;
    }
};

struct Runtime {
    RuntimeFile dll, proxy;
    HMODULE library{};
    ~Runtime() { if (library) FreeLibrary(library); }
    bool create(const fs::path& data, IGameInput** input) {
        const auto dir = data / L"GameInput-4.1.327-x64";
        const auto path = dir / L"GameInputRedist.dll";
        std::error_code ec;
        fs::create_directories(dir, ec);
        if (ec || !dll.prepare(path, 101) || !proxy.prepare(dir / L"GameInputRawInputProxy.exe", 102))
            return false;
        library = LoadLibraryExW(path.c_str(), nullptr, LOAD_LIBRARY_SEARCH_SYSTEM32 |
                                 LOAD_LIBRARY_SEARCH_DLL_LOAD_DIR);
        if (!library) return false;
        auto initialize = std::bit_cast<decltype(&GameInputInitialize)>(
            GetProcAddress(library, "GameInputInitialize"));
        return initialize && SUCCEEDED(initialize(IID_IGameInput, reinterpret_cast<void**>(input)));
    }
};

// Local F2 diagnostics count poll results separately from state changes.
// Never retain a report buffer or log anything from unrelated devices.
struct Probe {
    HRESULT last=S_FALSE;
    uint32_t id{},kind{},mask{},described{},descriptorId{},descriptorSize{};
    size_t available{},copied{};
    uint64_t reads{},reports{},accepted{},changes{};
    template<class Report>
    std::optional<riffmaster::State> inspect(Report* report, uint32_t number, uint32_t type) {
        ++reports;
        id=number; kind=type;
        available=report->GetRawDataSize();
        auto state=riffmaster::ReadPayload(id,report,&copied);
        if (state) ++accepted;
        return state;
    }
    std::wstring json() const {
        return std::format(
            LR"({{"hr":"{:08X}","id":"{:02X}","kind":{},"size":{},"copied":{},"reads":{},"samples":{},"decoded":{},"changes":{},"mask":"{:X}","described":{},"descriptorId":"{:02X}","descriptorSize":{}}})",
            static_cast<uint32_t>(last),id,kind,available,copied,reads,reports,accepted,
            changes,mask,described,descriptorId,descriptorSize);
    }
};

std::optional<riffmaster::State> ReadState(IGameInputReading* reading, Probe& probe) {
    ++probe.reads;
    ComPtr<IGameInputRawDeviceReport> report;
    if (!reading->GetRawReport(&report) || !report) return std::nullopt;

    GameInputRawDeviceReportInfo info{};
    report->GetReportInfo(&info);
    // GetRawReport on an input reading only returns input data.
    return probe.inspect(report.Get(),info.id,static_cast<uint32_t>(info.kind));
}

// Use the older, OS-provided GIP reader only if the known receiver is
// present but the bundled reader has produced no valid instrument report.
// No driver/service changes and no hooks. Reading starts at the current
// sample, never replaying earlier strums when a fallback takes ownership.
struct SystemReader {
    Probe probe;
    HMODULE library{};
    ComPtr<inbox::IGameInput> api;
    ComPtr<inbox::IGameInputDevice> device;
    ComPtr<inbox::IGameInputReading> cursor;
    ~SystemReader() {
        cursor.Reset();
        device.Reset();
        api.Reset();
        if (library) FreeLibrary(library);
    }
    void start() {
        library = LoadLibraryExW(L"GameInput.dll", nullptr, LOAD_LIBRARY_SEARCH_SYSTEM32);
        if (!library) return;
        auto create = std::bit_cast<decltype(&inbox::GameInputCreate)>(
            GetProcAddress(library, "GameInputCreate"));
        if (create && SUCCEEDED(create(api.GetAddressOf())) && api)
            api->SetFocusPolicy(inbox::GameInputDisableBackgroundInput);
    }
    bool connected() const {
        return device && (device->GetDeviceStatus() & inbox::GameInputDeviceConnected);
    }
    void reset() {
        cursor.Reset();
        device.Reset();
    }
    void poll(riffmaster::Changes& changes, const GuitarInput::Sink& emit) {
        if (!api) return;
        constexpr auto kind = inbox::GameInputKindRawDeviceReport;
        if (device && !connected()) { reset(); return; }
        for (int i = 0; i < 64; ++i) {
            ComPtr<inbox::IGameInputReading> reading;
            HRESULT hr = cursor ? api->GetNextReading(cursor.Get(), kind, device.Get(), &reading)
                                : api->GetCurrentReading(kind, device.Get(), &reading);
            const bool expired = hr == GAMEINPUT_E_REFERENCE_READING_TOO_OLD;
            if (expired) {
                cursor.Reset();
                hr = api->GetCurrentReading(kind, device.Get(), &reading);
            }
            if (hr == GAMEINPUT_E_DEVICE_DISCONNECTED) { probe.last=hr; reset(); return; }
            bool current=false;
            if (device && cursor && !expired && (FAILED(hr) || !reading)) {
                // A tilt or whammy change can reuse the previous timestamp.
                current=true;
                hr=api->GetCurrentReading(kind,device.Get(),&reading);
            }
            probe.last=hr;
            if (FAILED(hr) || !reading) return;
            cursor = std::move(reading);
            ComPtr<inbox::IGameInputDevice> source;
            if (!device) {
                cursor->GetDevice(&source);
                if (!source || !(source->GetDeviceStatus() & inbox::GameInputDeviceConnected)) continue;
                const auto* info = source->GetDeviceInfo();
                if (!info || !riffmaster::Matches(info->vendorId, info->productId)) continue;
            }
            ++probe.reads;
            ComPtr<inbox::IGameInputRawDeviceReport> report;
            if (!cursor->GetRawReport(&report) || !report) {
                if (expired || current) return;
                continue;
            }
            const auto* info = report->GetReportInfo();
            if (!info) return;
            if (const auto state = probe.inspect(report.Get(),info->id,static_cast<uint32_t>(info->kind))) {
                if (!device) device = std::move(source);
                if (auto packet = changes.Update(*state, current ? 0 : cursor->GetTimestamp(), api->GetCurrentTimestamp())) {
                    ++probe.changes;
                    emit(*packet);
                }
            }
            if (expired || current) return;
        }
    }
};
}

struct GuitarInput::Impl {
    Probe probe;
    Runtime runtime; // Released after the last GameInput interface.
    ComPtr<IGameInput> input;
    ComPtr<IGameInputDispatcher> dispatcher;
    GameInputCallbackToken token = 0;
    ComPtr<IGameInputDevice> guitar;
    ComPtr<IGameInputReading> cursor;
    GameInputKind stream = raw;
    bool receiver = false;
    bool foreground = false, childInput = false;
    ULONGLONG waitingSince = 0;
    std::unique_ptr<SystemReader> system;
    std::future<std::unique_ptr<SystemReader>> loading;
    std::vector<ComPtr<IGameInputDevice>> controllers;
    std::optional<std::vector<devices::Controller>> lastInventory;
    bool inventoryDirty = true;
    riffmaster::Changes changes;
    bool detached = false;

    ~Impl() {
        if (token) input->UnregisterCallback(token);
    }

    // The manual dispatcher calls us inside Poll. Inventory must include
    // silent controllers and receivers that cannot supply raw readings.
    static void CALLBACK DeviceEvent(GameInputCallbackToken, void* context,
                                     GameInputDeviceEvent event, IGameInputDevice* device) noexcept {
        auto& self = *static_cast<Impl*>(context);
        if (event == GameInputDeviceEventConnected) {
            if (std::any_of(self.controllers.begin(),self.controllers.end(),
                            [device](const auto& d){ return d.Get()==device; })) return;
            try { self.controllers.emplace_back(device); }
            catch (const std::bad_alloc&) { return; }
            if (riffmaster::Matches(device->GetVendorId(), device->GetProductId()) && !self.guitar) {
                self.probe={};
                auto& diag=self.probe;
                diag.mask=static_cast<uint32_t>(device->GetSupportedInput());
                diag.described=device->GetInputReportCount();
                GameInputRawDeviceReportInfo description{};
                if (diag.described && device->GetInputReportInfo(1,&description)) {
                    diag.descriptorId=description.id;
                    diag.descriptorSize=description.size;
                }
            }
            self.inventoryDirty = true;
        } else if (event == GameInputDeviceEventDisconnected) {
            self.RemoveDevice(device);
        }
    }

    // Some GameInput builds omit the raw capability flag. Probe only
    // matched devices, and claim one only when its payload actually decodes.
    bool SelectGuitar(const Sink& emit) {
        bool found = false;
        for (const auto& device : controllers) {
            if (!riffmaster::Matches(device->GetVendorId(), device->GetProductId())) continue;
            found = true;
            const auto supported=device->GetSupportedInput();
            for (auto kind : {supported, raw, controllerKinds}) {
                if (kind==GameInputKindUnknown) continue;
                ComPtr<IGameInputReading> reading;
                const auto hr=input->GetCurrentReading(kind, device.Get(), &reading);
                if (kind==supported || SUCCEEDED(hr)) probe.last=hr;
                if (FAILED(hr) || !reading) continue;
                const auto state = ReadState(reading.Get(),probe);
                if (!state) continue;
                guitar = device;
                inventoryDirty = true;
                stream = kind;
                cursor = std::move(reading);
                if (auto message = changes.Update(*state, cursor->GetTimestamp(), input->GetCurrentTimestamp())) {
                    ++probe.changes;
                    emit(*message);
                }
                return true;
            }
        }
        return found;
    }

    void TrySystemReader(const Sink& emit) {
        if (!system) {
            if (!waitingSince) waitingSince = GetTickCount64();
            if (GetTickCount64() - waitingSince < 1000) return;
            if (!loading.valid()) {
                // The OS runtime can start a service. Do this off the frame thread.
                try {
                    loading = std::async(std::launch::async, [] {
                        auto reader = std::make_unique<SystemReader>();
                        const auto hr = CoInitializeEx(nullptr, COINIT_MULTITHREADED);
                        if (SUCCEEDED(hr)) {
                            reader->start();
                            CoUninitialize();
                        }
                        return reader;
                    });
                } catch (const std::system_error&) { waitingSince = 0; }
                return;
            }
            if (loading.wait_for(std::chrono::milliseconds(0)) != std::future_status::ready) return;
            try {
                system = loading.get();
                if (system && system->api && foreground)
                    system->api->SetFocusPolicy(inbox::GameInputDefaultFocusPolicy);
            }
            catch (const std::exception&) { waitingSince = 0; return; }
        }
        const bool active = !!system->device;
        system->poll(changes, emit);
        if (active != !!system->device) {
            inventoryDirty = true;
            if (active) {
                if (auto message = changes.Update({})) emit(*message);
                waitingSince = 0;
            }
        }
    }

    void RemoveDevice(IGameInputDevice* device) {
        if (std::erase_if(controllers,[device](const auto& d){ return d.Get()==device; }))
            inventoryDirty = true;
        if (guitar.Get() != device) return;
        cursor.Reset();
        guitar.Reset();
        detached = true;
    }

    bool TakeControllers(std::vector<devices::Controller>& out) {
        if (!inventoryDirty) return false;
        std::vector<devices::Controller> list;
        list.reserve(controllers.size());
        for (const auto& device : controllers) {
            const auto vid = device->GetVendorId(), pid = device->GetProductId();
            if (system && system->device && riffmaster::Matches(vid, pid)) continue;
            const bool reports = (device->GetSupportedInput() & raw) != GameInputKindUnknown;
            list.push_back({ FriendlyName(device.Get()), vid, pid, L"gameinput", reports });
        }
        if (system && system->device)
            list.push_back({L"Xbox RIFFMASTER (Windows)", 0x0e6f, 0x0248, L"gameinput", true});
        std::sort(list.begin(),list.end(),[](const auto& a,const auto& b) {
            return std::tie(a.vid,a.pid,a.name,a.raw) < std::tie(b.vid,b.pid,b.name,b.raw);
        });
        inventoryDirty = false;
        if (lastInventory && *lastInventory == list) return false;
        lastInventory = list;
        out = std::move(list);
        return true;
    }

    void Poll(const Sink& emit) {
        if (dispatcher) dispatcher->Dispatch(1000);
        // Keyboard focus may belong to WebView2's child process. The host
        // owns focus policy only while its own top-level window is in front.
        const bool wantChildInput=foreground && (receiver ||
            std::any_of(controllers.begin(),controllers.end(),[](const auto& device) {
                return riffmaster::Matches(device->GetVendorId(),device->GetProductId());
            }));
        if (wantChildInput!=childInput) {
            childInput=wantChildInput;
            if (input) input->EnableBackgroundInput(childInput);
            if (system && system->api) system->api->SetFocusPolicy(
                childInput ? inbox::GameInputDefaultFocusPolicy : inbox::GameInputDisableBackgroundInput);
        }
        // Clear held buttons even if the dongle was reconnected between polls.
        if (detached) {
            detached = false;
            if (auto message = changes.Update({})) emit(*message);
        }
        if (!foreground) return;
        // Keep the working stream until unplug. Never mix the two sources.
        if (!guitar) {
            if (system && system->device) { TrySystemReader(emit); return; }
            const bool matched = SelectGuitar(emit);
            if (!guitar && (matched || receiver)) { TrySystemReader(emit); return; }
            waitingSince = 0;
            if (system) system->reset();
            if (!guitar) {
                if (auto message = changes.Update({})) emit(*message);
                return;
            }
        }
        // Emit only actual reports. A fake all-up packet on reconnect could
        // re-arm a fret that the player was holding when the device returned.

        // Walk the input history so a strum and release in one frame both
        // reach the page. Bound work on the window thread after a long stall.
        for (int i = 0; i < 64; ++i) {
            ComPtr<IGameInputReading> reading;
            HRESULT hr = cursor ? input->GetNextReading(cursor.Get(), stream, guitar.Get(), &reading)
                                : input->GetCurrentReading(stream, guitar.Get(), &reading);
            const bool expired = hr == GAMEINPUT_E_REFERENCE_READING_TOO_OLD;
            if (expired) {
                cursor.Reset();
                hr = input->GetCurrentReading(stream, guitar.Get(), &reading);
            }
            // Drain history first, then compare the latest state once. This
            // catches changes that do not advance the GameInput timestamp.
            const bool current = !expired && hr!=GAMEINPUT_E_DEVICE_DISCONNECTED &&
                                 (FAILED(hr) || !reading);
            if (current) hr=input->GetCurrentReading(stream,guitar.Get(),&reading);
            probe.last=hr;
            if (hr == GAMEINPUT_E_DEVICE_DISCONNECTED) {
                RemoveDevice(guitar.Get());
                if (auto message = changes.Update({})) emit(*message);
                return;
            }
            if (FAILED(hr) || !reading) return;
            cursor = std::move(reading);
            if (auto state = ReadState(cursor.Get(),probe)) {
                auto message = changes.Update(*state, current ? 0 : cursor->GetTimestamp(), input->GetCurrentTimestamp());
                if (message) { ++probe.changes; emit(*message); }
            }
            // A quiet device can keep returning the same expired snapshot.
            // Once resynchronized, wait for the next poll before trying again.
            if (expired || current) return;
        }
    }
};

GuitarInput::GuitarInput() : impl_(std::make_unique<Impl>()) {}
GuitarInput::~GuitarInput() = default;

bool GuitarInput::Start(const fs::path& data) {
    if (impl_->token) return true;
    auto next = std::make_unique<Impl>();
    if (!next->runtime.create(data, next->input.GetAddressOf()) ||
        FAILED(next->input->CreateDispatcher(&next->dispatcher)) ||
        FAILED(next->input->RegisterDeviceCallback(nullptr, controllerKinds, next.get(), Impl::DeviceEvent, &next->token))) {
        return false;
    }
    impl_ = std::move(next);
    return true;
}

void GuitarInput::SetGameFocused(bool foreground) {
    if (impl_->foreground==foreground) return;
    impl_->foreground=foreground;
    if (!foreground) {
        // On return, start with current controls. Never replay an input that
        // happened while another application was in front.
        impl_->cursor.Reset();
        if (impl_->system) impl_->system->cursor.Reset();
        impl_->detached=true;
    }
}

void GuitarInput::SetReceiverPresent(bool present) {
    if (impl_->receiver && !present && impl_->system) {
        // The receiver may disappear before the OS API publishes a status
        // change. Clear the fallback cursor and any held inputs immediately.
        if (impl_->system->device) impl_->inventoryDirty = impl_->detached = true;
        impl_->system->reset();
    }
    impl_->receiver = present;
}

bool GuitarInput::Connected() const {
    return impl_->guitar.Get() != nullptr || (impl_->system && impl_->system->device);
}

bool GuitarInput::TakeControllers(std::vector<devices::Controller>& out) {
    return impl_->TakeControllers(out);
}

void GuitarInput::Poll(const Sink& emit) { impl_->Poll(emit); }

std::wstring GuitarInput::Diagnostics(bool focused, bool fallback) const {
    const auto& x=*impl_;
    const auto source=fallback?L"Windows buttons":x.guitar?L"GameInput":
        (x.system && x.system->device)?L"Windows GameInput":L"Waiting";
    return std::format(
        LR"({{"type":"guitar-diagnostics","source":"{}","focused":{},"main":{},"system":{}}})",
        source,focused,x.probe.json(),x.system?x.system->probe.json():std::wstring(L"null"));
}
