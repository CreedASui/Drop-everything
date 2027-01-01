# Drop Everything

Hold every key through the build-up, let go on the drop, and the whole world flips.

A rhythm game for AI Game Jam 2027, started January 1, 2027.

## Play

[Download Drop-Everything.zip](https://github.com/CreedASui/Drop-everything/raw/live/Drop-Everything.zip), unzip it anywhere, and double-click **DropEverything.exe**. It opens full screen and reads an Xbox RIFFMASTER guitar. Without the app, **Play in the browser** opens it in Edge or Chrome. With internet, it picks up the newest version each time it starts.

To build it yourself:

```sh
npm install
npm run build
```

The game folder is then in `dist/Drop Everything`.

| | Keyboard | Controller | Touch |
| --- | --- | --- | --- |
| Lanes | D, F, J, K | L2, L1, R1, R2 | Four strips across the screen |
| Hold for the drop | All four keys | All four shoulders | Thumbs down anywhere |
| Chaos | Space | Bottom or left face button | Chaos button |
| Pause | Esc | Menu | Leave the page |

If you hear the music late, raise **Timing** on the start or pause screen.

## Work on it

- `npm test` checks the charts, judging, clock and road.
- `npm run test:play` plays the real page in Chrome. Needs Playwright.
- `npm run test:update` checks that updating works and can't break the game.
- `npm run test:flashes` measures flashing against the photosensitivity limit. Run it after changing any lights.
- `npm run look -- stills 1280x720 12.5,20,34` saves pictures of a perfect run at those times.
- `python3 tools/chart.py songs/recipes/sol-de-janeiro.json` rebuilds the chart. Needs librosa and ffmpeg.

`tools/publish.sh` puts the newest build on the `live` branch, where every copy of the game looks for it. `npm run build -- --jam` makes the version for the jam, which never updates.

Start with `AGENTS.md` if you are an AI, and the design in `docs/superpowers/specs`.

## Credits

Songs by Creed, made with Suno. Built with [Three.js](https://threejs.org) (MIT). Typeface: [Anybody](https://github.com/Etcetera-Type-Co/Anybody) (SIL Open Font License). Every AI contribution is in `AI-LOG.md`.
