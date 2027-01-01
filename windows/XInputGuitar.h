#pragma once
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#include <Xinput.h>
#include <future>
#include "GuitarMapping.h"

// XInput 1.4 provides a real subtype. The legacy 9.1.0 API reports every
// instrument as an ordinary gamepad, so link the SDK's xinput.lib.
class XInputGuitar {
public:
    using Probe = decltype(&XInputGetCapabilities);
    using Read = decltype(&XInputGetState);
    explicit XInputGuitar(Probe probe = &XInputGetCapabilities, Read read = &XInputGetState)
        : probe_(probe), read_(read) {}

    // Call from the window thread when the native guitar inputs are idle.
    riffmaster::State poll();
    void reset() noexcept;

    // No slot is reported as XUSER_MAX_COUNT.
    static DWORD selectSlot(Probe probe, DWORD preferred = XUSER_MAX_COUNT) noexcept;
    static riffmaster::State decode(const XINPUT_GAMEPAD& pad) noexcept;

private:
    Probe probe_;
    Read read_;
    std::future<DWORD> scan_;
    DWORD slot_ = XUSER_MAX_COUNT;
    ULONGLONG nextScan_ = 0;
    ULONGLONG lastPoll_ = 0;
    bool discardScan_ = false;
};
