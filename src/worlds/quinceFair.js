// The quince fair. A wide market street on a sunny morning: houses of oak and limewash lean over the road and sway with the music, the whole town is out to
// dance, juggle and sell fruit, and at the far end waits the castle gate. Its portcullis is as tall as a tower. It chews on the beat, and its iron teeth
// rise while the player holds a build-up. When the crowd goes wild, the wind takes the roofs of the stalls and flies them like kites.
import * as THREE from 'three';
import { world, prop, strip, sky, rand, visits, SPEED } from '../shaders.js';
import { kit, box, tube, ball, hoop, taper, spin, sheet, stalk, pearl, bead, turned, loft, ramp } from '../kit.js';
import { CRAFT, JOINTS, GALLOP, TAU, person, company, tower, falcon, smoke, dog, hen } from './the-last-portcullis-parts.js';

const PALETTES = [
  // shade, sun, haze, sky, limewash, roof, quince, cornflower, oak, stone, leaf, cloud
  ['#90a8d8', '#ffe4b8', '#a6cbf3', '#1f68d8', '#efdcb4', '#c04428', '#f5b62a', '#3a6bd0', '#6b4424', '#8d8684', '#649a38', '#f2e9d8'],     // honey, cornflower and pale mist
  ['#8d78b8', '#ffbc78', '#f2b27e', '#6a4f98', '#eac598', '#a33e2a', '#f2982c', '#7a58ac', '#5c3720', '#806f7a', '#80803a', '#f8c29a'],     // smoke plum, burnt ochre and copper
];
const both = [-1, 1], PLOT = 12.5, FLOORS = [0, 4.6, 8.8, 12.8], BAY = 3.05, FAR = 236, GROUND = -.35;      // how much street one house takes, where its floors start, one window or brace, and where the gate waits

const LIGHT = /* glsl */`
#define DUSK step(.08,uP[3].r)
#define SUN normalize(mix(vec3(-.30,.58,.76),vec3(.46,.40,.79),DUSK))
// Sunlight from behind the player, and light from the sky. The sun keeps its place when the board rolls.
vec3 lit(vec3 c,vec3 N,float h){N=uSky*N;float up=.5+.5*N.y;return c*(uP[0]*(.34+.46*up)+uP[1]*1.16*sat(dot(N,SUN)*.94+.06)+uP[4]*.16*sat(.62-.8*N.y))*mix(.74,1.,smoothstep(-.6,4.5,h));}
vec3 metal(vec3 c,vec3 N,vec3 V){vec3 R=uSky*reflect(-V,N);return lit(c,N,5.)*.85+c*mix(uP[2],uP[3],sat(R.y*1.4))*.55*smoothstep(-.3,.2,R.y)+mix(c,uP[1],.5)*pow(sat(dot(R,SUN)),14.)*.9;}
float shine(vec3 N,vec3 V,float k){return pow(sat(dot(uSky*reflect(-V,N),SUN)),k);}
`;
const SKY = /* glsl */`
// A cloud from a picture book, round on top and flat below. Gives how deep p is inside it, and how much sun that spot gets.
vec2 cumulus(vec2 p,float id){float d=-9.,l=0.,sum=0.;for(int i=0;i<9;i++){float k=float(i)-4.,h=hash(id*7.3+k*1.7);vec2 c=vec2(k*.24+.10*(h-.5),.05+.34*(1.-k*k*.055)*(.40+.80*h));float r=.19+.20*h*(1.-abs(k)*.15);vec2 q=(p-c)*vec2(1.,1.1);float e=r-length(q),wt=exp(e*16.);l+=wt*(.5+.5*dot(q/r,vec2(-.50,.75)));sum+=wt;d=max(d,e);}return vec2(min(d,p.y*.8),l/sum);}
`;

// ---------------------------------------------------------------- shapes

