// What the three worlds of Black Sail Sunrise share: the ships of the fleet with everything on them that moves, the people who
// sail them, and the gulls and fish around them. Ships look towards +z. A world that uses them needs lit(color, N, height) and
// gild(N, V, height), and a palette with the same order: shadow, light, haze, coral, teal, gold.
import * as THREE from 'three';
import { visits, rand, prop, shared, SPEED } from '../shaders.js';
import { STEP, BEHIND } from '../path.js';
import { kit, box, tube, ball, hoop, taper, sheet, stalk, finger, pearl, bead, turned, loft, curve, ramp } from '../kit.js';

export const TAU = Math.PI * 2, both = [-1, 1], AWAY = -9999;
// When things happen: stay(n) is visit n, bar(n, k) is how far along the road its bar k is, and move(i) is where the board's move number i is, or far behind
// if there was no room for it.
export function timing(song, name, ride) { const stays = visits(song, name), stay = n => stays[n] || stays[stays.length - 1]; return { stays, stay, bar: (n, k) => stays[n] ? (song.bars.filter(t => t > stays[n].t - .1)[k] ?? AWAY) * SPEED : AWAY, move: i => ride.list.find(m => m.i === i) || { from: AWAY, mid: AWAY, to: AWAY } }; }
// GLSL: 0 close to one of these places and 1 everywhere else, to keep room for something big.
export const free = (places, half) => places.filter(d => d > 0).map(d => `step(${half.toFixed(1)},abs(d-${d.toFixed(1)}))`).join('*') || '1.';
export const S = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// A kit whose shapes can have a weight from 0 to 1 at every point, kept behind the comma of the part number. The vertex code uses it
// for how far a sail bulges, or how far along a flag a point is. `weigh` sets it from the place of each point.
export const weigh = (g, f) => { const p = g.attributes.position; g.weights = Array.from({ length: p.count }, (_, i) => f(p.getX(i), p.getY(i), p.getZ(i))); return g; };
export function rigged(parts) { const g = kit(parts), num = g.attributes.part.array; let at = 0; for (const [shape] of parts) { const n = shape.attributes.position.count; if (shape.weights) for (let i = 0; i < n; i++) num[at + i] += .45 * Math.min(1, Math.max(0, shape.weights[i])); at += n; } return g; }
// A three-cornered sail: a is the front corner at the bottom, b the top, c the back corner.
export const corner = (a, b, c, deep, n = 7) => { const g = sheet((u, v) => { const k = u * (1 - v), w = Math.sin(Math.PI * Math.min(1, k * 1.15)) * Math.sin(Math.PI * (.1 + .8 * v)); return [0, 1, 2].map(i => a[i] * (1 - v) * (1 - u) + b[i] * v + c[i] * k + (i ? 0 : deep * w)); }, n, n); return weigh(g, x => Math.abs(x) / deep); };

// The ship is 30 long without its bowsprit, and its main mast is 28 high. The sea is at y 0. rail(z) is how high its edge is, from the stern
// at z -15 to the bow at z 15: high at the stern, low in the middle. wide(z) is half its width.
export const MIZZEN = -9.2, MAIN = -.6, FORE = 8.4, BRACE = .30, PORT = 1.9;
const rail = z => 4.3 + 1.7 * S(-4, -5.4, z) + 2.1 * S(-9.4, -10.8, z) + 1.3 * S(7.6, 9, z) + .0065 * z * z, wide = z => z < 0 ? 4.3 - .9 * (z / 15) ** 2 : 4.3 * Math.max(0, 1 - (z / 15.3) ** 2.6) ** .7;
// A point on its side: `up` runs from 0 at the keel to 1 at the rail.
function skin(up, z0) { const low = 2.4 - 2.9 * S(-9, -15, z0), z = z0 + S(6, 15, z0) * (up - .36) * 3.4 - S(-10, -15, z0) * Math.max(0, up - .2) * 1.9; return [wide(z0) * Math.min(1, up * 1.75) ** .5 * (1 - .16 * S(.55, 1, up)), rail(z) - (1 - up) * (rail(z) + low), z]; }
// Its square sails: which mast, the height of the yard and of the foot, half the width at the top and at the foot, and how deep they bulge.
const SAILS = [[MAIN, 13, 6.3, 6.2, 6.8, 2.7], [MAIN, 19.6, 13.7, 4.7, 5.9, 2.3], [MAIN, 24.9, 20.3, 3, 4.4, 1.6], [FORE, 12.4, 7.7, 5.4, 5.9, 2.3], [FORE, 18.2, 13.1, 4.1, 5.2, 2.1], [FORE, 22.7, 18.8, 2.7, 3.9, 1.4], [MIZZEN, 16.8, 12, 3.2, 4.2, 1.6]], RAKE = .045;
const numbers = (name, list) => `const float ${name}[${list.length}]=float[${list.length}](${list.map(v => v.toFixed(3)).join(',')});`;

