#pragma once
#include "GuitarMapping.h"
#include <memory>
#include <string_view>

namespace gip_detail {
// Bounded history for a single physical guitar. All calls are made under
// one lock by the WinRT component, or on one thread in the replay tests.
struct Queue {
    using State = riffmaster::State;
    struct Event { State state; uint64_t when; };
    std::array<Event,64> entries{};
    size_t start{}, count{};
    bool active{};
    const void* owner{};
    State previous{};

    void enable(bool value) noexcept;
    void lost(const void* sender) noexcept;
    void report(const void* sender, uint8_t id, std::span<const uint8_t> bytes, uint64_t now) noexcept;
    std::optional<State> take(uint64_t now) noexcept;
};
}

// An in-process Windows.Gaming.Input.Custom receiver. No drivers, output
// reports, device configuration, or system-wide registration.
class GipInput {
    struct Worker;
    std::unique_ptr<Worker> worker;
    bool failed{};
public:
    GipInput() noexcept;
    ~GipInput();
    void setActive(bool enabled) noexcept;
    std::optional<riffmaster::State> next() noexcept;
    std::wstring_view status() const noexcept;
};
