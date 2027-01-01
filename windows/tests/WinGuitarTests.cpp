#include "../WinGuitar.h"
#include <winrt/Windows.Gaming.Input.h>
#include <array>
#include <cstdlib>
#include <iostream>
#include <source_location>

static void check(bool ok, std::source_location loc=std::source_location::current()) {
    if (!ok) { std::cerr<<"Windows guitar check failed on line "<<loc.line()<<"\n"; std::exit(1); }
}

int main() {
    using Key=winrt::Windows::Gaming::Input::GameControllerButtonLabel;
    using Hat=winrt::Windows::Gaming::Input::GameControllerSwitchPosition;
    constexpr std::array labels{Key::XboxX,Key::XboxA,Key::XboxLeftBumper,Key::XboxB,Key::XboxY,
        Key::XboxUp,Key::XboxDown,Key::XboxView,Key::XboxMenu,Key::XboxRight,Key::XboxLeft,
        Key::XboxRightStickButton,Key::None};
    WinGuitar::Capture reader;
    std::array<bool,labels.size()> pressed{};
    check(!reader.read(labels,pressed,{}).connected);
    pressed[11]=pressed[12]=true;
    check(!reader.read(labels,pressed,{}).connected);
    constexpr std::array lanes{1,3,4,0,2};
    for (int mask=31;mask>=0;--mask) {
        for (int i=0;i<5;++i) pressed[lanes[i]]=(mask&(1<<i))!=0;
        for (int direction=-1;direction<=1;++direction) {
            pressed[5]=direction<0;
            pressed[6]=direction>0;
            check(reader.read(labels,pressed,{})==riffmaster::State{
                .connected=true,.frets=mask,.strum=direction});
        }
    }
    pressed={};
    check(reader.read(labels,pressed,{})==riffmaster::State{.connected=true});
    pressed[7]=pressed[8]=pressed[9]=true;
    check(reader.read(labels,pressed,{})==riffmaster::State{.connected=true,.start=true,.select=true,.right=true});
    pressed={};
    for (int i=0;i<=8;++i) {
        const std::array hats{static_cast<Hat>(i)};
        reader={};
        const auto state=reader.read(labels,pressed,hats);
        check(state.connected==(i!=0));
        check(state.strum==(i==1||i==2||i==8?-1:i>=4&&i<=6?1:0));
        check(state.left==(i>=6) && state.right==(i>=2&&i<=4));
        check(state.tilt==0 && state.whammy==0);
    }
    check(reader.read(labels,{},{})==riffmaster::State{});
    check(!reader.read(labels,pressed,{}).connected);
    WinGuitar wg;
    wg.reset();
    check(!wg.poll().connected);
    wg.reset();
    std::cout<<"Windows.Gaming.Input passed (idle guard, 96 fret/strum sets, labels, hats and reset).\n";
}
