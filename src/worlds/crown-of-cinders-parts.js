// What the three worlds of Crown of Cinders share for the rides of the board. The sculptures are in giants.js.
import { SPEED } from '../shaders.js';
export { ONBOARD, FLIES, ALOFT, FACING, SLAP, landings } from './the-last-portcullis-parts.js';

// The place of a spot from rides.js, `up` units above the board and `side` to its right, as the board lies there. For things that the player flies through.
export const over = ({ m, part, at: [x, y, d] }, up = 3.5, side = 0) => { const [r, u] = m.track.lie((m.to - m.from) * part); return [x + r[0] * side + u[0] * up, y + r[1] * side + u[1] * up, d - r[2] * side - u[2] * up, 0]; };
// GLSL: how far ahead of its own distance the player is on a ride, so that everything below can look at the board.
export const AFAR = ride => { const n = 24, list = ride.list.filter(m => m.track); return `float afar(){float x;int i;${list.map((m, k) => `if(uCam>${m.from.toFixed(1)}&&uCam<${m.to.toFixed(1)}){float[${n}] a=float[${n}](${Array.from({ length: n }, (_, i) => m.track.place((m.to - m.from) * i / (n - 1))[2].toFixed(1)).map(v => v === '-0.0' ? '0.0' : v).join(',')});x=(uCam-${m.from.toFixed(1)})/${((m.to - m.from) / (n - 1)).toFixed(3)};i=int(clamp(x,0.,${n - 2}.));return mix(a[i],a[i+1],x-float(i));}`).join('')}return 0.;}\n`; };
// The highest point of a ride, between the parts a and b of it: when the player is there, where, and how fast he goes along the road.
export const crest = (ride, m, a = 0, b = 1) => { const L = m.to - m.from; let d = m.from + a * L; for (let k = d; k < m.from + b * L; k += 1) if (ride.meet(k)[1] > ride.meet(d)[1]) d = k; const p = ride.meet(d - 5), q = ride.meet(d + 5); return { t: d / SPEED, at: ride.meet(d), v: (q[2] - p[2]) / 10 * SPEED }; };
