# Lanes that play the scenery

Gameplay adds light directly to existing road and scenery materials. No hovering ornaments, cords, extra geometry or extra draw calls appear in the map. The 3D sculptures appear only in a short transition pass. The paintings in `docs/concepts` are art references.

## Integration

- With the initial hooks already applied (first-playable 82523f7), check `git apply --check kinetic/turn.patch` and apply `git apply kinetic/turn.patch`.
- For a clean stage without any hooks, use `kinetic/stage.patch` instead. Apply only one patch.
- On a manually edited stage keep the existing mount and resonate calls. Import showTurn, warm up the turn scenes with the other scenes, and dispose them with their worlds. Render the returned scene when non-null after the flip and before the notes. Clear depth first. See turn.patch.

## Behavior

- A scored hit sends a glint along the road and nearby surfaces. Held notes keep the light active and it fades on release. Chords mix their colors. Previewing a fret is silent and has no effect.
- The existing strip, raised board and solid prop shader templates receive light. Additive effects, the sky and note material stay untouched. Other templates are left alone until a compatible road-space input exists. Check both palettes on new maps.
- The incoming theme gets a single instanced fan in the upper third for the middle 400 ms of odd-numbered map changes. A four-lane game uses four instances and a five-lane game uses five. Calm mode, skips, repeats, even-numbered changes and normal play do not render that pass. No model participates in the scenery depth buffer.
- Run `node --test kinetic/lanes.test.js`. Check the stage through a flip in both lane counts. Only lanes.js, turn.js and models.js go into the app bundle. The stage owns the timing, warmup, disposal and draw order.

## Source assets

Blender 5.2 LTS can rebake the 19 meshes from scratch with `blender -b --factory-startup --python-exit-code 1 -P kinetic/make.py`. Optionally append `-- <empty-output-directory>` to also save a keyframed .blend and a Cycles preview outside the game. The exporter resets the scene and is intended for a fresh background process. `gothic.py` builds the seven medieval and metal designs. `studio.py` builds the other twelve. The Blender preview loops over 96 frames. The in-game rotation runs on flip progress. Lighting follows judged hits and holds.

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
