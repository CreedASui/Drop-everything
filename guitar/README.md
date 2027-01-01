# Five-fret guitar

The portable module is `guitar.js`. The main game supplies a judge and draws the targets. This preview also includes a separate adapter for the first playable so the player can test the rules before the main game changes over.

## Scoring

- Read the live five-element `guitar.held` array for the preview in green, red, yellow, blue, orange order. A normal press only lights the matching receptor.
- An ordinary note or chord needs the right combination plus a fresh strum. A held strum cannot repeat. Up and down are equivalent. Other active sustains may stay held.
- Author optional notes as `[t, lane, hold, 1]` on Hard and Expert and set the note's `white` flag in the judge. These singles accept a fresh matching fret press, even with an earlier finger down, or a normal strum. A second strum within 60 ms of a successful tap cannot double-score it. A chord still requires a strum.
- A pick may precede the matching fingers by up to 60 ms. The original pick has to be within 110 ms of the note. Its timestamp determines the grade.
- Hold at least three frets by 350 ms before the drop. Lift the neck on the beat. A rise of 20 percentage points from your playing angle (for example, 7% to 27%) is enough. Up to half of the rise can start before the ±220 ms window. Holding the neck up or lifting the frets alone cannot land a swing.
- Away from gates, lift by 32 points for Chaos. Lower the neck by at least 20 points before lifting again. The first reading after a pause or reconnect sets the starting angle.

## Integration

The judge's `up(lane, t, canRelease = true)` must clear an ended grip without scoring when the third argument is false. Guitar calls `release(t)` directly on the swing, using the same hold requirement, timing and rewards as a keyboard release. Keys, regular controllers and Watch retain their default release gesture.

Guitars default to `canTilt = true`. Only for input paths without a tilt channel, set `guitar.canTilt = false` or pass `canTilt: false` on each packet and display LET GO. A stationary tilt value alone never enables this fallback.

Create a new `Guitar(judge)` for each run. Forward every timestamped state change through `guitar.report(packet, t)` with calibrated song seconds. Once per frame call `judge.advance(guitar.advance(t))` in guitar mode. This keeps a late but valid pick alive while waiting for the fingers. Limit the deferral to expiry if the game splits out a separate miss clock. Always pass actual song time to visuals and sound.

On pause, disconnect and blur call `guitar.letGo(t)` first. The judge can supply `cancelGuitarInput(t)` to discard grips and sustains without awarding hits or drops. Send a real all-up report before rearming. Do not convert a disconnect into five ordinary releases.

## Local preview

Run `node --test guitar/guitar.test.mjs`. To build a separate five-lane HTML with the original Sol de Janeiro assets and dependencies already present at the first playable commit 2fc0726, use `node guitar/preview-build.mjs <original-checkout> <output.html>`. The conversion only affects the bundle in memory. The original chart attack times, holds and chord groups are preserved, with five-column positioning and optional taps assigned to fast single-note changes on Hard. Expert flags are supported by the module. The older preview has Easy, Normal and Hard.

Use A S D F G as frets and either arrow up or down to strum. Space fires chaos and Esc pauses. The Windows bridge adds the physical guitar controls. The main controller and keyboard modes are separate from this preview.