// Parts: 0 hull, 1 deck, 2 gold, 3 iron, 4 lantern glass, 5 spars, 6 ropes, 7 stern with its windows, 8 red, 9 ratlines, 10 foam-wet keel, 11 and 12 the head and comb of the
// rooster, 13 side galleries, 20-26 square sails, 27 the sail on the last mast, 28 and 29 the sails at the bow, 40-42 pennants, 43 the flag, 50-61 port lids, 70-78 oars.
export function ship(fine = true) {
  const P = [], add = (g, part = 0) => P.push([g, part]), n = (a, b) => fine ? a : b;
  add(sheet((u, v) => { const k = 2 * u - 1, [x, y, z] = skin(Math.abs(k), -15 + 30.3 * v); return [Math.sign(k) * x, y, z]; }, n(24, 12), n(40, 18)), 0);
  add(sheet((u, v) => { const z = -15.6 + 30 * v; return [(1 - 2 * u) * (wide(Math.min(15, Math.max(-15, z))) * .86), rail(z) - 1.05, z]; }, 2, n(28, 12)), 1);
  for (const s of both) { const edge = Array.from({ length: 15 }, (_, i) => { const [x, y, z] = skin(1, -15 + 30 * i / 14); return [s * (x + .04), y + .06, z]; }); add(loft(edge, () => .17, { sides: n(5, 3), steps: n(40, 16), side: [1, 0, 0] }), 2); }
  // the stern: a panel with two rows of windows, a balcony, a golden half sun on top, and three lanterns
  const back = y => -15.15 - Math.max(0, (y - .5) / 9.2 - .2) * 1.9, girth = y => 3.4 * Math.min(1, ((y - .5) / 9.2) * 1.75 + .12) ** .5 * (1 - .10 * S(5, 10, y)) + .16;
  add(sheet((u, v) => { const top = 9.75 + .95 * Math.cos((2 * u - 1) * Math.PI / 2), y = .5 + v * (top - .5); return [(1 - 2 * u) * girth(y), y, back(y)]; }, n(12, 4), n(12, 5)), 7);
  for (const s of both) add(loft([[s * 1.3, .45, -15.1], [s * 3.1, 1.9, -15.4], [s * 3.55, 4.4, back(4.4) - .05], [s * 3.5, 7, back(7) - .05], [s * 3.15, 9.7, back(9.7) - .05]], ramp([.14, .22, .2, .2, .3]), { sides: n(6, 3), steps: n(14, 6), cap: true }), 2);
  add(loft([[-3.15, 9.75, -17], [-1.7, 10.35, -17.1], [0, 10.75, -17.15], [1.7, 10.35, -17.1], [3.15, 9.75, -17]], () => .2, { sides: n(6, 3), steps: n(14, 6) }), 2);
  const deck = (y, R, h) => { add(sheet((u, v) => { const a = Math.PI * u; return [Math.cos(a) * (R + .12 * v), y + h * v, back(y) - .1 - Math.sin(a) * 1.25]; }, n(16, 6), 1), 14); for (const k of [0, h]) add(loft(Array.from({ length: 7 }, (_, i) => { const a = Math.PI * i / 6; return [Math.cos(a) * (R + .14 * k / h), y + k, back(y) - .1 - Math.sin(a) * 1.28]; }), () => .1, { sides: n(5, 3), steps: n(18, 7), side: [0, 1, 0] }), 2); }; deck(2.35, 3.5, .8); if (fine) deck(5.3, 3.35, .55);
  add(tube(1.02, 1.02, .24, 0, 0, 0, n(20, 8)).rotateX(Math.PI / 2).translate(0, 10.7, -17.3), 2); for (let i = 0; i < 7; i++) { const a = (i - 3) * .44, L = i % 2 ? 1.0 : 1.45; add(taper(.36, L, .2, .03, .06, 0, 1.25 + L / 2, 0).rotateZ(-a).translate(0, 10.7, -17.3), 2); }
  add(taper(.34, 3.4, .9, .3, 1.2, 0, 1.3, -15.75, .2), 1);
  const lamp = (x, y, z, k) => { add(turned([[.16, 0], [.34, .12], [.42, .75], [.34, 1.05]].map(([a, b]) => [a * k, b * k]), n(8, 5)).translate(x, y, z), 4); add(turned([[.52, 1.0], [.4, 1.2], [.14, 1.5], [0, 1.9]].map(([a, b]) => [a * k, b * k]), n(8, 5)).translate(x, y, z), 2); add(turned([[0, -.35], [.3, -.05], [.3, .1]].map(([a, b]) => [a * k, b * k]), n(8, 5)).translate(x, y, z), 2); };
  lamp(0, 12.5, -18.1, 1.35); add(loft([[0, 10.2, -17.2], [0, 11.2, -18.2], [0, 12.2, -18.1]], () => .1, { sides: 4, steps: 5 }), 2); for (const s of both) { lamp(s * 3, 10.3, -16.9, 1.05); add(turned([[0, 1.7], [.55, 2.2], [1.0, 3.1], [1.05, 7.0], [1.24, 7.15], [.75, 7.9], [.2, 8.4], [0, 9]], n(9, 6)).translate(s * 3.35, 0, -13.5), 13); add(pearl(.17, s * 3.35, 9.1, -13.5), 2); }
  // masts, tops, yards and sails. The yards are turned a little, so the sails show from behind too.
  for (const [z, high, low] of [[MIZZEN, 21, 6], [MAIN, 28.3, 3], [FORE, 25.6, 4]]) {
    add(stalk([0, low, z], [0, high * .54, z - RAKE * high * .54], .42, .33, n(8, 5)), 5); add(stalk([0, high * .50, z - RAKE * high * .5 + .3], [0, high, z - RAKE * high], .25, .09, n(6, 4)), 5); add(pearl(.26, 0, high + .1, z - RAKE * high), 2);
    if (z !== MIZZEN) add(turned([[.4, 0], [1.05, .3], [1.22, 1.15], [1.08, 1.15], [.95, .35], [0, .35]], n(10, 6)).translate(0, high * .475, z - RAKE * high * .475), 1);
    add(weigh(sheet((u, v) => [u * 7.5, (v - .5) * 1.1 * (1 - .75 * u) * (u > .82 ? 1 + (u - .82) * 5 * Math.abs(v - .5) * 2 : 1), 0], 9, 2), x => x / 7.5).rotateY(-.65).translate(0, high - .5, z - RAKE * high), 40 + (z > MIZZEN) + (z > MAIN));
  }
  SAILS.forEach(([z, top, foot, a, b, deep], i) => {
    const at = z - RAKE * top + .45; add(weigh(sheet((u, v) => { const w = Math.sin(Math.PI * u) ** .7 * Math.sin(Math.PI * (.02 + .9 * v)) ** .8; return [(2 * u - 1) * (a + (b - a) * v - .3 * Math.sin(Math.PI * v)), top - .2 - v * (top - foot) + v * v * .95 * Math.sin(Math.PI * u), deep * w]; }, n(12, 5), n(9, 4)), (x, y, q) => q / deep).rotateY(BRACE).translate(0, 0, at), 20 + i);
    add(loft([[-a - .7, top, 0], [0, top + .12, 0], [a + .7, top, 0]], ramp([.07, .2, .07]), { sides: n(6, 3), steps: n(6, 2) }).rotateY(BRACE).translate(0, 0, at - .25), 5); if (fine) for (const s of both) add(pearl(.14, 0, 0, 0).translate(s * (a + .7), top, 0).rotateY(BRACE).translate(0, 0, at - .25), 2);
  });
  add(corner([0, 7.4, -4.6], [0, 19.4, -15.2], [0, 9.8, -14.6], 1.5, n(8, 4)), 27); add(loft([[0, 6.9, -4.1], [0, 13.3, -9.9], [0, 20, -15.8]], ramp([.09, .17, .07]), { sides: n(5, 3), steps: n(6, 2) }), 5);
  add(stalk([0, 7.0, 13.4], [0, 12.6, 27], .36, .12, n(7, 4)), 5); add(corner([0, 11.9, 25.2], [0, 22.3, 8.4], [0, 9.9, 11.6], 1.5, n(8, 4)), 28); if (fine) add(corner([0, 10.1, 21], [0, 17.5, 9.4], [0, 8.8, 11.2], 1.2), 29);
  // the bow: curved rails in gold, and the rooster who calls the sun
  add(loft([[0, .4, 14.2], [0, 2.4, 16.4], [0, 4.6, 18.1]], ramp([.5, .42, .3]), { sides: n(6, 4), steps: n(8, 4), cap: true }), 2); if (fine) for (const s of both) for (const k of [0, 1]) add(loft([[s * 3.3, 6.2 - k * 1.4, 11.2], [s * 1.9, 5.2 - k * 1.2, 14.6], [s * .6, 4.6 - k * .7, 17], [s * .12, 5.0 - k * .5, 18.3]], ramp([.17, .16, .15, .11]), { sides: 5, steps: 10 }), 2);
  add(loft([[0, 4.5, 16.3], [0, 5.3, 17.9], [0, 6.3, 18.8], [0, 7.2, 19.05]], ramp([.6, 1.1, .76, .46]), { sides: n(9, 5), steps: n(9, 4) }), 2);
  add(ball(.60, 0, 7.75, 19.15, n(10, 5)), 11); for (const up of both) add(stalk([0, 7.80 + up * .12, 19.6], [0, 8.15 + up * .30, 20.65], .22, .02, 5), 11); add(ball(.30, 0, 6.95, 19.75, 6).scale(.6, 1, 1), 12); add(sheet((u, v) => [.12 * (v - .5), 8.0 + v * (.55 + .55 * Math.abs(Math.sin(u * Math.PI * 3.5))), 18.35 + u * 1.5], 14, 1), 12); for (const s of both) add(bead(.11, s * .5, 7.95, 19.45), 3);
  for (const s of both) { if (fine) add(sheet((u, v) => { const R = 1 - .25 * Math.abs(Math.sin(u * Math.PI * 4)); return [s * (.55 + .8 * v), 6.3 - 1.7 * u + 1.3 * v, 18 - (1.1 + 3.4 * v) * R * (.5 + .5 * v) - .5 * u]; }, 12, 4), 2); add(loft([[s * .35, 5.1, 16.8], [s * 1.0, 6.5, 15.9], [s * 1.9, 7.9, 14.8], [s * 2.6, 7.6, 13.6]], ramp([.28, .24, .2, .1]), { sides: n(5, 3), steps: n(9, 4), cap: true }), 2); }
  // port lids and oars
  if (fine) for (let i = 0; i < 12; i++) { const z = (i - 5.5) * PORT, x = wide(z) * .945; for (const s of both) add(box(.07, .8, .8, s * (x + .07), rail(z) - PORT + .02, z), 50 + i); }
  for (let i = 0; i < 9; i++) if (fine || i % 2 === 0) for (const s of both) { const z = (i - 4) * 2, x = wide(z) * .98; add(stalk([s * (x - .4), 1.35, z], [s * (x + 6.6), 1.35, z], .09, .07, n(5, 3)), 70 + i); add(taper(1.9, .5, .09, 1.6, .06, s * (x + 7.1), 1.35, z), 70 + i); }
  // ropes: the long ones between the masts, and the ladders up to the tops
  const rope = (a, b) => { const g = stalk(a, b, .05, .05, 3, n(6, 2)); let i = 0; return weigh(g, (x, y, z) => { const t = Math.hypot(x - a[0], y - a[1], z - a[2]) / Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); return Math.sin(Math.PI * Math.min(1, t)); }); }, tip = (z, y) => [0, y, z - RAKE * y];
  for (const [a, b] of [[[0, 12.5, 26.8], tip(FORE, 24.6)], [[0, 9.8, 20.2], tip(FORE, 13.8)], [tip(FORE, 13.6), tip(MAIN, 21)], [tip(FORE, 24), tip(MAIN, 27.6)], [tip(MAIN, 27), tip(MIZZEN, 17)], [tip(MIZZEN, 20.4), [0, 11, -17]]]) add(rope(a, b), 6);
  if (fine) {
    for (const s of both) for (const [k, z, high] of [[0, MIZZEN, 11.3], [1, MAIN, 15.2], [2, FORE, 13.9]]) { add(sheet((u, v) => { const zb = z - 2.7 + u * 3.1, x = wide(zb) * .9, y = rail(z - 1) - .2; return [s * (x + (.38 - x) * v), y + (high - y) * v, zb + (z - RAKE * high - .15 + u * .3 - zb) * v]; }, 1, 6), 9 + k * .1); for (const q of [0, 1]) { const zb = z - 2.7 + q * 3.1, x = wide(zb) * .9; add(stalk([s * x, rail(z - 1) - .2, zb], [s * .38, high, z - RAKE * high - .15 + q * .3], .045, .04, 3), 5); } }
    for (const s of both) add(loft([[s * 2.9, 6.6, 12.2], [s * 3.3, 4.9, 12.4], [s * 3.3, 3.4, 12.4]], () => .09, { sides: 4, steps: 5 }), 3), add(loft([[s * 3.0, 3.9, 11.4], [s * 3.35, 3.2, 11.9], [s * 3.4, 3.0, 12.4], [s * 3.3, 3.2, 12.9], [s * 3.1, 3.9, 13.3]], ramp([.05, .14, .17, .14, .05]), { sides: 5, steps: 9 }), 3);
  }
  // the flag at the stern
  add(stalk([0, 10.6, -17], [0, 16.4, -18.6], .09, .05, 5), 5); add(weigh(sheet((u, v) => [u * 4.4, (v - .5) * 2.7, 0], n(10, 5), n(4, 2)), x => x / 4.4).rotateY(.5).translate(0, 14.7, -18.3), 43);
  return rigged(P);
}

