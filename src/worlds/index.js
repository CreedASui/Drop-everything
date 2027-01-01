// Every world in the game: how to make it, and what to call it in the menu.
import { city } from './city.js';
import { sea } from './sea.js';
import { space } from './space.js';
import { cathedral } from './cathedral.js';
import { cave } from './cave.js';
import { snow } from './snow.js';

export const WORLDS = {
  city: { name: 'Night city', make: city },
  sea: { name: 'Deep sea', make: sea },
  space: { name: 'Outer space', make: space },
  cathedral: { name: 'Glass cathedral', make: cathedral },
  cave: { name: 'Crystal cave', make: cave },
  snow: { name: 'Snow mountain', make: snow },
};
