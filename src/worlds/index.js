// Every world in the game: how to make it, and what to call it in the menu. Each song has its own section, here and below.
// Sol de Janeiro
import { city } from './city.js';
import { sea } from './sea.js';
import { space } from './space.js';

// Glass Cathedral
import { cathedral } from './cathedral.js';
import { cave } from './cave.js';
import { snow } from './snow.js';

// The Last Portcullis

// The Ninth Toll
import { escapement } from './escapement.js';
import { bellPit } from './bellPit.js';
import { reedVault } from './reedVault.js';

// Ash Circuit

// The Wolves of May

// Furnace Saints

// Black Sail Sunrise

// Neon Perihelion

// Crown of Cinders
import { royalJack } from './royalJack.js';
import { emberCourt } from './emberCourt.js';
import { cinderOrrery } from './cinderOrrery.js';

export const WORLDS = {
  // Sol de Janeiro
  city: { name: 'Night city', make: city },
  sea: { name: 'Deep sea', make: sea },
  space: { name: 'Outer space', make: space },

  // Glass Cathedral
  cathedral: { name: 'Glass cathedral', make: cathedral },
  cave: { name: 'Crystal cave', make: cave },
  snow: { name: 'Snow mountain', make: snow },

  // The Last Portcullis

  // The Ninth Toll
  escapement: { name: 'The escapement', make: escapement },
  bellPit: { name: 'The bell pit', make: bellPit },
  reedVault: { name: 'The reed vault', make: reedVault },

  // Ash Circuit

  // The Wolves of May

  // Furnace Saints

  // Black Sail Sunrise

  // Neon Perihelion

  // Crown of Cinders
  royalJack: { name: 'Jack gallery', make: royalJack },
  emberCourt: { name: 'Ember court', make: emberCourt },
  cinderOrrery: { name: 'Cinder orrery', make: cinderOrrery },
};
