#include "XInputGuitar.h"
#include <chrono>
#include <system_error>

namespace {
constexpr DWORD none = XUSER_MAX_COUNT;
constexpr ULONGLONG scanInterval = 1500;
}

// https://learn.microsoft.com/windows/win32/xinput/xinput-and-controller-subtypes
DWORD XInputGuitar::selectSlot(Probe probe, DWORD preferred) noexcept {
    const auto guitar = [probe](DWORD i) {
        XINPUT_CAPABILITIES caps{};
        if (probe(i, 0, &caps) != ERROR_SUCCESS || caps.Type != XINPUT_DEVTYPE_GAMEPAD) return false;
        return caps.SubType == XINPUT_DEVSUBTYPE_GUITAR ||
               caps.SubType == XINPUT_DEVSUBTYPE_GUITAR_ALTERNATE ||
               caps.SubType == XINPUT_DEVSUBTYPE_GUITAR_BASS;
    };
    if (preferred < none && guitar(preferred)) return preferred;
    for (DWORD i = 0; i < none; ++i)
        if (i != preferred && guitar(i)) return i;
    return none;
}

riffmaster::State XInputGuitar::decode(const XINPUT_GAMEPAD& pad) noexcept {
    const auto down = [&pad](WORD key) { return (pad.wButtons & key) != 0; };
    // Right Y goes positive as the neck rises. Right X spans the signed
    // 16-bit range, from the resting bar at -32768 to +32767 fully depressed.
    // https://github.com/TheNathannator/PlasticBand/blob/main/Docs/Instruments/5-Fret%20Guitar/Rock%20Band/Xbox%20360.md
    // https://github.com/TheNathannator/PlasticBand/blob/main/Docs/Instruments/5-Fret%20Guitar/Guitar%20Hero/Xbox%20360.md
    return {
        .connected = true,
        .frets = (down(XINPUT_GAMEPAD_A) ? 1 : 0) | (down(XINPUT_GAMEPAD_B) ? 2 : 0) |
                 (down(XINPUT_GAMEPAD_Y) ? 4 : 0) | (down(XINPUT_GAMEPAD_X) ? 8 : 0) |
                 (down(XINPUT_GAMEPAD_LEFT_SHOULDER) ? 16 : 0),
        .strum = int(down(XINPUT_GAMEPAD_DPAD_DOWN)) - int(down(XINPUT_GAMEPAD_DPAD_UP)),
        .tilt = static_cast<uint8_t>(pad.sThumbRY > 0 ? (pad.sThumbRY * 255 + 16383) / 32767 : 0),
        .whammy = static_cast<uint8_t>((pad.sThumbRX + 32768 + 128) / 257),
        .start = down(XINPUT_GAMEPAD_START),
        .select = down(XINPUT_GAMEPAD_BACK),
        .left = down(XINPUT_GAMEPAD_DPAD_LEFT),
        .right = down(XINPUT_GAMEPAD_DPAD_RIGHT)
    };
}

void XInputGuitar::reset() noexcept {
    slot_ = none;
    nextScan_ = 0;
    // Releasing a running async future may wait. Consume its stale result
    // on the first poll after another input source relinquishes priority.
    discardScan_ = scan_.valid();
}

riffmaster::State XInputGuitar::poll() {
    const auto now = GetTickCount64();
    // An ordinary pad can reuse an old guitar slot while the window is
    // inactive or another backend owns input. Rediscover before reading.
    if (lastPoll_ && now - lastPoll_ >= scanInterval) reset();
    lastPoll_ = now;
    if (scan_.valid() && scan_.wait_for(std::chrono::milliseconds(0)) == std::future_status::ready) {
        const DWORD found = scan_.get();
        if (!discardScan_) {
            const bool switched = slot_ != none && slot_ != found;
            slot_ = found;
            if (switched) return {}; // Clear frets before accepting a different instrument.
        }
        discardScan_ = false;
    }
    if (!scan_.valid() && now >= nextScan_) {
        nextScan_ = now + scanInterval;
        // Disconnected slot probes can stall for several frames. Only read
        // the known guitar on this thread and search on a worker instead.
        try { scan_ = std::async(std::launch::async, selectSlot, probe_, slot_); }
        catch (const std::system_error&) { /* retry on the next scan */ }
        catch (const std::bad_alloc&) { /* keep native and keyboard input available */ }
    }
    if (slot_ == none) return {};
    XINPUT_STATE state{};
    if (read_(slot_, &state) != ERROR_SUCCESS) {
        reset();
        return {};
    }
    return decode(state.Gamepad);
}
