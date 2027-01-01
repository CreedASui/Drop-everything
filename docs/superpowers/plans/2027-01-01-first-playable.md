# First Playable Implementation Plan

> **For agentic workers:** Implement this plan task by task. With the superpowers plugin, use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One song you can play from start to finish, across three worlds, with a drop that feels amazing.

**Architecture:** Pure game logic (clock, judging, road shape) is separate from drawing and is covered by tests. Every object in a world is placed in road space (sideways, up, distance ahead) and bent along the road by one shared shader. Each world is drawn to its own buffer, so a flip can show two at once.

**Tech stack:** JavaScript modules, Three.js, Web Audio, esbuild, Node's built-in test runner. Python with librosa for charting, at development time only.

**Spec:** `docs/superpowers/specs/2027-01-01-drop-everything-design.md`

## Global constraints

- Four lanes, numbered 0 to 3. Default keys D, F, J, K. Space fires the meter. Esc pauses.
- The line where you hit notes never moves on screen. Notes are the brightest thing on screen.
- At most three big flashes a second. A reduced-flash setting removes shake, flashes and the tile flip.
- `npm run build` writes one file, `dist/index.html`, that works from disk with no network.
- No code, art, charts or beat data from Encore. Only the song recording carries over.
- Times are in seconds of song time. Distances are in road units.

## Review focus

1. Switching tabs or taking a call mid-song: the song pauses, and notes don't pile up as misses.
2. Bluetooth headphones: a timing setting lets the player line up notes with what they hear.
3. Holding keys before the build-up starts: still counts once the build-up begins.
4. Mashing all four keys: must not earn a streak.
5. A phone held upright: all four lanes fit on screen and can be tapped.

---

### Task 1: Chart one song from its audio

**Files:** create `tools/chart.py`, `songs/sol-de-janeiro.mp3`, `songs/sol-de-janeiro.json`, `tests/chart.test.js`

**Produces:** `{title, seconds, bpm, beats[], bars[], drops[{start,t}], stops[{t,world,palette}], env{rate,bass[],mid[],high[],loud[]}, charts{easy,normal,hard}}`, where a note is `[t, lane, hold]`.

- [x] Test `every chart is playable`: notes sorted, lanes 0 to 3, no two notes in one lane closer than 0.12 s, no note between a drop's `start - 0.35` and `t + 0.25`, no note inside a hold in the same lane.
- [x] Test `difficulties differ`: notes per second rise from easy to normal to hard, and easy has at most 2.2.
- [x] Test `drops are spaced`: at least 10 s apart, each build-up between 1.2 and 3 s, each drop within 60 ms of a bar line.
- [x] Write the tool, chart the song, run `npm test`, commit.

### Task 2: Judge hits, streaks and drops

**Files:** create `src/judge.js`, `tests/judge.test.js`

**Produces:** `new Judge(chart, difficulty)` with `down(lane, t)`, `up(lane, t)`, `advance(t)`, `fire(t)`, `state`, and an `events` queue the other modules read.

- [x] Hits: within 45 ms is perfect, within 110 ms is good, later is a miss. A press with no note near it breaks the streak only if a note is within 0.5 s in any lane.
- [x] Holds: letting go early keeps the note but loses the rest of the hold. Within 120 ms of the end counts as complete.
- [x] Drops: three or more lanes held counts as holding. Letting go within 90 ms is perfect, within 220 ms is good. Anything else misses. Keys already down when the build-up starts count.
- [x] Streak 10, 25 and 50 raise the multiplier to 2, 3 and 4. A missed drop sets `color` to 0. A normal miss never takes it below 0.35.
- [x] Meter: fills over 40 perfect hits, lasts 8 s, doubles points, can't be fired below half.
- [x] `grade()` gives S, A, B, C or D from accuracy.

### Task 3: Keep time and make the sound

**Files:** create `src/clock.js`, `src/audio.js`, `tests/clock.test.js`

**Produces:** `SongClock.at(perfMs)`, `pause()`, `resume()`, `offset`; `Sound.load()`, `play(at)`, `build(from, to)`, `drop(good)`, `muffle(amount)`, `tick(lane, perfect)`.

- [x] The clock stays within 5 ms of a simulated audio clock that jitters by 12 ms, never runs backwards, and doesn't move while paused.
- [x] Build-up, drop and muffle are filter moves on the song. The only added sounds are noise and a low thump.

### Task 4: Bend the road

**Files:** create `src/path.js`, `tests/path.test.js`

**Produces:** `samplePath(rate, distance, out)`, with `rate(d) -> [turn, climb, roll]`.

- [x] The hit line always sits at the origin, facing straight ahead. Frames stay square. Neighbouring samples are `STEP` apart within 1%.

### Task 5: Draw it

**Files:** create `src/stage.js`, `src/shaders.js`, `src/road.js`, `src/notes.js`, `src/effects.js`, `src/worlds/city.js`, `src/worlds/sea.js`, `src/worlds/space.js`

**Consumes:** Task 4's path, Task 2's events. **Produces:** `Stage.render(frame)`.

- [x] Camera: a dolly zoom around the hit line, so the line stays still while the view tightens and bursts open.
- [x] Flip: old and new worlds drawn to two buffers and swapped tile by tile over 0.8 s.
- [x] Each world: its own sky, landmark, scenery, road surface and road movement, with two color sets.
- [x] Look at stills of every world calm and at full chaos, and of every stage of a drop, before moving on.

### Task 6: Put it together

**Files:** create `src/main.js`, `src/input.js`, `src/hud.js`, `src/index.html`, `build.mjs`, `tests/browser/play.mjs`

- [x] Title, countdown, play, pause, results. Settings: timing, reduced flashes, difficulty.
- [x] `Watch it play itself` plays a perfect run.
- [x] Browser test: a perfect run scores every note and lands every drop. A run with no input ends normally at zero. Hiding the tab pauses. An upright phone shows all four lanes.

---

## Decisions made while building

- **Drops are timed to the real hit in the recording**, up to 60 ms from the averaged bar line. Players let go on what they hear.
- **Sound is tested in a real browser**, because Web Audio can't run in the Node tests.
- **Only three hits a second light up the scenery.** Every note used to flash the whole street. Measured with `tests/browser/flashes.mjs`, about 60% of the picture broke the flashing limit at the worst moment. It is now 16% at most, and the limit is 25%.
- **Deferred:** the guitar, a song menu, and resuming a few seconds earlier after a pause.
