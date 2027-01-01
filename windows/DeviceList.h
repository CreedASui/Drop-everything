#pragma once
#include <cstdint>
#include <string>
#include <vector>

namespace devices {
struct Controller {
    std::wstring name;
    uint16_t vid, pid;
    std::wstring how;
    bool raw{false};
    bool operator==(const Controller&) const = default;
};
std::wstring snapshot(std::vector<Controller> list, bool inputReady);
}
