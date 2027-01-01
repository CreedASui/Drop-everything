#include "../PsGuitar.h"
#include <array>
#include <iostream>
#include <cstdlib>
#include <source_location>

namespace {
void check(bool ok, std::source_location loc=std::source_location::current()) {
    if (!ok) {
        std::cerr << "Test failed at line " << loc.line() << ", Windows status " << GetLastError() << "\n";
        std::exit(1);
    }
}

void exercise(DWORD pid, size_t hat, uint8_t neutral, size_t whammy, size_t tilt, size_t frets) {
    std::array<uint8_t,64> bytes{};
    const auto read = [&] { return psriff::decode(0x0e6f, pid, bytes); };
    check(!read());
    bytes[0] = 1;
    bytes[hat] = neutral;
    check(read() == riffmaster::State{.connected=true});
    check(!psriff::decode(0x0e6f, pid, std::span(bytes).first(63)));
    check(!psriff::decode(0x0e6f, 0x0248, bytes));
    check(!psriff::decode(0x045e, pid, bytes));
    for (uint8_t v = 8; v <= 15; ++v) {
        bytes[hat] = v;
        if (v == 8 || v == 15) check(read() == riffmaster::State{.connected=true});
        else check(!read());
    }
    bytes[hat] = 0xf0 | neutral;
    bytes[hat+1] = 0xc1;
    check(read() == riffmaster::State{.connected=true});
    for (int upper = 0; upper < 32; ++upper) {
        for (int solo = 0; solo < 32; ++solo) {
            bytes[frets] = static_cast<uint8_t>(upper | 0xe0);
            bytes[frets+1] = static_cast<uint8_t>(solo | 0xe0);
            const auto s=read().value();
            check(s.frets == (upper|solo));
        }
    }
    bytes[hat+1]=0x20;
    check(read()->start && !read()->select);
    bytes[hat+1]=0x10;
    check(!read()->start && read()->select);
    constexpr int directions[]{-1,-1,0,1,1,1,0,-1};
    for (uint8_t i=0; i<8; ++i) {
        bytes[hat]=i;
        const auto s=read().value();
        check(s.strum==directions[i] && s.left==(i==5 || i==6 || i==7) &&
              s.right==(i==1 || i==2 || i==3));
    }
    for (unsigned i=0; i<=255; ++i) {
        bytes[tilt]=static_cast<uint8_t>(i);
        bytes[whammy]=static_cast<uint8_t>(255-i);
        const auto s=read().value();
        check(s.tilt==i && s.whammy==255-i);
    }
}
}

int main() {
    exercise(0x024a, 5, 8, 44, 45, 46);
    exercise(0x0249, 8, 15, 41, 42, 43);
    PsGuitar idle;
    check(!idle.start(nullptr));
    HWND window = CreateWindowExW(0, L"STATIC", L"", 0, 0, 0, 0, 0, HWND_MESSAGE, nullptr,
                                  GetModuleHandleW(nullptr), nullptr);
    check(window && idle.start(window));
    std::array<RAWINPUTDEVICE,2> registered{};
    UINT count=2;
    check(GetRegisteredRawInputDevices(registered.data(), &count, sizeof(RAWINPUTDEVICE)) == 2);
    // Some Windows builds omit RIDEV_DEVNOTIFY from the query result.
    for (const auto& reg : registered)
        check(reg.usUsagePage==1 && (reg.usUsage==4 || reg.usUsage==5) &&
              !(reg.dwFlags & (RIDEV_INPUTSINK | RIDEV_EXINPUTSINK)) && reg.hwndTarget==window);
    check(registered[0].usUsage != registered[1].usUsage);
    idle.message(WM_INPUT, RIM_INPUTSINK, 0);
    idle.message(WM_INPUT_DEVICE_CHANGE, GIDC_REMOVAL, 0);
    idle.message(WM_ACTIVATE, WA_INACTIVE, 0);
    check(!idle.connected() && idle.changes().empty() && idle.state()==riffmaster::State{});
    DestroyWindow(window);
    std::cout << "PS4 & PS5 RIFFMASTER passed (2048 fret pairs, 512 axis pairs, hats, menu and foreground registration).\n";
}
