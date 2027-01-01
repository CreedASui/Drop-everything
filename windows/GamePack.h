#pragma once
#include <array>
#include <cstdint>
#include <filesystem>
#include <fstream>
#include <map>
#include <string>
#include <string_view>
#include <vector>

// The last twelve bytes of a packaged executable point to a read-only list
// of counted records. Only the boot page, game code and song scripts are
// served. Adjacent files (including files left by an old build) are ignored.
class GamePack {
    struct Slice { uint32_t offset, length; };
    std::ifstream file;
    std::map<std::wstring, Slice, std::less<>> assets;
    bool word(uint32_t& value) {
        return !!file.read(reinterpret_cast<char*>(&value), sizeof(value));
    }
    bool marker(std::string_view expected) {
        std::array<char,8> bytes{};
        return !!file.read(bytes.data(),bytes.size()) &&
               std::string_view(bytes.data(),bytes.size())==expected;
    }
public:
    static bool valid(std::string_view name) {
        if (name=="boot" || name=="game.js") return true;
        if (!name.starts_with("songs/") || !name.ends_with(".js") ||
            name.size()<=9 || name.size()>160) return false;
        return name.substr(6,name.size()-9).find_first_not_of(
            "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_")==name.npos;
    }
    bool open(const std::filesystem::path& app) {
        assets.clear();
        file=std::ifstream(app,std::ios::binary|std::ios::ate);
        if (!file) return false;
        const std::streamoff length=file.tellg();
        if (length<32 || length>0x7fffffff) return false;
        const uint32_t end=static_cast<uint32_t>(length-12);
        file.seekg(end);
        uint32_t start{},count{};
        if (!word(start) || !marker("DROPPC04") || start<64 || start>end-12) return false;
        file.seekg(start);
        if (!marker("DROPGAME") || !word(count) || count<3 || count>2048) return false;
        uint32_t pos=start+12;
        decltype(assets) found;
        for (uint32_t i=0;i<count;++i) {
            uint32_t nameSize{},size{};
            if (end-pos<8 || !word(nameSize) || !word(size)) return false;
            pos+=8;
            if (!nameSize || nameSize>160 || nameSize>end-pos ||
                !size || size>128u*1024u*1024u || size>end-pos-nameSize) return false;
            std::string name(nameSize,'\0');
            if (!file.read(name.data(),nameSize) || !valid(name)) return false;
            pos+=nameSize;
            const std::wstring key(name.begin(),name.end());
            if (!found.emplace(key,Slice{pos,size}).second) return false;
            pos+=size;
            if (!file.seekg(pos)) return false;
        }
        if (pos!=end || !found.contains(L"boot") || !found.contains(L"game.js")) return false;
        assets.swap(found);
        return true;
    }
    std::vector<uint8_t> read(std::wstring_view key) {
        const auto it=assets.find(key);
        if (it==assets.end()) return {};
        const auto [offset,size]=it->second;
        file.clear();
        std::vector<uint8_t> bytes(size);
        if (!file.seekg(offset) || !file.read(reinterpret_cast<char*>(bytes.data()),size)) return {};
        return bytes;
    }
};
