# Lanes that play the scenery

This is a drop-in part of the Three.js world pass in Drop Everything. All 19 models are real 3D meshes. The paintings in `docs/concepts` are for composition only and should stay out of the executable.

## Integrating

The owner of `src/stage.js` can apply `git apply kinetic/stage.patch` from the project root. Check the patch first with `git apply --check kinetic/stage.patch`. If the stage has moved, use these three calls directly.

1. Import `{ mount, resonate }` from `'../kinetic/lanes.js'`.
2. In `Stage.change`, immediately before `Object.values(this.worlds).forEach(loosen)`, call `for (const [name, world] of Object.entries(this.worlds)) mount(world, name);`. Keep it before loosen and shader warmup so the instance data and both materials are ready. Legacy worlds are ignored. Mounting twice has no effect.
3. In `Stage.sense` after updating `shared.uHits`, call `resonate(this.worlds, now, dt, judge, this.hits, calm);`. The stage already resets its hit buffer when seeking. It owns the render clock and synchronizes both worlds during a transition.

Only `lanes.js` and `models.js` go into the JS bundle. Existing disposal handles the new geometry and materials. No network access, new loader, external player or driver is needed. The art pack consumes two instanced objects, under 22,000 triangles per world on five lanes and less on four. Allow space for them in the 60-object and 600,000-triangle map budget.

## How to test

- Run `node --test kinetic/lanes.test.js` from the game checkout with its dependencies installed.
- Preview a fret without a strum. The idle motion continues. A scored tap sends a pulse and lifts the matching sculpture. Two simultaneous hits produce independent reactions. The yellow center lane on five lanes animates both far sculptures. Four lanes use two on each side.
- Hold an accepted sustain until its hit falls out of the six-entry event buffer. The cord keeps moving while the Judge reports a hold and decays on release. No sound or score logic changes. Calm mode suppresses traveling pulses and turns down impact and hold brightness.
- Check turns, flips, both palettes, and approach shots. Leave clearance for the moving ornaments about 7–8 units either side of the board, 2–5 above it, 3–15 ahead. Objects in front can naturally occlude them. All notes stay in the separate final note pass. Tune `anchors` to adapt to a new set.

## Source assets

Blender 5.2 LTS can rebake the 19 meshes from scratch with `blender -b --factory-startup --python-exit-code 1 -P kinetic/make.py`. Optionally append `-- <empty-output-directory>` to also save a keyframed .blend and a Cycles preview outside the game. The exporter resets the scene and is intended for a fresh background process. `gothic.py` builds the seven medieval and metal designs. `studio.py` builds the other twelve. The Blender preview loops over 96 frames. Live geometry moves from the shader clock, beat, judged hits, lane and holds.

Each model uses five material IDs for dark base, enamel, trim, lane light and a moving section. The generated JS stores little-endian bytes as hex. The runtime decodes positions and triangle indices once at world creation. Back faces are retained on thin feathers and membranes.

## Material key

Use sRGB on albedo and sky, no color transform on normal maps. Use RepeatWrapping on the two surface axes and horizontally on skies. Clamp skies vertically. Normal Y points up. The horizon is 25% above the bottom.

| Theme | a | b | c |
| --- | --- | --- | --- |
| metal | Fractured basalt | Riveted iron | Dragon scales |
| folk | Castle ashlar | Oak planks | Oxblood damask |
| orchestral | Ivory marble | Walnut boards | Chased brass |
| electronic | Graphite panels | Circuit traces | Hex grille |
| latin | Temple relief | Carnival weave | Tropical feathers |
| boss | Geometric gold inlay | Tufted leather | Organic sinew |
