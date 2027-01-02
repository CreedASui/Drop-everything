// How one world turns into the next. Every song has its own flip, named in its recipe.
//
// `cover` is GLSL for the whole screen: vec3 flip(vec2 uv, float t, out float fresh). `t` runs from 0 to 1. Use was(uv) for the
// world that is leaving, next(uv) for the one that arrives, uHands for where the player's hands are on the screen (0 to 1),
// and uAspect for width / height. Set `fresh` to 1 wherever the new world shows.
//
// `pieces` is optional: real pieces of the old picture that fly over the cover. Its shape has triangles with these attributes:
// `position` (x and y from the hands, where 1 is half the height of the screen), `home` (the middle of its piece, and two random
// numbers) and `corner` (1,0,0 or 0,1,0 or 0,0,1). `move` is GLSL that changes `p` (the point), `n` (which way it faces) and `go`
// (from 0 to 1, how far this piece is on its way). Pieces closer to the viewer than z = 2.2 are gone.
// Every flip is a file in src/flips/. Each song has its own section, here and below.
import { hex } from './flips/hex.js';

// Glass Cathedral
import { glass } from './flips/glass.js';

// The Last Portcullis
import { portcullis } from './flips/portcullis.js';

// The Ninth Toll
import { pendulum } from './flips/pendulum.js';

// Ash Circuit
import { tread } from './flips/tread.js';

// The Wolves of May
import { ribbons } from './flips/ribbons.js';

// Furnace Saints
import { blaze } from './flips/blaze.js';

// Black Sail Sunrise
import { sails } from './flips/sails.js';

// Neon Perihelion
import { thread } from './flips/thread.js';

// Crown of Cinders
import { keys } from './flips/keys.js';

export const FLIPS = {
  hex,

  // Glass Cathedral
  glass,

  // The Last Portcullis
  portcullis,

  // The Ninth Toll
  pendulum,

  // Ash Circuit
  tread,

  // The Wolves of May
  ribbons,

  // Furnace Saints
  blaze,

  // Black Sail Sunrise
  sails,

  // Neon Perihelion
  thread,

  // Crown of Cinders
  keys,
};
