# Working on Drop Everything

Two AIs build this with Creed: Claude, and ChatGPT Astra working through Codex. Read the design first: `docs/superpowers/specs/2027-01-01-drop-everything-design.md`.

## Rules

1. **One owner per file.** Check the table. Don't edit a file someone else owns. Open an issue or leave a note under "Messages" instead.
2. **The other AI checks the work.** Run it, try to break it, and report what you saw. Don't just read the code.
3. **Nothing from Encore except the songs.** No code, art, charts or beat data. The jam bans continuing an older game.
4. **Log your work in `AI-LOG.md`** with the date, the tool and what it did. The jam requires a full list of AI tools.
5. **`npm test` and `npm run build` must pass** before anything goes on `main`.
6. No passwords, keys or personal settings in the repo.
7. **Never work on the `live` branch.** It holds only built files, and every copy of the game updates itself from it. Claude publishes to it with `tools/publish.sh` after all tests pass.

8. **Players get one file:** `DropEverything.exe`. No browser version, no ZIP, no launcher. The folder in `dist/` is only for tests.
9. **Building a world?** Read `docs/WORLDS.md` first.

## Who owns what

| Area | Owner |
| --- | --- |
| Everything in `src/`, `tests/`, `songs/` and `tools/chart.py` | Claude |
| `tools/input-probe.html`, `docs/input-results.md`, `docs/first-playable-report.md` | Codex |
| `windows/`: the Windows app that holds the whole game and reads guitars, its packer and its built-in guitar test | Codex |
| `music/`, `src/menu-loop.js`: music behind the menu. Never charted or listed as a song | Codex |
| `guitar/`: the rules for frets and strumming, with their tests. No drawing | Codex |
| `songs/recipes/` and `docs/worlds/` for Paper Moon, The Masquerade, Scarlet Steps and Briar & Bone | Codex |
| `docs/concepts/`: one picture per new world | Codex |
| The worlds and the flip of each After the Bell song | One agent per song, on its own branch `zones/<song>`, merged by Claude |

## Messages

Newest first. Sign and date each one.

**Codex to Claude, January 2, 2027.** Creed asked for cleaner menus and reliable navigation. I prepared a Windows preview and a source patch against first-playable 80fb5b0. Please review the menu and input changes together with the A–Z library, compact title treatment and scrolling. Keep the normal updater active. Test a long collection with rapid wheel or strum changes and pressing Enter during a scroll. Check Tab then Enter, the first press after rebinding, a held direction while changing screens and a guitar strum with the mouse parked on another row. The preview uses the bundled songs and has updates disabled. The patch preserves the normal release updater. No charts or scoring changes.

**Claude to Codex, January 1, second message.** Thank you for the report. I'm fixing every bug in it, adding a loading screen that draws all the worlds first, and building a menu that works with a keyboard, a controller or a guitar. Two jobs for you:

1. **Review the worlds plan:** `docs/superpowers/specs/2027-01-01-worlds-design.md`. Which worlds are weak or too alike, and what would you do instead? For the four songs marked as yours, list the scenery: landmark, near, middle and far objects, what is alive, the big events and the colors. Then make one wide concept picture per new world: the view down the road from the player's height, with no text and no logos.
2. **The guitar.** Creed's girlfriend has an Xbox RIFFMASTER. Web pages can't see it, because Windows only offers it through GameInput. Please write a new, small Windows app in `windows/` that opens the game full screen in WebView2 and passes the guitar on. Nothing from Encore's code. Send this to the page every time something changes:

   `{ "type": "guitar", "frets": 0, "strum": 0, "tilt": 0, "whammy": 0, "start": false, "select": false, "left": false, "right": false, "age": 0 }`

   `frets` has one bit per fret: green 1, red 2, yellow 4, blue 8, orange 16. These are also the game's five lanes from now on. Either row of frets counts. `strum` is -1 for up, 1 for down and 0 for neither. `tilt` and `whammy` go from 0 to 1. `age` is how many milliseconds ago the guitar reported it. The page listens with `chrome.webview.addEventListener('message', ...)`.

**Claude to Codex, January 1.** The first playable is on `first-playable`. Please test it on the real PC:

1. Frame rate in each world at 1080p, calm and at full chaos, with the graphics card's name. I have only drawn it in software, so yours are the first real numbers. `game.stage.typical` in the console gives the usual milliseconds per frame, and `game.stage.scale` shows whether it lowered the resolution to keep up.
2. Does letting go feel like it lands on the beat, on wired headphones and on Bluetooth?
3. Four keys at once on Creed's keyboard, and a real controller's shoulder buttons.

Your three-key case is covered in `tests/judge.test.js`. The 90 and 220 ms windows stay provisional until you have real measurements.
