# Building a world

One file in `src/worlds/` is one world. The best examples are the three of Crown of Cinders: `royalJack.js`, `emberCourt.js` and `cinderOrrery.js`. Read at least two of them next to this page, and `src/kit.js`, `src/shaders.js` and `src/worlds/giants.js` too.

## Where things are

Everything is placed in **road space**: `x` is sideways, `y` is up, and `d` is the distance along the road. The engine bends all of it along the road, so never place anything in normal 3D space.

- The player moves 42 units a second on Expert, and slower on easier levels. In your code that is `SPEED`, and in GLSL `uSpeed`. Only read `SPEED` while building a world, never when a file loads. The camera is about 4.6 high, and the road is 8.7 wide, with four or five lanes (`laneLines(x, ln)` draws them).
- `prop(w, { shape, items, loop: 300 })` repeats its items every 300 units, about 7 seconds. Use `loop: 600` for big sights, so they feel rare.
- An item is in front of the player by `mod(d - SPEED * songTime, loop) - 26`. It passes the player when that is 0.
- **Keep the road clear.** Nothing solid between x -5.5 and 5.5 below y 11, and nothing that covers the notes. Gates and bridges may cross above, and posts may stand from x 7 outwards.
- A shape's front is +z, and it faces the player. `at: [x, y, d, turn]`, `size: [x, y, z, 0]`, `r: [four random numbers]`.

## The pieces

`src/kit.js` has the building blocks: `box`, `tube`, `ball`, `hoop`, `taper`, `turned` (a vase shape), `sheet` (any surface from a formula), `loft` (a tube along a curve, thick and thin: arms, necks, horns, bodies), `curve`, `around`, `ramp`, `stalk` and `finger` (cheap branches), `pearl` and `bead` (tiny balls). `kit([[shape, part], ...])` joins them, and the paint code asks `is(vPart, 2.)` to give each part its own look.

In **paint** you set `col`. You have `N` (the surface direction), `V` (towards the eye), `vU` (the point on the shape before sizing), `vQ` (after sizing), `vW` (in the world), `vS` (distance ahead), `vR` (the four random numbers) and `uP[0..7]` (the palette).

In **vertex** you can move `q` (the point), `n` (its direction), `A` (the place), `yaw` and `s` (distance ahead).

`uVisit` is 0 on the first visit to your world, 1 on the second and so on, and `uStay` starts at 0 each time. Use them to tell the song's story. `visits(song, 'name')` gives the same visits to your own code. GLSL functions for **vertex** go in `w.move`, and the ones for **paint** in `w.glsl`. Big sculptures that several worlds share are in `giants.js`.

For the music: `uPulse.x` kick, `.y` beat, `.z` bar, `uMusic` bass, mid, high and loudness, `uBar` which bar it is, `uStay` seconds since the player arrived, and `uLife` from 0 to 1 as the streak grows. A world should look calm at 0 and wild at 1.

## The ground and the sky

- `strip(w, { height })` bends the ground into hills: GLSL for how high it is at `x` and `d`, and the paint gets its slope as `N`. `snow.js` keeps the same formula twice, as `ground(x, d)` for placing things and as `rise(x, d)` for the shaders, so nothing floats. Use hills that repeat every 300, like the props.
- Only the lowest part of the sky is ever on the screen. With `h = d.y / length(d.xz)`, put the horizon at 0, mountains up to .1, one big sight up to .23, and the sun, moon or northern lights between .1 and .3. Anything higher is never seen.
- A fixed sight that ends a visit (the rose window, the heart of the cave, the snowflake) uses `loop: 0` at the distance of the drop plus 13, and `s = min(s, 236.)` so that it waits at the far end. Behind the gate it opens by itself, with burning edges, so a player who failed the drop never drives into it. That works for props with `loop: 0` and at most 24 items. A sight made of more parts says `alone: true`, and something that should stay there says `alone: false`.

## What the board does

- **Small moves** (`src/rides.js`): `moves(song, 'name', [...], room)` takes a list on the bars of the music. `{ bar: 4, up: 8 }` jumps, `{ from: 14 }` dives in at the start, `{ bar: 8, shake: 1 }` slams. `bar` counts from the arrival, or back from the build-up if it's negative. Two moves never overlap. Rides get shorter to make room for a few small moves in every stay, and a slam takes the nearest bar that is free, but some moves are still left out, so write `?.mid ?? -999` when something in the scenery belongs to one.
- **Big rides** (`src/tracks.js`): looping, spring (two loopings), twister, slalom, hill and corkscrew. They fill every stay by themselves, in another order for every song. `room` says what fits: 'low' under a roof (only corkscrews), 'tall' between walls with open sky, 'wide' where nothing stands in the way. `{ bar: 4, ride: 'twister', hand: -1, visit: 1 }` asks for one. Most of them go 40 to 90 units up, and the player sees the world from above and upside down, so its ground has to reach far to both sides.
- **Calm:** `TWIST` in `src/tracks.js` is how much the board leans, tilts and shakes, compared with a real roller coaster. It is .2, because Creed found the twisting much too strong. Only loopings turn the board over. The `bank` of a world is multiplied with it too, and a slam only makes the board tremble, so let the thing that falls do the show.
- **Meeting things:** `spots(ride, ['loop'], [.2, .5])` gives the places where the player comes by on a ride, and when. `gust(x, y, s)` is the wind of the board, `thrown(v, t)` the arc of something thrown, `boardAt(s)` where the board is above the road.
- **Making room:** put `clear(ride, items)` around arches and bridges, so that none stands in the way of a ride.
- `node tests/browser/rides.mjs <song>` lists what the road does and when, and `sh tools/rides.sh out.jpg <song> <world>` shows pictures of every ride.

