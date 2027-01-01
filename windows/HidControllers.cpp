#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include <windows.h>
#include <setupapi.h>
#include <hidsdi.h>
#include <initguid.h>
#include <devpkey.h>

#include "HidControllers.h"
#include "GuitarMapping.h"
#include <array>
#include <cstdint>
#include <memory>
#include <string>
#include <string_view>
#include <utility>

namespace devices {
namespace {

constexpr bool gameUsage(unsigned page, unsigned usage) {
    switch (page) {
    case HID_USAGE_PAGE_GENERIC:
        return usage == HID_USAGE_GENERIC_GAMEPAD || usage == HID_USAGE_GENERIC_JOYSTICK ||
               usage == HID_USAGE_GENERIC_MULTI_AXIS_CONTROLLER;
    case HID_USAGE_PAGE_GAME:
        return (usage >= 1 && usage <= 3) || usage == HID_USAGE_GAME_FORMFITTING_GAMEPAD;
    case HID_USAGE_PAGE_SIMULATION:
        return (usage >= 1 && usage <= 12) || (usage >= 0x20 && usage <= 0x25);
    default:
        return false;
    }
}
static_assert(gameUsage(1, 4) && gameUsage(1, 5) && gameUsage(1, 8));
static_assert(!gameUsage(1, 2) && !gameUsage(1, 6) && !gameUsage(0x0c, 1));

// Some receivers expose a vendor collection even while the guitar is idle.
// Report a known receiver as a device, without implying playable raw input.
constexpr bool knownReceiver(unsigned page, uint16_t vid, uint16_t pid) {
    return (page == 0 || page >= 0xff00) && riffmaster::Matches(vid, pid);
}
static_assert(knownReceiver(0xff01, 0x0e6f, 0x0248));
static_assert(!knownReceiver(1, 0x0e6f, 0x0248) && !knownReceiver(0xff01, 0x0e6f, 1));

// Only extract four hex digits after a known label. Never expose instance
// IDs, serial numbers or HID paths to the page.
constexpr uint16_t idAfter(std::wstring_view ids, std::wstring_view tag) {
    auto pos = ids.find(tag);
    if (pos == ids.npos) return 0;
    pos += tag.size();
    if (ids.size() - pos < 4) return 0;
    unsigned value = 0;
    for (auto c : ids.substr(pos, 4)) {
        if (c >= L'0' && c <= L'9') value = value * 16 + (c - L'0');
        else if (c >= L'A' && c <= L'F') value = value * 16 + (c - L'A') + 10;
        else return 0;
    }
    return static_cast<uint16_t>(value);
}
static_assert(idAfter(L"HID\\VID_0E6F&PID_0248", L"VID_") == 0x0e6f);
static_assert(idAfter(L"HID\\VID_0E6F&PID_0248", L"PID_") == 0x0248);
static_assert(idAfter(L"PID_023", L"PID_") == 0 && idAfter(L"PID_XYZ1", L"PID_") == 0);

// An Xbox receiver can be a vendor-specific USB device with no HID gamepad.
// A USB row means the dongle is present, not that the guitar sent any input.
// PS IDs match drivers/hid/hid-ids.h, USB_DEVICE_ID_PDP_PS[45]_RIFFMASTER.
constexpr std::wstring_view receiverName(uint16_t vid, uint16_t pid) {
    if (vid != 0x0e6f) return {};
    switch (pid) {
    case 0x0248: return L"Xbox RIFFMASTER receiver";
    case 0x0249: return L"PS5 RIFFMASTER receiver";
    case 0x024a: return L"PS4 RIFFMASTER receiver";
    default: return {};
    }
}
static_assert(receiverName(0x0e6f, 0x0248) == L"Xbox RIFFMASTER receiver");
static_assert(receiverName(0x0e6f, 0x0249) == L"PS5 RIFFMASTER receiver");
static_assert(receiverName(0x0e6f, 0x024a) == L"PS4 RIFFMASTER receiver");
static_assert(receiverName(0x045e, 0x0248).empty() && receiverName(0x0e6f, 0x024b).empty());

constexpr bool receiverNode(std::wstring_view ids) {
    // Composite interfaces (&MI_XX) belong to the parent USB receiver.
    return ids.starts_with(L"USB\\VID_") && ids.find(L"&MI_") == ids.npos &&
           !receiverName(idAfter(ids, L"VID_"), idAfter(ids, L"PID_")).empty();
}
static_assert(receiverNode(L"USB\\VID_0E6F&PID_0248&REV_0102"));
static_assert(!receiverNode(L"USB\\VID_0E6F&PID_0248&MI_00"));
static_assert(!receiverNode(L"HID\\VID_0E6F&PID_0248"));
static_assert(!receiverNode(L"USB\\VID_0E6F&PID_024") && !receiverNode(L"USB\\VID_0E6F&PID_0001"));

std::wstring hardwareIds(HDEVINFO set, SP_DEVINFO_DATA& node) {
    // This is REG_MULTI_SZ. Preserve embedded nulls to search all entries.
    std::wstring ids(2048, L'\0');
    DWORD type{}, size{};
    if (!SetupDiGetDeviceRegistryPropertyW(set, &node, SPDRP_HARDWAREID, &type,
            reinterpret_cast<PBYTE>(ids.data()), static_cast<DWORD>(ids.size()*sizeof(wchar_t)),
            &size) || type != REG_MULTI_SZ) return {};
    ids.resize(size / sizeof(wchar_t));
    for (auto& c : ids)
        if (c >= L'a' && c <= L'z') c = static_cast<wchar_t>(c - L'a' + L'A');
    return ids;
}

void usbReceivers(std::vector<Controller>& result) {
    const auto set = SetupDiGetClassDevsW(nullptr, L"USB", nullptr, DIGCF_PRESENT | DIGCF_ALLCLASSES);
    if (set == INVALID_HANDLE_VALUE) return;
    const std::unique_ptr<void, decltype(&SetupDiDestroyDeviceInfoList)> info(set, SetupDiDestroyDeviceInfoList);
    SP_DEVINFO_DATA node{};
    node.cbSize = sizeof(node);
    for (DWORD i = 0; SetupDiEnumDeviceInfo(set, i, &node); ++i) {
        const auto ids = hardwareIds(set, node);
        if (!receiverNode(ids)) continue;
        const auto vid = idAfter(ids, L"VID_"), pid = idAfter(ids, L"PID_");
        Controller row{std::wstring(receiverName(vid, pid)), vid, pid, L"usb"};
        DEVPROPTYPE type{};
        DWORD problem{};
        if (SetupDiGetDevicePropertyW(set, &node, &DEVPKEY_Device_ProblemCode, &type,
                reinterpret_cast<PBYTE>(&problem), sizeof(problem), nullptr, 0) &&
            (type == DEVPROP_TYPE_UINT32 || type == DEVPROP_TYPE_INT32) && problem != 0) {
            row.name += L" (Device Manager code " + std::to_wstring(problem) + L")";
        }
        result.push_back(std::move(row));
    }
}

void inspect(HDEVINFO set, SP_DEVICE_INTERFACE_DATA& item, std::vector<Controller>& result) {
    DWORD bytes{};
    SetupDiGetDeviceInterfaceDetailW(set, &item, nullptr, 0, &bytes, nullptr);
    if (bytes < sizeof(SP_DEVICE_INTERFACE_DETAIL_DATA_W)) return;
    auto storage = std::make_unique<BYTE[]>(bytes);
    auto detail = reinterpret_cast<SP_DEVICE_INTERFACE_DETAIL_DATA_W*>(storage.get());
    detail->cbSize = sizeof(*detail);
    SP_DEVINFO_DATA node{};
    node.cbSize = sizeof(node);
    if (!SetupDiGetDeviceInterfaceDetailW(set, &item, detail, bytes, nullptr, &node)) return;

    const auto ids = hardwareIds(set, node);
    auto page = idAfter(ids, L"HID_DEVICE_UP:");
    const auto usage = idAfter(ids, L"_U:");
    if (page == HID_USAGE_PAGE_GENERIC && (usage == 2 || usage == 6 || usage == 7)) return;
    if (ids.find(L"HID_DEVICE_SYSTEM_KEYBOARD") != ids.npos ||
        ids.find(L"HID_DEVICE_SYSTEM_MOUSE") != ids.npos) return;
    auto vid = idAfter(ids, L"VID_"), pid = idAfter(ids, L"PID_");
    // The PnP usage is still useful when a driver denies opening its collection.
    bool controller = gameUsage(page, usage) || ids.find(L"HID_DEVICE_SYSTEM_GAME") != ids.npos;
    std::array<wchar_t, 128> product{};

    // Metadata only. No reads, writes or exclusive access, even during play.
    const HANDLE raw = CreateFileW(detail->DevicePath, 0, FILE_SHARE_READ | FILE_SHARE_WRITE,
                                   nullptr, OPEN_EXISTING, 0, nullptr);
    if (raw != INVALID_HANDLE_VALUE) {
        const std::unique_ptr<void, decltype(&CloseHandle)> handle(raw, CloseHandle);
        PHIDP_PREPARSED_DATA data{};
        if (HidD_GetPreparsedData(raw, &data)) {
            HIDP_CAPS caps{};
            if (HidP_GetCaps(data, &caps) == HIDP_STATUS_SUCCESS) {
                page = caps.UsagePage;
                controller = gameUsage(page, caps.Usage);
            }
            HidD_FreePreparsedData(data);
        }
        if (!controller && page != 0 && page < 0xff00) return;
        HIDD_ATTRIBUTES attrs{};
        attrs.Size = sizeof(attrs);
        if (HidD_GetAttributes(raw, &attrs)) {
            if (attrs.VendorID) vid = attrs.VendorID;
            if (attrs.ProductID) pid = attrs.ProductID;
        }
        if (!controller && !knownReceiver(page, vid, pid)) return;
        if (!HidD_GetProductString(raw, product.data(), sizeof(product))) product.front() = 0;
        product.back() = 0;
    }
    if (!controller && !knownReceiver(page, vid, pid)) return;
    result.push_back({product[0] ? product.data() : L"HID game controller", vid, pid, L"hid"});
}
}

std::vector<Controller> enumerateHid() {
    std::vector<Controller> result;
    usbReceivers(result);
    GUID hid{};
    HidD_GetHidGuid(&hid);
    const auto set = SetupDiGetClassDevsW(&hid, nullptr, nullptr, DIGCF_PRESENT | DIGCF_DEVICEINTERFACE);
    if (set == INVALID_HANDLE_VALUE) return result;
    const std::unique_ptr<void, decltype(&SetupDiDestroyDeviceInfoList)> info(set, SetupDiDestroyDeviceInfoList);
    SP_DEVICE_INTERFACE_DATA item{};
    item.cbSize = sizeof(item);
    for (DWORD index = 0; SetupDiEnumDeviceInterfaces(set, nullptr, &hid, index, &item); ++index)
        inspect(set, item, result);
    return result;
}
}
