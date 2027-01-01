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
template<class Report>
std::optional<State> ReadPayload(uint32_t id, Report* report, size_t* copied=nullptr) {
    if (!report) return std::nullopt;
    std::array<uint8_t, 64> bytes{};
    const auto size = report->GetRawData(bytes.size(), bytes.data());
    if (copied) *copied=size;
    if (size > bytes.size()) return std::nullopt;
    return Decode(id, std::span(bytes).first(size));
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

} // namespace riffmaster
