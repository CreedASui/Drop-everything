#include "../GipInput.h"
#include <iostream>
#include <chrono>
#include <thread>

int main() {
    using namespace std::chrono_literals;
    gip_detail::Queue q;
    std::array<uint8_t,32> payload{0,0,18};
    int first=1,second=2;
    auto write=[&](uint64_t now){ q.report(&first,0x20,payload,now); };
    q.enable(true);
    for (int i=0;i<3958;++i) write(10);
    if (q.take(10)) return 1;
    payload[5]=1;
    q.report(&first,0,payload,11);
    q.report(&first,0x21,payload,11);
    q.report(&first,0x20,std::span(payload).first(9),11);
    if (q.take(11)) return 2;
    write(12);
    write(13);
    payload[1]=2; write(14);
    payload[1]=0; payload[6]=16; write(15);
    payload[5]=payload[6]=0;
    q.report(&second,0x20,payload,16);
    q.lost(&second);
    write(17);
    auto a=q.take(18),b=q.take(18),c=q.take(18),d=q.take(18);
    if (!a||a->frets!=1||a->tilt!=18||!b||b->strum!=1||!c||c->frets!=17||
        c->strum||!d||!d->connected||d->frets||q.take(18)) return 3;
    q.lost(&first);
    if (q.take(19)!=riffmaster::State{} || q.take(19)) return 4;
    payload[1]=1; write(20);
    q.enable(false); write(21); q.enable(true);
    if (q.take(21)) return 5;
    write(22);
    if (q.take(222)!=riffmaster::State{} || q.take(222)) return 6;
    for (int i=0;i<65;++i) { payload[1]=uint8_t(1+i%2); write(300); }
    if (q.take(300)!=riffmaster::State{} || q.take(300)) return 7;
    GipInput input;
    if (input.status()!=L"inactive" || input.next()) return 8;
    input.setActive(true);
    for (int i=0;i<150 && input.status()==L"starting";++i) std::this_thread::sleep_for(20ms);
    std::wcout << L"GIP queue passed. WinRT factory status: " << input.status() << L"\n";
    input.setActive(false);
    if (input.status()!=L"inactive" || input.next()) return 9;
    return 0;
}
