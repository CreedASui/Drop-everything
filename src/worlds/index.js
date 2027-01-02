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
import { quinceFair } from './quinceFair.js';
import { ramWalk } from './ramWalk.js';
import { skyKeep } from './skyKeep.js';

// The Ninth Toll
import { escapement } from './escapement.js';
import { bellPit } from './bellPit.js';
import { reedVault } from './reedVault.js';

// Ash Circuit
import { pumiceBank } from './pumiceBank.js';
import { lavaFlume } from './lavaFlume.js';
import { calderaRim } from './calderaRim.js';

// The Wolves of May
import { garlandGreen } from './garlandGreen.js';
import { stagWood } from './stagWood.js';
import { sapRiver } from './sapRiver.js';

// Furnace Saints
import { oreLift } from './oreLift.js';
import { ribPress } from './ribPress.js';
import { haloWorks } from './haloWorks.js';

// Black Sail Sunrise
import { rumQuay } from './rumQuay.js';
import { keelStorm } from './keelStorm.js';
import { sunShoal } from './sunShoal.js';

// Neon Perihelion
import { nightLoom } from './nightLoom.js';
import { coronaRun } from './coronaRun.js';
import { lensGarden } from './lensGarden.js';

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
  quinceFair: { name: 'Quince fair', make: quinceFair },
  ramWalk: { name: 'Ram walk', make: ramWalk },
  skyKeep: { name: 'Broken keep', make: skyKeep },

  // The Ninth Toll
  escapement: { name: 'The escapement', make: escapement },
  bellPit: { name: 'The bell pit', make: bellPit },
  reedVault: { name: 'The reed vault', make: reedVault },

  // Ash Circuit
  pumiceBank: { name: 'Pumice speedway', make: pumiceBank },
  lavaFlume: { name: 'Molten narrows', make: lavaFlume },
  calderaRim: { name: 'Caldera rim', make: calderaRim },

  // The Wolves of May
  garlandGreen: { name: 'Garland green', make: garlandGreen },
  stagWood: { name: 'Hartwood', make: stagWood },
  sapRiver: { name: 'River of seasons', make: sapRiver },

  // Furnace Saints
  oreLift: { name: 'Ore lift', make: oreLift },
  ribPress: { name: 'Rib press', make: ribPress },
  haloWorks: { name: 'Halo works', make: haloWorks },

  // Black Sail Sunrise
  rumQuay: { name: 'Rum quay', make: rumQuay },
  keelStorm: { name: 'Eye of the keel', make: keelStorm },
  sunShoal: { name: 'Sun shoals', make: sunShoal },

  // Neon Perihelion
  nightLoom: { name: 'Night loom', make: nightLoom },
  coronaRun: { name: 'Corona run', make: coronaRun },
  lensGarden: { name: 'Lens garden', make: lensGarden },

  // Crown of Cinders
  royalJack: { name: 'Jack gallery', make: royalJack },
  emberCourt: { name: 'Ember court', make: emberCourt },
  cinderOrrery: { name: 'Cinder orrery', make: cinderOrrery },
};