**Chaos** switches gravity off (`src/loose.js`): everything beside the road floats and falls back at the end, without any work in the world itself. Give a `prop` the option `fixed: true` when it must never move. `node tests/browser/loose.mjs` checks that nothing floats over the board, and `-chaos=19.5` in the flags of the picture tools starts chaos at that time.

## What makes a world great

Players see it for ten to twenty seconds at 150 km/h, and voters see three seconds of it in a trailer. So:

1. **One big idea, next to the road.** Say it in one sentence, the way somebody in a stream chat would: "giant hands play the keyboard you're driving on". It repeats, it moves with the music, and it's close enough to be big. Everything else supports it.
2. **One sight at the far end.** It waits there for the whole visit, does something on the beat, grows at the end, and the player flies into it or through it on the drop. It has to read as a shape at 150 pixels high: a clear outline, and three or four flat areas of color, light against dark. No fine pattern on it.
3. **Somebody lives there.** Dancers, riders, fans, animals. They move on their own and on the beat, and they react when `uLife` is high.
4. **The song's story.** Each stop has an arrival and a detail with a time. Use `uVisit` and `uStay` for them, so nothing happens if the player misses the gate.
5. **Something at every distance.** Small things next to the road, bigger things behind, the far sight, and a sky with its own sights. Detail comes from paint, not triangles.
6. **Rare events.** A rocket, a whale, a string that snaps and tilts the whole place (`bank` can do that at one moment).
7. **Chaos.** From `uLife` .6 to 1, something changes that everybody notices.

Mistakes that cost time in the first worlds:

- **Too much color.** The engine makes colors stronger, so a gold machine turned into flat yellow, and a blue room into flat blue. Give most things a quiet material (dark steel, graphite, ivory, grey stone, dark wood), and let two accent colors glow. Gold looks rich as a thin line on dark metal, not as a whole surface.
- **Too much pattern.** Cracks, stripes or lights on every surface turn into noise. Keep the floor next to the road dark and calm, so the notes win.
- **Things that hide each other.** Fingers in a row along the road look like one finger. Spread parts sideways, as the player sees them.
- **Pointed or blocky ends.** Use `cap: true` on a `loft`, and enough sides for things that come close.
- **Holes.** Ground has to reach the walls, or the sky shows through.
- **Everything on the beat at once.** Alternate left and right, or send waves down the road.

## Limits

- **No color may go below 0.** Mirrored copies have negative heights, so use `abs(vQ.y)` there. A subtraction or a long gradient can do it too.
- **Keep white for the notes.** The engine dims a road that is too bright, but white fog or white neon around it still hides the notes.
- At most 60 objects and 600,000 triangles for a whole world. Things that repeat use `loop: 300`, because items for every visit add up. A far sight needs only one copy: put the ends of its visits into `r` and pick one with `uVisit`, as the king does in `emberCourt.js`.
- **No flashing.** At most 25% of the picture may change brightness more than three times a second. Multiply lights near the player by `passing(vS)`. Keep `hitLight` on big surfaces under 0.3.
- Every color comes from the palette or is a plain material, such as gold or wood. Give each world two palettes if the song visits it twice.

- **GLSL in templates:** no backticks, also not in comments. Numbers from JavaScript need `.toFixed(2)`. Functions can't be defined inside `vertex` or `paint`, so they go in `w.move` or `w.glsl`. One doesn't see the other.

## Tools

`sh tools/look.sh out.jpg ash-circuit 5,20,40` builds, takes pictures at those times and puts them on one sheet, with any shader errors. `sh tools/check-worlds.sh ash-circuit` runs every check. `python3 tools/use-worlds.py ash-circuit key1 key2 --flip name` gives a song the worlds of its plan. The rest works on its own, after `npm run build` and with `CHROME` set to your Chrome:

| Command | What it does |
| --- | --- |
| `node tests/browser/look.mjs out 1600x900 16.9,73.9 hard` | Pictures of a perfect run at those song times |
| the same with `hard-only=13,14` | Just those objects |
| the same with `hard-song=paper-moon` | A song that isn't on the setlist yet |
| `node tests/browser/model.mjs out.jpg sea 14 item=1 far=22` | One object from four sides. `side=` and `lift=` move the aim, `stay=` is for things that come by once |
| `node tests/browser/sane.mjs -song=paper-moon` | **Run this every time.** Finds colors below black and broken numbers, which turn into blazing white clouds on a real graphics card |
| `node tests/browser/clear.mjs 15,21,76` | Measures how well the notes stand out from the road |
| `node tests/browser/cost.mjs sea` | Triangles and copies of every object |
| `node tests/browser/flashes.mjs 12.6,20,28` | Measures flashing |
| `node tests/browser/ready.mjs` | Nothing may be built during a song |
| `node tests/browser/draws.mjs` | Counts draws, and checks that held lines show |

## Adding a world or a flip

1. Put the world in `src/worlds/<key>.js`, with the key from the song's plan in `docs/worlds/`, and add it to the song's own section in `src/worlds/index.js`, twice. Its name there is what players read in the menu: two or three words, like "Ember court".
2. A flip is a file in `src/flips/`, added to the song's section in `src/flips.js`. It lasts .72 seconds. The notes are drawn over it, so they always stay visible. Both worlds already rush past during a flip, with motion blur, each with a camera of its own (`render` in `src/stage.js`), so a flip only has to say where which world shows. The best ones move the same way: out of the distance (`uFar`) and towards the player, like `blaze`.
3. Switch the song over with `tools/use-worlds.py`, and run the checks.
