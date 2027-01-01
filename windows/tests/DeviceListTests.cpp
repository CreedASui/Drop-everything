#include "../DeviceList.h"
#include <algorithm>
#include <iostream>
int main() {
    using devices::snapshot;
    if (snapshot({},false)!=LR"({"type":"devices","list":[],"gameInputReady":false})") return 1;
    std::vector<devices::Controller> list{
        {L"RIFFMASTER",0x0e6f,0x0248,L"gameinput",true},
        {L"A\"B\\C\n\u00E9",1,2,L"hid"}};
    auto before=snapshot(list,true);
    if (before!=LR"({"type":"devices","list":[{"name":"A\"B\\C\u000A\u00E9","vid":"0001","pid":"0002","how":"hid"},{"name":"RIFFMASTER","vid":"0E6F","pid":"0248","how":"gameinput","raw":true}],"gameInputReady":true})") return 2;
    std::reverse(list.begin(),list.end());
    if (before!=snapshot(list,true)) return 3;
    list.back().raw=false;
    if (before==snapshot(list,true)) return 4;
    list.pop_back();
    if (before==snapshot(list,true)) return 5;
    std::cout<<"Controller snapshots passed (IDs, escaping, ordering, capability and removal).\n";
    return 0;
}
