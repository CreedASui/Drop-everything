# Drop Everything for Windows

The player downloads one file, **DropEverything.exe**. It starts the game full screen. The game and songs are embedded, so no browser, server or folder setup is needed. WebView2 is the app's internal renderer. The packaged game can use the existing game update feed and the same user settings. The native executable itself needs a new download when the Windows host changes.

Press F2 at the menu to test both fret rows, strumming, tilt and whammy. Receiver detected means Windows sees the USB device. Guitar connected means the game is receiving instrument data. Press Escape to close the panel. F1 shows the software licenses. F11 toggles full screen and Alt + F4 closes the game.

## Build

The small executable in windows/bin is a build input. Do not distribute it on its own. After building the game from the project root, run

```sh
node windows/package-pc.mjs "dist/Drop Everything" "dist/live/DropEverything.exe"
```

The packer includes the generated boot page, verified game and song scripts, input panel, Three.js and Anybody notices and the four Microsoft notices. The resulting executable reads the assets directly from its own file. Do not distribute the test directory or a browser starter. Run the same command against a frozen game folder for a jam build without a live feed.

To rebuild the x64 host use PowerShell 7, Visual Studio with Desktop development with C++, the Windows SDK, Node and the WebView2 Evergreen Runtime.

```powershell
./windows/build.ps1 -Check
./windows/build.ps1 -GameHtml "./dist/Drop Everything/Drop Everything.html" -Check
```

Use -Cache to select an existing SDK folder, -OutDir for outputs, or -Dependencies to select a different node_modules directory. The build checks pinned NuGet package hashes. The first command tests the embedded monitor. The second produces a standalone game under PC and checks full screen, audio startup, the controller message bridge, the actual game scene and Quit. Use the host from the output root, without an embedded game, to refresh windows/bin. The PC subfolder holds the player build.

## Input

Windows 1.0.5 accepts unnumbered and 0x20 input reports after the Xbox RIFFMASTER hardware IDs match. It polls the device's supported input types and checks the latest state after draining history. A USB entry or a raw capability alone does not prove receipt of live input. F2 displays report IDs and lengths, counts of decoded samples (including repeated polls), and counts of actual state changes. No input reports are uploaded or written to disk.

If GameInput supplies no usable report, Windows.Gaming.Input can read labeled buttons from the same receiver. This path waits for a real press and signals `canTilt:false`. Release the frets at the gate in that mode. Motion and whammy still use the full guitar reader. The focus check accepts the foreground game window and its embedded child. The hidden startup test passes a simulated unnumbered yellow fret through the actual Controls listener.

Xbox RIFFMASTER (0E6F/0248) uses the bundled GameInput reader. A missing raw capability flag no longer blocks a valid instrument report. When a known receiver stays silent, the game can try Windows GameInput as a fallback. PlayStation RIFFMASTER (0E6F/0249 and 024A) uses foreground Raw Input. XInput slots are checked on a worker and accepted only when the subtype is a guitar. A dedicated guitar takes priority. The receiver scan checks known USB devices and HID controller metadata without exposing device paths or serial numbers. No controller drivers are installed by the game.

After installing a chrome.webview message listener the game posts {type:'guitar-ready'} to request the latest state. The host posts devices snapshots with fields gameInputReady and list. Entries contain name, vid, pid, how (usb, hid, gameinput or xinput) and, for GameInput, the advertised raw capability. Guitar reports include connected, frets (green 1 to orange 16), strum (-1 up, 1 down), normalized tilt and whammy, start, select, left, right and age in milliseconds. Only real decoded reports indicate playable input. Lift to 80% to swing and lower to 55% to rearm.

For troubleshooting, --guitar-check opens the built-in monitor. --test-monitor tests that monitor, and --self-test tests the packed game. Exit 3 is a passing test without a detected instrument, 0 means a supported device was seen, 4 indicates GameInput failed to start, 1 or 2 indicates startup failure or a timeout. Automated tests cannot verify an individual physical receiver.

The app stores verified copies of the Microsoft GameInput redistributable and its helper under the user's local Drop Everything cache. WebView2 renders from the private local origin only. The host prevents external navigation, ignores adjacent game scripts and exposes no native objects. See [GameInput redistribution](https://docs.xbox.com/build/core-features/common/input/overviews/input-agility-redistributable), [controller subtypes](https://learn.microsoft.com/windows/win32/xinput/xinput-and-controller-subtypes) and [WebView2 local content](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution).
