#pragma once
#include "GuitarMapping.h"
#include <memory>

namespace winrt::Windows::Gaming::Input {
enum class GameControllerButtonLabel : int32_t;
enum class GameControllerSwitchPosition : int32_t;
}

// Button-only route for the Xbox RIFFMASTER. Windows.Gaming.Input exposes
// labeled controls but no reliable tilt or whammy, so the host sends canTilt=false.
class WinGuitar {
    struct Worker;
    std::unique_ptr<Worker> worker;
public:
    WinGuitar();
    ~WinGuitar();
    riffmaster::State poll() noexcept;
    void reset() noexcept;

    // Do not let an idle or unmapped controller claim the active input slot.
    struct Capture {
        bool active = false;
        riffmaster::State read(
            std::span<const winrt::Windows::Gaming::Input::GameControllerButtonLabel> labels,
            std::span<const bool> buttons,
            std::span<const winrt::Windows::Gaming::Input::GameControllerSwitchPosition> hats) noexcept;
    };
};
