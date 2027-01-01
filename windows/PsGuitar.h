#pragma once

#include "GuitarMapping.h"
#include <windows.h>
#include <vector>

namespace psriff {
// Includes report ID at byte 0. Unsupported or incomplete packets never
// participate in play, even if the top-level collection is a gamepad.
std::optional<riffmaster::State> decode(DWORD vid, DWORD pid, std::span<const uint8_t> bytes);
}

class PsGuitar {
public:
    bool start(HWND window);
    // The caller still passes WM_INPUT to DefWindowProc for Windows cleanup.
    void message(UINT msg, WPARAM wp, LPARAM lp);
    bool connected() const { return current.connected; }
    riffmaster::State state() const { return current; }
    // Consume before the next message to keep both edges of a batched strum.
    std::span<const riffmaster::State> changes() const { return updates; }

private:
    HWND target{};
    HANDLE device{};
    DWORD product{};
    riffmaster::State current{};
    std::vector<riffmaster::State> updates;
    void clear();
};
