#include "../XInputGuitar.h"
#include <array>
#include <atomic>
#include <cstdlib>
#include <iostream>
#include <source_location>

namespace {
void check(bool ok, std::source_location loc = std::source_location::current()) {
    if (!ok) {
        std::cerr << "XInput guitar check failed at line " << loc.line() << '\n';
        std::exit(1);
    }
}

std::array<BYTE, XUSER_MAX_COUNT> slots{};
std::atomic<unsigned> probes{0};
std::atomic<DWORD> probeThread{0};
bool unplugged = false;
unsigned reads = 0;
DWORD WINAPI capabilities(DWORD index, DWORD flags, XINPUT_CAPABILITIES* caps) noexcept {
    check(index < slots.size() && flags == 0);
    ++probes;
    probeThread = GetCurrentThreadId();
    if (!slots[index]) return ERROR_DEVICE_NOT_CONNECTED;
    caps->Type = XINPUT_DEVTYPE_GAMEPAD;
    caps->SubType = slots[index];
    return ERROR_SUCCESS;
}
DWORD WINAPI readState(DWORD index, XINPUT_STATE* out) noexcept {
    check(index == 2);
    ++reads;
    if (unplugged) return ERROR_DEVICE_NOT_CONNECTED;
    out->Gamepad.wButtons = XINPUT_GAMEPAD_Y | XINPUT_GAMEPAD_DPAD_UP;
    out->Gamepad.sThumbRX = -32768;
    return ERROR_SUCCESS;
}
}

int main() {
    slots = {XINPUT_DEVSUBTYPE_GAMEPAD, XINPUT_DEVSUBTYPE_DRUM_KIT, 0, XINPUT_DEVSUBTYPE_WHEEL};
    check(XInputGuitar::selectSlot(capabilities) == XUSER_MAX_COUNT);
    for (unsigned subtype = 1; subtype < 256; ++subtype) {
        slots[2] = static_cast<BYTE>(subtype);
        const bool valid = subtype == 6 || subtype == 7 || subtype == 11;
        check(XInputGuitar::selectSlot(capabilities) == (valid ? 2u : XUSER_MAX_COUNT));
    }
    slots = {0, 6, 7, 11};
    check(XInputGuitar::selectSlot(capabilities, 2) == 2);
    check(XInputGuitar::selectSlot(capabilities, 3) == 3);
    check(XInputGuitar::selectSlot(capabilities, 0) == 1);

    constexpr WORD keys[]{XINPUT_GAMEPAD_A, XINPUT_GAMEPAD_B, XINPUT_GAMEPAD_Y,
                          XINPUT_GAMEPAD_X, XINPUT_GAMEPAD_LEFT_SHOULDER};
    XINPUT_GAMEPAD gamepad{};
    gamepad.sThumbRX = -32768;
    for (int mask = 0; mask < 32; ++mask) {
        gamepad.wButtons = 0;
        for (int i = 0; i < 5; ++i) if (mask & (1 << i)) gamepad.wButtons |= keys[i];
        check(XInputGuitar::decode(gamepad) == riffmaster::State{.connected = true, .frets = mask});
    }
    gamepad.wButtons = XINPUT_GAMEPAD_DPAD_DOWN | XINPUT_GAMEPAD_DPAD_RIGHT | XINPUT_GAMEPAD_BACK;
    check(XInputGuitar::decode(gamepad) == riffmaster::State{
        .connected = true, .strum = 1, .select = true, .right = true});
    gamepad.wButtons = XINPUT_GAMEPAD_DPAD_UP | XINPUT_GAMEPAD_DPAD_LEFT | XINPUT_GAMEPAD_START;
    check(XInputGuitar::decode(gamepad) == riffmaster::State{
        .connected = true, .strum = -1, .start = true, .left = true});
    gamepad.wButtons |= XINPUT_GAMEPAD_DPAD_DOWN;
    check(XInputGuitar::decode(gamepad).strum == 0);
    unsigned tilt = 0, whammy = 0;
    for (int axis = -32768; axis <= 32767; ++axis) {
        gamepad.sThumbRX = gamepad.sThumbRY = static_cast<SHORT>(axis);
        const auto s = XInputGuitar::decode(gamepad);
        check(s.tilt >= tilt && s.whammy >= whammy);
        if (axis <= 0) check(s.tilt == 0);
        if (axis == -32768) check(s.whammy == 0);
        if (axis == 0) check(s.whammy == 128);
        tilt = s.tilt;
        whammy = s.whammy;
    }
    check(tilt == 255 && whammy == 255);

    slots = {1, 0, 6, 0};
    probes = 0;
    XInputGuitar reader(capabilities, readState);
    check(!reader.poll().connected); // discovery is asynchronous
    const auto end = GetTickCount64() + 3000;
    riffmaster::State first{};
    while (GetTickCount64() < end && !(first = reader.poll()).connected) Sleep(1);
    check(first == riffmaster::State{.connected = true, .frets = 4, .strum = -1});
    check(probeThread.load() != GetCurrentThreadId());
    const auto requests = probes.load();
    for (unsigned i = 0; i < 128; ++i) check(reader.poll() == first);
    check(reads == 129 && probes.load() == requests);
    unplugged = true;
    check(reader.poll() == riffmaster::State{});
    check(!reader.poll().connected);
    reader.reset(); // discard any outstanding lookup when a native guitar takes over
    check(!reader.poll().connected && reads == 130);
    std::cout << "XInput passed (guitar subtypes, 32 fret combinations, 65536 axis values, async slot cache and loss).\n";
}
