// Build as a standalone C++20 console program. No driver or guitar required.
#include "../GuitarMapping.h"

#include <array>
#include <algorithm>
#include <iostream>
#include <stdexcept>

using namespace riffmaster;

void Check(bool result, const char* name) {
    if (!result) throw std::runtime_error(name);
}

int main() try {
    Check(Matches(0x0e6f, 0x0248), "Xbox RIFFMASTER");
    Check(!Matches(0x0e6f, 0x0170) && !Matches(0x045e, 0x0248), "unrelated controllers");
    std::array<uint8_t, 32> data{};
    Check(!Decode(0x21, data) && !Decode(0x20, std::span(data).first(9)), "invalid report");
    Check(Decode(0x20, data) == State{.connected = true}, "idle");

    struct Report {
        size_t length;
        size_t GetRawData(size_t capacity, void* out) const {
            const std::array<uint8_t,64> payload{4,1,242,129,0,8,17};
            std::copy_n(payload.data(), (std::min)(length,capacity), static_cast<uint8_t*>(out));
            return length;
        }
    };
    for (size_t n = 0; n <= 65; ++n) {
        Report sample{n};
        size_t copied{};
        const auto packet = ReadPayload(0x20, &sample, &copied);
        Check(copied==n && packet==ReadPayload(0,&sample), "unnumbered payload or length");
        Check(!ReadPayload(0x21, &sample), "other message IDs never land frets");
        if (n < 10 || n > 64) Check(!packet, "short or invalid copy count");
        else Check(packet == State{.connected=true, .frets=25, .strum=-1,
                                    .tilt=242, .whammy=129, .start=true},
                   "guitar input accepts 28 and 32 byte payloads and extensions");
    }

    for (int upper = 0; upper < 32; ++upper) {
        for (int solo = 0; solo < 32; ++solo) {
            data[5] = static_cast<uint8_t>(upper | 0xe0);
            data[6] = static_cast<uint8_t>(solo | 0xe0);
            Check(Decode(0x20, data)->frets == (upper | solo), "fret combination");
            Check(Decode(0, data)->frets == (upper | solo), "unnumbered fret combination");
        }
    }

    for (int fingers=0; fingers<32; ++fingers) {
        data={static_cast<uint8_t>(((fingers&3)<<4)|((fingers&4)<<5)|((fingers&8)<<3)),
              static_cast<uint8_t>(fingers&16)};
        Check(Decode(0, data)->frets==fingers, "button-only report");
        data[5]=2;
        Check(Decode(0, data)->frets==2, "dedicated fret rows win");
    }
    data = {0xf0, 0x50};
    Check(Decode(0x20, data) == State{.connected = true}, "ignore ambiguous button mirrors");
    data = {0x10,0x00,0x00,0x00,0x00,0x01};
    Check(Decode(0,std::span(data).first(28))->frets==1, "unnumbered green");
    data = {0x00,0x50,0x00,0x00,0x00,0x00,0x10};
    Check(Decode(0,std::span(data).first(28))->frets==16,"unnumbered solo orange");
    data = {4, 5, 255, 0, 0x40, 0x09, 0x16};
    const State up = Decode(0x20, std::span(data).first(28)).value();
    Check(up.frets == 31 && up.strum == -1 && up.start && !up.select &&
          up.left && !up.right && up.tilt == 255 && !up.whammy, "up, menu and left");

    data = {8, 10, 0, 255, 0, 0, 16};
    const State down = Decode(0x20, std::span(data).first(10)).value();
    Check(down.frets == 16 && down.strum == 1 && !down.start && down.select &&
          !down.left && down.right && !down.tilt && down.whammy == 255, "down, view and right");
    data[1] = 3;
    Check(Decode(0x20, data)->strum == 0, "conflicting directions");

    // Laptop reproduction. 3958 valid ID 20 reads of an idle 32-byte
    // report with 7% neck tilt. A silent source must not suppress a live one.
    const State rest=Decode(0x20,std::array<uint8_t,32>{0,0,18}).value();
    for (auto winner:{Source::Main, Source::System, Source::Buttons, Source::Direct, Source::XInput}) {
        InputRoute reader;
        for (int n=0;n<3958;++n) {
            Check(!reader.offer(Source::Main,rest,n,n),"idle locked out fallback");
            Check(!reader.offer(Source::System,{.connected=true,.tilt=uint8_t(n),.whammy=1}),"axis noise");
        }
        Check(reader.source()==Source::None,"no claim before press");
        const State green{.connected=true,.frets=1};
        auto press=reader.offer(winner,green);
        Check(press && reader.source()==winner,"first real fret reaches game");
        Check((press->find(L"canTilt")!=std::wstring::npos)==(winner==Source::Buttons),"gate mode");
        State stroke=green; stroke.strum=1;
        Check(reader.offer(winner,stroke).has_value(),"first strum");
        for (auto other:{Source::Main,Source::System,Source::Direct,Source::Buttons,Source::XInput}) {
            Check(!reader.offer(other,stroke),"duplicate strum");
            if (other!=winner) Check(!reader.offer(other,rest) && !reader.offer(other,{}),"foreign release");
        }
        Check(reader.offer(winner,green) && reader.offer(winner,stroke) && reader.offer(winner,rest),
              "release, restrum and neutral in a single poll");
        Check(reader.disconnect() && !reader.disconnect(),"one disconnect on focus loss");
        Check(!reader.offer(winner,rest) && reader.offer(Source::System,green),"reconnect after reset");
    }
    PayloadActivity diff;
    std::array<uint8_t,32> baseline{0,0,18};
    for(int i=0;i<3958;++i) diff.observe(baseline);
    Check(!diff.changes && !diff.positions,"cached reads aren't changes");
    baseline[31]=1;diff.observe(baseline);
    baseline[1]=2;baseline[5]=1;diff.observe(baseline);
    Check(diff.changes==2 && diff.positions==0x80000022ULL,"changed payload includes unmapped controls");
    std::cout<<"Idle replay passed (3958 polls, five sources, one stroke per edge, reset, byte offsets).\n";

    Changes stream;
    const auto empty = LR"({"type":"guitar","connected":false,"frets":0,"strum":0,"tilt":0,"whammy":0,"start":false,"select":false,"left":false,"right":false,"age":0})";
    Check(stream.Update({}) == empty && !stream.Update({}), "one initial disconnected snapshot");
    Check(stream.Update(up, 1000, 3250) ==
          LR"({"type":"guitar","connected":true,"frets":31,"strum":-1,"tilt":1,"whammy":0,"start":true,"select":false,"left":true,"right":false,"age":2.25})",
          "chord, axes and age in ms");
    Check(!stream.Update(up, 1000, 3350), "held controls");
    State release = up;
    release.strum = 0;
    Check(stream.Update(release) && stream.Update(up) && stream.Update(release), "rapid restrum");
    Check(stream.Update(down, 4000, 3900) ==
          LR"({"type":"guitar","connected":true,"frets":16,"strum":1,"tilt":0,"whammy":1,"start":false,"select":true,"left":false,"right":true,"age":0})",
          "opposite direction, solo orange and future timestamp");
    Check(stream.Update({}) == empty && !stream.Update({}) && stream.Update(down),
          "disconnect clears held controls and reconnect restores them");
    Changes buttons;
    Check(buttons.Update(up,0,0,false)->ends_with(LR"(,"canTilt":false})"), "button fallback");
    Check(buttons.Update({},0,0,false)==empty,"neutral packet stays identical");
    std::cout << "RIFFMASTER mapping passed (2048 chord pairs, 32 button masks, both IDs, JSON and transitions).\n";
    return 0;
} catch (const std::exception& error) {
    std::cerr << "RIFFMASTER mapping failed: " << error.what() << '\n';
    return 1;
}
