// Link with HidControllers.cpp, setupapi.lib, hid.lib. No controller required.
#include "../HidControllers.h"
#include <chrono>
#include <iostream>

int main() {
    using namespace std::chrono;
    const auto start = steady_clock::now();
    for (unsigned pass = 0; pass != 3; ++pass) {
        const auto controllers = devices::enumerateHid();
        for (const auto& c : controllers)
            if (c.how != L"hid" || c.name.empty() || c.name.size() > 127) return 1;
        std::cout << "HID controllers detected: " << controllers.size() << '\n';
    }
    std::cout << "Three metadata scans took " << duration_cast<milliseconds>(steady_clock::now()-start).count()
              << " ms.\n";
}
