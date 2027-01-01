#include "GuitarInput.h"
#include "GuitarMapping.h"

#include <windows.h>
#include <wrl/client.h>
#include <GameInput.h>

#include <algorithm>
#include <array>
#include <tuple>
#include <vector>
#include <bit>
#include <cstring>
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

std::optional<riffmaster::State> ReadState(IGameInputReading* reading) {
    ComPtr<IGameInputRawDeviceReport> report;
    if (!reading->GetRawReport(&report) || !report) return std::nullopt;

    GameInputRawDeviceReportInfo info{};
    report->GetReportInfo(&info);
    if (info.kind != GameInputRawInputReport) return std::nullopt;

    // A RIFFMASTER report includes a 10-byte guitar state and an extension.
    // Keep the returned length so short packets cannot decode as releases.
    std::array<uint8_t, 64> bytes{};
    const auto size = report->GetRawData(bytes.size(), bytes.data());
    if (size < 10 || size > bytes.size()) return std::nullopt;
    return riffmaster::Decode(info.id, std::span(bytes).first(size));
}
}

struct GuitarInput::Impl {
    Runtime runtime; // Released after the last GameInput interface.
    ComPtr<IGameInput> input;
    ComPtr<IGameInputDispatcher> dispatcher;
    GameInputCallbackToken token = 0;
    ComPtr<IGameInputDevice> guitar;
    ComPtr<IGameInputReading> cursor;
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
            self.inventoryDirty = true;
            self.SelectGuitar();
        } else if (event == GameInputDeviceEventDisconnected) {
            self.RemoveDevice(device);
        }
    }

    // Track one matching raw instrument at a time, never a virtual gamepad
    // or another controller whose report happens to be long enough.
    void SelectGuitar() {
        if (guitar) return;
        for (const auto& device : controllers) {
            if (riffmaster::Matches(device->GetVendorId(), device->GetProductId()) &&
                (device->GetSupportedInput() & raw) != GameInputKindUnknown) {
                guitar = device;
                break;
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
        SelectGuitar();
    }

    bool TakeControllers(std::vector<devices::Controller>& out) {
        if (!inventoryDirty) return false;
        std::vector<devices::Controller> list;
        list.reserve(controllers.size());
        for (const auto& device : controllers) {
            list.push_back({ FriendlyName(device.Get()), device->GetVendorId(), device->GetProductId(),
                             L"gameinput", (device->GetSupportedInput() & raw) != GameInputKindUnknown });
        }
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
        // Clear held buttons even if the dongle was reconnected between polls.
        if (!guitar || detached) {
            detached = false;
            if (auto message = changes.Update({})) emit(*message);
            if (!guitar) return;
        }
        // Emit only actual reports. A fake all-up packet on reconnect could
        // re-arm a fret that the player was holding when the device returned.

        // Walk the input history so a strum and release in one frame both
        // reach the page. Bound work on the window thread after a long stall.
        for (int i = 0; i < 64; ++i) {
            ComPtr<IGameInputReading> reading;
            HRESULT hr = cursor ? input->GetNextReading(cursor.Get(), raw, guitar.Get(), &reading)
                                : input->GetCurrentReading(raw, guitar.Get(), &reading);
            const bool expired = hr == GAMEINPUT_E_REFERENCE_READING_TOO_OLD;
            if (expired) {
                cursor.Reset();
                hr = input->GetCurrentReading(raw, guitar.Get(), &reading);
            }
            if (hr == GAMEINPUT_E_DEVICE_DISCONNECTED) {
                RemoveDevice(guitar.Get());
                if (auto message = changes.Update({})) emit(*message);
                return;
            }
            if (FAILED(hr) || !reading) return;
            cursor = std::move(reading);
            if (auto state = ReadState(cursor.Get())) {
                auto message = changes.Update(*state, cursor->GetTimestamp(), input->GetCurrentTimestamp());
                if (message) emit(*message);
            }
            // A quiet device can keep returning the same expired snapshot.
            // Once resynchronized, wait for the next poll before trying again.
            if (expired) return;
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

bool GuitarInput::Connected() const { return impl_->guitar.Get() != nullptr; }

bool GuitarInput::TakeControllers(std::vector<devices::Controller>& out) {
    return impl_->TakeControllers(out);
}

void GuitarInput::Poll(const Sink& emit) { impl_->Poll(emit); }
