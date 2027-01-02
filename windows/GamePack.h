#pragma once
#include <windows.h>
#include <wincrypt.h>
#include <algorithm>
#include <array>
#include <cstdint>
#include <filesystem>
#include <fstream>
#include <map>
#include <string>
#include <string_view>
#include <vector>
#pragma comment(lib, "crypt32.lib")

// The last twelve bytes of a packaged executable point to a read-only list
// of counted records. Only the boot page, game code and song scripts are
// served. Adjacent files (including files left by an old build) are ignored.
class GamePack {
    static constexpr uint32_t maxAsset = 128u*1024u*1024u;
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
    // Undo windows/song-assets.mjs only for this request. The boot page,
    // update feed and WebView all see the original, hashed JavaScript.
    static std::vector<uint8_t> songScript(std::wstring_view key, const uint8_t* audio, DWORD size) {
        if (!size) return {};
        std::string prefix = "(window.SONGS||={})[\"";
        // valid() restricted the filename to safe ASCII when opening the pack.
        for (wchar_t ch : key.substr(6,key.size()-9)) prefix += static_cast<char>(ch);
        prefix += "\"]=\"";
        const DWORD encoded = 4*((size+2)/3);
        if (prefix.size()+encoded+1 > maxAsset) return {};
        std::vector<uint8_t> script(prefix.size()+encoded+1);
        std::copy(prefix.begin(),prefix.end(),script.begin());
        DWORD capacity = encoded+1;
        if (!CryptBinaryToStringA(audio,size,CRYPT_STRING_BASE64|CRYPT_STRING_NOCRLF,
                reinterpret_cast<char*>(script.data()+prefix.size()),&capacity) || capacity!=encoded) return {};
        script.back() = '"'; // replace the NUL terminator with the closing quote
        return script;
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
                !size || size>maxAsset || size>end-pos-nameSize) return false;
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
        static constexpr std::string_view tag{"\0DROPAUD1",9};
        if (key.starts_with(L"songs/") && bytes.size()>=tag.size() &&
                std::equal(tag.begin(),tag.end(),bytes.begin()))
            return songScript(key,bytes.data()+tag.size(),size-static_cast<DWORD>(tag.size()));
        return bytes;
    }
};
