#include "DeviceList.h"
#include <algorithm>
#include <format>
#include <tuple>

namespace devices {
namespace {
std::wstring encodeName(const std::wstring& name) {
    std::wstring s=L"\"";
    for (const auto c:name) {
        if (c == L'\\' || c == L'"') s+=L'\\';
        if (c<0x20 || c>=0x7f) s+=std::format(L"\\u{:04X}",unsigned(c));
        else s+=c;
    }
    return s+L'"';
}
}
std::wstring snapshot(std::vector<Controller> list, bool inputReady) {
    std::sort(list.begin(),list.end(),[](const Controller& a, const Controller& b) {
        return std::tie(a.vid,a.pid,a.how,a.name,a.raw)<std::tie(b.vid,b.pid,b.how,b.name,b.raw);
    });
    std::wstring json=LR"({"type":"devices","list":[)";
    bool first=true;
    for (const auto& d:list) {
        if (!first) json+=L',';
        first=false;
        json+=std::format(LR"({{"name":{},"vid":"{:04X}","pid":"{:04X}","how":{})",
                          encodeName(d.name),d.vid,d.pid,encodeName(d.how));
        if (d.how==L"gameinput") json+=d.raw?LR"(,"raw":true)":LR"(,"raw":false)";
        json+=L'}';
    }
    json+=inputReady?LR"(],"gameInputReady":true})":LR"(],"gameInputReady":false})";
    return json;
}
}