// Where small flames can dance on a ship: on top of the masts, and on the ends of the yards.
export const TIPS = [...[[MIZZEN, 21], [MAIN, 28.3], [FORE, 25.6]].map(([z, y]) => [0, y + .5, z - RAKE * y]), ...SAILS.flatMap(([z, top, , a]) => both.map(s => [s * (a + .7) * Math.cos(BRACE), top + .3, z - RAKE * top + .2 - s * (a + .7) * Math.sin(BRACE)]))];

// How everything on a ship moves. GLSL for w.move.
export const RIG = /* glsl */`
${numbers('YARD', SAILS.map(s => s[1]))}${numbers('DEEP', SAILS.map(s => s[5]))}
float rail(float z){return 4.3+1.7*smoothstep(4.,5.4,-z)+2.1*smoothstep(9.4,10.8,-z)+1.3*smoothstep(7.6,9.,z)+.0065*z*z;}
float wide(float z){return z<0.?4.3-.9*z*z/225.:4.3*pow(1.-pow(z/15.3,2.6),.7);}
// Turn a point around a joint at o. swing: what hangs below the joint goes forward. tip: it goes to the left. twist: around its height.
void swing(inout vec3 p,inout vec3 n,vec3 o,float a){mat2 m=rot(a);p.yz=m*(p.yz-o.yz)+o.yz;n.yz=m*n.yz;}
void tip(inout vec3 p,inout vec3 n,vec3 o,float a){mat2 m=rot(a);p.xy=m*(p.xy-o.xy)+o.xy;n.xy=m*n.xy;}
void twist(inout vec3 p,inout vec3 n,vec3 o,float a){mat2 m=rot(a);p.xz=m*(p.xz-o.xz)+o.xz;n.xz=m*n.xz;}
// A hull that rocks: first the hull itself, and the higher up a mast, the later.
void rock(inout vec3 p,inout vec3 n,float t,float pitch,float roll,float lag){float late=max(0.,p.y-4.)*lag;swing(p,n,vec3(0.,1.,0.),pitch*sin((t-late)*1.07));tip(p,n,vec3(0.,1.,0.),roll*sin((t-late)*.83+1.));}
// drop: the sails from rolled up (0) to unrolled (1). fill: from slack to full of wind. row: how hard the oars work, out: how far they stick out. t is the ship's own clock.
void rig(float part,inout vec3 p,inout vec3 n,float drop,float fill,float row,float out_,float whip,float t){
 float i=floor(part+.02),k=(part-i)/.45;
 if(i>19.5&&i<26.5){int j=int(i-19.5);float y=YARD[j],q=y-p.y,d=sat(drop*1.5-float(j)*.08),b=(fill-1.)*DEEP[j]*k+sin(t*6.+q*1.5+i*2.)*.22*k*(1.4-fill);p.y=mix(y-.42-.30*sin(q*2.7),p.y,d);b=mix(-DEEP[j]*k+.32*cos(q*2.7),b,d);p.x+=b*${Math.sin(BRACE).toFixed(3)};p.z+=b*${Math.cos(BRACE).toFixed(3)};}
 if(i>26.5&&i<29.5){p.x*=mix(.15,1.,fill*drop)+.25*sin(t*4.+p.y*.7)*(1.2-fill);}
 if(i>39.5&&i<42.5){float w=sin(t*8.-k*7.+i*2.);p.xz+=vec2(-.6,.8)*w*.75*k;p.y+=sin(t*5.5-k*5.+i)*.45*k-k*k*(1.-fill)*3.5;}
 if(is(i,43.)){float w=sin(t*6.5-k*5.+p.y*.3);p.xz+=vec2(.48,.88)*w*.60*k;p.y-=k*k*(1.-fill)*2.;n.xz+=vec2(.48,.88)*cos(t*6.5-k*5.)*.5;}
 if(is(i,6.))p.xy+=vec2(sin(t*31.+p.y*1.3),cos(t*27.+p.z))*k*whip;
 if(i>10.5&&i<12.5)swing(p,n,vec3(0.,6.9,18.9),.45*pow(uPulse.z,.8)*fill-.12);      // the rooster crows on every bar
 if(i>49.5&&i<61.5){float z=(i-55.5)*${PORT.toFixed(1)},a=.25+1.15*max(0.,sin(uBar*TAU*2.-(i-50.)*.55))*(.35+.65*uMusic.y)*row;tip(p,n,vec3(sign(p.x)*wide(z)*.955,rail(z)-1.5,z),-sign(p.x)*a);}
 if(i>69.5&&i<78.5){float z=(i-74.)*2.,sd=sign(p.x),x0=wide(z)*.98,ph=(uBar*2.-(i-70.)*.022)*TAU,r=(abs(p.x)-x0)*out_,a=.16+.22*row*sin(ph),b=.50*row*cos(ph);vec3 o=vec3(0.,p.y-1.35,p.z-z);p=vec3(sd*x0,1.35,z)+vec3(sd*cos(a)*cos(b),-sin(a),sin(b)*cos(a))*r+o;}
}`;

