#pragma once

#include <functional>
#include <filesystem>
#include <memory>
#include <string>

// Keep this object and all calls on the host's UI thread. Poll regularly while
// the page is ready. Each callback receives a complete JSON state snapshot.
class GuitarInput {
public:
    using Sink = std::function<void(const std::wstring&)>;

    GuitarInput();
    ~GuitarInput();
    bool Start(const std::filesystem::path& data); // True even without a guitar when the API is ready.
    void Poll(const Sink& emit);
    bool Connected() const;

private:
    struct Impl;
    std::unique_ptr<Impl> impl_;
};
