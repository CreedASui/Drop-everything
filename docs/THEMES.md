# One theme per kind of music

Creed, January 2, 2027: "Fix and increase the maps quality by A LOT. Instead of giving each song its theme, give each category its theme." "I want each category to have at least 3 maps. Make sure to add spooky ones with bats and Dracula stuff, I like that for the folk and medieval." "Make sure all the rides feel smooth."

So the thirty worlds that belonged to ten songs make room for six themes. Fewer maps, each one far better. Every song of a category plays in its three maps, and so does every song that a player imports and puts in that theme. Read `docs/WORLDS.md` first. Everything there still counts, apart from the line that every song has its own worlds.

## The maps

One sentence per map, the way somebody in a stream chat would say it. The sentence is the promise. The rest is up to you.

| Theme | Map | The promise |
| --- | --- | --- |
| **Rock & Metal** | `hellStage` "Stadium of fire" | You drive down the catwalk of a stadium show in hell, and two giant skeleton guitarists really play the notes you hit |
| | `dragonPass` "Dragon pass" | You race a dragon through a volcano. His wings beat with the kick, and on the drop he breathes fire over your head |
| | `thunderThrone` "Thunder throne" | A horned king as big as a mountain bangs his head above the storm clouds, and his hammer calls the lightning |
| **Folk & Medieval** | `batVillage` "Bat village" | A crooked village celebrates midnight, and the church tower is full of bats |
| | `wolfWood` "Wolf wood" | A pack of wolves runs next to you through a dead forest, under a moon that is far too big |
| | `draculaCastle` "Castle Dracula" | Count Dracula himself waits at the end of his ballroom. He opens his cape and it turns into ten thousand bats |
| | `tournament` "Night joust" | Ghost knights charge at each other across the road by torchlight (a fourth map, if there is time) |
| **Orchestral** | `operaHouse` "Opera house" | A giant conductor leads the whole house, and the chandelier comes down on the drop |
| | `krakenSea` "Kraken sea" | A kraken plays with your galleon while waves as high as houses roll over the road |
| | `bellHeaven` "Bell heaven" | Stone angels sing with their mouths wide open between bells as big as churches, above the clouds |
| **Electronic** | `neonCity` "Neon city" | It rains on a city of holograms, and a dancer as tall as a skyscraper copies the beat |
| | `deepChip` "Inside the chip" | You are a spark inside a computer. The skyline is made of chips, and an eye in the core watches you |
| | `holeRave` "Black hole rave" | Ten thousand robots party at the edge of a black hole that swallows the light show |
| **Latin** | `carnivalNight` "Carnival night" | You are in the middle of the carnival parade, with floats, feathers, drummers and fireworks |
| | `parrotBeach` "Parrot beach" | Sunset on a beach where giant parrots sing and the whole coast dances |
| | `jaguarTemple` "Jaguar temple" | A stone jaguar wakes up in a jungle temple, and his eyes follow you |
| **Hip-Hop** | `bossThrone`, `bossArena`, `bossBelly` | The final boss raps every word, swallows you, and the third map is his stomach |

## What "a lot better" means

Look at your pictures at 1600 wide, next to a screenshot of a game you would pay for. A map is done when all of these are true:

1. **The thumbnail test.** At 200 pixels wide, a stranger can still say what it is. The big sight is a clear shape, light against dark.
2. **Real shapes.** Characters and landmarks are sculpted: faces with eye sockets, hands with fingers, cloth with folds, wood that is split and worn. Use `src/clay.js` (branch `final-boss`) for anything organic, `loft`, `turned` and `sheet` for the rest. No plain boxes, balls and cones within 60 units of the road.
3. **Real materials.** Stone, wood, iron, cloth, skin and water must be told apart without color: different highlights, roughness, grain and edges. Three sizes of detail on everything that comes close: the form, the parts, the surface. Edges are worn and lighter, corners and the ground next to things are darker.
4. **Light comes from somewhere.** One main light per map with a direction, seen on everything. Lamps, lava and windows throw their color on what stands next to them. Things stand in their own shadow on the ground.
5. **Depth.** Something close that rushes past, a middle with the action, a far sight, a sky. Each layer has its own brightness, with haze between them.
6. **It's alive.** At least one crowd or herd with its own movements, one huge character that acts with the music, and small life in the air or on the ground.
7. **It plays the song.** The huge character moves on the kick and the bar. Something answers the notes that the player hits. The build-up changes the whole place, and the drop pays it off.
8. **Notes first.** The road is the calmest and darkest part of the picture. No white next to it.
9. **Smooth.** No road that jerks, no camera that jumps, nothing that pops in or out of sight.

Dark and rich beats bright and flat. Two accent colors, everything else quiet.

## Working in parallel

- Everyone has a copy of the repo of their own and a branch of their own. Touch only your own files, plus the lines for your maps in `src/worlds/index.js` and, if you need a new flip, `src/flips.js`.
- New maps get new files. Old worlds stay until all themes are merged, and you may take anything from them.
- Your maps have to work in **any** song: every gate, ride and length is another one. Never write down times of one song. Use `visits`, `moves`, `spots`, `uStay`, `uVisit`, `uBar` and the pulses. Test in at least two songs of your category.
- A map is visited up to four times in a song, in two palettes. Later visits show more than the first.
- At most 60 objects and 600,000 triangles for each map, and a map has to be built in under a second.
- One Chrome at a time, always through `sh tools/slot.sh` (the tools do that by themselves). Ask for few pictures, at 960x540, and look at them closely. Take one at 1600x900 at the end.
