# Building a world

`src/worlds/` has six finished examples: `city.js`, `sea.js`, `space.js`, `cathedral.js`, `cave.js` and `snow.js`. One file is one world. Read one of them next to this page.

## Where things are

Everything is placed in **road space**: `x` is sideways, `y` is up, and `d` is the distance along the road. The engine bends all of it along the road, so never place anything in normal 3D space.

- The player moves 42 units a second. The camera is about 4.6 high, and the road is 8.7 wide.
- `prop(w, { shape, items, loop: 300 })` repeats its items every 300 units, about 7 seconds. Use `loop: 600` for big sights, so they feel rare.
- An item is in front of the player by `mod(d - 42 * songTime, loop) - 26`. It passes the player when that is 0.
- **Keep the road clear.** Nothing solid between x -5.5 and 5.5 below y 11, and nothing that covers the notes. Gates and bridges may cross above, and posts may stand from x 7 outwards.
- A shape's front is +z, and it faces the player. `at: [x, y, d, turn]`, `size: [x, y, z, 0]`, `r: [four random numbers]`.

## The pieces

`src/kit.js` has the building blocks: `box`, `tube`, `ball`, `hoop`, `taper`, `turned` (a vase shape), `sheet` (any surface from a formula), `stalk` and `finger` (cheap branches), `pearl` and `bead` (tiny balls). `kit([[shape, part], ...])` joins them, and the paint code asks `is(vPart, 2.)` to give each part its own look.

In **paint** you set `col`. You have `N` (the surface direction), `V` (towards the eye), `vU` (the point on the shape before sizing), `vQ` (after sizing), `vW` (in the world), `vS` (distance ahead), `vR` (the four random numbers) and `uP[0..7]` (the palette).

In **vertex** you can move `q` (the point), `n` (its direction), `A` (the place), `yaw` and `s` (distance ahead).

`uVisit` is 0 on the first visit to your world, 1 on the second and so on, and `uStay` starts at 0 each time. Use them to tell the song's story. `visits(song, 'name')` gives the same visits to your own code. GLSL functions for **vertex** go in `w.move`, and the ones for **paint** in `w.glsl`. Big sculptures that several worlds share are in `giants.js`.

For the music: `uPulse.x` kick, `.y` beat, `.z` bar, `uMusic` bass, mid, high and loudness, `uBar` which bar it is, `uStay` seconds since the player arrived, and `uLife` from 0 to 1 as the streak grows. A world should look calm at 0 and wild at 1.

## The ground and the sky

- `strip(w, { height })` bends the ground into hills: GLSL for how high it is at `x` and `d`, and the paint gets its slope as `N`. `snow.js` keeps the same formula twice, as `ground(x, d)` for placing things and as `rise(x, d)` for the shaders, so nothing floats. Use hills that repeat every 300, like the props.
- Only the lowest part of the sky is ever on the screen. With `h = d.y / length(d.xz)`, put the horizon at 0, mountains up to .1, one big sight up to .23, and the sun, moon or northern lights between .1 and .3. Anything higher is never seen.
- A fixed sight that ends a visit (the rose window, the heart of the cave, the snowflake) uses `loop: 0` at the distance of the drop plus 13, and `s = min(s, 236.)` so that it waits at the far end.

## How the examples reach their detail

1. **One light for the whole world.** `lit`, `wet` and `sunlit` are small functions that every object uses, so everything belongs together.
2. **Detail comes from paint, not triangles.** Windows, planks, scales, panels and moss are a few lines of pattern each.
3. **Something at every distance.** Small things next to the road, bigger things behind, a landmark far away, and a sky with its own sights.
4. **Something alive.** Fish, people with umbrellas, astronauts. They move on their own, and some of it on the beat.
5. **Rare events.** `uStay` starts one event per visit: a submarine, a rocket, a whale.
6. **Room around the sights.** A small `open(x, d)` check keeps rocks and plants from hiding a landmark.

## Limits

- **No color may go below 0.** Mirrored copies have negative heights, so use `abs(vQ.y)` there. A subtraction or a long gradient can do it too.
- **Keep white for the notes.** The engine dims a road that is too bright, but white fog or white neon around it still hides the notes.
- At most 60 draw calls and 700,000 triangles for a whole world.
- **No flashing.** At most 25% of the picture may change brightness more than three times a second. Multiply lights near the player by `passing(vS)`. Keep `hitLight` on big surfaces under 0.3.
- Every color comes from the palette or is a plain material, such as gold or wood. Give each world two palettes if the song visits it twice.

## Tools

Set `CHROME` to your Chrome, and run `npm run build` first.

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