// How a ship is painted. GLSL for w.glsl, and then for paint. vR.x gives every ship its own colors. glow: how brightly its windows and its sign shine.
export const SHIP_GLSL = /* glsl */`
${numbers('YARD', SAILS.map(s => s[1]))}${numbers('FOOT', SAILS.map(s => s[2]))}${numbers('HIGH', SAILS.map(s => s[3]))}${numbers('LOW', SAILS.map(s => s[4]))}
float rail(float z){return 4.3+1.7*smoothstep(4.,5.4,-z)+2.1*smoothstep(9.4,10.8,-z)+1.3*smoothstep(7.6,9.,z)+.0065*z*z;}
// A window with a round top and thin bars. p is measured from its middle, b is half its size. x: its light, y: its frame.
vec2 pane(vec2 p,vec2 b){vec2 q=vec2(abs(p.x),p.y);float d=q.y>b.y-b.x?length(vec2(q.x,q.y-b.y+b.x))-b.x:max(q.x-b.x,-b.y-q.y),bars=max(smoothstep(.055,.03,q.x),smoothstep(.055,.03,abs(fract((p.y+b.y)/b.y*1.5)-.5)*b.y/1.5));return vec2(smoothstep(.01,-.03,d)*(1.-bars),smoothstep(.17,.13,d)*smoothstep(-.03,.01,d));}
// The sign of the fleet: half a sun with seven short rays, over two waves. p runs from -1 to 1.
float badge(vec2 p){float r=length(p),a=atan(p.x,p.y)/.46,k=floor(a+.5),q=abs(r*sin((a-k)*.46)),far=mod(k,2.)<.5?1.:.80,w=.105*sat(1.-(r-.52)/(far-.50));float s=smoothstep(.44,.41,r)*step(0.,p.y);s=max(s,smoothstep(w+.012,w-.012,q)*step(.52,r)*step(r,far)*step(abs(k),3.5)*step(.0,p.y+.02));
 s=max(s,smoothstep(.050,.030,abs(p.y+.15+.045*sin(p.x*11.)))*step(abs(p.x),.78));return max(s,smoothstep(.050,.030,abs(p.y+.34+.045*sin(p.x*11.+2.)))*step(abs(p.x),.5));}
float scroll(vec2 p){float r=length(p),a=atan(p.y,p.x)/TAU,k=abs(fract(log2(max(r,.03))*1.30-a)-.5);return smoothstep(.19,.10,k)*smoothstep(1.02,.94,r)*step(.05,r);}
vec3 flame(float seed,float s){return mix(vec3(1.,.60,.20),uP[5],.35)*(1.55+.35*sin(uTime*9.+seed*40.)*sin(uTime*5.3+seed*17.))*mix(.5,1.,passing(s));}
vec3 timber(vec2 p,float seed){float g=noise(vec2(p.x*.7+seed*17.,p.y*6.))*.6+noise(vec2(p.x*2.1,p.y*23.)+seed*9.)*.4;return vec3(.27,.17,.105)*(.55+.9*g);}
`;
export const SHIP_PAINT = ({ glow = '1.', hit = .14, trim = '' } = {}) => /* glsl */`
 vec3 F=dot(N,V)<0.?-N:N,c=vec3(.3);float i=floor(vPart+.02),h=vU.y,own=fract(vR.x*7.31),shine=${glow};vec3 gold=gild(F,V,h),one=own<.4?uP[3]:own<.7?uP[4]:mix(uP[3],uP[5],.55),two=own<.4?uP[4]*.75:own<.7?vec3(.50,.10,.09):mix(uP[0],uP[4],.35),cream=vec3(.66,.55,.41),lamp=flame(vR.x,vS);
 if(i<.5){float t=rail(vU.z)-h,n=noise(vec2(vU.z*.8+vR.x*30.,t*8.)),seam=abs(fract(t*1.9)-.5),butt=abs(fract(vU.z*.23+hash(floor(t*1.9))*7.)-.5);c=t<1.02?one:t<2.86?cream:t<3.9?two:mix(vec3(.21,.085,.05),uP[4]*.30,smoothstep(.45,.7,noise(vec2(vU.z*.5,t*.9+vR.x*9.))))*(.75+.35*hash2(floor(vec2(vU.z*.9+.5*mod(floor(t*1.9),2.),t*1.9))));c*=(.68+.5*n)*(1.-.45*smoothstep(.40,.47,seam))*(1.-.35*smoothstep(.485,.495,butt));c=mix(c,vec3(.13,.085,.055),smoothstep(.60,.82,noise(vec2(vU.z*1.3+vR.x*9.,t*2.6)))*.55);
  col=lit(c,F,h);float line=smoothstep(.13,.09,abs(t-1.02))+smoothstep(.12,.08,abs(t-2.86))+smoothstep(.07,.04,abs(t-3.92))+smoothstep(.06,.03,abs(t-3.3))*step(.35,fract(vU.z*1.3));col=mix(col,gold,sat(line)*.92);vec2 q=vec2((fract(vU.z/${PORT.toFixed(1)})-.5)*${PORT.toFixed(1)},t-1.93);float m=max(abs(q.x),abs(q.y));if(abs(vU.z)<11.3){col=mix(col,gold,smoothstep(.50,.47,m));if(m<.36)col=lamp*(.42+.5*(.5-q.y))*shine;}
  col=mix(col,col*.35+uP[1]*.10*pow(1.-abs(dot(F,V)),2.),smoothstep(1.0,.1,h));}
 if(is(i,1.)){c=timber(vec2(vU.z*.5,vU.x*1.2+vU.y),.3);col=lit(c*1.25,F,h)+lamp*.16*shine*exp(-abs(vU.z+12.)*.25);}
 if(is(i,2.)||is(i,11.))col=gold;if(is(i,3.))col=lit(vec3(.07,.075,.09),F,h)+uP[1]*.25*pow(sat(dot(reflect(-V,F),normalize(vec3(-.5,.6,.6)))),8.);if(is(i,4.))col=lamp*1.5*shine;if(is(i,5.)){c=timber(vec2(vU.y*.4,vU.x+vU.z),.7)*1.15;c=mix(c,cream*.8,step(.92,fract(vU.y*.27))*.7);col=lit(c,F,h);}
 if(is(i,6.))col=lit(vec3(.30,.24,.17),F,h);if(is(i,8.)||is(i,12.))col=lit(vec3(.80,.08,.07),F,h)*1.3;
 if(is(i,7.)||is(i,13.)){bool side=is(i,13.);vec2 p=side?vec2(atan(vU.z+13.5,abs(vU.x)-3.35)*1.05,vU.y):vU.xy;c=two*(.75+.4*noise(p*vec2(3.,9.)));col=lit(c,F,h);float row=p.y<5.5?4.1:6.75,pitch=side?1.05:1.13;vec2 q=vec2((fract(p.x/pitch+.5)-.5)*pitch,p.y-row),w=pane(q,vec2(.37,side?.62:.80));float on=side?step(3.1,vU.y)*step(vU.y,7.):step(abs(p.x),2.83)*step(2.9,p.y)*step(p.y,7.9);
  float orn=side?smoothstep(.12,.06,abs(p.y-5.45))+step(6.95,p.y):max(scroll(vec2(abs(p.x)-1.75,p.y-8.75)/vec2(1.2,.72)),scroll(vec2(abs(p.x)-1.0,p.y-1.85)/.72))+smoothstep(.10,.05,abs(p.y-2.55))+smoothstep(.10,.05,abs(p.y-8.02))+smoothstep(.13,.08,abs(abs(p.x)-3.0))*step(2.6,p.y)*step(p.y,8.);col=mix(col,gold,sat(orn+w.y*on));
  float who=smoothstep(.16,.10,length((q-vec2(.25*sin(uTime*.7+vR.x*30.+p.y),-.28))*vec2(1.,.45)))*step(.55,hash(floor(p.x/pitch+.5)+row+vR.x*7.+floor(uTime*.12+vR.x)));col=mix(col,lamp*(.85+.25*sin(p.y*3.))*(1.-.75*who)*shine,w.x*on);}
 if(is(i,14.)){float a=atan(vU.x,-vU.z-15.5)*7.;col=mix(lit(two*.5,F,h)+lamp*.10,gold,smoothstep(.30,.22,abs(fract(a)-.5)*(1.+.5*sin(vU.y*9.))));}
 if(is(i,9.)){float m=floor((vPart-8.98)*10.),z0=m<.5?${MIZZEN.toFixed(1)}:m<1.5?${MAIN.toFixed(1)}:${FORE.toFixed(1)},top=m<.5?11.3:m<1.5?15.2:13.9,lo=rail(z0-1.)-.2,v=sat((vU.y-lo)/(top-lo)),zt=z0-${RAKE.toFixed(3)}*top-.15,u=(vU.z-mix(z0-2.7,zt,v))/mix(3.1,.3,v),w1=fwidth(u*4.),w2=fwidth(vU.y*1.7);a=sat(max(smoothstep(.07+w1,.05,.5-abs(fract(u*4.)-.5)),smoothstep(.07+w2,.05,.5-abs(fract(vU.y*1.7)-.5))))*min(1.,.16/(.5*w1+.08));col=lit(vec3(.30,.24,.17),F,h);}
 if(i>19.5&&i<29.5){float mz=i<22.5?${MAIN.toFixed(1)}:i<25.5?${FORE.toFixed(1)}:${MIZZEN.toFixed(1)};bool sq=i<26.5;int j=sq?int(i-19.5):0;float yd=YARD[j],ft=FOOT[j],x=sq?vU.x*${Math.cos(BRACE).toFixed(3)}-(vU.z-mz+${RAKE.toFixed(3)}*yd-.45)*${Math.sin(BRACE).toFixed(3)}:vU.z,v=sq?sat((yd-vU.y)/(yd-ft)):.5,wd=sq?mix(HIGH[j],LOW[j],v):9.,e=sq?min(wd-abs(x),(yd-vU.y)):1.;
  float weave=noise(vec2(x*1.4,vU.y*9.))*.5+noise(vec2(x*11.,vU.y*1.7))*.5,seam=smoothstep(.06,.03,abs(fract(x*.72)-.5)),patch_=step(.80,hash2(floor(vec2(x*.72+.5,vU.y*.55))+i+vR.x*9.)),reef=sq?smoothstep(.030,.012,abs(v-.30))+smoothstep(.030,.012,abs(v-.52)):0.;c=vec3(.0125,.0120,.0185)*(.70+.7*weave)*(1.+.7*patch_);c+=vec3(.022,.019,.021)*(seam*.8+reef*.7+step(.86,fract(x*1.44))*reef*1.6);
  float through=sat(-dot(N*sign(dot(N,V)),normalize(vec3(-.3,.25,.9))));col=lit(c,F,h)*1.3+uP[1]*(.006+.075*pow(1.-abs(dot(F,V)),3.))*(.6+.6*weave)+uP[1]*.03*through;float edge=smoothstep(.20,.10,e);col=mix(col,lit(vec3(.55,.42,.24),F,h),edge*.85);
  if(is(i,21.)||is(i,24.)){float R=is(i,21.)?2.75:2.45;float b=badge(vec2(x,vU.y-mix(yd,ft,.66))/R);col=mix(col,gold*1.15+uP[5]*(.22+.75*shine*uLife*(.55+.45*uPulse.z)),b);}}
 if(i>39.5&&i<43.5){float k=(vPart-i)/.45;bool fl=is(i,43.);c=fl?mix(one,uP[5],0.):mod(i,2.)<.5?uP[3]:uP[4];if(!fl)c=mix(c,uP[5],step(abs(fract((vU.y-uTime*.0)*3.)-.5),.10)*.5);col=lit(c*(.9+.25*sin(length(vU.xz)*2.6-uTime*7.)),F,h)*1.25+c*.10;if(fl){vec2 q=vec2(length(vU.xz-vec2(0.,-18.3))-2.1,vU.y-14.55)/1.15;col=mix(col,gold*1.2+uP[5]*.2,badge(q));}}
 if(i>49.5&&i<61.5){col=lit(one*.9,F,h);col=mix(col,gold,smoothstep(.30,.34,max(abs(fract(vU.z/${PORT.toFixed(1)})-.5)*${PORT.toFixed(1)},abs(rail((i-55.5)*${PORT.toFixed(1)})-${PORT.toFixed(1)}+.02-vU.y))));}
 if(i>69.5&&i<78.5){float o=abs(vU.x);c=mix(timber(vec2(o*.3,vU.z),.2)*1.5,o>9.2?cream:one,step(8.4,o)*.85);col=lit(c,F,h)*1.15;}
 ${trim}col+=hitLight(0.,vS,1.)*(i>19.5&&i<29.5?.015:${hit.toFixed(2)});`;

