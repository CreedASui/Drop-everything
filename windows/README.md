# Drop Everything for Windows

The player downloads one file, **DropEverything.exe**. It starts the game full screen. The game and songs are embedded, so no browser, server or folder setup is needed. WebView2 is the app's internal renderer. The packaged game can use the existing game update feed and the same user settings. The native executable itself needs a new download when the Windows host changes.

Press F2 at the menu to test both fret rows, strumming, tilt and whammy. Receiver detected means Windows sees the USB device. Guitar connected means the game is receiving instrument data. Press Escape to close the panel. F1 shows the software licenses. F11 toggles full screen and Alt + F4 closes the game.

## Build

The small executable in windows/bin is a build input. Do not distribute it on its own. After building the game from the project root, run

```sh
node windows/package-pc.mjs "dist/Drop Everything" "dist/live/DropEverything.exe"
```

The packer includes the generated boot page, verified game and song scripts, input panel, Three.js and Anybody notices and the four Microsoft notices. The resulting executable reads the assets directly from its own file. Do not distribute the test directory or a browser starter. Run the same command against a frozen game folder for a jam build without a live feed.

The PC packer checks the original script hashes first. An exact `window.SONGS` wrapper is stored as a nine-byte `\0DROPAUD1` tag and raw audio under the same `songs/<id>.js` name. GamePack rebuilds the script on demand with the original padding and no line breaks. Other scripts and the update feed keep their original bytes. A previous host still builds a plain pack, and the new host reads both formats.

**Release checks.** When integrating this branch, apply `git apply windows/reader-integration.patch` once from the repo root. The two external pack readers must call `expandSongs` from `windows/song-assets.mjs` on their record dictionaries before hashing or serving scripts. The patch only adds that step in `tools/check-exe.mjs` and `tests/browser/app.mjs`. The manifest and all comparisons stay the same.

Run `node --test windows/tests/song-assets.test.mjs` on any build machine. On Windows, `-GameHtml` together with `-Check` also compares every native script response with the staged file. For a comparison including the injected boot page, run `windows/.build/obj/GamePackTests.exe <compact.exe> <stage-folder> <plain.exe>` against two packs built from the same stage.

To rebuild the x64 host use PowerShell 7, Visual Studio with Desktop development with C++, the Windows SDK, Node and the WebView2 Evergreen Runtime.

```powershell
./windows/build.ps1 -Check
./windows/build.ps1 -GameHtml "./dist/Drop Everything/Drop Everything.html" -Check
```

Use -Cache to select an existing SDK folder, -OutDir for outputs, or -Dependencies to select a different node_modules directory. The build checks pinned NuGet package hashes. The first command tests the embedded monitor. The second produces a standalone game under PC and checks full screen, audio startup, the controller message bridge, the actual game scene and Quit. Use the host from the output root, without an embedded game, to refresh windows/bin. The PC subfolder holds the player build.

## Input

Windows 1.0.7 keeps keyboard focus on the native game window while the game requests guitar input or F2 is open. The last F2 line shows the actual keyboard owner. When the game is in front, it should say **Keyboard: host**. A renderer label means the embedded page still has focus. Inactive means another window is in front.

The game requests this with `{type:"keyboard", hold:true}` and releases it with `hold:false`. The F2 overlay has an independent `guitar-panel` request. Ordinary controller play uses WebView2 focus. The host reports `{type:"keyboard", hold, active}` and forwards physical `{type:"key", code, down, repeat}` messages to the local game only when its own window is focused and in front. F11 and Alt+F4 stay in Windows. No global keyboard hooks, key logging or external input tools are used.

Windows 1.0.6 waits for a digital control before selecting an input source. An idle 32-byte 0x20 report with a resting tilt, an empty report or a change to an analog axis alone can no longer block the other readers. Once a source delivers a press, the game follows that source through releases, chords and swings. Losing focus or unplugging clears held inputs.

For the Xbox RIFFMASTER (0E6F/0248), the main GameInput reader prefers an installed v4 runtime and can use the packaged version. The Windows system reader and a direct Windows.Gaming.Input.Custom GIP listener also check for input while the game is in front. The GIP listener runs inside the game, accepts only input message 0x20 from that model and sends no commands. A Windows.Gaming.Input Gamepad view or labeled buttons can supply the five frets and strum if the raw readers stay idle. These button-only readings use `canTilt:false`. Release the frets at gates in that mode.

Press F2 at the menu. A check mark stays on each tested fret until the panel closes. The panel separates distinct GameInput readings from changes to the data and controls. It shows the direct receiver and Windows button reader status. A single in-memory comparison sample allows showing which byte positions changed without disclosing their values. No report data is written to disk or uploaded.

PlayStation RIFFMASTER (0E6F/0249 and 024A) uses foreground Raw Input. XInput slots are checked on a worker and accepted only when the subtype is a guitar. A dedicated guitar takes priority. The receiver scan checks known USB devices and HID controller metadata without exposing device paths or serial numbers. No controller drivers are installed by the game.

After installing a chrome.webview message listener the game posts {type:'guitar-ready'} to request the latest state. The host posts devices snapshots with fields gameInputReady and list. Entries contain name, vid, pid, how (usb, hid, gameinput or xinput) and, for GameInput, the advertised raw capability. Guitar reports include connected, frets (green 1 to orange 16), strum (-1 up, 1 down), normalized tilt and whammy, start, select, left, right and age in milliseconds. An Xbox receiver is playable after a digital control is observed. Lift to 80% to swing and lower to 55% to rearm.

For troubleshooting, --guitar-check opens the built-in monitor. --test-monitor tests that monitor, and --self-test tests the packed game. Exit 3 is a passing test without a detected instrument, 0 means a supported device was seen, 4 indicates GameInput failed to start, 1 or 2 indicates startup failure or a timeout. Automated tests cannot verify an individual physical receiver.

When the installed runtime lacks the v4 interface, the app stores verified copies of the Microsoft GameInput redistributable and its helper under the user's local Drop Everything cache. WebView2 renders from the private local origin only. The host prevents external navigation, ignores adjacent game scripts and exposes no native objects. See [GameInput redistribution](https://docs.xbox.com/build/core-features/common/input/overviews/input-agility-redistributable), [controller subtypes](https://learn.microsoft.com/windows/win32/xinput/xinput-and-controller-subtypes) and [WebView2 local content](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution).
