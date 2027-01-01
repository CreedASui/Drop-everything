import { world, strip, sky } from '../shaders.js';
export function reedVault(song) { const w = world({ palettes: [['#000', '#111', '#222', '#333', '#444', '#555', '#666', '#777'], ['#000', '#111', '#222', '#333', '#444', '#555', '#666', '#777']], haze: 'return uP[2];' }); strip(w, { left: -4.7, right: 4.7, paint: 'col=uP[1]*laneLines(x,.02);' }); sky(w, 'col=haze(d);'); return w; }
