# Drop Everything: design

Approved by Creed on January 1, 2027. Idea developed in a Claude chat the same day.

**In one line:** hold every key through the build-up, let go on the drop, and the whole world flips.

## Why this game

AI Game Jam 2027 gives $50,000 to the game whose trailer gets the most votes. Voters only see the trailer, which can be 60 seconds at most, so the best moment of the game has to happen on screen every few seconds of normal play. It also has to make sense with the sound off.

## Goals

- A stranger understands the game within five seconds of footage.
- Letting go on the drop feels amazing, every time.
- At least 15 minutes of play with a clear beginning and ending.
- Anyone can finish a song. Good play looks spectacular and bad play looks dead.

## Not in this game

- Musicians, a concert stage, or an orchestra.
- Story, shop, unlocks, online play, or importing your own songs.
- Encore's code, art, note charts, or menus. Encore was made before the jam, so only its songs carry over, and only if the organizers agree.

## How a song plays

- Notes come down a road in five lanes, in guitar order: green, red, yellow, blue, orange. Play with a keyboard, a controller, or an Xbox RIFFMASTER guitar with frets and a strum. Creed changed this from four lanes on January 1.
- When the music is about to change, a gate appears. Hold every key. The road tightens, the color drains away, and the music thins out. Let go on the beat and you burst into a new world.
- Miss the drop and you stay in the old world with the color gone. You can't fail a song.
- The streak brings the world to life in steps, from gray to full color to chaos.
- Clean hits fill a meter. Press Space (later, tilt a guitar) for eight seconds of full chaos and double points.

## The worlds

Night city, roller coaster, deep sea, outer space, volcano, snow mountain, old arcade game, and everything at once for the finale. Each song visits them in a different order and with different colors. The road behaves differently in each one. The line where you hit notes never moves, and notes are always the brightest thing on screen.

## The songs

Eight songs Creed made with Suno on a paid plan, about 16 minutes in total: Paper Moon, Glass Cathedral, The Masquerade, Velvet Rebellion, Scarlet Steps, Sol de Janeiro, Briar & Bone, and The Last Tempest as the finale. Drops go where the music really changes, about every 20 seconds.

## Constraints

- One free ZIP on itch.io, playable without installing anything. 512 MiB at most.
- No more than three big flashes a second, plus a reduced-flash setting.
- Everything made on or after January 1, 2027, except the songs. Keep dated records in `AI-LOG.md`.
- List every AI tool used, including for ideas.

## Approaches

1. **Three.js in the browser (chosen).** AI can write all of it as code, it runs from a ZIP with no install, and it builds in seconds. It looks less realistic than Unreal, so the art is bold, simple shapes.
2. **Unreal.** Richer lighting, but slower to build and a far bigger download.
3. **Flat 2D.** Quickest, but the road can't twist and the world can't flip, and those are the game.

## First test

One song, three worlds, and a working drop. If letting go doesn't feel amazing, fix that before building anything else.

## Builder's calls

These weren't discussed. Change them freely.

- The build-up uses a DJ-style filter on the song itself: the bass drains out while you hold and slams back when you let go. No new music is generated.
- The flip is literal. The screen breaks into tiles that turn over in a wave starting at your hands.
- The whole world bends along the road, so a curve or a corkscrew moves everything, not only the road.
- Your hits send light down the road, and the scenery lights up as it passes.
- The title and the big words use a typeface whose letters squeeze during the build-up and stretch on the drop.
