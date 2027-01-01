# Drop Everything on Windows

The ready-to-run x64 launcher is [bin/DropEverything.exe](bin/DropEverything.exe). Keep the [license files](bin/licenses/) with packaged copies. The launcher includes the guitar tester. The game's HTML is distributed separately.

Put **DropEverything.exe** beside **Drop Everything.html** in the extracted game folder. Keep **game.js** and the **songs** folder there too. Double-click the executable to open the game full screen. F11 or the in-game button switches between full screen and windowed mode. Alt + F4 closes the app. The game page handles its own updates. The launcher never installs an updater or changes the game files.

Open the executable on its own for a live guitar check. When the game is present, use `DropEverything.exe --guitar-check` or the optional **Check Guitar.cmd**. The Xbox RIFFMASTER receiver must be connected to the same PC. Try both fret rows, both strum directions, a quick re-strum, tilt, whammy and unplugging while holding green.

This is a Windows x64 build. It uses the [WebView2 Evergreen Runtime](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution). It carries the Microsoft GameInput runtime and helper inside the executable. On first use it writes those two files to the user's local Drop Everything cache and verifies them against the embedded copies before loading. No driver installation or administrator rights are needed. If the input runtime fails, the page still opens for keyboard play.

## Build and verify

Use PowerShell 7, Visual Studio with Desktop development with C++, the Windows SDK and the Evergreen WebView2 Runtime. From the root run

```powershell
./windows/build.ps1 -Check
./windows/build.ps1 -GameHtml "./dist/Drop Everything/Drop Everything.html" -Check
```

The first command tests the embedded monitor. The second tests the game folder from first-playable 75546ae or later. It copies the built HTML, game.js and song scripts beside the executable. Earlier single-file builds can pass `-GameHtml ./dist/index.html`. Use `-OutDir` to select a fresh output directory. The default is `windows/.build/Drop Everything`. Keep the accompanying Microsoft licenses and notices with the distribution and include the licenses for the game's assets.

The build fetches pinned SDK archives from NuGet and checks their SHA-256 hashes. For an offline rebuild, supply an existing SDK folder with `-Cache`. The launcher uses the pinned GameInput v4 interface. It keeps Microsoft's two unmodified x64 runtime files together and loads the verified library by absolute path.

The checks cover 1,024 combinations of two fret rows, strum directions, button and analog ranges, release, disconnect and reconnection. A hidden WebView2 check opens the real page and passes a synthetic guitar frame to a JavaScript listener and back. Exit 0 means a supported device was enumerated, 3 means the bridge passed without a device, 4 means GameInput failed to start. Exit 1 or 2 means startup failed or timed out. Device detection cannot verify the physical controls.

## Interface

The WebView2 process requests the high-performance GPU and allows audio startup from guitar controls. Its self-test checks Web Audio without a mouse click. The folder test waits for the actual game and initial song to finish preparing. Use `DropEverything.exe --self-test` for that check or `--test-monitor` to test the embedded monitor in isolation.

After registering a message listener, the page can call `chrome.webview.postMessage({ type: 'guitar-ready' })` to request an immediate snapshot. This also works after downloading an update. To toggle full screen post `{ type: 'fullscreen' }`.

From version 1.0.2, the active game page can close the app with `chrome.webview.postMessage({ type: 'quit' })`. This uses the same shutdown path as Alt + F4. The host leaves the Windows key and Alt + Tab alone. The executable, taskbar and window use `game.ico`. The hidden game test checks the window icons and finishes by sending the Exit command through WebView2.

The game listens to `window.chrome.webview` message events. The bridge uses a single local origin, rejects unexpected navigations and sends only guitar state changes. The two fret rows share a five-bit mask starting at green 1 and ending at orange 16. Strum is −1 for up, 0 for center and 1 for down. Tilt and whammy are normalized. The state also includes start, select, left, right, connected and age in milliseconds from the GameInput timestamp.

The reader targets the Xbox RIFFMASTER receiver with vendor/product 0E6F/0248. Synthetic checks cannot confirm a particular physical guitar. The game page runs at `https://drop-everything.example/Drop%20Everything.html` inside WebView2. Only the entry page, game.js and songs/*.js are served from the game folder. Song filenames may contain letters, numbers, underscores and hyphens. The app rejects top-level redirects, frame navigations, new windows and permission requests.

See [Microsoft GameInput redistribution](https://docs.xbox.com/build/core-features/common/input/overviews/input-agility-redistributable), [WebView2 local content](https://learn.microsoft.com/en-us/microsoft-edge/webview2/reference/win32/icorewebview2_3), [WebView2 security](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/security) and [Xbox guitar packet reference](https://github.com/TheNathannator/PlasticBand/blob/main/Docs/Instruments/5-Fret%20Guitar/Rock%20Band/Xbox%20One.md).
