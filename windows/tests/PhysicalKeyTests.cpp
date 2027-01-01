#include "../PhysicalKey.h"
#include <array>
#include <cstdlib>
#include <iostream>
#include <source_location>

namespace {
constexpr LPARAM message(unsigned scan, unsigned flags=0) {
    return static_cast<LPARAM>((scan<<16)|flags|1u);
}
void check(bool ok, std::source_location line=std::source_location::current()) {
    if (!ok) {
        std::cerr<<"Physical key mapping failed at line "<<line.line()<<"\n";
        std::exit(1);
    }
}
}

int main() {
    using physical::code;
    check(code('D',message(0x20))=="KeyD");
    check(code('F',message(0x21))=="KeyF");
    check(code('J',message(0x24))=="KeyJ");
    check(code('K',message(0x25))=="KeyK");
    check(code(VK_SPACE,message(0x39))=="Space");
    check(code(VK_ESCAPE,message(1))=="Escape");
    check(code(VK_F1,message(0x3b))=="F1");
    check(code(VK_F2,message(0x3c))=="F2");
    check(code(VK_F4,message(0x3e))=="F4");
    check(code(VK_F4,message(0x3e,1u<<29)).empty());
    check(code(VK_F11,message(0x57)).empty());
    check(code('A',message(0x10))=="KeyQ");
    check(code('Q',message(0x1e))=="KeyA");
    check(code('Y',message(0x2c))=="KeyZ");
    check(code('Z',message(0x15))=="KeyY");
    check(code(VK_OEM_102,message(0x56))=="IntlBackslash");
    check(code(VK_SHIFT,message(0x2a))=="ShiftLeft");
    check(code(VK_SHIFT,message(0x36))=="ShiftRight");
    check(code(VK_NUMLOCK,message(0x145))=="NumLock");
    check(code(VK_PAUSE,message(0x45))=="Pause");
    check(code(VK_NUMPAD8,message(0x48))=="Numpad8");
    check(code(VK_UP,message(0x48))=="Numpad8");
    struct Pair { unsigned scan; WPARAM key; std::string_view regular, extended; };
    constexpr Pair pairs[]{
        {0x1c,VK_RETURN,"Enter","NumpadEnter"},{0x1d,VK_CONTROL,"ControlLeft","ControlRight"},
        {0x35,VK_DIVIDE,"Slash","NumpadDivide"},{0x38,VK_MENU,"AltLeft","AltRight"},
        {0x47,VK_HOME,"Numpad7","Home"},{0x48,VK_UP,"Numpad8","ArrowUp"},
        {0x49,VK_PRIOR,"Numpad9","PageUp"},{0x4b,VK_LEFT,"Numpad4","ArrowLeft"},
        {0x4d,VK_RIGHT,"Numpad6","ArrowRight"},{0x4f,VK_END,"Numpad1","End"},
        {0x50,VK_DOWN,"Numpad2","ArrowDown"},{0x51,VK_NEXT,"Numpad3","PageDown"},
        {0x52,VK_INSERT,"Numpad0","Insert"},{0x53,VK_DELETE,"NumpadDecimal","Delete"}
    };
    for(const auto& pair:pairs) {
        check(code(pair.key,message(pair.scan))==pair.regular);
        check(code(pair.key,message(pair.scan|0x100))==pair.extended);
    }
    check(code(VK_VOLUME_MUTE,message(0x120)).empty());
    check(code(VK_MEDIA_PLAY_PAUSE,message(0x122)).empty());
    check(code(VK_PACKET,message(0x20)).empty());
    check(code('D',message(0)).empty());
    check(code('D',message(0x1ff)).empty());
    unsigned mapped=0;
    for (unsigned scan=0;scan<512;++scan) {
        const auto name=code('D',message(scan));
        check(name==code('D',message(scan,0x40000005)));
        check(name==code('D',message(scan,0xc0000000)));
        if(!name.empty()) {
            ++mapped;
            check(name.find_first_not_of("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789")==name.npos);
        }
    }
    check(mapped>=100);
    std::cout<<"Physical keyboard passed ("<<mapped<<" mapped positions, all 512 scans, repeat, release and layout checks).\n";
}
