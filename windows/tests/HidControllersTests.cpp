// Link with HidControllers.cpp, setupapi.lib, hid.lib. No controller required.
#include "../HidControllers.h"
#include <chrono>
#include <iostream>

namespace {
bool validRow(const devices::Controller& c) {
    if (c.name.empty() || c.name.size() > 127) return false;
    if (c.how == L"hid") return true;
    if (c.how != L"usb" || c.vid != 0x0e6f || c.raw) return false;
    switch (c.pid) {
    case 0x0248: return c.name.starts_with(L"Xbox RIFFMASTER receiver");
    case 0x0249: return c.name.starts_with(L"PS5 RIFFMASTER receiver");
    case 0x024a: return c.name.starts_with(L"PS4 RIFFMASTER receiver");
    default: return false;
    }
}
}

int main() {
    using namespace std::chrono;
    if (!validRow({L"Xbox RIFFMASTER receiver",0x0e6f,0x0248,L"usb"}) ||
        !validRow({L"PS5 RIFFMASTER receiver (Device Manager code 28)",0x0e6f,0x0249,L"usb"}) ||
        validRow({L"Xbox RIFFMASTER receiver",0x0e6f,0x0248,L"usb",true}) ||
        validRow({L"Xbox RIFFMASTER receiver",0x045e,0x0248,L"usb"})) return 1;
    const auto start = steady_clock::now();
    for (unsigned pass = 0; pass != 3; ++pass) {
        const auto controllers = devices::enumerateHid();
        for (const auto& c : controllers)
            if (!validRow(c)) return 1;
        std::cout << "HID controllers and RIFFMASTER USB receivers: " << controllers.size() << '\n';
    }
    std::cout << "Three metadata scans took " << duration_cast<milliseconds>(steady_clock::now()-start).count()
              << " ms.\n";
}