// A house with its gable to the street. Every floor sticks out a bit further than the one below. Parts: 0 walls, 1 roof, 2 oak, 3 stone, 4 flower boxes, 5 flowers, 6 and 7 left and right shutters, 8 chimney, 9 windows.
function house({ W = 9.6, floors = 3, peak = 7.4, stepped = false, turret = false }) {
  const P = [], add = (g, part) => P.push([g, part]), top = FLOORS[floors], D = 8, last = (floors - 1) * .75, half = W / 2;
  for (let f = 0; f < floors; f++) {
    const y = FLOORS[f], h = FLOORS[f + 1] - y, out = f * .75; add(box(W + f * .2, h, D + out, 0, y + h / 2, (out - D) / 2), 0);
    if (f) { add(box(W + f * .2 + .36, .44, .52, 0, y, out - .08), 2); for (let i = -2; i <= 2; i++) add(taper(.30, .9, .30, .34, .95, i * (half - .3) / 2, y - .62, out - .78, .32), 2); }
    if (f) for (const b of [-1, 0, 1]) if ((b + f) % 2 === 0) {
      const x = b * BAY, z = out; add(box(1.72, 2.25, .22, x, y + 2.3, z + .05), 9); add(box(2.0, .2, .46, x, y + 1.12, z + .22), 2); add(box(1.74, .44, .44, x, y + .88, z + .46), 4);
      for (let i = 0; i < 8; i++) add(bead(.20 + (i * 7 % 3) * .035, x - .74 + i * .21, y + 1.20 + (i * 5 % 4) * .07, z + .46 + (i % 2) * .16), 5); add(box(.80, 2.2, .10, x - 1.28, y + 2.3, z + .10), 6); add(box(.80, 2.2, .10, x + 1.28, y + 2.3, z + .10), 7);
    }
  }
  const ridge = top + peak, drop = u => ridge + .38 - (peak + 1.1) * u * (1.24 - .24 * u), wide = half + 1.25;
  if (stepped) { for (let k = 0; k < 6; k++) { const w = W + .5 - k * 1.62, y = top + k * 1.28; add(box(w, 1.3, .8, 0, y + .65, last - .05), 0); for (const s of both) add(box(1.05, .24, 1.0, s * (w / 2 - .42), y + 1.38, last - .05), 3); } add(ball(.42, 0, top + 8.2, last, 8), 3); add(taper(W, peak * .86, D, .1, D, 0, top + peak * .43, -D / 2 + last - .3), 1); }
  else {
    add(taper(W + .3, peak, D + last, .05, D + last, 0, top + peak / 2, (last - D) / 2), 0);
    for (const s of both) { add(sheet((u, v) => [s * wide * u, drop(u), last + 1.15 - (D + last + 1.7) * v], 6, 1), 1); add(sheet((u, v) => [s * wide * u, drop(u) - .30 * v, last + 1.16 - .02 * v], 6, 1), 2); add(loft([0, .25, .5, .75, 1].map(u => [s * (wide * u + .02), drop(u) - .16, last + 1.10]), () => [.24, .13], { sides: 4, steps: 7, side: [0, 0, 1], cap: true }), 2); }
    add(stalk([0, ridge + .42, last + 1.2], [0, ridge + .42, -D - .5], .24, .24, 5), 1); add(box(.34, .34, 2.6, 0, ridge - 1.5, last + 1.0), 2); add(turned([[.12, 0], [.10, .9], [.24, 1.05], [.10, 1.25], [0, 1.9]], 6).translate(0, ridge + .3, last + 1.1), 2);
  }
  add(box(1.15, 3.6, 1.15, W * .27, top + peak * .62 + 1, -D * .52), 8); add(box(1.45, .35, 1.45, W * .27, top + peak * .62 + 2.7, -D * .52), 8); for (const k of [-.28, .28]) add(tube(.20, .17, .8, W * .27 + k, top + peak * .62 + 3.2, -D * .52, 6), 1);
  if (turret) { const x = half - .2, z = .9; add(turned([[.2, 3.4], [.9, 4.6], [1.75, 6.2], [1.7, 15.6], [1.95, 16]], 10).translate(x, 0, z), 0); add(turned([[2.35, 15.7], [1.6, 17.6], [.8, 20.4], [0, 23.4]], 10).translate(x, 0, z), 1); add(pearl(.3, x, 23.7, z), 3); for (const y of [8.6, 13]) add(box(1.1, 2, .3, x, y, z + 1.62), 9); }
  return kit(P);
}
// A stall with fruit, jugs and bread. Parts: 0 wood, 1 quinces, 2 apples, 3 cabbages, 4 baskets, 5 jugs, 6 bread, 7 cloth, 8 jugs on hooks, 9 hams on hooks.
function stall(kind) {
  const P = [], add = (g, part) => P.push([g, part]), heap = (x, y, z, n, R, part, k = .30) => { for (let i = 0; i < n; i++) { const a = i * 2.4, q = R * Math.sqrt(i / n); add(pearl(k, x + Math.cos(a) * q, y + (1 - i / n) * .42, z + Math.sin(a) * q * .7), part); } };
  for (const s of both) { add(box(.24, 4.4, .24, s * 2.8, 2.2, 1.35), 0); add(box(.24, 5.4, .24, s * 2.8, 2.7, -1.35), 0); add(box(.18, .18, 2.9, s * 2.8, 3.5, 0), 0); add(stalk([s * 2.7, 3.5, 1.3], [s * 1.9, 4.3, 1.35], .09, .09, 4), 0); }
  add(box(5.9, .2, 2.0, 0, 1.55, .35), 0); add(sheet((u, v) => [(u - .5) * 5.8, 1.5 - 1.5 * v, 1.36 + .10 * Math.sin(u * 31) * v], 20, 2), 7); add(box(5.7, .2, .22, 0, 4.15, 1.35), 0);
  if (kind) { for (let i = 0; i < 5; i++) { const k = .34 + (i % 3) * .07; add(turned([[.2, 0], [1, .5], [1.05, 1.0], [.5, 1.6], [.45, 1.9], [.62, 2.1]].map(([a, b]) => [a * k, b * k]), 8).translate(-2.3 + i * .78, 1.65, .55 - (i % 2) * .5), 5); } for (let i = 0; i < 6; i++) add(ball(1, 0, 0, 0, 7).scale(.46, .27, .30).rotateY(i).translate(1.25 + (i % 3) * .58, 1.84 + Math.floor(i / 3) * .36, .5 + (i % 2) * .35), 6); for (let i = 0; i < 2; i++) add(tube(.62, .62, .34, 1.2 + i * 1.2, 1.85, -.3, 12), 1); }
  else { for (const [x, part, k] of [[-2.0, 1, .30], [-.67, 2, .25], [.67, 1, .30], [2.0, 3, .36]]) { add(taper(1.2, .42, 1.5, 1.32, 1.62, x, 1.84, .40), 4); heap(x, 2.02, .42, part === 3 ? 7 : 11, .58, part, k); } }
  for (let i = 0; i < 4; i++) { const x = -2.0 + i * 1.33; add(stalk([x, 4.1, 1.36], [x, 3.72, 1.36], .025, .025, 3), 8 + i % 2); if (i % 2) add(loft([[x, 3.75, 1.36], [x, 3.45, 1.36], [x, 3.08, 1.36]], ramp([.08, .26, .12]), { sides: 6, steps: 5, cap: true }), 9); else add(turned([[.10, 0], [.28, .18], [.30, .40], [.12, .62], [.17, .72]], 7).translate(x, 3.04, 1.36), 8); }
  add(turned([[.48, 0], [.62, .5], [.60, .95], [.48, 1.35], [0, 1.35]], 9).translate(3.55, 0, .6), 4); heap(3.55, 1.25, .6, 7, .42, 2, .24); return kit(P);
}
// The roof of a stall: striped cloth (0) and the four ropes that hold it (2 to 5). In a rope, y runs from the post to the cloth, and the normal is the way it's thick.
const CORNERS = [[-2.95, 4.35, 1.95], [2.95, 4.35, 1.95], [-2.95, 5.55, -1.5], [2.95, 5.55, -1.5]];
function awning() {
  const P = [[sheet((u, v) => { const x = (u - .5) * 6.3; return v > .8 ? [x, 4.38 - (v - .8) * 3.1 * (.62 + .38 * Math.abs(Math.cos(u * 8 * Math.PI))), 2.02 + .05 * Math.sin(u * 40)] : [x, 5.62 - v / .8 * 1.24 - .22 * Math.sin(v / .8 * Math.PI), -1.6 + v / .8 * 3.6]; }, 24, 10), 0]];
  CORNERS.forEach(([x, , z], k) => { const g = new THREE.BufferGeometry(), pos = [], nor = [], idx = []; for (let j = 0; j <= 7; j++) for (let i = 0; i < 3; i++) { pos.push(x, j / 7, z); nor.push(Math.cos(i * 2.094), 0, Math.sin(i * 2.094)); } for (let j = 0; j < 7; j++) for (let i = 0; i < 3; i++) { const a = j * 3 + i, b = j * 3 + (i + 1) % 3; idx.push(a, b, a + 3, b, b + 3, a + 3); } g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); P.push([g, 2 + k]); });
  return kit(P);
}
// A lute, held across the belly.
const lute = [[ball(1, 0, 0, 0, 9).scale(.34, .42, .17).rotateZ(-.9).translate(.12, 1.30, .36), 0, 9], [stalk([-.15, 1.45, .40], [-.86, 1.86, .44], .055, .045, 5), 0, 5], [box(.12, .3, .06, -.96, 1.95, .40), 0, 9], [ball(1, 0, 0, 0, 7).scale(.11, .11, .03).translate(.06, 1.32, .52), 0, 5]];
const drum = [[tube(.42, .42, .5, 0, 1.02, .52, 12), 0, 1], [tube(.44, .44, .06, 0, 1.27, .52, 12), 0, 7], [hoop(.44, .03, 0, 0, 0, 12, 4).rotateX(Math.PI / 2).translate(0, .80, .52), 0, 6]];
// Washing on a line, 10 long: 1 the line and its poles, then everything that hangs on it, from 2 up.
function washing() {
  const P = [[stalk([-5, 0, 0], [0, -.35, 0], .035, .035, 3, 3), 1], [stalk([0, -.35, 0], [5, 0, 0], .035, .035, 3, 3), 1]], things = [[-4.1, 1.2, 1.9], [-2.6, 1.5, 1.5], [-.9, 1.7, 2.3], [.9, .55, 1.7], [1.7, .55, 1.7], [3.3, 1.9, 1.8]];
  things.forEach(([x, w, h], i) => { const shirt = i === 1, y = -.06 - .3 * (1 - Math.abs(x) / 5); P.push([sheet((u, v) => [x + (u - .5) * w * (shirt && v < .3 ? 1.9 - 2 * v : 1), y - v * h, 0], 6, 6), 2 + i]); for (const k of both) P.push([box(.06, .2, .08, x + k * w * .4, y, 0), 1]); }); return kit(P);
}
const signboard = () => kit([[stalk([0, 0, -2.6], [0, 0, .3], .06, .05, 4), 1], [loft([[0, -.1, -2.4], [0, -.9, -1.9], [0, -.2, -1.0]], () => .045, { sides: 4, steps: 7 }), 1], ...both.map(s => [stalk([s * .55, -.05, 0], [s * .55, -.45, 0], .025, .025, 3), 2]), [box(1.9, 1.75, .14, 0, -1.3, 0), 2], [hoop(.3, .04, 0, 0, 0, 12, 4).translate(0, .25, .2), 1]]);
// A quince tree in a tub.
const quinceTree = r => { const P = [[turned([[.62, 0], [.80, 1.0], [.86, 1.05], [.74, 1.1], [0, 1.0]], 10), 0], [hoop(.74, .05, 0, 0, 0, 12, 4).rotateX(Math.PI / 2).translate(0, .6, 0), 3], [loft([[0, 1, 0], [.12, 2.2, 0], [-.05, 3.4, .05]], t => .16 - .05 * t, { sides: 6, steps: 5 }), 0]]; for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 1 - (i + .5) / 4.5, q = Math.sqrt(1 - y * y); P.push([ball(.80 + r() * .25, Math.cos(a) * q * .95, 4.6 + y * .95, Math.sin(a) * q * .95, 7), 1]); } for (let i = 0; i < 16; i++) { const a = i * 2.4 + 1, y = 1 - (i + .5) / 8, q = Math.sqrt(1 - y * y); P.push([pearl(.20, Math.cos(a) * q * 1.72, 4.55 + y * 1.6, Math.sin(a) * q * 1.72), 2]); } return kit(P); };
const swallow = () => kit([[loft([[0, 0, .35], [0, 0, 0], [0, 0, -.4]], ramp([.03, .10, .05]), { sides: 5, steps: 4, cap: true }), 0], ...both.map(s => [sheet((u, v) => [s * v * .95, 0, -.16 + .42 * v * v + u * (.26 - .24 * v)], 1, 5), 1]), ...both.map(s => [sheet((u, v) => [s * (.03 + .16 * v) + (u - .5) * .05, 0, .3 + .42 * v], 1, 1), 0])]);