// Where the crew works on a ship: [x, y, z, which way they look in eighths of a turn, what they do]. Stern first, so the ones the player sees best come first.
export const CREW = [[1.75, 10.35, -17, 4, 1], [-1.75, 10.35, -17, 4, 4], [0, 13.75, -1.2, 4, 6], [2.35, 8.5, -1.5, 6, 3], [-2.35, 8.5, -1.5, 2, 3], [2.5, 7.9, 7.3, 6, 3], [-2.5, 7.9, 7.3, 2, 3], [3.25, 3.9, 4.6, 2, 1], [-3.25, 3.9, 4.6, 6, 1], [0, 12.5, 7.8, 0, 1], [2.2, 3.3, 2.4, 0, 0], [2.2, 3.3, -2.6, 0, 0], [-2.2, 3.3, 2.4, 0, 0], [-2.2, 3.3, -2.6, 0, 0]];
export const post = (kind, turn, seed) => kind * 8 + turn + Math.min(.98, seed);      // all of it in one number, for size[3]

// A sailor, 2 high, who stands still until `act` moves every joint. Parts: 0 shirt, 1 head, 2 bandana, 3 beard, 4 and 5 upper arms, 6 and 7 lower arms and hands, 8 and 9 thighs,
// 10 and 11 shins and boots, 12 sash, 13 fiddle, 14 three-cornered hat, 15 straw hat, 16 pigtail, 17 bow, 18 to 20 accordion.
export function sailor(fine = true) {
  const P = [], n = (a, b) => fine ? a : b, add = (g, part) => { if (fine || part < 13 || part === 14 || part === 16) P.push([g, part]); };
  add(turned([[.15, .76], [.235, .82], [.215, .98], [.285, 1.22], [.25, 1.38], [.1, 1.47], [0, 1.48]], n(9, 6)).scale(1, 1, .76), 0); add(turned([[.245, .84], [.262, .90], [.235, .96]], n(8, 6)).scale(1, 1, .80), 12); add(stalk([.2, .9, .12], [.3, .60, .17], .05, .03, 4), 12);
  add(ball(.215, 0, 1.68, .01, n(9, 8)), 1); add(pearl(.06, 0, 1.65, .22), 1); if (fine) for (const s of both) add(pearl(.05, s * .21, 1.66, 0), 1);
  add(turned([[.226, 1.70], [.225, 1.80], [.15, 1.90], [0, 1.93]], n(9, 7)), 2); add(stalk([0, 1.74, -.2], [.05, 1.56, -.36], .05, .01, 4), 2); add(stalk([0, 1.74, -.2], [-.08, 1.62, -.38], .05, .01, 4), 2);
  add(turned([[0, 1.36], [.10, 1.42], [.17, 1.56], [.19, 1.64], [.12, 1.66]], n(8, 6)).scale(1, 1, .9).translate(0, 0, .07), 3);
  add(turned([[.20, 1.80], [.19, 1.96], [.10, 2.02], [0, 2.03]], n(8, 6)), 14); add(sheet((u, v) => { const a = u * TAU, R = .2 + .22 * v; return [Math.sin(a) * R, 1.82 + v * v * (.16 + .11 * Math.cos(3 * a)), Math.cos(a) * R]; }, n(15, 9), n(2, 1)), 14);
  add(turned([[.40, 1.80], [.19, 1.83], [.17, 1.98], [0, 2.0]], 10), 15); add(stalk([0, 1.72, -.17], [0, 1.50, -.27], .07, .06, 5), 16); add(stalk([0, 1.50, -.27], [0, 1.22, -.28], .06, .015, 5), 16);
  for (const s of both) { const k = s > 0 ? 1 : 0; add(stalk([s * .25, 1.37, 0], [s * .33, 1.06, 0], .095, .08, n(6, 5)), 4 + k); add(pearl(.1, s * .26, 1.36, 0), 4 + k); add(stalk([s * .33, 1.06, 0], [s * .33, .80, .02], .072, .055, n(6, 5)), 6 + k); add(pearl(.085, s * .33, .75, .03), 6 + k); add(stalk([s * .11, .84, 0], [s * .13, .44, .02], .125, .10, n(5, 5)), 8 + k); add(stalk([s * .13, .46, .02], [s * .13, .09, 0], .095, .085, n(5, 5)), 10 + k); add(ball(1, 0, 0, 0, n(7, 5)).scale(.095, .085, .17).translate(s * .13, .07, .06), 10 + k); }
  add(ball(1, 0, 0, 0, 6).scale(.13, .045, .2).translate(-.14, 1.44, .30), 13); add(stalk([-.16, 1.45, .44], [-.24, 1.48, .82], .03, .02, 4), 13); add(stalk([.30, .76, -.28], [.30, .78, .46], .016, .016, 3), 17);
  for (const s of both) add(box(.10, .34, .26, s * .10, 1.12, .36), s > 0 ? 19 : 18); add(weigh(sheet((u, v) => { const a = v * TAU, k = .9 + .12 * Math.cos(u * 25.2); return [(u - .5) * .1, 1.12 + Math.sin(a) * .16 * k, .36 + Math.cos(a) * .12 * k]; }, 8, 4), x => x * 10 + .5), 20);
  return rigged(P);
}
// kind: 0 hauls a rope, 1 waves, 2 dances, 3 climbs, 4 plays the fiddle, 5 walks, 6 cheers, 7 sits and dangles his legs, 8 rows, 9 plays the accordion. b is his clock in beats. seed picks his hat and beard.
export const ACT = /* glsl */`
void act(float part,inout vec3 p,inout vec3 n,float kind,float b,float seed){
 int k=int(part+.05),w=int(kind+.5);float sd=k==4||k==6||k==8||k==10?-1.:1.,e=fract(b),up=sin(b*3.14159),two=sin(b*6.28319),bs=up*sd,h1=fract(seed*7.3);
 bool fore=k==6||k==7||k==17,arm=fore||k==4||k==5,shin=k==10||k==11,leg=shin||k==8||k==9,head=k==1||k==2||k==3||k>13&&k<17;
 if(k==2&&seed>.42||k==14&&(seed<.42||seed>.62)||k==15&&(seed<.62||seed>.86)||k==3&&h1>.5||k==16&&h1<.45||(k==13||k==17)&&w!=4||k>17&&w!=9){p=vec3(0.,.9,0.);return;}
 float sf=.10,ss=.18,el=.30,es=0.,hf=0.,kn=.08,lean=0.,tw=0.,hop=0.,nod=.07*up;
 if(w==0){float q=smoothstep(0.,.20,e)*(1.-smoothstep(.38,1.,e));sf=1.30-.30*q;el=.20+1.25*q;ss=-.10;lean=.20+.42*q;hf=sd*.52+.1*q;kn=.30+.35*q;nod=.25;hop=-.05-.05*q;}
 else if(w==1){if(sd>0.){ss=2.50;es=-.55*two;el=.15;}else{ss=.60;el=1.15;}hop=.05*abs(up);tw=.18*up;}
 else if(w==2){float q=max(0.,bs);sf=.80;el=1.80;ss=-.30;hf=1.25*q;kn=.12+1.2*q*(1.-.75*q);hop=.15*abs(two);tw=.35*sin(b*1.5708);nod=.12*two;}
 else if(w==3){float q=.5+.5*bs;sf=2.30+.45*q;el=.65-.5*q;hf=.55+.75*(1.-q);kn=.65+.75*(1.-q);ss=.10;hop=.10*abs(up);nod=-.35;}
 else if(w==4){if(sd<0.){sf=1.00;ss=.35;el=1.35;}else{sf=.95;ss=.30;el=1.25+.42*two;es=.25;}hop=.06*abs(up);tw=.16*up;nod=.14*two;}
 else if(w==5){hf=.58*bs;kn=.12+.55*max(0.,cos(b*3.14159)*sd);sf=-.50*bs;el=.45;hop=.05*abs(cos(b*3.14159));}
 else if(w==6){ss=2.55+.28*sin(b*6.28319+sd);es=.35*two*sd;hop=.30*abs(up);hf=.20*(1.-abs(up));kn=.35*(1.-abs(up));nod=-.25;}
 else if(w==7){hf=1.48;kn=1.30+.45*sin(b*1.5708+sd*1.3);sf=.35;el=.25;ss=.35;hop=-.62;lean=.12;nod=.15*sin(b*.7+seed*9.);}
 else if(w==8){hf=1.30;kn=.95-.25*up;lean=.10+.42*up;sf=1.30-.25*up;el=.30+.55*(1.+up);ss=-.05;hop=-.62;}
 else if(w==9){sf=.75;el=1.20;ss=.22+.16*up;hop=.05*abs(two);tw=.14*sin(b*1.5708);nod=.15*two;if(k>17){float q=.11+.12*(.5+.5*up);if(k==20)p.x*=q*2.;else p.x+=(k==18?-1.:1.)*(q-.02);}}
 if(k==16)p.xz+=vec2(.20*sin(b*3.14159-1.1),-.10*abs(sin(b*3.14159-1.)))*(1.75-p.y);
 if(head)swing(p,n,vec3(0.,1.46,0.),-nod);
 if(shin)swing(p,n,vec3(sd*.13,.45,.02),-kn);if(leg)swing(p,n,vec3(sd*.11,.84,0.),hf);
 if(fore){swing(p,n,vec3(sd*.33,1.06,0.),el);tip(p,n,vec3(sd*.33,1.06,0.),es);}if(arm){tip(p,n,vec3(sd*.26,1.37,0.),-sd*ss);swing(p,n,vec3(sd*.26,1.37,0.),sf);}
 if(!leg){swing(p,n,vec3(0.,.86,0.),lean);twist(p,n,vec3(0.),tw);}p.y+=hop;
}`;
// The vertex code puts the seed into R.x, because that is what the paint can see.
export const SAILOR_PAINT = ({ hit = .2 } = {}) => /* glsl */`
 vec3 F=dot(N,V)<0.?-N:N,c;int k=int(vPart+.05);float q=vR.x,h2=fract(q*13.7),h3=fract(q*29.3),h4=fract(q*5.9);vec3 shirt=h2<.3?uP[3]:h2<.6?uP[4]:h2<.8?uP[0]*1.4:uP[3]*.7,cream=vec3(.72,.64,.50),pants=h3<.35?uP[0]*.9:h3<.6?vec3(.22,.13,.08):h3<.8?cream*.8:uP[3]*.5,skin=h4<.2?vec3(.25,.13,.08):h4<.45?vec3(.44,.25,.15):h4<.7?vec3(.66,.41,.26):vec3(.82,.56,.40),hair=h3<.4?vec3(.05,.035,.03):h3<.7?vec3(.30,.13,.05):vec3(.50,.45,.40);
 c=shirt;if(k==0||k==4||k==5)c=h2<.72?mix(cream,shirt,step(.48,fract(vU.y*(k==0?9.:7.)))):shirt*(.8+.2*sin(vU.x*30.));if(k==1){c=skin;c=mix(c,vec3(.02),step(length((vec2(abs(vU.x),vU.y)-vec2(.085,1.70))*vec2(1.,.75)),.030)*step(.1,vU.z));c=mix(c,skin*.45,step(abs(vU.y-1.585-.25*vU.x*vU.x*8.),.014)*step(abs(vU.x),.09)*step(.12,vU.z));}if(k==6||k==7)c=vU.y>.94?shirt*.9:skin;if(k==8||k==9)c=pants;if(k==10||k==11)c=vU.y<.30?vec3(.06,.045,.04):pants;
 if(k==2)c=mix(uP[3],cream,step(.80,fract(vU.y*9.+vU.x*5.)));if(k==3||k==16)c=hair*(.8+.3*sin(vU.y*60.));if(k==12)c=h2<.5?uP[5]*.9:uP[3];if(k==14)c=vec3(.035,.035,.05);if(k==15)c=vec3(.62,.46,.20)*(.8+.25*sin(length(vU.xz)*90.));if(k==13)c=vec3(.50,.20,.06);if(k==17)c=cream;if(k==18||k==19)c=uP[3]*.8;if(k==20)c=mix(vec3(.06),cream,step(.5,fract(vPart*26.)));
 col=lit(c,F,1.5)*1.22+c*.05;if(k==14&&vU.y<1.95&&length(vU.xz)>.39)col=gild(F,V,1.);if((k==18||k==19)&&fract(vU.y*12.)>.6)col=gild(F,V,1.);col+=c*hitLight(0.,vS,1.)*${(hit * 3).toFixed(2)};`;

