#ifndef NOMINMAX
#define NOMINMAX
#endif
#include "PsGuitar.h"
#include <array>
#include <cstddef>
#include <hidusage.h>

namespace {
constexpr DWORD pdp = 0x0e6f, ps4 = 0x024a, ps5 = 0x0249;
constexpr size_t reportBytes = 64;
constexpr bool supported(DWORD vid, DWORD pid) {
    return vid == pdp && (pid == ps4 || pid == ps5);
}
}

// Protocol references for the two modes of the PlayStation USB receiver:
// https://github.com/TheNathannator/PlasticBand/blob/main/Docs/Instruments/5-Fret%20Guitar/Rock%20Band/PS4.md
// https://github.com/TheNathannator/PlasticBand/blob/main/Docs/Instruments/5-Fret%20Guitar/Rock%20Band/PS5.md
// The two analog offsets also match Linux HID commit bbf992775faa66d6c94097c2be9a0d254681a419.
std::optional<riffmaster::State> psriff::decode(DWORD vid, DWORD pid, std::span<const uint8_t> bytes) {
    if (!supported(vid, pid) || bytes.size() != reportBytes || bytes[0] != 1) return std::nullopt;
    const bool newer = pid == ps5;
    const unsigned hat = bytes[newer ? 8 : 5] & 15;
    // Accept both neutral encodings. No directional input should be needed
    // for a fretted neck lift to reach the game.
    if (hat > 8 && hat != 15) return std::nullopt;
    const auto menu = bytes[newer ? 9 : 6];
    const size_t whammy = newer ? 41 : 44;
    // The dedicated fret rows distinguish solo fingers from the stick click.
    return riffmaster::State{
        .connected = true,
        .frets = (bytes[whammy + 2] | bytes[whammy + 3]) & 31,
        .strum = (hat <= 1 || hat == 7) ? -1 : (hat >= 3 && hat <= 5) ? 1 : 0,
        .tilt = bytes[whammy + 1],
        .whammy = bytes[whammy],
        .start = (menu & 0x20) != 0,
        .select = (menu & 0x10) != 0,
        .left = hat >= 5 && hat <= 7,
        .right = hat >= 1 && hat <= 3
    };
}

bool PsGuitar::start(HWND window) {
    if (!window) return false;
    // Foreground only. Leave all keyboard and mouse processing to Windows.
    const RAWINPUTDEVICE types[]{
        {HID_USAGE_PAGE_GENERIC, HID_USAGE_GENERIC_GAMEPAD, RIDEV_DEVNOTIFY, window},
        {HID_USAGE_PAGE_GENERIC, HID_USAGE_GENERIC_JOYSTICK, RIDEV_DEVNOTIFY, window}
    };
    if (!RegisterRawInputDevices(types, 2, sizeof(RAWINPUTDEVICE))) return false;
    target = window;
    return true;
}

void PsGuitar::clear() {
    device = nullptr;
    product = 0;
    if (current.connected) {
        current = {};
        updates.push_back(current);
    }
}

void PsGuitar::message(UINT msg, WPARAM wp, LPARAM lp) {
    updates.clear();
    if (!target) return;
    if ((msg == WM_ACTIVATE && LOWORD(wp) == WA_INACTIVE) ||
        (msg == WM_INPUT_DEVICE_CHANGE && wp == GIDC_REMOVAL && reinterpret_cast<HANDLE>(lp) == device)) {
        clear();
        return;
    }
    if (msg != WM_INPUT || GET_RAWINPUT_CODE_WPARAM(wp) != RIM_INPUT || GetForegroundWindow() != target)
        return;

    // Read a queued Windows message, never the physical device. Multiple
    // reports can be batched for one HID collection. Bound the batch size.
    constexpr size_t prefix = offsetof(RAWINPUT, data) + offsetof(RAWHID, bRawData);
    alignas(RAWINPUT) std::array<BYTE, prefix + reportBytes * 128> packet;
    UINT size = static_cast<UINT>(packet.size());
    const UINT used = GetRawInputData(reinterpret_cast<HRAWINPUT>(lp), RID_INPUT, packet.data(),
                                     &size, sizeof(RAWINPUTHEADER));
    if (used < prefix || used > packet.size()) return;
    const auto& raw = *reinterpret_cast<const RAWINPUT*>(packet.data());
    const auto handle = raw.header.hDevice;
    if (raw.header.dwType != RIM_TYPEHID || !handle || (device && handle != device)) return;
    const auto& data = raw.data.hid;
    if (data.dwSizeHid != reportBytes || !data.dwCount || data.dwCount > (used-prefix)/reportBytes) return;
    DWORD pid = product;
    if (!device) {
        RID_DEVICE_INFO info{};
        info.cbSize = sizeof(info);
        UINT length = sizeof(info);
        if (GetRawInputDeviceInfoW(handle, RIDI_DEVICEINFO, &info, &length) == UINT(-1) ||
            info.dwType != RIM_TYPEHID || info.hid.usUsagePage != HID_USAGE_PAGE_GENERIC ||
            (info.hid.usUsage != HID_USAGE_GENERIC_GAMEPAD && info.hid.usUsage != HID_USAGE_GENERIC_JOYSTICK) ||
            !supported(info.hid.dwVendorId, info.hid.dwProductId)) return;
        pid = info.hid.dwProductId;
    }
    for (size_t i=0; i<data.dwCount; ++i) {
        auto decoded = psriff::decode(pdp, pid, {packet.data()+prefix+i*reportBytes, reportBytes});
        if (!decoded || *decoded == current) continue;
        device = handle;
        product = pid;
        current = *decoded;
        updates.push_back(current);
    }
}
