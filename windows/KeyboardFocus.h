#pragma once

#include "PhysicalKey.h"
#include <format>
#include <string>

// Keep the diagnostic overlay independent of the page's input preference.
// A diagnostics subscription alone should never change keyboard ownership.
struct KeyboardFocus {
    bool requested{}, panel{};

    bool hold() const { return requested || panel; }
    bool request(std::wstring_view msg) {
        if (msg==LR"({"type":"keyboard","hold":true})") requested=true;
        else if (msg==LR"({"type":"keyboard","hold":false})") requested=false;
        else if (msg==LR"({"type":"guitar-panel","open":true})") panel=true;
        else if (msg==LR"({"type":"guitar-panel","open":false})") panel=false;
        else return false;
        return true;
    }
    std::wstring status(bool active) const {
        return std::format(LR"({{"type":"keyboard","hold":{},"active":{}}})",hold(),active);
    }
    std::wstring key(UINT msg, WPARAM vk, LPARAM lp, bool inFront, bool ownsFocus) const {
        if (!hold() || !inFront || !ownsFocus || (msg!=WM_KEYDOWN && msg!=WM_KEYUP)) return {};
        const auto name=physical::code(vk,lp);
        if (name.empty()) return {};
        const bool down=msg==WM_KEYDOWN;
        return std::format(LR"({{"type":"key","code":"{}","down":{},"repeat":{}}})",
                           std::wstring(name.begin(),name.end()),down,down && (lp&(1LL<<30)));
    }
};
