// Exercise the native reader with the actual packed game. An optional previous
// build of the same source also checks the injected boot page byte for byte.
#include "../GamePack.h"
#include <iostream>

int wmain(int argc, wchar_t** argv) {
    if (argc!=3 && argc!=4) {
        std::cerr<<"Expected GamePackTests.exe <game.exe> <stage> [plain.exe]\n";
        return 2;
    }
    GamePack app, plain;
    if (!app.open(argv[1]) || (argc==4 && !plain.open(argv[3]))) return 3;
    const auto boot=app.read(L"boot");
    if (boot.empty() || (argc==4 && boot!=plain.read(L"boot"))) return 4;
    if (!app.read(L"songs/../game.js").empty() || !app.read(L"songs/").empty()) return 5;
    namespace fs=std::filesystem;
    const fs::path stage(argv[2]);
    size_t count=0;
    auto compare=[&](const fs::path& path) {
        const auto key=path.lexically_relative(stage).generic_wstring();
        const auto data=app.read(key);
        std::ifstream src(path,std::ios::binary);
        if (data.empty() || !src || data.size()!=fs::file_size(path)) return false;
        std::vector<uint8_t> expected(data.size());
        if (!src.read(reinterpret_cast<char*>(expected.data()),static_cast<std::streamsize>(expected.size())) ||
            expected!=data || (argc==4 && expected!=plain.read(key))) return false;
        std::wcout<<"PASS "<<key<<L" ("<<data.size()<<L" bytes)\n";
        ++count;
        return true;
    };
    if (!compare(stage/"game.js")) return 6;
    for (const auto& file : fs::directory_iterator(stage/"songs")) {
        if (file.path().extension()==".js" && !compare(file.path())) {
            std::wcerr<<L"Different bytes for "<<file.path()<<L"\n";
            return 7;
        }
    }
    if (count<2) return 8;
    std::wcout<<L"PASS "<<count<<L" scripts match the build byte for byte.\n";
    return 0;
}
