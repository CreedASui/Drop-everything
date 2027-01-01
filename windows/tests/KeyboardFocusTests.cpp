#include "../KeyboardFocus.h"
#include <iostream>
#include <source_location>
#include <cstdlib>

static void check(bool ok, std::source_location where=std::source_location::current()) {
    if (!ok) { std::cerr << "Keyboard routing failure at " << where.line() << "\n"; std::exit(1); }
}

int main() {
    KeyboardFocus k;
    constexpr LPARAM d=0x20<<16;
    check(!k.hold() && k.key(WM_KEYDOWN,'D',d,true,true).empty());
    check(!k.request(LR"({"type":"guitar-check-on"})") && !k.hold());
    check(!k.request(LR"({"type":"keyboard","hold":"true"})"));
    check(k.request(LR"({"type":"guitar-panel","open":true})") && k.hold());
    check(k.status(true)==LR"({"type":"keyboard","hold":true,"active":true})");
    check(k.key(WM_KEYDOWN,'D',d,true,true)==LR"({"type":"key","code":"KeyD","down":true,"repeat":false})");
    check(k.key(WM_KEYDOWN,'D',d|(1LL<<30),true,true)==LR"({"type":"key","code":"KeyD","down":true,"repeat":true})");
    check(k.key(WM_KEYUP,'D',d|(3LL<<30),true,true)==LR"({"type":"key","code":"KeyD","down":false,"repeat":false})");
    check(k.key(WM_KEYDOWN,'D',d,true,false).empty() && k.key(WM_KEYDOWN,'D',d,false,true).empty());
    check(k.key(WM_KEYDOWN,VK_F11,0x57<<16,true,true).empty());
    check(k.key(WM_SYSKEYDOWN,VK_F4,0x3e<<16,true,true).empty());
    check(k.key(WM_KEYDOWN,VK_ESCAPE,1<<16,true,true).find(L"Escape")!=std::wstring::npos);
    check(k.request(LR"({"type":"keyboard","hold":true})"));
    check(k.request(LR"({"type":"guitar-panel","open":false})") && k.hold());
    check(k.status(false)==LR"({"type":"keyboard","hold":true,"active":false})");
    check(k.request(LR"({"type":"guitar-panel","open":true})"));
    check(k.request(LR"({"type":"keyboard","hold":false})") && k.hold());
    check(k.request(LR"({"type":"guitar-panel","open":false})") && !k.hold());
    check(k.status(true)==LR"({"type":"keyboard","hold":false,"active":true})");
    std::cout<<"Keyboard focus passed (guitar, overlay, releases, inactive and system keys).\n";
}