// A gull. Its wings have two joints: the tips follow the arms a little later. Parts: 0 body, 1 head, 2 beak, 3 tail, 4 arms, 5 tips of the wings, 6 legs.
export const gull = () => kit([[loft([[0, 0, -.60], [0, .02, -.2], [0, .04, .22], [0, .11, .5]], ramp([.05, .17, .19, .11]), { sides: 7, steps: 7, cap: true }), 0], [ball(.125, 0, .15, .58, 7), 1], [stalk([0, .14, .68], [0, .09, .92], .05, .01, 4), 2], [sheet((u, v) => [(u - .5) * (.12 + .34 * v), .01, -.5 - .36 * v - .06 * Math.abs(u - .5)], 2, 2), 3], ...both.flatMap(s => [[sheet((u, v) => [s * (.10 + .75 * v), .06 + .05 * Math.sin(u * Math.PI), .24 + .10 * v - u * (.44 - .05 * v)], 2, 3), 4], [sheet((u, v) => [s * (.85 + .95 * v), .06 + .05 * Math.sin(u * Math.PI) * (1 - v), .34 - .62 * v * v - u * .39 * (1 - v) ** .7], 2, 5), 5], [stalk([s * .07, -.1, -.1], [s * .07, -.16, -.42], .02, .015, 3), 6]])]);
// ph: where it is in its wing beat. flap: 1 when it flies hard, 0 when it glides.
export const WINGS = /* glsl */`void wings(float part,inout vec3 p,inout vec3 n,float ph,float flap){if(part<3.5||part>5.5)return;float sd=p.x<0.?-1.:1.,a1=.16+.62*flap*sin(ph),a2=-.10-.10*(1.-flap)+.85*flap*sin(ph-1.1);if(is(part,5.))tip(p,n,vec3(sd*.85,.06,0.),-sd*a2);tip(p,n,vec3(sd*.10,.04,0.),-sd*a1);}`;
export const GULL_PAINT = /* glsl */`vec3 F=dot(N,V)<0.?-N:N,c=vec3(.70,.66,.60);if(is(vPart,4.))c=mix(vec3(.36,.40,.46),c,.25);if(is(vPart,5.))c=mix(vec3(.34,.38,.44),vec3(.03,.03,.045),smoothstep(1.35,1.5,abs(vU.x)));if(is(vPart,2.)||is(vPart,6.))c=uP[5];if(is(vPart,1.)&&length(vec2(vU.y-.18,vU.z-.63))<.028)c=vec3(.02);col=lit(c,F,8.)*1.15+hitLight(0.,vS,1.)*.12;`;

