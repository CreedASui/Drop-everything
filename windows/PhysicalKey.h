#pragma once
#include <windows.h>
#include <string_view>

namespace physical {
// For the focused game window's WM_KEYDOWN/UP and WM_SYSKEYDOWN/UP only.
// Bits 16..23 identify the physical key. Bit 24 denotes the E0 prefix.
// Layout-dependent characters, repeat counts and key-up flags are irrelevant.
// https://learn.microsoft.com/windows/win32/inputdev/wm-keydown
// https://developer.mozilla.org/docs/Web/API/UI_Events/Keyboard_event_code_values
inline std::string_view code(WPARAM vk, LPARAM lp) noexcept {
    const auto bits=static_cast<ULONG_PTR>(lp);
    if (vk==VK_F11 || (vk==VK_F4 && (bits & (1u<<29))) ||
        vk==VK_PACKET || vk==VK_PROCESSKEY || (vk>=VK_BROWSER_BACK && vk<=VK_LAUNCH_APP2))
        return {};
    const auto scan=(bits>>16)&0x1ffu;
    static constexpr std::string_view standard[]{
        /* 00 */ {}, "Escape", "Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6",
        /* 08 */ "Digit7", "Digit8", "Digit9", "Digit0", "Minus", "Equal", "Backspace", "Tab",
        /* 10 */ "KeyQ", "KeyW", "KeyE", "KeyR", "KeyT", "KeyY", "KeyU", "KeyI",
        /* 18 */ "KeyO", "KeyP", "BracketLeft", "BracketRight", "Enter", "ControlLeft", "KeyA", "KeyS",
        /* 20 */ "KeyD", "KeyF", "KeyG", "KeyH", "KeyJ", "KeyK", "KeyL", "Semicolon",
        /* 28 */ "Quote", "Backquote", "ShiftLeft", "Backslash", "KeyZ", "KeyX", "KeyC", "KeyV",
        /* 30 */ "KeyB", "KeyN", "KeyM", "Comma", "Period", "Slash", "ShiftRight", "NumpadMultiply",
        /* 38 */ "AltLeft", "Space", "CapsLock", "F1", "F2", "F3", "F4", "F5",
        /* 40 */ "F6", "F7", "F8", "F9", "F10", "Pause", "ScrollLock", "Numpad7",
        /* 48 */ "Numpad8", "Numpad9", "NumpadSubtract", "Numpad4", "Numpad5", "Numpad6", "NumpadAdd", "Numpad1",
        /* 50 */ "Numpad2", "Numpad3", "Numpad0", "NumpadDecimal", {}, {}, "IntlBackslash", {},
        /* 58 */ "F12", "NumpadEqual"
    };
    if (scan<sizeof(standard)/sizeof(standard[0])) return standard[scan];
    switch (scan) {
    case 0x073: return "IntlRo";
    case 0x07d: return "IntlYen";
    case 0x07e: return "NumpadComma";
    case 0x11c: return "NumpadEnter";
    case 0x11d: return "ControlRight";
    case 0x135: return "NumpadDivide";
    case 0x138: return "AltRight";
    case 0x145: return "NumLock";
    case 0x147: return "Home";
    case 0x148: return "ArrowUp";
    case 0x149: return "PageUp";
    case 0x14b: return "ArrowLeft";
    case 0x14d: return "ArrowRight";
    case 0x14f: return "End";
    case 0x150: return "ArrowDown";
    case 0x151: return "PageDown";
    case 0x152: return "Insert";
    case 0x153: return "Delete";
    case 0x15d: return "ContextMenu";
    default: return {};
    }
}
}
