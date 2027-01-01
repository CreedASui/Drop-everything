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
    using Button=winrt::Windows::Gaming::Input::GamepadButtons;
    WinGuitar::Capture named;
    for (int i=0;i<3958;++i) check(!named.readGamepad(Button::None).connected);
    check(!named.readGamepad(Button::RightShoulder|Button::LeftThumbstick|Button::Paddle1).connected);
    constexpr std::array flags{Button::A,Button::B,Button::Y,Button::X,Button::LeftShoulder};
    for (int mask=31;mask>=0;--mask) {
        Button buttons=Button::None;
        for (int i=0;i<5;++i) if (mask&(1<<i)) buttons|=flags[i];
        for (int direction=-1;direction<=1;++direction) {
            const auto strum=direction<0?Button::DPadUp:direction>0?Button::DPadDown:Button::None;
            check(named.readGamepad(buttons|strum)==riffmaster::State{
                .connected=true,.frets=mask,.strum=direction});
        }
    }
    check(named.readGamepad(Button::DPadUp|Button::DPadDown)==riffmaster::State{.connected=true});
    check(named.readGamepad(Button::Menu|Button::View|Button::DPadLeft|Button::DPadRight)==
        riffmaster::State{.connected=true,.start=true,.select=true,.left=true,.right=true});
    check(named.readGamepad(Button::None)==riffmaster::State{.connected=true});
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
    check(wg.status()==L"inactive");
    wg.reset();
    check(!wg.poll().connected);
    wg.reset();
    check(wg.status()==L"inactive");
    std::cout<<"Windows.Gaming.Input passed (idle guard, 192 fret/strum sets, Gamepad, labels, hats and reset).\n";
}