// A flying fish, 2 long, with fins like wings. Parts: 0 body, 1 tail, 2 big fins, 3 small fins, 4 eyes.
export const flyer = (fine = true) => kit([[loft([[0, 0, -.95], [0, .01, -.5], [0, .02, .1], [0, .02, .62], [0, 0, .95]], t => [ramp([.05, .15, .22, .19, .05])(t), ramp([.035, .11, .17, .15, .05])(t)], { sides: fine ? 8 : 6, steps: fine ? 12 : 7, side: [0, 1, 0], cap: fine }), 0], ...both.map(k => [sheet((u, v) => [0, k * (.02 + v * (k > 0 ? .42 : .55)), -.85 - .48 * v - u * .20 * (1 - v)], 1, 4), 1]), ...both.flatMap(s => [[sheet((u, v) => [s * (.13 + 1.25 * v), .07 + .03 * Math.cos(u * 30), .42 - .30 * v * v - u * (.30 + .42 * v) * (1 - .55 * v ** 4)], fine ? 12 : 5, fine ? 5 : 3), 2], [sheet((u, v) => [s * (.10 + .48 * v), .0, -.38 - .15 * v - u * .20], 3, 2), 3], [bead(.055, s * .135, .07, .70), 4]])]);
// The body bends from side to side, and the fins flutter. open: how far they are spread.
export const SWIM = /* glsl */`void swim(float part,inout vec3 p,inout vec3 n,float t,float open){float sd=p.x<0.?-1.:1.;if(is(part,2.)||is(part,3.)){tip(p,n,vec3(sd*.13,.05,0.),-sd*mix(1.25,.22+.30*sin(t*34.+p.z*2.),open));if(open<.5)p.z-=.3*(1.-open);}p.x+=sin(t*15.-p.z*2.6)*.16*sat(.45-p.z*.75);}`;
export const FLYER_PAINT = /* glsl */`vec3 F=dot(N,V)<0.?-N:N,one=vR.w<.45?uP[3]:vR.w<.8?uP[5]:uP[4],c=mix(vec3(.80,.74,.66),uP[4]*.9,smoothstep(-.03,.07,vU.y));if(is(vPart,0.))c=mix(c,one,smoothstep(.05,.02,abs(vU.y-.03-.02*sin(vU.z*9.))));c*=1.-.25*step(.5,fract(vU.z*9.))*step(vU.y,.1)*step(vPart,.5);col=lit(c,F,8.)*1.2+uP[1]*.5*pow(sat(dot(reflect(-V,F),normalize(vec3(-.4,.7,.5)))),8.)*step(vPart,.5);if(vPart>.5&&vPart<3.5){float ray=.55+.45*cos(atan(vU.z-.42,abs(vU.x))*34.);col=one*(.40+.75*ray)*(.7+.5*abs(dot(N,V)))+uP[1]*.16;}if(is(vPart,4.))col=vec3(.01);`;

// A crab. Parts: 0 shell, 1 eyes, 10 and 11 claws (left, right), 12 and 13 their upper fingers, 20 to 25 legs.
export const crab = () => kit([[ball(1, 0, 0, 0, 11).scale(.62, .26, .44).translate(0, .46, 0), 0], ...both.flatMap(s => [[stalk([s * .2, .62, .30], [s * .24, .90, .38], .035, .03, 4), 0], [pearl(.075, s * .24, .95, .39), 1], [loft([[s * .52, .46, .22], [s * .95, .52, .42], [s * .90, .66, .80]], ramp([.07, .10, .15]), { sides: 5, steps: 6, cap: true }), s > 0 ? 11 : 10], [stalk([s * .88, .62, .82], [s * .74, .62, 1.16], .11, .02, 5), s > 0 ? 11 : 10], [stalk([s * .92, .74, .80], [s * .76, .88, 1.16], .11, .02, 5), s > 0 ? 13 : 12], ...[0, 1, 2].flatMap(i => [[stalk([s * .5, .44, .1 - i * .18], [s * .98, .62, .08 - i * .30], .05, .045, 4), 20 + i + (s > 0 ? 3 : 0)], [stalk([s * .98, .62, .08 - i * .30], [s * 1.25, .0, .1 - i * .38], .045, .01, 4), 20 + i + (s > 0 ? 3 : 0)]])])]);
export const SCUTTLE = /* glsl */`void scuttle(float part,inout vec3 p,inout vec3 n,float t,float snap){float sd=p.x<0.?-1.:1.;if(part>19.5){float ph=t*9.+part*2.1;p.y+=max(0.,sin(ph))*.22*smoothstep(.5,1.2,abs(p.x));p.x+=cos(ph)*.14*smoothstep(.5,1.2,abs(p.x));}if(part>9.5&&part<13.5){if(part>11.5)swing(p,n,vec3(0.,.70,.80),.75*snap);tip(p,n,vec3(sd*.5,.46,0.),-sd*(.18+.55*snap));}if(is(part,1.))p.y+=.05*sin(t*2.3+sd);p.y+=.04*abs(sin(t*9.));}`;
export const CRAB_PAINT = /* glsl */`vec3 F=dot(N,V)<0.?-N:N,c=mix(uP[3],uP[5]*.9,.25*vR.x);c*=.75+.5*smoothstep(.25,.6,noise(vU.xz*7.+vR.x*9.));c=mix(c,vec3(.75,.55,.40),smoothstep(.44,.34,vU.y)*step(vPart,.5));if(is(vPart,1.))c=vec3(.02);col=lit(c,F,.5)*1.25+uP[1]*.4*pow(sat(dot(reflect(-V,F),normalize(vec3(-.4,.7,.5)))),12.)*step(vPart,.5)+c*hitLight(0.,vS,1.)*.3;`;

// Things that hang, float and roll. A lantern hangs from y 0. Parts: 0 chain, 1 glass, 2 brass.
export const lantern = () => kit([[stalk([0, 0, 0], [0, -.6, 0], .03, .03, 4), 0], [turned([[0, -.46], [.11, -.52], [.36, -.80], [.32, -.87]], 8), 2], [turned([[.27, -.86], [.35, -1.22], [.25, -1.6]], 8), 1], [turned([[.26, -1.58], [.31, -1.65], [.2, -1.78], [0, -1.92]], 8), 2]]);
export const LANTERN_PAINT = `if(is(vPart,1.)){float rib=smoothstep(.10,.04,abs(fract(atan(vU.z,vU.x)/TAU*4.)-.5));col=flame(vR.x,vS)*(1.25-.35*abs(vU.y+1.25))*(1.-.8*rib);}else col=is(vPart,2.)?gild(N,V,3.)+flame(vR.x,vS)*.10*step(vU.y,-.7):lit(vec3(.08),N,3.);`;
export const barrel = (k = 12) => turned([[0, 0], [.42, 0], [.43, .08], [.54, .40], [.57, .72], [.54, 1.04], [.43, 1.36], [.42, 1.44], [.36, 1.38], [0, 1.38]], k);
export const BARREL_PAINT = `float ho=smoothstep(.07,.05,min(min(abs(vU.y-.20),abs(vU.y-.48)),min(abs(vU.y-.96),abs(vU.y-1.24)))),st=abs(fract(atan(vU.z,vU.x)/TAU*13.)-.5);vec3 c=timber(vec2(vU.y*.6,atan(vU.z,vU.x)*2.+vR.x*9.),vR.x)*1.5*(1.-.5*smoothstep(.42,.48,st));col=mix(lit(c,N,1.),lit(vec3(.10,.10,.12),N,1.)+uP[1]*.2*pow(sat(dot(reflect(-V,N),normalize(vec3(-.5,.6,.6)))),8.),ho);`;
// Rings that run out over the water from everything that floats. items: { at: [x, y, d, 0], size: [how wide, 1, how wide, 0] }
export const RIPPLES = { shape: () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), paint: `float l=length(vU.xz)*2.,ph=fract(uTime*.45+vR.x),r1=smoothstep(.06,.0,abs(l-mix(.35,1.,ph)))*(1.-ph),q=fract(ph+.5),r2=smoothstep(.05,.0,abs(l-mix(.35,1.,q)))*(1.-q);col=mix(uP[2],uP[1],.6);a=(r1+r2)*.42*smoothstep(1.,.9,l)+.22*smoothstep(.48,.40,l)*smoothstep(.26,.36,l);` };

// A puff of smoke or spray: soft, a little lumpy, lit from above.
export const PUFF = `vec2 pf=vU.xy*2.;float pn=noise(pf*1.6+vR.xy*40.)*.6+noise(pf*3.7-vR.yz*30.)*.4,pd=1.-length(pf)-(pn-.5)*.9;`;

