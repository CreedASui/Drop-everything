# After the Bell · Rhythm Mix

This is an update for the existing eight songs and the Low Orbit menu loop. Extract both parts into the project root so the files sit under rhythm/. Use either the two parts or the complete Game archive.

1. In your working copy run **python3 -B rhythm/merge.py --check**. It verifies the package, original audio names, song lengths, bar markers and gate times before writing any files.
2. Run **python3 -B rhythm/merge.py**. Keep the MP3s, charts, envelopes and check files together. Do not run the old autochart step over them.
3. Add the row in rhythm/AI-LOG.md to the project log. Run **npm test** and **npm run build** and check your current scene and release work. The rhythm folder is staging material. It need not ship in the build.
4. Listen to Crown of Cinders from 1:57 into the turnaround and the guitar entrance. Check Normal and Expert and then Furnace Saints at 1:44. Check the loop seam in the menu. The game and the player use their existing offsets.

The script updates only bpm, beats, kicks, env and charts in each song JSON. It retains the current title, credit, palette, flip, stops, bars, drops, road work and unknown fields. It also installs eight MP3s under songs/, eight reports under songs/checks/ and music/low-orbit.mp3. It does not change code, save data, other songs or the Suno recordings.

## Audit and editing

Timing.md gives highlights, measurements and limitations. cues/ contains the measured attacks with source labels for each difficulty. source/ is the filtered analysis and performance data. To rebuild just the note selection after merging in a development copy, run **python3 -B rhythm/groove.py --source rhythm/source --songs songs --out build/rhythm-review**. Compare its charts and check files with the installed ones before using them. Keep the installed env and kicks from the decoded MP3s.

The first-party test snapshot is e8b4987. Simulated input covers strums, white taps and gate releases, including swings with a timing offset. Physical controller and output device latency still need listening tests on the laptop.