// The castle gate: two towers, a wall with a pointed arch through it, walls to both sides, and the keep behind. Parts as in \`tower\`, and 4 the coat of arms, 5 the inside of the arch.
const ARCH = { half: 10.5, spring: 15, top: 31 };
function gatehouse() {
  const P = [], s = new THREE.Shape(), h = new THREE.Path(), { half, spring, top } = ARCH; s.moveTo(-15, 0); s.lineTo(-15, 40); s.lineTo(15, 40); s.lineTo(15, 0); s.lineTo(half, 0); s.lineTo(half, spring); s.quadraticCurveTo(half, top - 6, 0, top); s.quadraticCurveTo(-half, top - 6, -half, spring); s.lineTo(-half, 0); s.closePath();
  const wall = new THREE.ExtrudeGeometry(s, { depth: 12, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -12); P.push([wall, 0]); void h;
  P.push([loft([[-half - .6, 0, .3], [-half - .6, spring, .3], [-half * .72, top - 6.6, .3], [0, top + 1.2, .3], [half * .72, top - 6.6, .3], [half + .6, spring, .3], [half + .6, 0, .3]], () => [.9, .6], { sides: 6, steps: 34, side: [0, 0, 1] }), 6]);
  for (let i = 0; i < 7; i++) P.push([box(2.5, 2.6, 2.2, -13 + i * 4.33, 42.2, -.9), 0]); P.push([box(31, 1.4, 2.6, 0, 40.4, -.5), 6]); for (let i = 0; i < 8; i++) P.push([taper(1, 1.6, .8, 1, 2.0, -13.2 + i * 3.77, 39, .5), 6]);
  P.push([sheet((u, v) => { const k = 1 - v, w = 3.6 * (v < .5 ? 1 : Math.sqrt(Math.max(0, 1 - ((v - .5) * 2) ** 2.2))); return [(u - .5) * 2 * w, 38.6 - v * 8.4, .9 + .5 * Math.cos((u - .5) * 3)]; }, 8, 10), 4]);
  for (const k of both) { P.push(...tower(9.4, 38, { x: k * 23.5, z: 2, roof: 20, sides: 20 })); for (let i = 0; i < 3; i++) { P.push([box(30, 21, 5, k * (47 + i * 38), 10.5, -6), 0]); for (let j = 0; j < 7; j++) P.push([box(2.4, 2.6, 1.6, k * (34.5 + i * 38 + j * 4.3), 22.3, -4.3), 0]); P.push(...tower(5.6, 27, { x: k * (66 + i * 38), z: -5, roof: 13, sides: 12, slits: [.5] })); } }
  P.push(...tower(7.5, 47, { x: -7, z: -44, roof: 15, sides: 14 }), ...tower(5.2, 52, { x: 8.5, z: -50, roof: 12, sides: 12 }), ...tower(4.4, 42, { x: -33, z: -50, roof: 14, sides: 12 }), ...tower(4.8, 44, { x: 37, z: -46, roof: 13, sides: 12 })); P.push([box(66, 36, 14, 2, 18, -56), 0]); return kit(P);
}
// Its teeth: a lattice of iron, 20 wide and as tall as a tower. Parts: 0 iron, 1 points, 2 rivets.
function portcullis() {
  const P = []; for (let i = 0; i < 7; i++) { const x = (i - 3) * 3.05; P.push([box(1.05, 36, 1.0, x, 21.5, 0), 0], [taper(1.7, 4.6, 1.5, .08, .08, 0, 2.3, 0).rotateZ(Math.PI).translate(x, 4.4, 0), 1], [box(1.9, .7, 1.7, x, 4.3, 0), 0]); for (let j = 0; j < 9; j++) P.push([pearl(.46, x, 7.4 + j * 4.1, .75), 2]); } for (let j = 0; j < 9; j++) P.push([box(21, .9, .7, 0, 7.4 + j * 4.1, .1), 0]); return kit(P);
}
const ensign = () => kit([[stalk([0, 0, 0], [0, 9, 0], .22, .16, 5), 1], [pearl(.42, 0, 9.3, 0), 1], [sheet((u, v) => [.1 + v * 8.5, 8.7 - u * 3.6 * (1 - .35 * v) - .5 * v, 0], 4, 12), 0]]);
const drape = () => kit([[sheet((u, v) => [(u - .5) * 6, -v * 19 + (v > .94 ? Math.abs(u - .5) * 3.4 : 0), 0], 8, 14), 0], [spin(tube(.22, .22, 7, 0, 0, 0, 6), 'z', Math.PI / 2), 1], [pearl(.5, 3.6, 0, 0), 1], [pearl(.5, -3.6, 0, 0), 1]]);

export function quinceFair(song) {
  const stays = visits(song, 'quinceFair'), r = rand(1386), last = stays[stays.length - 1] || { to: 0, from: 0 }, ends = [0, 1, 2].map(i => (stays[i] || last).to + 13), w = world({
    palettes: PALETTES, fog: [120, 330],
    haze: `return mix(uP[2],uP[3],smoothstep(-.01,.24,d.y));`,
    turn: d => .17 * Math.sin(d * .0049 + 1) + .05 * Math.sin(d * .0163), climb: d => .05 * Math.sin(d * .0071) + .02 * Math.sin(d * .021), bank: d => .045 * Math.sin(d * .0083 + 1),
  });
  w.glsl += LIGHT + CRAFT + SKY; w.move = JOINTS + /* glsl */`
  float gate(){float g=(uVisit<.5?${ends[0].toFixed(1)}:uVisit<1.5?${ends[1].toFixed(1)}:${ends[2].toFixed(1)})-uCam;return g<8.?999.:min(g,${FAR}.);}      // how far ahead the gate is. Nothing of the street is drawn behind it
  // Houses lean over the street, and sway with the music.
  vec3 lean(vec3 q,vec4 R,float d){float k=q.y*.05;k*=k;q.z+=k*(2.2+1.9*R.y);q.x+=(R.z-.5)*2.6*k+sin(uBar*TAU*.5-d*.021)*k*(.16+.55*uLife)+sin(uTime*.8+R.x*30.)*k*.08;return q;}
  // Where a point of a stall's roof is. k goes from 0, tied down, to 1, up in the wind.
  vec3 kite(vec3 p,vec4 R,float k){float t=uTime*(1.1+.5*R.y)+R.x*40.,wv=sin(p.x*1.5+uTime*(2.2+4.5*k)+R.x*20.)*.6+sin(p.z*1.9-uTime*(1.7+4.*k)+R.y*9.)*.4;vec3 m=p-vec3(0.,4.9,.2);m.y+=wv*(.08+.42*k);mat2 a=rot((.55+.25*sin(t*.9))*k),b=rot(.42*sin(t*.7)*k);m.yz=a*m.yz;m.xy=b*m.xy;return m+vec3(sin(t*.6)*2.6*k,4.9+k*(6.6+5.5*R.w+1.4*sin(t)),.2+k*(3.+2.*sin(t*.5)));}
  `;
  const HIDE = 's=s>gate()-4.?-99.:s;', HIT = k => `hitLight(0.,vS,1.)*${k}`, near = (lo, hi) => lo + r() * (hi - lo), four = () => [r(), r(), r(), r()], flat = new THREE.PlaneGeometry(1, 1), F2 = 'vec3 F=dot(N,V)<0.?-N:N;';

  // The street: damp blue cobbles, a gutter on both sides where the sky shines back, and the long shadows of the gables.
  strip(w, { left: -62, right: 62, y: -.35, across: 14, paint: `
    float e=abs(x),w=fwidth(d)+fwidth(x);vec2 g=vec2(x*1.05,d*.80);g.x+=.5*mod(floor(g.y),2.)+.16*sin(floor(g.y)*2.4);vec2 i=floor(g),f=fract(g)-.5;float h=hash2(i+.5),dome=smoothstep(.52,.20,length(f*vec2(1.,.95))),far=gone(w,.25,1.3);
    vec3 up=normalize(vec3(-f.x*.9*(1.-far),1.,f.y*.9*(1.-far))),c=uP[9]*mix((.55+.55*h)*mix(.42,1.,dome),.62,far);float walk=smoothstep(7.25,7.45,e);if(walk>0.){vec3 q=ashlar(vec2(d,e),vec2(2.6,1.6),mix(uP[9],uP[4],.40)*.62);c=mix(c,q,walk);}
    float gable=abs(fract((d-x*1.9)/${PLOT.toFixed(1)}+.1)-.5)*2.,edge=-9.6+6.6*gable*gable+1.3*noise(vec2(d*.2,1.)),shade=smoothstep(edge+1.1,edge-.5,x)*.80;shade=max(shade,.55*smoothstep(7.6,8.6,e)*smoothstep(12.5,11.,e));
    col=lit(c,up,3.)*(1.-.62*shade)+c*uP[0]*.25*shade;float gut=smoothstep(.62,.40,abs(e-6.55)),pool=smoothstep(.60,.70,noise(vec2(x*.34,d*.13)+3.))*smoothstep(5.2,6.,e)*(1.-walk)*.8,wet=max(gut,pool),rip=noise(vec2(x*3.,d*1.1-uTime*3.))*.6+noise(vec2(x*7.,d*2.7-uTime*5.))*.4;
    vec3 R=vec3(0.,.16+.20*rip,0.);col=mix(col,mix(uP[2],uP[3],.45+.4*rip)*.50*(1.-.35*shade),wet*.80);col+=uP[1]*smoothstep(.72,.80,rip)*wet*.22*(1.-shade);col+=hitLight(0.,s,1.)*exp(-e*.07)*.13;` });
  strip(w, { left: -4.7, right: 4.7, y: 0, clear: true, order: 3, paint: `
    float e=abs(x),ln=fwidth(x),w=fwidth(d)+ln;vec2 g=vec2(x*1.4,d*.62);g.x+=.5*mod(floor(g.y),2.);vec2 f=abs(fract(g)-.5);float j=smoothstep(.5,.40,max(f.x,f.y)),rut=smoothstep(.55,.15,abs(e-2.6+.25*sin(d*.05)));col=mix(uP[9],uP[0],.3)*(.15+.08*hash2(floor(g)))*mix(mix(.5,1.,j),.8,gone(w,.2,1.))*(1.-.35*rut);a=.90;
    col+=uP[6]*.36*laneLines(x,ln);float on=step(s,uMeter*150.);col+=mix(mix(uP[6],uP[5],.35),GOLD*1.3,on)*smoothstep(.2+ln,.05,abs(e-4.5))*(.95+1.7*on);col+=hitLight(x,s,0.);` });

  // ---------------------------------------------------------------- houses

  const plots = [[], [], []], chimneys = [], lines = [], signs = []; for (let i = 0; i < 24; i++) for (const s of both) {
    const k = (i * 5 + (s > 0 ? 2 : 0) + (i % 7 === 3 ? 1 : 0)) % 3, d = (i + (s > 0 ? .5 : 0)) * PLOT, x = s * near(13.2, 14.6), yaw = -s * (Math.PI / 2 - .52 - r() * .12), R = four(), tall = near(.92, 1.10), item = { at: [x, -.35, d, yaw], size: [1, tall, 1, 0], r: R }; plots[k].push(item);
    const top = FLOORS[k === 1 ? 2 : 3], W = k === 2 ? 8.2 : 9.6, cx = W * .27, cy = (top + 7.4 * .62 + 3.6) * tall, lift = (cy * .05) ** 2, cz = -4.2 + lift * (2.2 + 1.9 * R[1]); chimneys.push({ at: [x + Math.cos(yaw) * cx + Math.sin(yaw) * cz, cy - .2, d - (-Math.sin(yaw) * cx + Math.cos(yaw) * cz), 0], size: [1, 1, 1, 0], r: [r(), s, 0, 0] });
    if (i % 2 === (s > 0 ? 0 : 1)) signs.push({ at: [s * near(10.6, 11.2), near(6.3, 7.1), d - near(2, 4), 0], size: [1.15, 1.15, 1.15, 0], r: [r(), s, Math.floor(r() * 6) + .5, r()] }); if (i % 4 === (s > 0 ? 1 : 3)) lines.push({ at: [s * 11.6, near(9.6, 10.6), d + PLOT / 2, -s * .62], size: [1, 1, 1, 0], r: four() });
  }
  // A second row, paler and taller, closes the gaps.
  for (let i = 0; i < 10; i++) for (const s of both) plots[i % 3].push({ at: [s * near(27, 36), -1, i * 30 + near(0, 14), -s * near(.5, 1.1)], size: [1.35, near(1.05, 1.3), 1.35, 0], r: [r(), 0, .5, 1] });
  const HOUSE = `float fl=position.y<4.6?0.:position.y<8.8?1.:2.,id=hash(A.z+fl*7.+R.x*9.);if(part>5.5&&part<7.5){float sd=part<6.5?-1.:1.,c=floor((position.x-sd*1.28)/${BAY}+.5)*${BAY},hx=c+sd*.88,hz=fl*.75+.05,sw=.10+.10*sin(uTime*1.3+c+R.x*20.)+1.7*now(2.,id+c+sd,.10+.22*uLife)+step(.5,uVisit)*step(uVisit,1.5)*2.6*smoothstep(.9,.0,uStay-s*.006);vec2 m=vec2(position.x-hx,position.z-hz);m=rot(sd*sw)*m;n.xz=rot(sd*sw)*n.xz;q.x=m.x+hx;q.z=(m.y+hz)*B.z;q.x*=B.x;}
    if(is(part,5.))q+=vec3(sin(uTime*2.1+position.x*3.+R.x*9.),0.,cos(uTime*1.7+position.x*5.))*.07;q=lean(q,R,A.z);` + HIDE, WALLS = `
    float f=vU.y<4.6?0.:vU.y<8.8?1.:vU.y<12.8?2.:3.,y0=f<.5?0.:f<1.5?4.6:f<2.5?8.8:12.8,h=f<.5?4.6:f<1.5?4.2:4.0,out1=min(f,2.)*.75,tint=hash(vR.x*53.);${F2}bool front=vU.z>out1-.9&&abs(dot(N,vec3(0.,1.,0.)))<.9;float al=front?vU.x:vU.z+4.;vec2 p=vec2(al,vU.y-y0);
    vec3 wash=tint<.42?uP[4]:tint<.62?mix(uP[4],uP[6],.28):tint<.80?mix(uP[4],uP[5],.24):mix(uP[4],uP[7],.20),c;`;
  const PAINT = (stepped, W) => WALLS + `
    if(is(vPart,0.)){float n1=noise(vU.xy*.9+vR.x*30.+vU.z*.7),n2=noise(vec2(al*2.6,vU.y*.35)+vR.x*9.);c=wash*(.84+.20*n1)*mix(1.,.80,smoothstep(.55,.85,n2)*smoothstep(h,0.,p.y)*.8);
     if(f<.5){c=ashlar(vec2(al,vU.y),vec2(1.5,.95),mix(uP[4],uP[9],.55)*.72);if(front){float o=min(rect(p-vec2(-1.9,1.5),vec2(1.35,1.5)),length((p-vec2(-1.9,3.0))*vec2(1.,1.15))-1.35),w2=rect(p-vec2(2.35,2.3),vec2(1.35,1.15));c=mix(c,uP[4]*.62,ink(o-.30)*(.8+.2*step(.5,fract(atan(p.y-3.,p.x+1.9)*3.))));vec3 door=oak(vec2(p.y,p.x+1.9),vR.x)*mix(.55,1.,smoothstep(.03,.07,abs(fract((p.x+1.9)*1.8)-.5)))*1.3;door=mix(door,vec3(.03),ink(abs(p.y-1.0)-.07)+ink(abs(p.y-2.7)-.07));c=mix(c,door,ink(o));c=mix(c,oak(p,2.),ink(w2-.2));float lamp=.35+.65*step(.5,hash(vR.x*17.));c=mix(c,mix(uP[3]*.25,uP[6]*.8,lamp*.6)*mix(.35,1.,smoothstep(.02,.06,abs(abs(p.x-2.35)-.62)))*mix(.35,1.,smoothstep(.02,.06,abs(p.y-2.35))),ink(w2));}}
     else{float b=floor(p.x/${BAY}+.5),lx=p.x-b*${BAY},dd;if(f<2.5&&!${stepped}){dd=abs(abs(lx)-${(BAY / 2).toFixed(3)})-.20;dd=min(dd,min(p.y-.22,h-.30-p.y)-.02);if(mod(b+f,2.)>.5||!front)dd=min(dd,min(bar(vec2(lx,p.y),vec2(-1.5,.2),vec2(1.5,h)),bar(vec2(lx,p.y),vec2(1.5,.2),vec2(-1.5,h)))-.17);else dd=min(dd,abs(p.y-.62)-.10);}
      else if(!${stepped}){dd=abs(p.y-.25)-.22;dd=min(dd,abs(p.y-2.6)-.16);dd=min(dd,abs(p.y-4.9)-.13);dd=min(dd,abs(p.x)-.18);dd=min(dd,abs(abs(p.x)-2.3)-.15+step(4.9,p.y)*9.);dd=min(dd,bar(vec2(abs(p.x),p.y),vec2(.0,4.9),vec2(3.7,.3))-.15);}else dd=abs(p.y-.3)-.16+step(.5,f)*.0;
      float wd=ink(dd);c*=mix(.72,1.,smoothstep(.0,.30,dd));c=mix(c,${stepped}?mix(uP[4],uP[9],.5)*.62:oak(vec2(p.x+p.y*.7,p.y-p.x*.7),vR.x)*1.05,wd);
      if(f>2.5&&front){vec2 q=p-vec2(0.,${stepped ? '3.3' : '1.45'});float o=length(q)-${stepped ? '1.05' : '.0'};if(${stepped}){c=mix(c,uP[9]*.5,ink(o-.22));c=mix(c,mix(uP[3]*.5,uP[2]*.7,sat(q.y*.5+.5))*mix(.3,1.,smoothstep(.03,.09,min(abs(q.x),abs(q.y)))),ink(o));}}}
     col=lit(c,F,vU.y)*mix(1.,.72,smoothstep(1.1,.0,y0+h-vU.y)*step(f,2.5)*step(.5,f)*.0+smoothstep(.9,.0,y0-0.+h-vU.y)*step(f,1.5)*.8);}
    else if(is(vPart,1.)){float u=abs(vU.x);c=tiles(vec2(vU.z+u*.0+(abs(N.z)>.8?vU.x:0.),vU.y*1.18),uP[5]*(.86+.30*tint)*(.85+.3*noise(vU.xz*.5+vR.x*9.)));c=mix(c,uP[10]*.42,smoothstep(.60,.78,noise(vU.xz*.45+vU.y*.3+vR.x*40.))*.45);col=lit(c,F,vU.y)*1.05;}
    else if(is(vPart,2.))col=lit(oak(abs(N.x)>.6?vU.zy:vU.xy,vR.x+.3)*1.1,F,vU.y);else if(is(vPart,3.))col=lit(mix(uP[4],uP[9],.4)*.7,F,vU.y);else if(is(vPart,4.))col=lit(mix(uP[8]*1.2,uP[10],.25),F,vU.y);
    else if(is(vPart,5.)){float k=hash2(floor(vU.xy*vec2(4.8,2.))+vR.x*9.);c=k<.35?uP[10]*.8:hash(vR.x*29.)<.5?mix(CRIMSON*1.3,vec3(.85,.30,.35),k):mix(uP[6],vec3(.80,.30,.42),step(.66,k));col=lit(c,F,vU.y)*1.15;}
    else if(vPart<7.5){vec3 sh=hash(vR.x*83.)<.36?uP[7]*.85:hash(vR.x*83.)<.66?uP[10]*.72:uP[5]*.8;c=sh*(.72+.28*step(.16,fract(vU.y*3.2)))*(.9+.2*noise(vU.xy*3.));col=lit(c,F,vU.y);}
    else if(is(vPart,8.))col=lit(ashlar(vec2(vU.x+vU.z,vU.y),vec2(.8,.42),mix(uP[5],uP[4],.35)*.8),F,vU.y);
    else{vec2 q=vec2(vU.x-floor(vU.x/${BAY}+.5)*${BAY},vU.y-y0-2.3);float fr=rect(q,vec2(.66,.93)),di=min(abs(fract((q.x+q.y)*1.9)-.5),abs(fract((q.x-q.y)*1.9)-.5)),in1=hash2(vec2(floor(vU.x/${BAY}+.5),f)+vR.x*9.);vec3 glass=mix(uP[3]*.42,uP[2]*.85,smoothstep(-.9,.9,q.y+.6*sin(q.x*3.+vR.x*9.)))*(.65+.35*in1);float lamp=step(.5-.35*step(.01,uP[3].r-.10),in1);glass=mix(glass,uP[6]*(.75+.25*sin(uTime*2.+in1*30.)),lamp*.62);
     float who=step(.55,in1)*step(length((q-vec2(.25*sin(uTime*.6+in1*40.),-.45))*vec2(1.,.62)),.34);glass*=1.-.72*who;c=mix(uP[8]*.9,vec3(0.),0.);col=mix(lit(c,F,vU.y),glass*mix(.45,1.,smoothstep(.02,.07,di))*mix(.35,1.,smoothstep(.035,.07,abs(q.x))),ink(fr));}
    col*=mix(1.,.86,vR.w*step(vR.y,.001));col+=${HIT('.07')};`;
  prop(w, { shape: house({}), items: plots[0], double: true, vertex: HOUSE, paint: PAINT('false', 9.6) });
  prop(w, { shape: house({ floors: 2, stepped: true }), items: plots[1], double: true, vertex: HOUSE, paint: PAINT('true', 9.6) });
  prop(w, { shape: house({ W: 8.2, peak: 8.6, turret: true }), items: plots[2], double: true, vertex: HOUSE, paint: PAINT('false', 8.2) });
  smoke(w, chimneys.filter((_, i) => i % 3 === 0), { each: 5, high: 11, wide: 3.0, rate: .13, strength: .42, tint: 'mix(uP[11],uP[2],.45)*.86', more: HIDE });

  // ---------------------------------------------------------------- the market

  const stalls = [[], []], roofs = []; for (let i = 0; i < 25; i++) for (const s of both) { if ((i * 7 + (s > 0 ? 3 : 0)) % 5 === 4) continue; const at = { at: [s * near(9.5, 9.9), -.35, i * 12 + (s > 0 ? 6 : 0) + near(0, 1.5), -s * (Math.PI / 2 - .34)], size: [1, 1, 1, 0], r: four() }; stalls[(i + (s > 0 ? 1 : 0)) % 2].push(at); roofs.push(at); }
  const GOODS = `if(part>7.5){float a=.22*sin(uTime*2.1+position.x*2.+R.x*20.)+.35*uPulse.z*sin(uBar*TAU*2.+position.x);vec3 m=q-vec3(position.x,4.15,1.36);m.yz=rot(a)*m.yz;n.yz=rot(a)*n.yz;q=m+vec3(position.x,4.15,1.36);}if(is(part,7.))q.z+=.10*sin(position.x*3.+uTime*2.3+R.x*9.)*(1.5-position.y);if(part>.5&&part<3.5)q.y+=.14*now(4.,R.x+floor(position.x),.30)*step(1.8,position.y);` + HIDE;
  const WARES = F2 + `vec3 c;if(is(vPart,0.))c=oak(abs(N.y)>.5?vU.xz:vU.yx,vR.x)*1.15;else if(is(vPart,1.))c=uP[6]*(.80+.25*noise(vU.xy*3.))*mix(vec3(1.),vec3(.80,1.,.5),.35*smoothstep(.5,.8,noise(vU.xz*2.+4.)));else if(is(vPart,2.))c=mix(CRIMSON*1.2,uP[10]*1.1,smoothstep(.55,.8,noise(vU.xz*3.)));else if(is(vPart,3.))c=uP[10]*(.75+.5*noise(vU.xy*7.));else if(is(vPart,4.))c=vec3(.36,.20,.075)*(.62+.5*step(.5,fract(vU.y*5.+.5*step(.5,fract(vU.x*4.)))));
    else if(is(vPart,6.))c=mix(vec3(.50,.24,.07),vec3(.80,.52,.22),smoothstep(.3,.7,noise(vU.xz*5.)));else if(is(vPart,7.)){float k=step(.5,fract(vU.x*.52));c=mix(vR.y<.5?uP[7]*.9:CRIMSON,LINEN,k)*(.82+.18*sin(vU.x*5.4));}else if(is(vPart,9.))c=mix(vec3(.36,.11,.06),vec3(.62,.34,.18),smoothstep(3.3,3.7,vU.y));else c=vR.z<.5?vec3(.10,.26,.34):vec3(.42,.15,.055);
    col=lit(c,F,vU.y)*mix(.62,1.,smoothstep(-1.4,1.2,vU.z));if(is(vPart,5.)||is(vPart,8.))col+=mix(c,uP[1],.5)*pow(sat(dot(reflect(-V,F),SUN)),16.)*.7+c*uP[2]*.22;if(is(vPart,1.)||is(vPart,2.))col+=uP[1]*pow(sat(dot(reflect(-V,F),SUN)),10.)*.12;col+=${HIT('.12')};`;
  prop(w, { shape: stall(0), items: stalls[0], double: true, vertex: GOODS, paint: WARES }); prop(w, { shape: stall(1), items: stalls[1], double: true, vertex: GOODS, paint: WARES });
  prop(w, { shape: awning(), items: roofs, double: true, vertex: `
    float k=smoothstep(.0,1.,(uLife-.52-.22*R.z)/.20),e=.12;if(part<1.5){vec3 o=kite(position,R,k),a=kite(position+vec3(e,0.,0.),R,k)-o,b=kite(position+vec3(0.,-e*.33,e),R,k)-o;q=o;if(position.y<4.37)q.y-=.05;else n=normalize(cross(b,a));q.z+=step(position.y,4.37)*.16*sin(position.x*4.+uTime*(4.+6.*k)+R.x*9.)*(4.4-position.y);}
    else{vec3 c=vec3(position.x,part<3.5?4.35:5.55,position.z),hi=kite(c,R,k),lo=vec3(c.x*.95,c.y-.15,c.z*.7);float t=position.y;q=mix(lo,hi,t)-vec3(0.,sin(t*3.14159)*(.10+.55*(1.-k)*k*4.+.25*k),0.)+vec3(.12*k*sin(t*9.+uTime*9.+R.x*9.),0.,0.)+normal*.045;n=normal;}` + HIDE, paint: F2 + `
    if(vPart>1.5)col=lit(vec3(.42,.30,.15),F,6.);else{float k=step(.5,fract(vU.x/1.575+.25)),t=hash(vR.x*67.),g=vU.y<4.37?.86:1.;vec3 a1=t<.34?CRIMSON*1.12:t<.56?uP[7]:t<.76?uP[6]*.92:uP[10]*.9,c=mix(a1,LINEN*1.05,k)*(.90+.14*noise(vU.xz*vec2(2.,6.)+vR.x*9.));c=mix(c,a1*.6,smoothstep(.10,.04,abs(vU.y-4.36))*step(vU.z,2.5)*.5);col=lit(c,F,6.)*g+c*uP[1]*.26*sat(-dot(F,SUN)+.35);}col+=${HIT('.10')};` });

  // ---------------------------------------------------------------- the people

  // kind (in R.z): 0 claps and cheers, 1 waves, 2 walks up or down the street.
  const TOWN = (size = '1.42') => `
    float kind=floor(R.z),id=R.x*50.,ph=uTime*(5.5+2.5*R.w)+id,wild=smoothstep(.55,.9,uLife),j=limb(part),made=mod(part+.01,10.),look=clamp(atan(-A.x,s+5.)-yaw,-1.2,1.2)*smoothstep(95.,60.,s);look=abs(atan(-A.x,s+5.)-yaw)>2.4?0.:look;vec4 ar,lg=vec4(0.);vec2 be,hd=vec2(look,.10*sin(uTime*1.3+id)+.16*uPulse.y);q=position;
    if(kind>1.5){s=mod(A.z-uCam+uTime*R.y,uLoop)-26.;yaw=R.y>0.?3.14159:0.;float st=uTime*(1.4+abs(R.y)*.95)+id;lg=stride(st,.85);ar=vec4(.16,-.55*sin(st),.16,.55*sin(st));be=vec2(.45);q.y+=abs(cos(st))*.07;q.x+=.05*sin(st);hd.x=.5*sin(uTime*.7+id);}
    else{float up=max(wild,now(.5,R.x,.25)),c=abs(sin(uBar*TAU+R.x*.6)),sw=sin(uBar*TAU*.5+R.x*5.);ar=kind>.5?vec4(.35,.75+.15*sin(ph*.4),mix(2.35,2.75,wild)+.42*sin(ph),.15):mix(vec4(-.16-.14*c,1.15,-.16-.14*c,1.15),vec4(2.5+.35*sin(ph),.2,2.5-.35*sin(ph+.6),.2),up);be=kind>.5?vec2(1.2,.35+.35*sin(ph+.8)):mix(vec2(.85),vec2(.25),up);
     q.x+=sw*.05*q.y;q.y+=up*abs(sin(uBar*TAU+R.x*6.))*.22;lg=vec4(up*.35*max(0.,sin(ph)),up*.35*max(0.,-sin(ph)),up*.5*max(0.,sin(ph)),up*.5*max(0.,-sin(ph)));}
    if(j>9.5){q.x+=.10*sin(uTime*3.+position.y*2.+id)*(1.2-position.y)*.6;q.z+=.06*cos(uTime*2.6+id)*(1.2-position.y);}if(j==9.&&(made>=4.&&made<5.||made>=7.))q.y+=wild*3.2*now(.5,R.w+3.,.34);pose(part,q,n,ar,be,lg,hd);q*=${size};` + HIDE;
  const CLOTHES = `float k1=hash(vR.x*71.),k2=hash(vR.x*37.);vec3 c1=k1<.26?CRIMSON*1.1:k1<.46?uP[7]:k1<.64?uP[10]:k1<.82?uP[6]*.85:mix(uP[7],CRIMSON,.5),c2=k2<.3?LINEN:k2<.55?uP[6]*.8:k2<.8?uP[7]*.6:uP[5]*.8;`, FOLK = CLOTHES + F2 + `col=folk(vPart,vU,F,V,vR,c1,c2)*1.06+${HIT('.13')};`;
  const basket = [[turned([[.22, -.62], [.34, -.44], [.36, -.20]], 8), 9], [hoop(.30, .025, 0, 0, 0, 10, 4).translate(0, -.12, 0), 9], [pearl(.14, .08, -.22, .05), 6], [pearl(.14, -.12, -.20, -.04), 6]], jug = [[turned([[.10, -.30], [.20, -.16], [.20, 0], [.09, .14], [.12, .2]], 7), 5]];
  const men = [], women = [], lads = []; for (const at of roofs) { const s = Math.sign(at.at[0]), yaw = at.at[3]; (r() < .5 ? women : lads).push({ at: [s * 11.4, -.1, at.at[2] + near(-1, 1), yaw], size: [1, 1, 1, 0], r: [r(), 0, 1.2, r()] }); }      // one behind every stall
  for (let i = 0; i < 84; i++) { const s = i % 2 ? 1 : -1, d = i * 3.57 + r(); if (Math.floor(d / 37.5) % 4 === (s > 0 ? 1 : 3) && d % 37.5 < 22) continue; (i % 3 === 0 ? men : i % 3 === 1 ? women : lads).push({ at: [s * near(6.9, 7.7), -.35, d, -s * near(.3, 1.3)], size: [1, 1, 1, 0], r: [r(), 0, r() < .62 ? .2 : 1.2, r()] }); }
  for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1; (i % 3 ? women : men).push({ at: [s * near(6.0, 6.5), -.35, i * 11.5, 0], size: [1, 1, 1, 0], r: [r(), (r() < .5 ? -1 : 1) * near(2.2, 4.2), 2.2, r()] }); }
  prop(w, { shape: person({ hat: 'feather', right: [], beard: true }), items: men, double: true, vertex: TOWN('1.46'), paint: FOLK });
  prop(w, { shape: person({ gown: true, hat: 'veil', apron: true, left: basket }), items: women, double: true, vertex: TOWN('1.38'), paint: FOLK });
  prop(w, { shape: person({ hat: 'straw', apron: true, left: jug }), items: lads, double: true, vertex: TOWN('1.34'), paint: FOLK });

  // Dancing couples turn on the beat, holding hands. She is the second person in the shape.
  const pairs = []; for (let i = 0; i < 4; i++) for (const s of both) for (let k = 0; k < 3; k++) pairs.push({ at: [s * (7.35 + (k % 2) * .5), -.35, i * 75 + (s > 0 ? 37.5 : 112.5) + k * 7.2 + 1, 0], size: [1, 1, 1, 0], r: [r(), i % 2 ? 1 : -1, k, r()] });
  prop(w, { shape: company([person({ hat: 'feather' }), person({ gown: true, hat: 'braids' })]), items: pairs, double: true, vertex: `
    float she=step(150.,part),pt=part-200.*she,b=uBar*2.+R.x,st=uBar*TAU*2.+she*3.14159,j=limb(pt),hop=abs(sin(uBar*TAU));q=position;vec4 lg=vec4(sin(st),-sin(st),max(0.,cos(st)),max(0.,-cos(st)))*vec4(.55,.55,.9,.9);if(j>9.5){float fl=1.25-position.y;q.xz*=1.+fl*(.16+.16*uLife);q.x+=.16*fl*sin(uBar*TAU*2.-.8);q.z-=.12*fl*hop;}
    float arch=smoothstep(.55,.75,fract(uBar*.25+R.w))*smoothstep(1.,.9,fract(uBar*.25+R.w));pose(pt,q,n,vec4(.42+1.1*arch,1.25+.9*arch,.42+1.1*arch,1.25+.9*arch),vec2(.25),lg,vec2(.25*sin(uBar*TAU+R.x*9.),.08));q.y+=hop*(.10+.22*uLife)+she*arch*.05;
    q.z-=.66;if(she>.5){q.xz=-q.xz;n.xz=-n.xz;}float tu=(floor(uBar*2.)+smoothstep(0.,.75,fract(uBar*2.)))*1.5708*R.y+R.x*6.;q.xz=rot(tu)*q.xz;n.xz=rot(tu)*n.xz;q.x+=.25*sin(uBar*TAU*.5+R.x*9.);q*=1.44;` + HIDE, paint: `vec4 who=vec4(vR.x+(vPart>150.?.37:0.),vR.yzw);float k1=hash(who.x*71.);vec3 c1=vPart>150.?(k1<.4?CRIMSON*1.15:k1<.7?uP[6]*.9:uP[7]):(k1<.5?uP[7]*.9:uP[10]),c2=vPart>150.?LINEN:uP[6]*.8;` + F2 + `col=folk(mod(vPart,200.),vU,F,V,who,c1,c2)*1.08+${HIT('.13')};` });

  // Jugglers in two colors, with five quinces in the air each. A ball has part 110 to 114.
  const fools = []; for (let i = 0; i < 4; i++) for (const s of both) fools.push({ at: [s * 7.3, -.35, i * 75 + (s > 0 ? 62 : 25), -s * .35], size: [1, 1, 1, 0], r: [r(), s, 0, r()] });
  prop(w, { shape: person({ hat: 'jester', more: [0, 1, 2, 3, 4].map(i => [pearl(.19, 0, 0, 0), 11, i]) }), items: fools, double: true, vertex: `
    float j=limb(part),t=uBar*2.+R.x*3.;q=position;if(j>10.5){float i=mod(part+.01,10.),u=fract(t*.5+i*.2)*2.,g=fract(u),side=u<1.?1.:-1.;q=position+vec3(side*mix(.50,-.50,g)*(1.+.3*g*(1.-g)),1.42+(3.0+.9*uLife)*4.*g*(1.-g)*.62,.62);}
    else{float b=t*2.5*TAU*.4;vec4 lg=vec4(.10*sin(b),-.10*sin(b),0.,0.);pose(part,q,n,vec4(.10,.35+.22*sin(b),.10,.35-.22*sin(b)),vec2(1.15+.35*sin(b+.5),1.15-.35*sin(b+.5)),lg,vec2(.22*sin(t*1.57),-.22));if(j==9.&&abs(position.x)>.3)q.y+=.12*sin(uTime*7.+position.x*3.);q.y+=.05*abs(sin(b));q.x+=.06*sin(t*1.57);}q*=1.5;` + HIDE, paint: F2 + `
    if(vPart>109.)col=lit(uP[6]*1.05,F,6.)*1.2+uP[1]*pow(sat(dot(reflect(-V,F),SUN)),9.)*.35;else{float lr=step(0.,vU.x);col=folk(vPart,vU,F,V,vR,mix(CRIMSON*1.15,uP[6],lr),mix(uP[6],CRIMSON*1.15,lr))*1.1;}col+=${HIT('.13')};` });

  // A band: two lutes and a drum. The lutes are plucked on the beat, the drum is struck on the kick.
  const band = [[], []]; for (let i = 0; i < 4; i++) for (const s of both) for (let k = 0; k < 3; k++) band[k === 1 ? 1 : 0].push({ at: [s * (7.2 + (k % 2) * .9), -.1, i * 75 + (s > 0 ? 20 : 57) + k * 2.5, -s * .55], size: [1, 1, 1, 0], r: [r(), s, k, r()] });
  const PLAYS = (ar, be) => `float b=uBar*TAU*2.+R.x*2.;q=position;vec4 lg=vec4(.25*max(0.,sin(b*.5)),0.,.5*max(0.,sin(b*.5)),0.);if(limb(part)<4.5)q.x+=.05*sin(b*.5)*q.y;pose(part,q,n,${ar},${be},lg,vec2(.3*sin(b*.25+R.x*5.),.12+.12*uPulse.y));q.y+=.05*abs(sin(b*.5));q*=1.46;` + HIDE;
  prop(w, { shape: person({ hat: 'hood', more: lute }), items: band[0], double: true, vertex: PLAYS('vec4(.62,.95,-.15,.62+.10*sin(b*2.))', 'vec2(1.25,1.15+.40*sin(b*2.+.5))'), paint: FOLK });
  prop(w, { shape: person({ hat: 'cap', more: drum, left: [[stalk([0, 0, 0], [0, -.5, 0], .035, .05, 4), 9]], right: [[stalk([0, 0, 0], [0, -.5, 0], .035, .05, 4), 9]] }), items: band[1], double: true, vertex: PLAYS('vec4(.15,.55+.5*uPulse.x,.15,.55+.5*uPulse.y)', 'vec2(.55+.45*(1.-uPulse.x),.55+.45*(1.-uPulse.y))'), paint: FOLK });

  // ---------------------------------------------------------------- what hangs, flies, pecks and runs

  prop(w, { shape: washing(), items: lines, double: true, vertex: `if(part>1.5){float v=max(0.,-position.y-.1),i=part-2.,g=.55+.45*sin(uTime*.7+R.x*9.)+uLife*.6;q.z+=sin(uTime*2.4+position.x*1.3+v*1.6+i*2.+R.x*20.)*.30*v*g;q.y+=.10*v*v*g*(.5+.5*sin(uTime*1.9+i*3.));q.x+=.12*sin(uTime*1.7+v*2.+i)*v;n.x+=.5*cos(uTime*2.4+position.x*1.3+v*1.6+i*2.+R.x*20.)*.5*v;}else q.y+=.05*sin(uTime*1.3+position.x);` + HIDE, paint: F2 + `float i=vPart-2.;vec3 c=i<.5?LINEN:i<1.5?uP[7]*1.1:i<2.5?LINEN*1.05:i<4.5?CRIMSON:mix(LINEN,uP[6],step(.5,fract(vU.x*1.6)));if(vPart<1.5)c=uP[8];col=lit(c*(.9+.15*noise(vU.xy*3.)),F,8.)+c*uP[1]*.25*sat(.3-dot(F,SUN))+${HIT('.08')};` });
  // Shop signs: a pretzel, a fish, a boot, a jug, a key and a sun. Every bar they swing.
  prop(w, { shape: signboard(), items: signs, double: true, vertex: `if(is(part,2.)){float a=.10*sin(uTime*1.7+R.x*20.)+.62*uPulse.z*sin(fract(uBar)*16.+R.x*3.);q.y+=.05;q.yz=rot(a)*q.yz;n.yz=rot(a)*n.yz;}` + HIDE, paint: F2 + `
    vec2 p=vec2(vU.x,vU.y+1.3)/.72;float k=floor(vR.z),d;if(k<1.)d=min(abs(length((p-vec2(abs(p.x)*.0,.0)-vec2(p.x>0.?.32:-.32,.05))*vec2(1.,.9))-.32)-.10,bar(vec2(abs(p.x),p.y),vec2(.0,-.1),vec2(.42,-.55))-.10);else if(k<2.)d=min(length(p*vec2(.62,1.25)-vec2(.05,0.))-.42,max(abs(p.y)-(p.x-.45)*.9,abs(p.x-.75)-.22));else if(k<3.)d=min(rect(p-vec2(-.12,.12),vec2(.22,.60)),rect(p-vec2(.12,-.5),vec2(.48,.18)))-.05;else if(k<4.)d=min(length(p-vec2(0.,-.15))-.50,min(rect(p-vec2(0.,.45),vec2(.20,.30)),abs(length(p-vec2(.48,.0))-.28)-.07));else if(k<5.)d=min(abs(length(p-vec2(0.,.45))-.26)-.09,min(rect(p-vec2(0.,-.25),vec2(.08,.5)),min(rect(p-vec2(.18,-.62),vec2(.18,.08)),rect(p-vec2(.15,-.35),vec2(.15,.07)))));else d=min(length(p)-.36,abs(length(p)-.66)-.16+.34*step(0.,sin(atan(p.y,p.x)*9.)));
    if(is(vPart,1.))col=lit(vec3(.045,.045,.055),F,7.)+uP[1]*.25*pow(sat(dot(reflect(-V,F),SUN)),10.);else{float b=rect(vec2(vU.x,vU.y+1.3),vec2(.95,.87));vec3 c=hash(vR.x*19.)<.5?uP[7]*.62:hash(vR.x*19.)<.8?uP[10]*.55:CRIMSON*.8;c=mix(c,GOLD,ink(d));c=mix(c,GOLD*.9,smoothstep(-.14,-.10,b));if(vU.y>-.44)c=vec3(.05);col=lit(c,F,7.)*1.1;}col+=${HIT('.10')};` });
  const trees = []; for (let i = 0; i < 8; i++) for (const s of both) trees.push({ at: [s * near(7.6, 8.1), -.35, i * 37.5 + (s > 0 ? 3 : 21), 0], size: [1, near(.95, 1.15), 1, 0], r: four() });
  prop(w, { shape: quinceTree(r), items: trees, vertex: `float k=max(0.,position.y-1.);q.x+=k*.045*sin(uTime*1.4+R.x*20.)+k*.03*uPulse.y*sin(uBar*TAU+R.x*9.);q.z+=k*.03*cos(uTime*1.1+R.x*9.);if(is(part,2.))q.y+=.06*sin(uTime*4.+position.x*9.);` + HIDE, paint: `vec3 c=is(vPart,1.)?uP[10]*(.55+.75*noise3(vU*2.6+vR.x*9.))*mix(.7,1.15,sat(N.y*.5+.5)):is(vPart,2.)?uP[6]:is(vPart,3.)?vec3(.05):oak(vU.yx,vR.x)*1.3;col=lit(c,N,vU.y)*1.05;if(is(vPart,1.))col+=uP[10]*uP[1]*step(.72,noise3(vU*7.+uTime*.25))*.35;if(is(vPart,2.))col*=1.25;col+=${HIT('.12')};` });
  // Bunting from house to house, high over the road.
  const bunting = []; for (let i = 0; i < 8; i++) bunting.push({ at: [0, near(12.6, 14.4), i * 37.5 + 16, (i % 2 ? 1 : -1) * .16], size: [1, 1, 1, 0], r: [r(), i, r(), r()] });
  { const P = [], sag = x => -2.0 * (1 - (x / 14) ** 2); for (let i = 0; i < 12; i++) P.push([stalk([-14 + i * 28 / 12, sag(-14 + i * 28 / 12), 0], [-14 + (i + 1) * 28 / 12, sag(-14 + (i + 1) * 28 / 12), 0], .045, .045, 3), 0]); for (let i = 0; i < 17; i++) { const x = -13 + i * 1.625; P.push([sheet((u, v) => [x + (u - .5) * 1.18 * (1 - v), sag(x) - .04 - v * 1.75, 0], 2, 3), 1 + i]); }
    prop(w, { shape: kit(P), items: bunting, double: true, vertex: `float sg=-2.0*(1.-position.x*position.x/196.),v=part>.5?max(0.,sg-position.y):0.;q.y+=.30*sin(uBar*TAU*.5+position.x*.22+R.x*9.)*(1.-abs(position.x)/14.);q.z+=sin(uTime*3.1+position.x*1.1+R.x*20.)*.42*v+.5*sin(uTime*.9+position.x*.2)*(1.-abs(position.x)/14.);n.x+=.6*cos(uTime*3.1+position.x*1.1+R.x*20.)*v;q*=smoothstep(185.,140.,s);` + HIDE, paint: F2 + `float k=mod(vPart-1.,5.);vec3 c=vPart<.5?vec3(.30,.22,.14):k<.5?CRIMSON*1.15:k<1.5?uP[6]:k<2.5?uP[7]:k<3.5?LINEN:uP[10];col=lit(c,F,9.)+c*uP[1]*.34*sat(.4-dot(F,SUN))+${HIT('.08')};` }); }
  // Hens in the gutter. They flutter out of the way.
  const hens = []; for (let i = 0; i < 34; i++) { const s = i % 2 ? 1 : -1, g = Math.floor(i / 4); hens.push({ at: [s * near(5.9, 7.0), -.35, g * 33.3 + near(0, 6), r() * 6], size: [1.35, 1.35, 1.35, 0], r: [r(), s, r(), r()] }); }
  prop(w, { shape: hen(), items: hens, double: true, vertex: `float fl=smoothstep(30.,8.,s-R.z*8.),air=sin(min(fl,1.)*3.14159),pk=step(.45,hash(floor(uTime*1.6+R.x*9.)))*(.5+.5*sin(uTime*9.+R.x*30.))*(1.-fl);if(is(part,1.)||is(part,2.)||is(part,3.)&&position.z>.3){vec3 m=q-vec3(0.,.55,.2)*B.y;m.yz=rot(-pk*1.15)*m.yz;q=m+vec3(0.,.55,.2)*B.y;}if(is(part,4.)){float a=air*(1.1+.8*sin(uTime*34.+R.x*9.)),sd=sign(position.x);q.x+=sd*sin(a)*.55*(.7-position.y+.3);q.y+=(1.-cos(a))*.5+sin(a)*.15;}A.x+=R.y*fl*2.2;A.y+=air*1.9;yaw=mix(yaw,R.y>0.?1.2:-1.2,fl);` + HIDE, paint: F2 + `float k=hash(vR.x*41.);vec3 b=k<.4?vec3(.50,.22,.075):k<.7?vec3(.66,.56,.42):vec3(.10,.07,.06),c=is(vPart,2.)?CRIMSON*1.3:is(vPart,3.)?uP[6]*.9:b*(.75+.4*noise(vU.xz*vec2(9.,5.)));if(is(vPart,5.))c=b*.45;col=lit(c,F,1.5)*1.1+${HIT('.12')};` });
  // Two dogs race the player. They are a bit slower, so they come back every now and then.
  const dogs = [0, 1, 2].map(i => ({ at: [[-6.1, 6.2, -5.9][i], -.35, i * 100 + 40, 0], size: [1.15, 1.15, 1.15, 0], r: [r(), 33 + i * 2.2, r(), r()] }));
  prop(w, { shape: dog(), items: dogs, double: true, vertex: `s=mod(A.z-uCam+uTime*R.y*uSpeed/42.,uLoop)-26.;` + GALLOP + HIDE, paint: F2 + `float k=hash(vR.x*23.);vec3 b=k<.5?vec3(.52,.27,.09):vec3(.62,.50,.36),c=b*(.8+.3*noise(vU.xz*6.));c=mix(c,LINEN,smoothstep(1.02,.90,vU.y)*step(vPart,9.)*.8);if(is(vPart,0.))c=mix(c,vec3(.10,.06,.045),smoothstep(.50,.60,noise(vU.xz*2.1+vR.x*9.)));if(is(vPart,1.))c=vec3(.14,.07,.04);if(is(vPart,3.))c=vec3(.012);if(is(vPart,4.))c=CRIMSON*1.2;col=lit(c,F,2.)*1.1+${HIT('.12')};` });
  const flock = []; for (let i = 0; i < 44; i++) flock.push({ at: [near(-20, 20), near(12, 22), r() * 300, 0], size: [1.1, 1.1, 1.1, 0], r: [r(), near(6, 22), r(), r()] });
  prop(w, { shape: swallow(), items: flock, double: true, vertex: `float t=uTime*(.8+.5*R.z)+R.x*40.,ph=uTime*15.+R.x*40.,gl=smoothstep(-.3,.5,sin(t*1.7));if(is(part,1.))q.y+=abs(position.x)*(.55*sin(ph)*gl+.22);s=mod(A.z-uCam+uTime*R.y,uLoop)-26.;A.x+=sin(t)*7.;A.y+=sin(t*1.3+2.)*2.6;yaw=-cos(t)*.75;q.xy=rot(cos(t)*.6)*q.xy;` + HIDE, paint: F2 + `col=lit(vec3(.035,.045,.085),F,9.)*1.3;if(is(vPart,0.)&&N.y<-.1)col=lit(LINEN*.8,F,9.);` });
  const petals = []; for (let i = 0; i < 230; i++) petals.push({ at: [near(-22, 22), r() * 17, r() * 150, 0], size: [near(.10, .2), 0, 0, 0], r: four() });
  prop(w, { shape: flat, items: petals, loop: 150, double: true, fog: [60, 130], vertex: `A.y=mod(A.y-uTime*(.5+R.y*.7),17.)-.3;A.x+=sin(uTime*(.5+R.z)+R.x*40.)*2.1+uTime*0.;if(abs(A.x)<5.6&&A.y<10.)A.x+=sign(A.x+.01)*6.;float a1=uTime*(1.5+2.*R.z)+R.x*9.;q=vec3(position.x*1.5,position.y,0.)*B.x*(.6+.7*uLife);q.yz=rot(a1)*q.yz;n.yz=rot(a1)*n.yz;q.xz=rot(a1*.7)*q.xz;`, paint: F2 + `if(length(vU.xy*vec2(1.,1.5))>.5)discard;vec3 c=vR.w<.5?vec3(.86,.36,.42):vR.w<.8?uP[6]:LINEN;col=lit(c,F,8.)*1.1;` });

  // ---------------------------------------------------------------- the castle gate

  const sit = `s=(uVisit<.5?R.x:uVisit<1.5?R.y:R.z)-uCam;s=s<-46.?-99.:min(s,${FAR}.);`, one = [{ at: [0, -.4, 0, 0], size: [1, 1, 1, 0], r: [...ends, 0] }], AIR = `col=mix(col,haze(normalize(uSky*-V)),.30*smoothstep(50.,230.,vS));`;
  prop(w, { shape: gatehouse(), loop: 0, double: true, fog: [560, 900], items: one, vertex: sit, paint: F2 + `
    vec3 st=mix(uP[4],uP[9],.22)*.86,c;vec2 p=abs(N.x)>.7?vU.zy:vU.xy;bool rnd=abs(vU.x)>15.5;if(rnd)p.x=atan(N.x,N.z)*9.;if(is(vPart,0.)){c=ashlar(p,vec2(4.2,2.2),st)*(.86+.22*noise(p*.16));c=mix(c,uP[10]*.5,smoothstep(.50,.80,noise(vec2(p.x*.5,p.y*.13)+4.))*smoothstep(24.,2.,vU.y)*.75);col=lit(c,F,8.)*mix(1.,.62,smoothstep(0.,-12.,vU.z)*step(abs(vU.x),${(ARCH.half + .2).toFixed(1)})*step(vU.y,32.));}
    else if(is(vPart,1.))col=lit(tiles(vec2(atan(N.x,N.z)*11.,vU.y)*.42,uP[5]*1.02),F,9.)*1.05;else if(is(vPart,2.))col=uP[0]*.06;else if(is(vPart,3.))col=metal(GOLD,F,V)*1.2;
    else if(is(vPart,4.)){vec2 k=vec2(vU.x,vU.y-34.6)/3.0;col=lit(mix(mix(CRIMSON*1.2,GOLD,smoothstep(1.02,1.08,max(abs(k.x),abs(k.y*.72)))),GOLD*1.1,ink(keep(k*.95))),F,9.)*1.15;}else col=lit(st*.95,F,8.);` + AIR });
  // Daylight behind the arch: a road, a green hill, and the sky. It fades when the player gets close.
  prop(w, { shape: new THREE.PlaneGeometry(21.4, 33).translate(0, 15.5, -13), loop: 0, clear: true, order: 1, fog: [560, 900], items: one, vertex: sit, paint: `float h=vU.y-9.,hill=3.*sin(vU.x*.16+1.)+1.2*sin(vU.x*.5);col=mix(uP[2]*1.02,mix(uP[2],uP[3],.5),sat(h/24.));if(h<hill)col=mix(uP[10]*1.25,uP[2],.34)*uP[1]*(.85+.25*noise(vU.xy*.5));if(h<hill-3.&&abs(vU.x)<2.+(hill-3.-h)*.55)col=mix(uP[4],uP[2],.2)*.72;a=smoothstep(26.,70.,vS);` });
  // The teeth. They chew on the beat, and rise with the build-up. The wall hides what is above the arch.
  prop(w, { shape: portcullis(), loop: 0, fog: [560, 900], items: one, vertex: sit + `float up=max(uTension,smoothstep(60.,22.,s)*.999);up=up*up*(3.-2.*up);q.y+=up*25.+(1.-up)*(1.6*uPulse.y+1.3*uPulse.x*uLife)+(1.-up)*-.4;q.x+=.10*sin(uTime*40.)*up*(1.-up)*4.;q.z-=6.;`, paint: `
    if(vQ.y>38.)discard;vec3 iron=mix(vec3(.060,.065,.085),vec3(.30,.105,.035),smoothstep(.45,.75,noise3(vU*.55))*.75);if(is(vPart,1.))iron=mix(iron,vec3(.34,.36,.42),smoothstep(3.6,.4,vU.y)*.8);if(is(vPart,2.))iron=vec3(.42,.20,.06);col=lit(iron,N,9.)*1.25+mix(uP[1],uP[2],.4)*pow(sat(dot(reflect(-V,N),SUN)),9.)*.35+uP[6]*uTension*.14;` + AIR });
  const masts = [[23.5, 60.6, 2, 1], [-23.5, 60.6, 2, 1], [66, 41, -5, .7], [-66, 41, -5, .7], [104, 41, -5, .7], [-104, 41, -5, .7], [-7, 63.5, -44, .6], [8.5, 65.4, -50, .6]], POLES = masts.map(([x, y, z, k]) => ({ at: [x, y - 2.4, z, 0], size: [k, k, k, 0], r: [...ends, r()] }));
  prop(w, { shape: ensign(), loop: 0, double: true, fog: [560, 900], items: POLES, vertex: `float dz=A.z;` + sit + `s-=dz;if(is(part,0.)){float v=position.x*.12;q.y+=v*(.9*sin(position.x*.9-uTime*5.+R.w*9.))*B.y;q.z+=v*1.6*sin(position.x*1.1-uTime*5.6+R.w*9.)*B.y;n.x+=.6*cos(position.x*.9-uTime*5.+R.w*9.);}`, paint: F2 + `vec3 c=mix(CRIMSON*1.2,GOLD,step(.5,fract((8.7-vU.y)/3.6*1.+.25))*step(.5,1.));c=mod(vR.w*10.,2.)<1.?c:mix(uP[7]*1.1,LINEN,step(.5,fract(vU.x*.24)));col=is(vPart,1.)?metal(GOLD,F,V):lit(c,F,9.)*1.1+c*uP[1]*.2;` + AIR });
  prop(w, { shape: drape(), loop: 0, double: true, fog: [560, 900], items: both.map(k => ({ at: [k * 23.5, 31, 12.2, 0], size: [1, 1, 1, 0], r: [...ends, r()] })), vertex: `float dz=A.z;` + sit + `s-=dz;if(is(part,0.)){float v=-position.y/19.;q.z+=v*(1.1*sin(uTime*1.9+position.y*.35+R.w*9.)+.5*sin(uTime*3.1+position.x*.9));q.x+=v*.7*sin(uTime*1.3+position.y*.2);}`, paint: F2 + `vec2 p=vec2(vU.x/3.,-(vU.y+8.)/3.);vec3 c=abs(vU.x)>2.35?GOLD:CRIMSON*1.15;c=mix(c,GOLD,ink(keep(p*1.15)));col=is(vPart,1.)?metal(GOLD,F,V):lit(c,F,9.)*1.1;` + AIR });

  // ---------------------------------------------------------------- the falcon, and the sky

  falcon(w, { path: `if(uVisit<.5){float k=smoothstep(0.,3.4,stay);p=mix(vec3(mix(21.,9.,k),mix(40.,2.,k),mix(140.,30.,k)),p,smoothstep(1.6,3.8,stay));float d=stay-5.9;p=mix(p,vec3(7.4,4.9,31.),exp(-d*d*7.));}` });
  sky(w, `float h=d.y/max(.05,length(d.xz)),an=atan(d.x,-d.z);col=mix(uP[2]*1.02,uP[3],smoothstep(-.01,.235,h));col=mix(col,uP[11]*.9,.35*exp(-abs(h)*26.));
    for(int l=0;l<3;l++){float L=float(l),k=2.3+L*1.5,x=an*k+uTime*(.010+.006*L)+L*3.7,i=floor(x),hh=hash(i*3.1+L*17.);vec2 p=vec2((fract(x)-.5)*2.9,(h-.085+.045*L-.045*hh)*k*2.9*1.15);vec2 c=cumulus(p/(.72+.35*hh),i+L*9.);float wob=.05*(noise(p*7.+i)-.5)+.03*(noise(p*17.)-.5),m=smoothstep(-.012,.030,c.x+wob)*step(.16,hh);vec3 cl=mix(mix(uP[2],uP[0],.45)*.92,uP[11]*.94,smoothstep(.15,.85,c.y+.35*wob*9.-.12));cl=mix(cl,mix(uP[2],uP[0],.35),smoothstep(.16,.0,p.y)*.55);col=mix(col,mix(cl,uP[2],.16*L),m*(.96-.14*L));}
    float hill=.020+.018*sin(an*3.+1.)+.010*sin(an*9.)+.004*noise(vec2(an*60.,1.));if(h<hill)col=mix(uP[2],uP[10]*1.1,.34)*(.85+.2*noise(vec2(an*40.,h*200.)));`);
  return w;
}
