#pragma once

#include "DeviceList.h"
#include <vector>

namespace devices {
// Snapshot for the device-change worker. No input subscriptions are created.
std::vector<Controller> enumerateHid();
}
