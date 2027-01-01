#pragma once

#include <array>
#include <cstdint>
#include <format>
#include <optional>
#include <span>
#include <string>

namespace riffmaster {

constexpr bool Matches(uint16_t vendor, uint16_t product) {
    return vendor == 0x0e6f && product == 0x0248;
}

struct State {
    bool connected = false;
    int frets = 0;
    int strum = 0;
    uint8_t tilt = 0;
    uint8_t whammy = 0;
    bool start = false;
    bool select = false;
    bool left = false;
    bool right = false;

    bool operator==(const State&) const = default;
};

constexpr bool Pressed(const State& s) {
    return s.frets || s.strum || s.left || s.right || s.start || s.select;
}

// Only for the matched Xbox RIFFMASTER. GameInput can expose the
// unnumbered input stream (0) or the GIP input message (0x20).
// https://github.com/TheNathannator/PlasticBand/blob/main/Docs/Instruments/5-Fret%20Guitar/Rock%20Band/Xbox%20One.md
constexpr std::optional<State> Decode(uint32_t id, std::span<const uint8_t> data) {
    // An initial zero-length report does not establish a live connection.
    if ((id != 0x20 && id != 0) || data.size() < 10 || data.size()>64) return std::nullopt;
    // Prefer the dedicated fret rows. A translated input can retain just
    // the ordinary Xbox button mirrors (A, B, Y, X, left shoulder).
    int frets=(data[5] | data[6]) & 0x1f;
    if (!frets && !(data[1]&0x40)) {
        frets=((data[0]>>4)&3) | ((data[0]&0x80)>>5) |
              ((data[0]&0x40)>>3) | (data[1]&0x10);
    }
    return State{
        .connected = true,
        .frets = frets,
        .strum = int((data[1] & 2) != 0) - int((data[1] & 1) != 0),
        .tilt = data[2],
        .whammy = data[3],
        .start = (data[0] & 4) != 0,
        .select = (data[0] & 8) != 0,
        .left = (data[1] & 4) != 0,
        .right = (data[1] & 8) != 0,
    };
}

// Both system and bundled GameInput supply the message ID separately.
// Use bytes actually returned; bytes requested or advertised may differ.
struct PayloadActivity {
    std::array<uint8_t,64> previous{};
    size_t length{};
    uint64_t changes{}, positions{};
    void observe(std::span<const uint8_t> data) {
        if (data.empty() || data.size()>previous.size()) return;
        uint64_t mask=0;
        for (size_t i=0;i<data.size();++i) {
            if (i<length && previous[i]!=data[i]) mask|=uint64_t(1)<<i;
            previous[i]=data[i];
        }
        if (mask || (length && length!=data.size())) ++changes;
        positions|=mask;
        length=data.size();
    }
};

template<class Report>
std::optional<State> ReadPayload(uint32_t id, Report* report, size_t* copied=nullptr,
                                 PayloadActivity* activity=nullptr) {
    if (!report) return std::nullopt;
    std::array<uint8_t, 64> bytes{};
    const auto size = report->GetRawData(bytes.size(), bytes.data());
    if (copied) *copied=size;
    if (size > bytes.size()) return std::nullopt;
    const auto data=std::span(bytes).first(size);
    const auto state=Decode(id,data);
    if (activity && state) activity->observe(data);
    return state;
}

// Deduplicate before formatting. A disconnect changes the state even if no
// controls were down. GameInput timestamps are in microseconds, JS uses ms.
class Changes {
public:
    std::optional<std::wstring> Update(State state, uint64_t stamp = 0, uint64_t now = 0, bool canTilt=true) {
        if (last_ == state) return std::nullopt;
        last_ = state;
        const auto age = stamp && now > stamp ? (now - stamp) / 1000.0 : 0.0;
        auto packet=std::format(
            LR"({{"type":"guitar","connected":{},"frets":{},"strum":{},"tilt":{},"whammy":{},"start":{},"select":{},"left":{},"right":{},"age":{}}})",
            state.connected, state.frets, state.strum, state.tilt / 255.0, state.whammy / 255.0,
            state.start, state.select, state.left, state.right, age);
        if (state.connected && !canTilt) {
            packet.pop_back();
            packet+=LR"(,"canTilt":false})";
        }
        return packet;
    }

private:
    std::optional<State> last_;
};

// Input APIs can all describe the same physical instrument. A cached neutral
// report, even with a nonzero resting tilt, is never evidence of button input.
// Once a real press chooses a reader, preserve releases and analog changes
// from that same reader. Its mirrors must not re-trigger or cancel the stroke.
enum class Source { None, Main, System, Direct, Buttons, XInput };
class InputRoute {
    Changes output;
    Source active=Source::None;
public:
    Source source() const { return active; }
    bool accepts(Source from) const { return active==Source::None || active==from; }
    std::optional<std::wstring> offer(Source from, State state, uint64_t stamp=0, uint64_t now=0) {
        if (!accepts(from) || from==Source::None) return std::nullopt;
        if (!state.connected) return disconnect();
        if (active==Source::None && !Pressed(state)) return std::nullopt;
        active=from;
        return output.Update(state,stamp,now,from!=Source::Buttons);
    }
    std::optional<std::wstring> disconnect() {
        if (active==Source::None) return std::nullopt;
        active=Source::None;
        return output.Update({});
    }
};

} // namespace riffmaster
