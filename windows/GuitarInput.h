#pragma once

#include "DeviceList.h"
#include <functional>
#include <filesystem>
#include <memory>
#include <string>
#include <string_view>

// Keep this object and all calls on the host's UI thread. Poll regularly while
// the page is ready. Each callback receives a complete JSON state snapshot.
class GuitarInput {
public:
    using Sink = std::function<void(const std::wstring&)>;

    GuitarInput();
    ~GuitarInput();
    bool Start(const std::filesystem::path& data); // True even without a guitar when the API is ready.
    // Diagnostic USB enumeration can see a receiver even when GameInput cannot.
    void SetReceiverPresent(bool present);
    void SetGameFocused(bool foreground);
    void Poll(const Sink& emit, bool fallbackActive=false);
    // The first call returns an initial snapshot, including an empty one.
    // Later calls leave out untouched unless the controller inventory changed.
    bool TakeControllers(std::vector<devices::Controller>& out);
    bool Connected() const;
    std::wstring Diagnostics(bool focused, bool fallback, std::wstring_view buttons=L"inactive",
                             bool xinput=false, bool hostFocus=false) const;

private:
    struct Impl;
    std::unique_ptr<Impl> impl_;
};