// ---------------------------------------------------------------------------------------------------------------------------------------
// What the board does to the world around it. T is always the time in seconds since the player came by, and negative before.
// GLSL for w.move:
export const REACT = /* glsl */`
float soon(float t){return .5*(t+sqrt(t*t+.02));}      // a start without a jerk
// Something light that the wind throws with the speed v. The air slows it down (k), and in the end it sinks at 9.8/k units a second.
vec3 blown(vec3 v,float k,float t){float e=(1.-exp(-k*t))/k;return v*e-vec3(0.,9.8/k*(t-e),0.);}
// Something that hangs and got a push t seconds ago. It swings as slowly as its rope is long, and comes to rest.
float swung(float t,float rope,float calm){return t<=0.?0.:sin(t*sqrt(9.8/rope))*exp(-t*calm);}
// A flat picture that always looks at the player, also in a looping: where its point p goes.
vec3 facing(vec4 A,float s,vec2 p){vec3 c,r,u;roadFrame(s,c,r,u);vec3 v=normalize(uEye-c-r*A.x-u*A.y),a=normalize(cross(vec3(0.,1.,0.),v)),W=a*p.x+cross(v,a)*p.y;return vec3(dot(r,W),dot(u,W),dot(cross(r,u),W));}
// A manta flies with its wings, and their tips follow late. ph: where it is in its beat, deep: how far it swings them. p is not sized yet.
void glide(float part,inout vec3 p,float ph,float deep){float k=abs(p.x);if(part<1.5)p.y+=deep*(pow(k,1.35)*sin(ph-k*1.9)-.12*sin(ph));else p.xy+=vec2(.10*sin(ph*.5+p.z*2.),.10*deep*sin(ph-1.+p.z*2.))*smoothstep(-.4,-1.3,p.z);}
`;
// Every place where the board comes down: the player's distance at the first touch and a little after the landing, and how hard it is.
export function landings(ride, low = 2.6) {
  const high = d => ride.over(d)?.up ?? ride.flat(d)[1];
  return ride.list.filter(m => m.track || m.dive || m.up > 2).map(m => { let from = m.to - 1; while (from > m.from && high(from - 1) < low) from--; return { m, from, to: m.to + 16, strong: m.ride === 'corkscrew' ? .5 : m.track ? 1 : .6 }; });
}
// Whether the board lies behind the place p, as the player sees it. New things cut themselves out there, so they never cover a note. `watch(w)` adds it to a world, for vertex and paint.
const HIDES = /* glsl */`uniform highp sampler2D uAir;
vec2 onScreen(vec3 p){p-=uEye;return p.xy/max(.5,-p.z);}
float side2(vec2 a,vec2 b,vec2 p){b-=a;p-=a;return b.x*p.y-b.y*p.x;}
bool hides(vec3 p){vec2 q=onScreen(p),a=vec2(0.),b=a,a1,b1;float d=length(p-uEye);
 for(int i=0;i<16;i++){int k=${BEHIND}+2+i*2+i*i/3;vec3 c=texelFetch(uAir,ivec2(k,0),0).xyz,r=texelFetch(uAir,ivec2(k,1),0).xyz*5.15;a1=onScreen(c-r);b1=onScreen(c+r);
  if(i>0&&c.z<uEye.z-.5&&length(c-uEye)>d){vec4 o=vec4(side2(a,b,q),side2(b,b1,q),side2(b1,a1,q),side2(a1,a,q));if(all(greaterThan(o,vec4(0.)))||all(lessThan(o,vec4(0.))))return true;}a=a1;b=b1;}
 return false;}\n`;
export const watch = w => { w.uniforms.uAir = shared.uPath; w.glsl += HIDES; w.move += HIDES; };
// Thrown water, for paint: a sheet with streaks that gets thin, tears open and ends in drops. vU has the seconds since it was thrown, 0 at its foot to 1 at its edge, and a place along it.
export const SHEET = (deep, light) => `float T=vU.x,v=vU.y,g=vU.z,st=noise(vec2(g*1.5,v*1.5-T*1.1))*.44+noise(vec2(g*4.6,v*3.4-T*1.9))*.34+noise(vec2(g*13.,v*9.-T*3.))*.22,body=st+.26-smoothstep(.15,2.1,T)*(.40+.30*v)-.20*v*v*v;if(T<=.02||body<.05||hides(vW))discard;float foam=max(smoothstep(.02,.07,v-.80-.50*(st-.5)),max(smoothstep(.13,.08,body),smoothstep(.60,.66,st)*.75));
  col=mix(${deep}*(.62+.55*v+.30*st),${light},foam)*mix(.66,1.,smoothstep(4.,44.,vS));a=mix(.58,.88,foam)*smoothstep(.02,.20,T)*smoothstep(3.1,2.0,T);`;
export const DROP = (deep, light) => `float up=.5+.5*N.y,rim1=pow(1.-abs(dot(N,V)),2.);col=(mix(${deep}*.9,${light},.30+.45*up+.35*rim1)+${light}*.6*pow(sat(dot(N,normalize(vec3(-.45,.7,.5)))),8.))*mix(.62,1.,smoothstep(4.,40.,vS));`;
// A drop that gets longer the faster it falls. v is its speed when it was thrown, and R.x says when.
export const FALLING = `vec3 w0=vec3(v.x,v.y-9.8*T,-v.z),w1=normalize(w0);q=position*B.x;q+=w1*dot(q,w1)*min(2.4,length(w0)*.10);`;
// Water that the board pushes aside where it comes down: a wing of water on both sides of it, and the drops that fly off. It starts a moment ahead of the player, because the
// board pushes the air before it. `x` is how far from the middle the water begins, and `level` how high it lies.
export function splash(w, ride, { x, level, deep, light, lead = 1.35, low, order = 4, more = 110 }) {
  const r = rand(4711), sheets = [], drops = [], place = d => ride.meet(d)[2];
  for (const { from, to, strong } of landings(ride, low)) {
    const n = Math.ceil((to - from) / 7), at = i => from + (to - from) * i / n, power = d => { const k = (d - from) / (to - from); return strong * Math.min(1, .15 + k * 6) * (1 - k) ** .8; };
    for (let i = 0; i < n; i++) for (const s of both) { const [a, b] = [at(i), at(i + 1)]; sheets.push({ at: [s * x, level, place(a), 0], size: [1, power(a), place(b) - place(a), power(b)], r: [a / SPEED - lead, b / SPEED - lead, place(a), s] }); }
    for (let i = 0; i < more * (.4 + .6 * strong); i++) { const d = from + (to - from) * r() ** 1.5, s = both[i % 2]; drops.push({ at: [s * (x + r() * 1.5), level, place(d), 0], size: [.07 + r() ** 2 * .22, 0, 0, 0], r: [d / SPEED - lead + r() * .12, (8 + 8 * r()) * Math.sqrt(power(d)), s * (2.5 + 6.5 * r()), r() * 9 - 2] }); }
  }
  if (!sheets.length) return [];
  return [prop(w, { shape: sheet((u, v) => [0, v, u], 10, 7), loop: 0, clear: true, double: true, order, items: sheets, vertex: `float u1=position.z,v1=position.y,d=A.z+u1*B.z,T=uCam/uSpeed-mix(R.x,R.y,u1),a1=sqrt(mix(B.y,B.w,u1)),j=noise(vec2(d*.23,R.w*5.+9.)),k1=noise(vec2(d*.70,R.w*9.+3.)),t1=max(T,0.);
    q=vec3(R.w*a1*(1.6+2.4*j+(2.+1.5*k1)*v1)*t1,max(0.,v1*a1*(9.5+6.5*j+2.4*k1)*t1-4.9*t1*t1),-u1*B.z);n=normalize(vec3(-R.w,.5,0.));vU=vec3(T,v1,d);if(T>3.2)s=-99.;`, paint: SHEET(deep, light) }),
    prop(w, { shape: pearl(1), loop: 0, items: drops, vertex: `float T=uCam/uSpeed-R.x;vec3 v=vec3(R.z,R.y,R.w),o=thrown(v,T);if(T<0.||o.y<-.5)s=-99.;${FALLING}A.x+=o.x;A.y+=o.y;s+=o.z;`, paint: DROP(deep, light) })];
}
// A manta, 2 wide, with its head towards +z. Parts: 0 body and wings, 1 the two small fins at its mouth, 2 tail.
export const manta = () => kit([[sheet((u, v) => { const x = 2 * u - 1, k = Math.abs(x), a = v * TAU, lead = .50 - .62 * k ** 1.25, trail = -.42 + .75 * k - .55 * k * k; return [x, (.115 * (1 - k) ** .8 + .006) * Math.sin(a) * (1 + .5 * Math.exp(-k * k * 40)), (lead + trail) / 2 + (lead - trail) / 2 * Math.cos(a)]; }, 28, 14), 0], ...both.map(s => [loft([[s * .15, 0, .44], [s * .18, -.02, .60], [s * .11, -.05, .73]], ramp([.055, .05, .02]), { sides: 5, steps: 5, cap: true }), 1]), [stalk([0, .03, -.38], [0, .02, -1.35], .03, .006, 4, 5), 2]]);
