# Drop Everything

Hold every key through the build-up, let go on the drop, and the whole world flips.

A rhythm game for AI Game Jam 2027, started January 1, 2027.

## Play

**[Download DropEverything.exe](https://github.com/CreedASui/Drop-everything/raw/live/DropEverything.exe)** and double-click it. That one file is the whole game for Windows 10 and 11. It opens full screen, and there is nothing to install.

Windows may warn you the first time, because the app isn't signed. Choose **More info**, then **Run anyway**. With internet, the game picks up the newest version each time it starts. Without internet, it still works.

To build it yourself:

```sh
npm install
npm run build
```

The game is then `dist/live/DropEverything.exe`. The folder `dist/Drop Everything` is only for the tests.

| | Keyboard | Controller | Guitar |
| --- | --- | --- | --- |
| Green, red, yellow, blue, orange | S, D, F, J, K | LT, LB, RB, RT, A | Frets, with a strum |
| Hold for the drop | Every key | Every button | Every fret |
| Chaos | Space | Y | Tilt |
| Pause | Esc | Menu | Start |

Every button can be changed under **Controls**. For a guitar, plug in its USB receiver, turn the guitar on and press a fret. **F2** in the menu shows what Windows finds and what the guitar sends. F11 turns full screen on and off, and F1 shows the licenses.

If you hear the music late, raise **Timing** in the options.

## Work on it

- `npm test` checks the charts, judging, clock and road.
- `npm run test:play` plays the real page in Chrome. Needs Playwright.
- `npm run test:update` checks that updating works and can't break the game.
- `npm run test:flashes` measures flashing against the photosensitivity limit. Run it after changing any lights.
- `npm run look -- stills 1280x720 12.5,20,34` saves pictures of a perfect run at those times.
- `python3 tools/chart.py songs/recipes/sol-de-janeiro.json` rebuilds the chart. Needs librosa and ffmpeg.

`tools/publish.sh` puts the newest build on the `live` branch, where the download link points and where every copy of the game looks for updates. `npm run build -- --jam` makes the version for the jam, which never updates.

Start with `AGENTS.md` if you are an AI, and the design in `docs/superpowers/specs`.

## Credits

Songs by Creed, made with Suno. Menu music: Low Orbit, made with OpenAI Sound and prepared by Codex. Built with [Three.js](https://threejs.org) (MIT). Typeface: [Anybody](https://github.com/Etcetera-Type-Co/Anybody) (SIL Open Font License). Every AI contribution is in `AI-LOG.md`.
