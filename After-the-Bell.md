# After the Bell

Eight original instrumentals for **Drop Everything** · 24:58 · five frets · 64 gates

Start with **Crown of Cinders** at 1:59 for the fast guitar, **The Ninth Toll** at 1:53 for the clock breaking open, or **The Last Portcullis** at 1:53 for the siege. The listen column gives the start of a 15-second preview. Select a title to open its timed set design.

| Track | Time | Sound | Listen | Easy / Normal / Hard / Expert | Scene |
|---|---:|---|---:|---|---|
| [The Last Portcullis](docs/worlds/the-last-portcullis.md) | 3:05 | Medieval siege overture | 1:53 | 120 / 204 / 555 / 1122 | A falcon carrying the castle pennant races a wave of destruction from a sleepy market to the last standing tower. |
| [The Ninth Toll](docs/worlds/the-ninth-toll.md) | 3:06 | Infernal clockwork nocturne | 1:53 | 110 / 307 / 471 / 880 | Each toll releases a different part of the devil trapped inside a city-sized clock. |
| [Ash Circuit](docs/worlds/ash-circuit.md) | 3:09 | Volcanic speed metal | 0:50 | 174 / 309 / 1090 / 1573 | Twin riders chase the last strip of solid ground around a volcano while the race course erupts behind them. |
| [The Wolves of May](docs/worlds/the-wolves-of-may.md) | 3:07 | May Day folk metal | 1:53 | 101 / 275 / 506 / 730 | A ribbon from a village dance leads a pack of silver wolves through the roots of a tree that carries the seasons. |
| [Furnace Saints](docs/worlds/furnace-saints.md) | 3:06 | Industrial symphonic metal | 1:45 | 141 / 270 / 733 / 982 | Deep below a factory city, three infernal engines cast a giant iron angel that refuses to stay on its plinth. |
| [Black Sail Sunrise](docs/worlds/black-sail-sunrise.md) | 3:06 | A privateer’s orchestral chase | 1:53 | 116 / 258 / 494 / 791 | A fleet chases the rising sun into the throat of a storm and emerges sailing across the sky. |
| [Neon Perihelion](docs/worlds/neon-perihelion.md) | 3:08 | Orbital breakbeat concerto | 1:54 | 106 / 232 / 628 / 1190 | A courier glider steals a thread of light from a star and stitches the broken halves of a night city together. |
| [Crown of Cinders](docs/worlds/crown-of-cinders.md) | 3:12 | Baroque guitar finale | 1:59 | 111 / 276 / 723 / 1355 | An enormous king tries to play the world like a harpsichord until the keys revolt and dismantle his throne. |

## Play the eight tracks

1. Merge the contents of both parts into the project root. Part I contains the first four songs, this index and the audio manifest. Part II contains the last four. The single Game archive contains both parts. No engine or setlist file is included.
2. In `src/songs.js`, keep the existing imports and add the block below. Append the eight identifiers to the existing `SONGS` array once, keeping any songs already there. The packer checks the literal JSON filenames to decide which MP3s to include.

```js
import theLastPortcullis from '../songs/the-last-portcullis.json';
import theNinthToll from '../songs/the-ninth-toll.json';
import ashCircuit from '../songs/ash-circuit.json';
import theWolvesOfMay from '../songs/the-wolves-of-may.json';
import furnaceSaints from '../songs/furnace-saints.json';
import blackSailSunrise from '../songs/black-sail-sunrise.json';
import neonPerihelion from '../songs/neon-perihelion.json';
import crownOfCinders from '../songs/crown-of-cinders.json';

// Append inside the SONGS array, after a comma
theLastPortcullis, theNinthToll, ashCircuit, theWolvesOfMay, furnaceSaints, blackSailSunrise, neonPerihelion, crownOfCinders
```

3. Run `npm test` and `npm run build` in the game checkout. Check the generated manifest for each song. Play the start, a successful gate, a missed gate and the last chord. Keep the song clock as the reference for play, seeks and restarts. The audio in each MP3 is the full stereo mix.
4. The chart is ready to use. Only regenerate it when editing the recording or chart. The inputs live in `songs/recipes`, the measured coverage in `songs/checks`. Preserve the traced beat grid even when fast picking suggests a double-time pulse. Use the game's existing white tap notes on the higher levels. Keep the normal fret and strum rule for other guitar notes.

## Art pass

Each chart already routes through registered worlds. The eight scene sheets propose three custom sets each, two palettes per set and a transition. The JSON cue files beside them are reference data. The game does not read those files automatically.

- Build and register a set in `src/worlds/index.js` before using its key. Switch both the recipe and the chart to the planned keys and palettes when ready. Prewarm the sets before the first note. Reuse meshes and materials across visits.
- Follow gate outcomes. Start the incoming action when `stage.next` selects a new stop, then let `stage.at` take over when the 0.72-second flip completes. Fire each detail once at the indicated bar if its set is active. Keep the current world on a miss. Skip stale details after seeking. Keep passive music reactions alive in any world.
- Drive weight with `uMusic.x`, melodic motion with `.y`, sparks with `.z` and overall intensity with `.w`. Use `uPulse` for kick, beat and bar. Give the scene a second layer of motion as `uStay` grows during a long visit. Reserve the largest optional events for high `uLife`. In calm mode use silhouettes and shade shifts.
- Keep the five lanes readable. Clear the corridor inside 5.5 units of the center line below y = 11. Put posts at least 7 units out. Aim for a low skyline and repeating sections of 300 or 600 units at the base speed of 42 units per second. Keep white highlights for the notes. Avoid full-screen flashes. Budget up to 60 draws and 700,000 triangles per world. Test with `npm run test:worlds` and `npm run test:flashes` after the art pass.

## Audio and verification

48 kHz stereo masters, MP3 game mixes, edited endings using each track's own performance. The eight tracks measure -17.6 LUFS integrated each. The highest decoded true peak is -2.6 dBTP. [Audio checksums and levels](After-the-Bell.json).

The game's chart suite passed 113 checks. All 160 software guitar runs passed, five per difficulty and track, across 16,933 charted note heads. Physical guitar and final packaged playtesting remain with the integrated build.

## Production credit

Suggested entry for the project AI log

| Date | Tools | Work |
|---|---|---|
| 2027-01-01 | OpenAI Codex and OpenAI Sound | Created eight original instrumental recordings, edited endings, matched loudness, analyzed the mixes, built four five-fret charts per song with Drop Everything tools, prepared timed scenery briefs and replayed guitar inputs in software. |
