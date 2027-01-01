// A harbor town at dawn, where everything floats. The road is a long wooden pier between the moored ships of a black fleet and
// painted houses on stilts. Sailors haul, dance, fiddle and row. At the far end a crooked lighthouse leans on an arch of rock, and the
// road runs through it. When the crowd goes wild, the whole town casts off: houses unfold striped sails and rise out of the water.
import * as THREE from 'three';
import { world, prop, strip, sky, rand, visits, beatPlaces, SPEED } from '../shaders.js';
import { kit, box, tube, ball, hoop, taper, sheet, stalk, pearl, bead, turned, loft, ramp } from '../kit.js';
import { TAU, both, S, weigh, rigged, ship, RIG, SHIP_GLSL, SHIP_PAINT, CREW, post, sailor, ACT, SAILOR_PAINT, gull, WINGS, GULL_PAINT, flyer, SWIM, FLYER_PAINT, crab, SCUTTLE, CRAB_PAINT, lantern, LANTERN_PAINT, barrel, BARREL_PAINT, RIPPLES } from './black-sail-sunrise-parts.js';

const PALETTES = [
  // shadow, light, haze, coral, teal, gold, wood, water
  ['#234a60', '#ffd6a2', '#f2a580', '#e2523a', '#178a84', '#eea544', '#3b3b42', '#1a6676'],     // peach sky and green shutters
  ['#0e1d52', '#8fb0ff', '#27479e', '#c85c2c', '#1c6590', '#ff9436', '#232742', '#0c2058'],     // copper lanterns in cobalt fog
];
const WATER = -2.2, FAR = 236, W = TAU / 300;
// The hills behind the houses. The same formula twice: for placing the town, and for the shaders.
const hill = (x, d) => -4 + Math.max(0, Math.abs(x) - 50) * .50 + 2.4 * Math.sin(d * W * 4 + x * .05) * S(52, 70, Math.abs(x));
const HILL = `(-4.+max(0.,abs(x)-50.)*.50+2.4*sin(d*${(W * 4).toFixed(7)}+x*.05)*smoothstep(52.,70.,abs(x)))`;

const LIGHT = /* glsl */`
#define NIGHT (step(.5,uVisit)*step(uVisit,1.5))
// Warm light from the upper left, teal shadows, and a little of the haze from everywhere.
vec3 lit(vec3 c,vec3 N,float h){return c*(uP[0]*(1.20+.80*N.y)+uP[1]*(.04+.95*sat(dot(N,normalize(vec3(-.66,.52,.44)))))*(1.-.45*NIGHT)+uP[2]*.24*sat(.45-N.y*.6)+uP[5]*NIGHT*.22*exp(-max(h,0.)*.10));}
vec3 gild(vec3 N,vec3 V,float h){return lit(uP[5],N,h)*1.02+mix(uP[5],vec3(1.),.35)*pow(sat(dot(reflect(-V,N),normalize(vec3(-.52,.6,.6)))),10.)*.75;}
// Striped canvas, as on the houses.
vec3 stripes(float x,float id){vec3 one=id<.4?uP[3]:id<.75?uP[4]:uP[5];return mix(vec3(.74,.64,.48),one,step(.5,fract(x)));}
vec3 walls(float id){return id<.18?vec3(.66,.34,.24):id<.36?vec3(.20,.42,.42):id<.54?vec3(.70,.56,.38):id<.70?uP[3]*.72:id<.85?vec3(.34,.50,.50):vec3(.62,.46,.44);}
`;
const MOVE = /* glsl */`
// How far the town has cast off, one house after the other.
float aloft(float id){return smoothstep(.50+.25*id,.72+.27*id,uLife);}
// Far away the town stands further from the pier, so the arch at the end of the bay stays free.
float bay(float x,float s){return x+sign(x)*max(0.,s-85.)*.13*step(abs(x),30.);}
`;

// A house 7 wide and 11 high, its front towards +z. Its floor is a boat in disguise. Parts: 0 walls, 1 roof, 2 beams, 3 floor and stilts, 5 lamp, 6 chimney, 7 boat under it, 8 sign, 9 mast and yard,
// 10 sail, 11 weathercock, 12 balcony, 13 flowers, 14 washing, 30-35 shutters.
function house(round) {
  const P = [], add = (g, part) => P.push([g, part]);
  if (round) {
    add(turned([[2.9, 0], [2.9, 3.5], [3.35, 3.8], [3.35, 7.1], [3.05, 7.3], [3.05, 9.9]], 12), 0); add(turned([[3.9, 9.6], [3.5, 10.2], [2.0, 12.8], [.5, 15.2], [0, 16]], 12), 1); for (const y of [3.65, 7.15, 9.8]) add(hoop(3.3 - (y > 9) * .1, .15, 0, 0, 0, 14, 5).rotateX(Math.PI / 2).translate(0, y, 0), 2);
  } else {
    add(box(6.4, 3.7, 5.8, 0, 1.85, 0), 0); add(box(7, 3.5, 6.4, 0, 5.45, .1), 0); add(taper(7, 3.9, 6.4, .05, 6.4, 0, 9.15, .1), 0);
    for (const s of both) { add(box(5.5, .24, 7.6).rotateZ(-s * .838).translate(s * 1.95, 9.3, .15), 1); add(box(.22, 3.7, .24, s * 3.1, 1.85, 2.92), 2); add(box(.22, 3.5, .24, s * 3.4, 5.45, 3.32), 2); add(stalk([s * 3.75, 6.95, 3.95], [0, 11.3, 3.95], .15, .15, 4), 2); }
    add(box(7.2, .26, .3, 0, 3.72, 3.3), 2); add(box(7.2, .24, .3, 0, 7.15, 3.34), 2); add(box(.9, 2.4, .9, -1.9, 10.3, -1.4), 6); add(box(1.2, .3, 1.2, -1.9, 11.5, -1.4), 6);
  }
  const z = round ? 3.3 : 3.32, zl = round ? 2.9 : 2.95;
  // the boat below, the floor and the stilts
  add(sheet((u, v) => { const k = 2 * u - 1, q = 2 * v - 1, b = 4.1 * Math.max(0, 1 - Math.abs(q) ** 3.2) ** .6; return [k * b, -.25 - 1.75 * Math.max(0, 1 - k * k) ** .6 * (1 - .3 * q * q), q * 5.2]; }, 8, 10), 7); add(box(8, .34, 8.6, 0, -.1, .4), 3); for (const s of both) for (const q of [-3.1, 3.6]) add(stalk([s * 3.3, -7, q], [s * 3.3, 0, q], .22, .2, 5), 3.3);
  // balcony, flowers, lamp, sign and washing
  add(box(4.4, .16, 1.3, 0, 4.0, z + .6), 3); for (let i = 0; i < 9; i++) add(box(.09, .85, .09, -2.1 + i * .525, 4.5, z + 1.2), 12); add(box(4.5, .1, .14, 0, 4.95, z + 1.2), 12); for (let i = 0; i < 7; i++) add(pearl(.22 + (i % 3) * .05, -1.9 + i * .63, 5.1 + (i % 2) * .1, z + 1.28), 13);
  add(stalk([1.5, 3.3, zl], [1.5, 3.4, zl + 1], .06, .05, 4), 9); add(turned([[0, -.2], [.2, -.1], [.26, .35], [.1, .6]], 7).translate(1.5, 2.65, zl + .95), 5); add(stalk([-3.2, 3.2, zl - .6], [-3.2, 3.25, zl + 1.6], .06, .05, 4), 9); add(tube(.72, .72, .1, 0, 0, 0, 14).rotateZ(Math.PI / 2).translate(-3.2, 2.35, zl + .85), 8);
  // the mast on the roof, with a striped sail rolled up under its yard, and a weathercock
  const top = round ? 15.5 : 11, high = top + 9.5; add(stalk([0, top - 1, 0], [0, high, 0], .2, .12, 6), 9); add(loft([[-4.7, high - .8, .2], [0, high - .6, .2], [4.7, high - .8, .2]], ramp([.07, .17, .07]), { sides: 5, steps: 4 }), 9); add(pearl(.2, 0, high + .1, 0), 11); add(sheet((u, v) => [(u - .5) * 1.7, high + .25 + v * (.5 + .7 * Math.abs(u - .45) + .25 * Math.sin(u * 9)), 0], 8, 2), 11);
  add(weigh(sheet((u, v) => { const k = Math.sin(Math.PI * u) ** .7 * Math.sin(Math.PI * (.03 + .88 * v)) ** .8; return [(2 * u - 1) * (4.2 + .9 * v), high - .9 - 8.2 * v + v * v * 1.1 * Math.sin(Math.PI * u), .3 + 2.4 * k]; }, 10, 8), (x, y) => (high - .9 - y) / 9), 10 + (round ? .46 : 0));
  // wings: two sails on booms, folded along the walls
  for (const s of both) { const x = round ? 3.2 : 3.7; add(stalk([s * x, 1.3, 0], [s * (x + 7.6), 2.6, 0], .16, .09, 5), 16); add(weigh(sheet((u, v) => { const k = u * (1 - v); return [s * (x + .1 + 7.3 * k), 1.5 + 1.2 * k + 6 * v * (1 - .0 * u), .15 + 1.5 * Math.sin(Math.PI * Math.min(1, k * 1.15)) * Math.sin(Math.PI * (.1 + .8 * v))]; }, 7, 7), (a, b, z) => z / 1.65), 15); }
  // shutters next to the windows
  for (const [i, x, y, zz] of [[0, -2.55, 5.45, z], [1, -1.05, 5.45, z], [2, 1.05, 5.45, z], [3, 2.55, 5.45, z], [4, -2.0, 2.0, zl], [5, -.6, 2.0, zl]]) { const s = i % 2 ? 1 : -1; if (!round) add(box(.72, 1.75, .08, x - s * .36, y, zz + .06), 30 + i); }
  return rigged(P);
}
// A small house for the hillside, with a sail of its own.
const cottage = () => rigged([[box(4, 4, 4, 0, 2, 0), 0], [taper(4.5, 2.6, 4.7, .05, 4.7, 0, 5.25, 0), 1], [box(.6, 1.5, .6, 1.1, 5.9, -.8), 6], [stalk([0, 6.2, 0], [0, 12, 0], .12, .07, 3), 9], [weigh(sheet((u, v) => [(2 * u - 1) * (2.3 + .5 * v), 11.6 - 4.9 * v, 1.2 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v)], 4, 4), (x, y) => (11.6 - y) / 5), 10]]);

// The far sight: an arch of rock with a crooked lighthouse on it. Parts: 0 rock, 1 tower, 2 gallery, 3 glass, 4 roof, 5 cottages at its feet, 6 grass, 7 sails, 8 booms, 9 anchors and chains.
const LEAN = -.20, TOWER = [-4.5, 26.5], LAMP = [TOWER[0] - Math.sin(LEAN) * 26.7, TOWER[1] + Math.cos(LEAN) * 26.7];
function lighthouse() {
  const P = [], add = (g, part) => P.push([g, part]), lean = g => g.rotateZ(LEAN).translate(TOWER[0], TOWER[1], 0);
  add(sheet((u, v) => { const t = Math.PI * v, a = u * TAU, c = Math.cos(t), R = 5.6 + 3.6 * Math.abs(c) ** 3 + .8 * Math.sin(v * 31 + a * 2) + .9 * Math.sin(a * 3 + v * 19) + .6 * Math.sin(a * 5 - v * 43), x = -c * 20.5, y = Math.sin(t) * 26 - 5; return [x - c * Math.cos(a) * R, y + Math.sin(t) * Math.cos(a) * R, Math.sin(a) * R * 1.3]; }, 28, 60), 0);
  add(sheet((u, v) => { const x = -13 + 26 * u, q = (v - .5) * 2, t = Math.acos(Math.max(-1, Math.min(1, -x / 20.5))); return [x * 1.12, Math.sin(t) * 26 + 1.2 - 2.2 * q * q + .5 * Math.sin(u * 40), q * 6.2]; }, 18, 4), 6);
  add(lean(turned([[6.1, -3], [5.4, 1.2], [4.4, 12], [3.7, 23], [4.7, 23.8], [4.8, 24.6], [4.1, 24.7]], 18)), 1); add(lean(hoop(4.75, .2, 0, 0, 0, 22, 5).rotateX(Math.PI / 2).translate(0, 25.9, 0)), 2); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; add(lean(box(.18, 1.3, .18, Math.cos(a) * 4.7, 25.25, Math.sin(a) * 4.7)), 2); }
  add(lean(turned([[2.9, 24.6], [3.2, 26.7], [2.9, 28.8]], 14)), 3); add(lean(turned([[4.2, 28.6], [3.9, 29.2], [2.7, 31], [.8, 32.5], [0, 33]], 14)), 4); add(lean(ball(.7, 0, 33.4, 0, 8)), 2); add(lean(box(3.6, 3, 4, 4.3, 1.4, 1)), 5); add(lean(taper(4, 1.8, 4.4, .1, 4.4, 4.3, 3.7, 1)), 4);
  for (const [x, y, k] of [[-27.5, 3.5, 1.5], [-21, 10.5, 1.2], [-31, -1, 1.4], [28, 2.8, 1.6], [21.5, 11.5, 1.1], [32, -1.4, 1.3]]) { add(box(3 * k, 3 * k, 3 * k, x, y + 1.5 * k, 11), 5); add(taper(3.5 * k, 1.9 * k, 3.5 * k, .1, 3.5 * k, x, y + 3.9 * k, 11), 4); }
  // booms and two big sails that the tower unfolds, and anchors on chains
  for (const s of both) { add(lean(stalk([s * 2, 9, 2.5], [s * 19, 11.5, 2.5], .35, .16, 5)), 8); add(lean(weigh(sheet((u, v) => { const k = u * (1 - v); return [s * (2.4 + 16.2 * k), 9.6 + 2.2 * k + 13.8 * v, 2.8 + 3.2 * Math.sin(Math.PI * Math.min(1, k * 1.1)) * Math.sin(Math.PI * (.1 + .8 * v))]; }, 9, 9), x => Math.abs(x) / 19)), 7); for (let i = 0; i < 7; i++) add(hoop(.55, .16, 0, 0, 0, 9, 4).rotateY(i % 2 * 1.57).translate(s * 9.5, 18.2 - i * .95, 6.5), 9); add(stalk([s * 9.5, 11.8, 6.5], [s * 9.5, 6.6, 6.5], .3, .34, 6), 9); add(loft([[s * 9.5 - 2.5, 8.6, 6.5], [s * 9.5 - 2.0, 7, 6.5], [s * 9.5, 6.2, 6.5], [s * 9.5 + 2.0, 7, 6.5], [s * 9.5 + 2.5, 8.6, 6.5]], ramp([.08, .34, .44, .34, .08]), { sides: 6, steps: 12 }), 9); add(stalk([s * 9.5 - 1.4, 11, 6.5], [s * 9.5 + 1.4, 11, 6.5], .2, .2, 5), 9); }
  return rigged(P);
}

// On the pier: a post with an arm for a lantern, and the rope that runs along the edge.
const lamppost = () => kit([[stalk([0, -4, 0], [0, 6.4, 0], .2, .15, 7), 0], [loft([[0, 5.2, 0], [-.3, 6.2, 0], [-1.5, 6.5, 0]], () => .09, { sides: 5, steps: 6 }), 0], [stalk([0, 4.6, 0], [-.9, 6.2, 0], .05, .05, 4), 0], [pearl(.22, 0, 6.5, 0), 1], [hoop(.3, .09, 0, 0, 0, 12, 5).rotateX(1.57).translate(0, .15, 0), 2], [hoop(.33, .09, 0, 0, 0, 12, 5).rotateX(1.5).translate(0, .3, 0), 2], [hoop(.3, .09, 0, 0, 0, 12, 5).rotateX(1.62).translate(0, .45, 0), 2]]);
const fence = () => rigged([[turned([[.26, -1], [.26, .9], [.36, 1.0], [.36, 1.2], [.2, 1.32], [0, 1.34]], 8), 0], [weigh(loft(Array.from({ length: 9 }, (_, i) => [0, 1.0 - 1.9 * (i / 8) * (1 - i / 8), -12.5 * i / 8]), () => .07, { sides: 4, steps: 16 }), (x, y, z) => 4 * (-z / 12.5) * (1 + z / 12.5)), 1]]);
const cargo = () => kit([[barrel(10).translate(0, 0, 0), 0], [barrel(10).translate(.2, 0, 1.25), 0], [barrel(10).rotateX(Math.PI / 2).translate(.1, 1.95, -.15), 1], [box(1.25, 1.1, 1.25, .1, .55, -1.5), 2], [box(.95, .8, .95, .15, 1.5, -1.5), 2]]);
// A rowing boat 5 long, with a bench and two oars. Parts: 0 outside, 1 inside, 2 rim, 60 and 61 oars.
const dinghy = () => kit([...[0, 1].map(k => [sheet((u, v) => { const a = Math.PI * (k ? 1 - u : u), q = 2 * v - 1, b = 1.0 * Math.max(0, 1 - Math.abs(q) ** 2.6) ** .6 * (q < 0 ? 1 : .96); return [-Math.cos(a) * b * (1 - k * .06), .62 + .28 * q * q - Math.sin(a) ** .8 * (.85 - k * .07) * (1 - .35 * q ** 4), q * 2.6]; }, 8, 10), k]), ...both.map(s => [loft(Array.from({ length: 9 }, (_, i) => { const q = i / 4 - 1; return [s * 1.0 * Math.max(0, 1 - Math.abs(q) ** 2.6) ** .6, .66 + .28 * q * q, q * 2.6]; }), () => .06, { sides: 4, steps: 12 }), 2]), [box(1.7, .08, .42, 0, .42, .1), 2], [box(1.3, .08, .4, 0, .46, -1.5), 2], ...both.flatMap(s => [[stalk([s * .5, .8, .55], [s * 2.9, .8, .55], .045, .045, 4), s > 0 ? 61 : 60], [taper(.9, .05, .34, .8, .28, s * 3.2, .8, .55), s > 0 ? 61 : 60]])]);
// A cat who sits and looks at the player. Parts: 0 body, 1 head, 2 tail, 3 paws.
const cat = () => rigged([[loft([[0, .12, -.18], [0, .34, -.16], [0, .62, .0], [0, .84, .10]], ramp([.24, .27, .20, .13]), { sides: 9, steps: 8 }), 0], [ball(.21, 0, 1.0, .16, 9), 1], [ball(.09, 0, .95, .35, 6), 1], ...both.flatMap(s => [[taper(.15, .2, .07, .02, .03, s * .13, 1.24, .14), 1], [stalk([s * .10, .5, .2], [s * .10, .06, .26], .07, .06, 5), 3], [pearl(.08, s * .10, .05, .30), 3]]), [weigh(loft([[0, .10, -.34], [.25, .08, -.60], [.55, .22, -.62], [.62, .55, -.55], [.50, .78, -.55]], ramp([.07, .07, .06, .06, .05]), { sides: 5, steps: 14, cap: true }), (x, y) => y), 2]]);
// Washing on a line, 11 long.
const washing = () => rigged([[loft([[0, 0, 5.5], [0, -.7, 0], [0, 0, -5.5]], () => .035, { sides: 3, steps: 10 }), 0], ...Array.from({ length: 6 }, (_, i) => { const z = -4.2 + i * 1.65, top = -.68 * (1 - (z / 5.5) ** 2), wide = [1.3, .9, 1.5, .8, 1.3, 1][i], long = [1.5, 1.9, 1.3, 1.7, 1.6, 1.4][i]; return [weigh(sheet((u, v) => [0, top - v * long * (i % 2 && Math.abs(u - .5) < .12 ? .62 : 1), z + (u - .5) * wide], 4, 4), (x, y) => (top - y) / long), 2 + i]; })]);
// Little flags on a string that hangs over the road, from side to side.
const bunting = () => rigged([[loft(Array.from({ length: 9 }, (_, i) => { const q = i / 4 - 1; return [q * 17, 3.6 * q * q, 0]; }), () => .05, { sides: 3, steps: 24 }), 0], ...Array.from({ length: 23 }, (_, i) => { const x = (i - 11) * 1.45, y = 3.6 * (x / 17) ** 2; return [weigh(sheet((u, v) => [x + (u - .5) * 1.15 * (1 - v), y - 1.5 * v, 0], 2, 3), (a, b) => (y - b) / 1.5), 1 + i % 3]; })]);

export function rumQuay(song) {
  const stays = visits(song, 'rumQuay'), r = rand(1703), four = () => [r(), r(), r(), r()], w = world({
    palettes: PALETTES, fog: [96, 300],
    haze: `return mix(uP[2],mix(uP[4],uP[2],.45),smoothstep(.02,.30,d.y));`,
    turn: d => .17 * Math.sin(d * .0049 + 1) + .05 * Math.sin(d * .0163), climb: d => .035 * Math.sin(d * .0091) + .022 * Math.sin(d * .041), bank: d => .045 * Math.sin(d * .0083 + 2) + .03 * Math.sin(d * .033),      // the pier floats
  });
  w.glsl += LIGHT + SHIP_GLSL; w.move = MOVE + RIG + ACT + WINGS + SWIM + SCUTTLE; const HIT = k => `hitLight(0.,vS,1.)*${k}`, flat = new THREE.PlaneGeometry(1, 1), FACE = `vec3 F=dot(N,V)<0.?-N:N;`;

  // The bay: teal water that mirrors the haze, with slow swells.
  strip(w, { left: -62, right: 62, y: WATER, across: 10, paint: `
    float e=abs(x),n=noise(vec2(x*.30+uTime*.3,d*.18+uTime*.45)),m=noise(vec2(x*.9-uTime*.4,d*.55));vec3 T=normalize(vec3((n-.5)*.55+(m-.5)*.25,1.,(noise(vec2(x*.4+9.,d*.3-uTime*.4))-.5)*.5)),R=reflect(-V,T);R.y=abs(R.y);float f=.05+.95*pow(1.-sat(dot(T,V)),3.2);
    col=mix(uP[7]*(.34+.30*n),haze(R)*.92,f*.85);col=mix(col,uP[7]*.30,.55*smoothstep(.50,.66,noise(vec2(x*.16,d*.9+uTime*.5)))*f);float gl=smoothstep(.70,.82,n*.55+m*.5);col+=mix(uP[1],uP[5],NIGHT)*gl*(.10+.20*uLife*uMusic.z)*passing(s)*(1.-.5*NIGHT);
    col*=mix(.45,1.,smoothstep(8.,16.,e));col+=hitLight(0.,s,1.)*exp(-e*.05)*.10;` });
  // The hills behind it.
  strip(w, { left: -130, right: -48, across: 14, height: HILL, paint: `float n=noise(vec2(x,d)*.11);vec3 c=mix(vec3(.44,.28,.22),uP[4]*.55,smoothstep(.40,.62,n));float ter=smoothstep(.10,.03,abs(fract((abs(x)-50.)*.11)-.5));col=lit(c*(.7+.4*noise(vec2(x*.7,d*.4))),N,4.)*(1.-.4*ter);` });
  strip(w, { left: 48, right: 130, across: 14, height: HILL, paint: `float n=noise(vec2(x,d)*.11);vec3 c=mix(vec3(.44,.28,.22),uP[4]*.55,smoothstep(.40,.62,n));float ter=smoothstep(.10,.03,abs(fract((abs(x)-50.)*.11)-.5));col=lit(c*(.7+.4*noise(vec2(x*.7,d*.4))),N,4.)*(1.-.4*ter);` });
  // The pier: tarred planks along the road, with a beam across here and there, and the road between them.
  strip(w, { left: -8.9, right: 8.9, y: -.24, across: 8, paint: `
    float e=abs(x),p=(e-4.7)/.84,g=noise(vec2(x*5.,d*.22))*.6+noise(vec2(x*17.,d*.5))*.4,seam=smoothstep(.40,.48,abs(fract(p)-.5)),butt=smoothstep(.492,.499,abs(fract(d/12.5+hash(floor(p)+step(0.,x)*7.)*3.)-.5)),beam=smoothstep(.478,.484,abs(fract(d/25.)-.5))*smoothstep(150.,60.,s);
    vec3 c=uP[6]*(.34+.55*g)*(.80+.35*hash(floor(p)+step(0.,x)*13.));c=mix(c,uP[6]*.95,beam);float nail=smoothstep(.10,.06,length(vec2((fract(p)-.5)*.84,(abs(fract(d/25.)-.5)-.494)*25.)));col=lit(c,vec3(0.,1.,0.),.5)*(1.-.55*max(seam*(1.-beam),butt));col=mix(col,uP[5]*.7,nail*beam);
    float wet=smoothstep(.55,.72,noise(vec2(x*.6,d*.13)));col=mix(col,col*.6+haze(vec3(0.,.1,-1.))*.16,wet);col*=mix(.75,1.,smoothstep(4.6,7.,e));col+=hitLight(0.,s,1.)*.13;` });
  strip(w, { left: -4.7, right: 4.7, y: 0, clear: true, order: 3, paint: `
    float e=abs(x),ln=fwidth(x),g=noise(vec2(x*7.,d*.3));col=mix(uP[6],uP[0],.55)*(.14+.16*g);a=.90;col+=uP[5]*.40*laneLines(x,ln);col+=uP[1]*.04*pow(sat(.5+.5*sin(x*5.+d*.12)),8.);
    float on=step(s,uMeter*150.);col+=mix(mix(uP[4],uP[5],.35),uP[5],on)*smoothstep(.2+ln,.05,abs(e-4.5))*(1.15+1.7*on);col+=hitLight(x,s,0.);` });

  // The moored ships. Their sails are rolled up until the town casts off. rock lets the masts follow late.
  const big = ship(), people = sailor(), crew = sailor(false), SHIPS = [[16.6, 52, .10, .05], [-16.8, 196, 3.02, .33], [17.2, 338, 3.26, .72], [-16.4, 470, -.12, .51]].map(([x, d, yaw, id]) => ({ at: [x, WATER, d, yaw], size: [1.32, 1.32, 1.32, 0], r: [id, Math.sign(x), r(), 1.32] }));
  const MOOR = `float t=uTime+R.x*40.,go=aloft(R.z*.4);A.x=bay(A.x,s);A.y+=.35*sin(t*.9);`, ROLL = `rock(q,n,t,.020+.012*uLife,.055+.03*uLife,.045);`;
  prop(w, { shape: big, loop: 600, items: SHIPS, double: true, vertex: MOOR + `q=position;rig(part,q,n,go,.45+.35*go+.25*uMusic.y+.08*sin(t*1.7),.0,0.,.015+.05*uPulse.x*uLife,t);${ROLL}q*=R.w;`, paint: SHIP_PAINT() }).material.alphaToCoverage = true;
  const crewOf = (ships, n = CREW.length) => ships.flatMap(h => CREW.slice(0, n).map(([x, y, z, turn, kind]) => ({ at: h.at, size: [x, y, z, post(kind, turn, r())], r: h.r })));
  // A sailor on a ship: first his own joints, then his place on deck, then the ship moves him.
  const ABOARD = `float me=fract(B.w),kd=floor(B.w/8.),fc=(floor(B.w)-kd*8.)*.785398;q=position;n=normal;act(part,q,n,kd,uBar*4.+floor(me*4.)*.5,me);q*=1.22;q.xz=rot(fc)*q.xz;n.xz=rot(fc)*n.xz;q+=B.xyz;`;
  prop(w, { shape: crew, loop: 600, items: crewOf(SHIPS), vertex: MOOR + ABOARD + ROLL + `q*=R.w;R.x=me;`, paint: SAILOR_PAINT() });

  // The flagship. She casts off when the song starts and leads the way out of the harbor. At night she glides along on the left.
  // In the last visit she comes back through the air, over the player's head.
  const HERO = `float T=uStay,t=uTime,fly=step(1.5,uVisit),go=1.;if(uVisit<.5){go=smoothstep(.2,3.2,T);s=56.+22.*smoothstep(0.,7.,T)+5.*sin(T*.5);A.x=18.+2.5*smoothstep(0.,6.,T);yaw=3.14159-.20*smoothstep(.5,5.,T);}else if(uVisit<1.5){s=72.+9.*sin(T*.37);A.x=19.5+1.5*sin(T*.31);yaw=3.14159-.20+.07*sin(T*.5);}
    else{float k=smoothstep(.0,4.2,T);s=mix(-26.,80.,k)+6.*sin(T*.4);A.x=mix(6.,19.,k*k);A.y=mix(21.,7.5,k)+1.1*sin(T*.9);yaw=3.14159-.24*k+.06*sin(T*.6);}A.y+=.35*sin(t*.9);`, flagship = [{ at: [0, WATER, 0, 0], size: [1.2, 1.2, 1.2, 0], r: [.02, 1, .1, 1.2] }], HEEL = `rock(q,n,t,.030+.02*fly,.075,.05);`;
  prop(w, { shape: big, loop: 0, items: flagship, double: true, vertex: HERO + `q=position;rig(part,q,n,go,.55+.35*go+.30*uMusic.y+.06*sin(t*2.1),go,go*mix(.55,1.,fly),.02+.05*uPulse.x,t);${HEEL}q*=R.w;`, paint: SHIP_PAINT({ glow: '1.15' }) }).material.alphaToCoverage = true;
  prop(w, { shape: crew, loop: 0, items: crewOf(flagship), vertex: HERO + ABOARD + HEEL + `q*=R.w;R.x=me;`, paint: SAILOR_PAINT() });
  // The rest of the fleet, out in the bay and behind the roofs.
  const fleet = []; for (let i = 0; i < 9; i++) { const s = i % 2 ? 1 : -1, k = .95 + r() * .35; fleet.push({ at: [s * (37 + r() * 9), WATER, i * 66 + 20, r() < .5 ? 3.1 + (r() - .5) * .8 : (r() - .5) * .8], size: [k, k, k, 0], r: [r(), s, r(), k] }); }
  prop(w, { shape: ship(false), loop: 600, items: fleet, double: true, vertex: MOOR + `q=position;rig(part,q,n,.35+.65*go,.6+.3*uMusic.y,go,go,.02,t);${ROLL}q*=R.w;`, paint: SHIP_PAINT() });

  // Houses on stilts. In chaos they unfold their sails, pull their stilts out of the water and float away.
  const homes = [[], []]; for (let i = 0; i < 24; i++) { const s = i % 2 ? 1 : -1, at = Math.floor(i / 2) * 25 + (s > 0 ? 12 : 0) + r() * 4, beside = s > 0 || Math.abs(at - 45) < 30, k = (s > 0 ? 1.45 : 1.12) + r() * .28; homes[i % 3 === 1 ? 1 : 0].push({ at: [s * (s > 0 ? 35 + r() * 5 : (beside ? 31 : 17) + r() * 4), .9, at, -s * (.75 + r() * .35)], size: [k, k * (.95 + r() * .2), k, 0], r: [r(), s, r(), r()] }); }
  const LIFT = `float up=aloft(R.z),t=uTime+R.x*40.,bob=sin(t*1.1);A.x=bay(A.x,s);A.y+=up*(5.5+7.*R.w+1.3*bob)+(1.-up)*.10*bob;A.x+=R.y*up*(3.+3.*R.w);`, LOOSE = `tip(q,n,vec3(0.,0.,0.),(.012+.085*up)*sin(t*.9+1.));swing(q,n,vec3(0.,0.,0.),.05*up*sin(t*.7));`;
  const HOUSE = id => `${LIFT}float i=floor(part+.02),k=(part-i)/.45;if(is(part,10.)||is(part,10.46)){float dn=sat(up*1.6-.1),y0=${(id ? 24.1 : 19.6).toFixed(1)};k=(y0-position.y)/9.;q.y=mix(y0-.25-.25*sin(k*18.),position.y,dn)*B.y;q.z=mix(.3+.25*cos(k*18.),position.z*(.55+.45*(.5+.5*sin(t*1.9))*(.4+uMusic.y))+.25*sin(t*5.+position.y)*k,dn)*B.z;}
    if(part>3.2&&part<3.4)q.y=mix(q.y,max(q.y,-1.6*B.y),up);if(is(i,15.)||is(i,16.)){float sd=sign(position.x);vec3 o=vec3(sd*${(id ? 3.2 : 3.7).toFixed(1)}*B.x,1.3*B.y,0.);q.z+=(i<15.5?k:0.)*.5*sin(t*3.+uBar*TAU)*up;tip(q,n,o,-sd*(.12+.42*sin(uBar*TAU+R.x*TAU-abs(position.x)*.10))*up);twist(q,n,o,sd*mix(1.48,.12,up));}if(is(part,11.)){float a1=.9*sin(t*.5)+.25*sin(uTime*7.+R.x*9.)*uPulse.y;q.xz=rot(a1)*q.xz;}if(is(part,8.)){vec3 o=vec3(0.,3.2*B.y,0.);swing(q,n,o,.32*sin(t*2.3)+.3*uPulse.z*uLife);}
    if(part>29.5&&part<35.5){float j=part-30.,sd=mod(j,2.)<.5?-1.:1.,hx=(j<.5?-2.55:j<1.5?-1.05:j<2.5?1.05:j<3.5?2.55:j<4.5?-2.:-.6)*B.x,open=.35+2.3*pow(.5+.5*sin(uBar*TAU*(1.+step(.5,R.x))+floor(j*.5)*2.1+R.x*20.),2.)*(.35+.65*uLife);vec3 o=vec3(hx,0.,(j<3.5?3.38:3.0)*B.z);twist(q,n,o,sd*open);}${LOOSE}`;
  const HOME = /* glsl */`${FACE}float id=fract(vR.x*5.7),h=vU.y;vec3 wall=walls(id),c=wall;float i=floor(vPart+.02);vec3 lamp=flame(vR.x,vS);
    if(i<.5){float bd=abs(fract(h*1.55)-.5);c=wall*(.74+.34*noise(vec2(atan(vU.x,vU.z)*9.+vU.x*2.,h*8.)))*(1.-.30*smoothstep(.40,.47,bd));c=mix(c,vec3(.66,.58,.46),smoothstep(.66,.80,noise(vec2(vU.x*.9+vU.z*.8+vR.x*9.,h*.6)))*.5);col=lit(c,F,h);
     vec2 p=ROUND>.5?vec2((fract(atan(vU.x,vU.z)/TAU*6.+.5)-.5)*3.1,h):abs(vU.z)>abs(vU.x)*.9?vU.xy:vec2(mod(vU.z+1.6,3.2)-1.6,h);bool front=ROUND>.5||abs(vU.z)>abs(vU.x)*.9;vec2 w1=pane(vec2(front&&ROUND<.5?abs(p.x)-1.8:p.x,h-5.45),vec2(.62,.86)),w2=pane(vec2(front&&ROUND<.5?p.x+1.3:p.x,h-2.0),vec2(.62,.86)),w3=pane(vec2(front?p.x:9.,h-(ROUND>.5?8.55:8.8)),vec2(.5,.62));vec2 w0=w1+w2+w3;
     if(front&&ROUND<.5&&vU.z>0.&&abs(p.x-.55)<.62&&h<2.5){c=uP[4]*(.5+.3*step(.5,fract(p.x*3.)));col=lit(c,F,h);}col=mix(col,lit(vec3(.64,.54,.40),F,h),w0.y);float on=step(.30,hash(floor(h/3.4)+floor(vU.x+vU.z)*.0+vR.x*17.+floor(uTime*.2+vR.x*5.)*step(.7,vR.w)));col=mix(col,lamp*(.55+.35*NIGHT)*mix(.30,1.,on),w0.x);}
    if(is(i,1.)){vec2 g=ROUND>.5?vec2(atan(vU.x,vU.z)*4.,h*1.3):vec2(vU.z*1.5,h*1.9);g.x+=.5*mod(floor(g.y),2.);float ti=smoothstep(.30,.48,max(abs(fract(g.x)-.5),fract(g.y)*.6));c=mix(uP[3]*.55,mix(uP[4]*.55,vec3(.30,.20,.17),step(.6,vR.w)),step(.5,vR.w))*(.75+.5*hash2(floor(g)+vR.x*9.));col=lit(c,F,h)*(1.-.45*ti);}
    if(is(i,2.)||is(i,12.))col=lit(mix(vec3(.56,.46,.34),uP[6]*1.2,step(.5,vR.z)),F,h);if(is(i,3.)||is(i,9.)||is(i,16.))col=lit(timber(vec2(h*.5,vU.x+vU.z),vR.x)*1.35,F,h);if(is(i,5.))col=lamp*1.35;if(is(i,6.))col=lit(vec3(.36,.22,.18)*(.7+.5*hash2(floor(vec2(vU.x+vU.z,h)*vec2(2.,4.)))),F,h);
    if(is(i,7.)){float t2=-h;c=t2<.75?stripes(.25,id):vec3(.13,.07,.05);col=lit(c*(.7+.5*noise(vec2(vU.z*1.3,h*9.))),F,0.);col=mix(col,gild(F,V,0.),smoothstep(.10,.05,abs(t2-.78)));}if(is(i,8.)){vec2 p=vec2(vU.z-${(3.8).toFixed(1)},h-2.35)/.72;float l=length(p),art=vR.w<.33?smoothstep(.06,.0,abs(length(p*vec2(1.,1.7)+vec2(.08,0.))-.48))+step(length(p-vec2(-.62,0.)),.16)+step(length(p-vec2(.18,.06)),.07):vR.w<.66?step(abs(p.x),.06)*step(abs(p.y),.55)+step(abs(p.y-.34),.06)*step(abs(p.x),.26)+smoothstep(.09,.04,abs(length(p-vec2(0.,-.08))-.42))*step(p.y,-.1):badge(p*1.25+vec2(0.,.2));col=lit(mix(uP[4]*.5,uP[5],sat(art+smoothstep(.10,.05,abs(l-.88)))),F,h)*1.3+uP[5]*.12*sat(art);}
    if(is(i,10.)||is(i,15.)){c=stripes(is(i,15.)?(vU.y+abs(vU.x)*.55)*.50:vU.x*.52+.25,id);float th=noise(vec2(vU.x*9.,h*1.2));col=lit(c*(.85+.25*th),F,h)*1.05+c*uP[1]*.16;}if(is(i,11.))col=gild(F,V,h);if(is(i,13.))col=lit(vR.z<.5?uP[3]:uP[5],F,h)*1.3;if(i>29.5)col=lit(mix(uP[4],uP[3],step(.72,id))*(.72+.28*step(.5,fract(h*4.5))),F,h)*1.1;col+=${HIT('.16')};`;
  homes.forEach((items, k) => prop(w, { shape: house(!!k), items, double: true, vertex: HOUSE(k), paint: HOME.replaceAll('ROUND', k ? '1.' : '0.') }));
  // Somebody on every balcony.
  const away = []; homes.forEach((list, k) => list.forEach(h => { const at = r(); away.push({ at: h.at, size: [(r() - .5) * 2.4, 4.1, k ? 3.95 : 3.95, post([1, 9, 6, 4, 1][Math.floor(at * 5)], 0, r())], r: [h.r[0], h.r[1], h.r[2], h.r[3]] }); }));
  prop(w, { shape: people, items: away, vertex: LIFT + `float me=fract(B.w),kd=floor(B.w/8.);q=position;n=normal;act(part,q,n,kd,uBar*4.+floor(me*4.)*.5,me);q=q*1.05+B.xyz;q*=1.25;${LOOSE}R.x=me;`, paint: SAILOR_PAINT() });
  // The town on the hills. It follows, one house after the other.
  const town = []; for (let i = 0; i < 150; i++) { const s = i % 2 ? 1 : -1, x = s * (53 + r() ** 1.2 * 52), d = i * 2 + r() * 2, k = 1.3 + r() * .9; town.push({ at: [x, hill(x, d) - .4, d, -s * (.5 + r() * .7)], size: [k, k * (.9 + r() * .7), k, 0], r: [r(), s, r(), r()] }); }
  prop(w, { shape: cottage(), items: town, double: true, vertex: `float up=aloft(R.z),t=uTime+R.x*40.;A.y+=up*(6.+14.*R.w+1.2*sin(t));if(is(part,10.)){q.y=mix(11.3*B.y,q.y,up);q.z*=up;}if(is(part,9.))q.y=mix(min(q.y,7.*B.y),q.y,up);tip(q,n,vec3(0.),up*.10*sin(t*.8));`, paint: `
    ${FACE}float id=fract(vR.x*5.7),h=vU.y;vec3 c=walls(id)*(.8+.3*noise(vec2(vU.x+vU.z,h)*3.));col=lit(c,F,h);if(is(vPart,0.)){vec2 p=vec2(abs(vU.z)>1.9?vU.x:vU.z,h),f=fract(p*vec2(.75,.62)+vec2(.5,.1))-.5;float on=hash2(floor(p*vec2(.75,.62)+vec2(.5,.1))+vR.x*31.);if(abs(f.x)<.20&&abs(f.y)<.26)col=flame(vR.x,vS)*(.25+.45*NIGHT)*step(.35,on)+uP[0]*.3;}if(is(vPart,1.))col=lit(mix(uP[3]*.5,uP[4]*.5,step(.5,vR.w)),F,h);if(is(vPart,6.)||is(vPart,9.))col=lit(vec3(.25,.17,.13),F,h);if(is(vPart,10.))col=lit(stripes(vU.x*.55+.25,id),F,h)*1.15;` });

  // The far sight. The road goes through the arch at the drop.
  const ends = [0, 1, 2].map(i => (stays[i] || stays[stays.length - 1]).to + 15), come = `s=(uVisit<.5?R.x:uVisit<1.5?R.y:R.z)-uCam;s=s<-46.?-99.:min(s,${FAR}.);`, sight = [{ at: [0, 0, 0, 0], size: [1, 1, 1, 0], r: [...ends, r()] }];
  prop(w, { shape: lighthouse(), loop: 0, items: sight, double: true, fog: [560, 900], vertex: come + `float up=smoothstep(.55,.92,uLife),t=uTime;if(is(part,7.)||is(part,8.)){vec3 o=vec3(${(TOWER[0] + 2).toFixed(1)},${(TOWER[1] + 9).toFixed(1)},2.6);q=o+(q-o)*mix(.04,1.,up);q.z+=(is(part,7.)?1.:0.)*sin(t*2.+q.y*.2)*.5*up;}
    if(is(part,9.)){vec3 o=vec3(sign(position.x)*9.5,19.,6.5);tip(q,n,o,.10*sin(t*.9+position.x-.05*(19.-position.y)));q.y+=up*4.;}if(part>.5&&part<4.5||is(part,7.)||is(part,8.)){vec3 o=vec3(${TOWER[0].toFixed(1)},${TOWER[1].toFixed(1)},0.);tip(q,n,o,.018*sin(uBar*TAU*.5)*(1.+uLife)+.02*up*sin(t));}`, paint: `
    ${FACE}float h=vU.y,i=floor(vPart+.02);vec3 c;if(i<.5){vec2 g=vec2(vU.x*.55+vU.z*.4,h*.55);F=normalize(F+.55*vec3(noise(g*1.7)-.5,noise(g*1.3+9.)-.5,noise(g+4.)-.5)+.35*vec3(noise(g*4.+2.)-.5,noise(g*4.3)-.5,0.));float band=sin(h*.85+noise(vU.xz*.15)*6.+noise(vec2(vU.x*.3,h*.3))*3.);c=mix(vec3(.20,.13,.13),vec3(.40,.24,.18),.5+.5*band)*(.75+.5*noise(vec2(vU.x*.5+vU.z*.3,h*.4)));c=mix(c,uP[4]*.5,smoothstep(3.5,-1.5,h));col=lit(c,F,h*.3);}
    if(is(i,1.)){vec2 q2=vU.xy-vec2(${TOWER[0].toFixed(1)},${TOWER[1].toFixed(1)});q2=rot(${LEAN.toFixed(2)})*q2;float y=q2.y;c=mix(vec3(.74,.64,.50),uP[3]*.95,step(.5,fract(y/9.8+.02)));c*=.85+.2*noise(vec2(vU.x*2.,y*3.));col=lit(c,F,h*.3)*1.05;vec2 wn=pane(vec2(q2.x-.3,mod(y,4.9)-2.6),vec2(.42,.70));col=mix(col,flame(.3,vS)*.7,wn.x*step(y,23.)*step(.3,F.z));}
    if(is(i,2.)||is(i,8.))col=gild(F,V,2.);if(is(i,3.))col=mix(uP[5],vec3(1.,.9,.7),.45)*(1.5+.5*uPulse.z+.8*uTension);if(is(i,4.))col=lit(uP[4]*.9,F,h*.3);if(is(i,5.)){c=walls(fract(vU.x*.137+.4));col=lit(c,F,h*.3);vec2 f=fract(vU.xy*.45)-.5;if(max(abs(f.x),abs(f.y))<.22)col=flame(.6,vS)*.6;}if(is(i,6.))col=lit(mix(uP[4]*.6,vec3(.40,.42,.16),.55)*(.7+.5*noise(vU.xz)),F,h*.3);
    if(is(i,7.)){c=stripes(vU.y*.22+vU.x*.10,.1);col=lit(c,F,h*.3)*1.1+c*uP[1]*.18;}if(is(i,9.))col=lit(vec3(.10,.11,.14),F,h*.3)+uP[1]*.2*pow(sat(dot(reflect(-V,F),normalize(vec3(-.5,.6,.6)))),6.);col=mix(col,haze(normalize(uSky*-V)),(.16+.12*NIGHT)*smoothstep(50.,220.,vS)*(is(i,3.)?0.:1.));` });
  // Its beam sweeps over the town, once every four bars.
  prop(w, { shape: kit([0, Math.PI].map(a => [stalk([0, 0, 0], [0, 0, 190], 1.6, 15, 20, 6).scale(1, .6, 1).rotateY(a), 0])), loop: 0, glow: true, order: 5, fog: [500, 800], items: sight, vertex: come + `float an=uBar*TAU*.125+1.2;q=position;q.xz=rot(an)*q.xz;n.xz=rot(an)*n.xz;q.y-=length(position.xz)*.11;q+=vec3(${LAMP[0].toFixed(1)},${LAMP[1].toFixed(1)},0.);`, paint: `float l=length(vU.xz)/190.,c=abs(dot(N,V));col=mix(uP[5],vec3(1.,.9,.7),.45)*(.13+.42*NIGHT)*pow(c,1.6)*pow(1.-l,1.3)*smoothstep(4.,40.,vS)*smoothstep(.0,.03,l)*(.85+.4*uTension);` });

  // Along the pier: lantern posts, the lanterns that swing from them, a rope from post to post, and cargo.
  const posts = []; for (let i = 0; i < 12; i++) for (const s of both) posts.push({ at: [s * 8.3, -.2, i * 25 + (s > 0 ? 12.5 : 0), 0], size: [s, 1, 1, 0], r: [r(), s, i, r()] });
  prop(w, { shape: lamppost(), items: posts, double: true, paint: `${FACE}col=is(vPart,1.)?gild(F,V,2.):is(vPart,2.)?lit(vec3(.44,.34,.22),F,1.):lit(timber(vec2(vU.y*.5,vU.x+vU.z),vR.x)*1.1,F,vU.y)+uP[5]*.10*smoothstep(3.,6.,vU.y);col+=${HIT('.16')};` });
  prop(w, { shape: lantern(), items: posts.map(p => ({ at: [p.at[1 - 1] - p.r[1] * 1.5, 6.25, p.at[2], 0], size: [1.15, 1.15, 1.15, 0], r: p.r })), vertex: `float t=uTime*1.9+R.x*30.,k=-position.y*.10;tip(q,n,vec3(0.),.20*sin(t-k)+.22*uPulse.z*uLife*R.y);swing(q,n,vec3(0.),.16*sin(t*.77+1.-k));`, paint: LANTERN_PAINT });
  const rails = []; for (let i = 0; i < 24; i++) for (const s of both) rails.push({ at: [s * 8.55, -.2, i * 12.5, 0], size: [1, 1, 1, 0], r: [r(), s, i, r()] });
  prop(w, { shape: fence(), items: rails, vertex: `if(part>.9){float k=(part-1.)/.45;q.x+=k*.30*sin(uTime*1.6+A.z*.05);q.y+=k*(.10*sin(uTime*2.3+R.x*9.)-.14*uPulse.y*uLife);}`, paint: `col=vPart>.9?lit(vec3(.46,.36,.24)*(.7+.5*step(.5,fract(vU.z*2.6+vU.y*2.))),N,1.):lit(timber(vU.yx,vR.x)*1.3,N,1.);col=mix(col,gild(N,V,1.),step(1.0,vU.y)*step(vPart,.5)*step(vU.y,1.2));col+=${HIT('.16')};` });
  const heaps = []; for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1; heaps.push({ at: [s * 7.4, -.2, i * 18.75 + 7, r() * 6], size: [.92, .92, .92, 0], r: four() }); }
  prop(w, { shape: cargo(), items: heaps, vertex: `float hop=uPulse.x*uLife*step(.5,part)*.16;q.y+=hop*(1.+R.x);tip(q,n,vec3(0.),.05*sin(uTime*1.3+R.x*9.)*step(.5,part));`, paint: `if(vPart>1.5){vec2 p=vU.y>1.1?vec2(vU.x-.15,vU.y-1.5)/.95:vec2(vU.x-.1,vU.y-.55)/1.2;if(abs(N.x)>.6)p.x=(vU.z+1.5)/1.15;vec3 c=timber(vec2(p.x*2.,p.y*3.),vR.x)*1.7;c*=1.-.5*smoothstep(.42,.44,max(abs(p.x),abs(p.y)))*smoothstep(.36,.34,min(abs(p.x),abs(p.y)))*.0;c*=1.-.45*smoothstep(.05,.02,abs(fract(p.y*4.)-.5));col=lit(c,N,1.);}else{vec3 vU2=vU;if(vPart>.5)vU2=vec3(vU.x-.1,vU.z+.15+.72,vU.y-1.95);else if(vU.z>.62)vU2.xz-=vec2(.2,1.25);vec3 vQ0=vU2;float ho=smoothstep(.07,.05,min(min(abs(vQ0.y-.20),abs(vQ0.y-.48)),min(abs(vQ0.y-.96),abs(vQ0.y-1.24)))),st=abs(fract(atan(vQ0.z,vQ0.x)/TAU*13.)-.5);col=mix(lit(timber(vec2(vQ0.y*.6,atan(vQ0.z,vQ0.x)*2.),vR.x)*1.5*(1.-.5*smoothstep(.42,.48,st)),N,1.),lit(vec3(.10,.10,.12),N,1.),ho);}col+=${HIT('.16')};` });

  // The people of the pier. Teams haul ropes together on the beat, and in between somebody dances, fiddles, sits, waves or walks by.
  const folk = [], ropes = []; for (let g = 0; g < 8; g++) { const s = g % 2 ? 1 : -1, d = g * 37.5 + 16, way = g % 4 < 2 ? 0 : Math.PI; for (let i = 0; i < 4; i++) folk.push({ at: [s * 7.05, -.2, d + i * 1.75, way], size: [1.38, 1.38, 1.38, post(0, 0, r())], r: [r(), s, 0, g * .5] }); ropes.push({ at: [s * 7.05, -.2, d + 2.6, way], size: [s, 1, 1, 0], r: [r(), s, 0, g * .5] }); }
  for (let i = 0; i < 40; i++) { const s = i % 2 ? 1 : -1, d = i * 7.5 + 2, near = Math.abs(((d - 20 + 18.75) % 37.5) - 18.75) < 7 && Math.floor((d + 2) / 37.5) % 2 === (s > 0 ? 1 : 0), kind = [2, 4, 1, 2, 9, 6, 2, 7, 1, 5][Math.floor(r() * 10)]; if (near) continue; folk.push({ at: [s * (kind === 7 ? 8.5 : 6.5 + r() * 1.1), kind === 7 ? .35 : -.2, d, kind === 7 ? -s * 1.57 : -s * (.5 + r() * .7)], size: [1.38, 1.38, 1.38, post(kind, 0, r())], r: [r(), s, 1, Math.floor(r() * 4) * .5] }); }
  prop(w, { shape: people, items: folk, vertex: `float me=fract(B.w),kd=floor(B.w/8.),b=uBar*4.+R.w;q=position;if(kd>4.5&&kd<5.5){A.z+=sin(uTime*.2+me*40.)*9.;yaw=cos(uTime*.2+me*40.)>0.?3.14159:0.;}if(R.z>.5&&uLife>.8&&kd<5.5&&me>.35)kd=me>.7?2.:6.;act(part,q,n,kd,b,me);q*=B.x;R.x=me;`, paint: SAILOR_PAINT() });
  prop(w, { shape: kit([[loft([[0, 1.62, 3.4], [0, 1.66, -3.6], [.2, 2.2, -6], [1.6, 7, -8.2], [2.4, 11.5, -9]], () => .06, { sides: 4, steps: 26 }), 0], [tube(.35, .35, .3, 0, 0, 0, 10).rotateZ(Math.PI / 2).translate(2.4, 11.5, -9), 1]]), items: ropes, vertex: `float e=fract(uBar*4.+R.w);q.y+=sin(uTime*21.+position.z*2.)*.04*(1.-e)+.12*sin(e*6.)*(1.-e);`, paint: `float e=fract(uBar*4.+vR.w),pull=floor(uBar*4.+vR.w)+smoothstep(0.,.25,e);col=is(vPart,1.)?gild(N,V,2.):lit(vec3(.58,.46,.30)*(.55+.6*step(.5,fract((vU.z-vU.y)*1.3-pull*.7))),N,2.);` });
  // A cat on a post here and there. Its tail swings, and its head follows the player.
  const cats = [3, 10, 17, 22].map((i, k) => ({ at: [both[k % 2] * 8.55, 1.12, i * 12.5, -both[k % 2] * .6], size: [1.15, 1.15, 1.15, 0], r: [r(), both[k % 2], k, r()] }));
  prop(w, { shape: cat(), items: cats, vertex: `float t=uTime+R.x*30.;if(is(part,2.)){float k=(part-2.)/.45;q.x+=k*.5*sin(t*2.1-k*2.);q.z+=k*.25*cos(t*1.7-k);}if(is(part,1.)){float look=clamp(atan(-A.x,s)+.0,-1.2,1.2);twist(q,n,vec3(0.,1.,.12),-(look+yaw)*.8);tip(q,n,vec3(0.,.9,.1),.12*sin(t*1.3)+.15*uPulse.z);if(position.y>1.16)q.z-=.05*step(.93,fract(t*.4))*sin(uTime*40.);}q.y*=1.+.02*sin(t*2.);`, paint: `vec3 c=vR.x<.4?vec3(.60,.28,.09):vR.x<.7?vec3(.06,.055,.07):vec3(.42,.40,.40);c*=.72+.40*step(.5,fract(vU.y*5.5+.5*vU.z));if(is(vPart,3.)||vU.z>.33)c=vec3(.66,.58,.48);col=lit(c,N,2.)*1.2;vec2 e=vec2(abs(vU.x)-.085,vU.y-1.05);if(is(vPart,1.)&&vU.z>.2&&length(e*vec2(1.,1.1))<.048)col=mix(uP[4],uP[5],.4)*1.5*step(.03,fract(uTime*.31+vR.x))*step(.014,abs(vU.x-sign(vU.x)*.085));if(is(vPart,1.)&&vU.z>.41&&vU.y>.96)col=vec3(.25,.08,.07);` });
  const crabs = []; for (let i = 0; i < 12; i++) crabs.push({ at: [both[i % 2] * (6 + r() * 1.4), -.2, i * 25 + 19, r() * .6 - .3], size: [.72, .72, .72, 0], r: four() });
  prop(w, { shape: crab(), items: crabs, double: true, vertex: `float t=uTime+R.x*30.;A.z+=3.*sin(t*.8);scuttle(part,q,n,t,pow(uPulse.y,.6)*step(.3,uLife));`, paint: CRAB_PAINT });

  // On the water: bobbing barrels, moored boats that rock in pairs, and sailors who row across the bay, with rings around all of them.
  const floats = [], boats = []; for (let i = 0; i < 26; i++) { const s = i % 3 ? 1 : -1; floats.push({ at: [s * (10 + r() * 9), WATER - .25, i * 11.5 + r() * 5, r() * 6], size: [1, 1, 1, 0], r: four() }); }
  for (let i = 0; i < 14; i++) { const s = i % 4 < 2 ? 1 : -1; boats.push({ at: [s * (10.9 + (i % 2) * 2.6), WATER + .1, Math.floor(i / 2) * 43 + 24 + (i % 2) * 1.5, .15 * (i % 2 ? 1 : -1)], size: [1.25, 1.25, 1.25, 0], r: [r(), 0, i % 2, r()] }); } for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1; boats.push({ at: [s * (12 + r() * 3), WATER + .1, i * 50 + 5, s > 0 ? .25 : 3.3], size: [1.3, 1.3, 1.3, 0], r: [r(), 1, s, r()] }); }
  prop(w, { shape: barrel(10), items: floats, vertex: `float t=uTime*1.3+R.x*30.;A.y+=.24*sin(t)+.10*uPulse.x*uLife;tip(q,n,vec3(0.,.5,0.),.35*sin(t*.8)+(R.y-.5)*1.6);swing(q,n,vec3(0.,.5,0.),.3*sin(t*.6+2.));`, paint: BARREL_PAINT });
  const BOAT = `float t=uTime+R.x*30.,rowing=R.y,b=uBar*2.+R.w;A.z+=rowing*mod(uTime*(R.z>0.?-4.:5.)+R.x*300.,300.);A.y+=.13*sin(t*1.4)+rowing*.08*sin(b*TAU);`, TILT = `tip(q,n,vec3(0.,.4,0.),(1.-rowing)*(R.z>.5?1.:-1.)*.16*sin(uBar*TAU*2.)+.07*sin(t*1.1));swing(q,n,vec3(0.,.4,0.),.07*sin(t*.9)+rowing*.05*sin(b*TAU));`;
  prop(w, { shape: dinghy(), items: boats, double: true, vertex: BOAT + `if(part>59.5){float sd=sign(position.x),ph=b*TAU,r0=(abs(position.x)-.95)*mix(.0,1.,rowing);vec3 o=vec3(0.,position.y-.8,position.z-.55);q=(vec3(sd*.95,.80,.55)+vec3(sd*cos(.42*cos(ph)),-.30-.26*sin(ph),.55*cos(ph))*r0+o)*B.x;}${TILT}`, paint: `${FACE}vec3 c=is(vPart,0.)?(vU.y>.42?stripes(.75,vR.x):vec3(.60,.50,.38))*(.7+.4*noise(vec2(vU.z*1.5,vU.y*12.))):is(vPart,1.)?timber(vec2(vU.z,vU.y*3.),vR.x)*1.1:timber(vec2(vU.z,vU.x),.4)*1.8;col=lit(c,F,.5);col+=${HIT('.14')};` });
  prop(w, { shape: crew, items: boats.filter(b => b.r[1] > .5).map(b => ({ ...b, size: [1.2, 1.2, 1.2, post(8, 0, r())] })), vertex: BOAT + `float me=fract(B.w);q=position;act(part,q,n,8.,b*2.+.5,me);q.z-=.1;q.y+=.35;q*=B.x;${TILT}R.x=me;`, paint: SAILOR_PAINT() });
  prop(w, { shape: RIPPLES.shape(), clear: true, order: 1, items: [...floats.map(f => ({ at: [f.at[0], WATER + .03, f.at[2], 0], size: [3.2, 1, 3.2, 0], r: f.r })), ...boats.map(b => ({ at: [b.at[0], WATER + .05, b.at[2], b.at[3]], size: [5.2, 1, 8.4, 0], r: b.r })), ...homes.flat().flatMap(h => both.map(k => ({ at: [h.at[0] + k * 3, WATER + .04, h.at[2] + k * 2, 0], size: [3.6, 1, 3.6, 0], r: [r(), 0, 0, 0] })))], vertex: `if(R.y>.5){float t=uTime;A.z+=mod(uTime*(R.z>0.?-4.:5.)+R.x*300.,300.);}`, paint: RIPPLES.paint });

  // Washing between the houses, and strings of little flags over the road.
  const lines = []; for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1; lines.push({ at: [s * (12.5 + r() * 2), 7 + r() * 2.5, i * 25 + 15, s * .2], size: [1, 1, 1, 0], r: four() }); }
  const WAVE = (k, a) => `float w1=sin(uTime*4.6-${k}*3.+R.x*30.+position.z*.8);q.x+=${k}*(${a}*w1+.5*(.3+uMusic.y));n.x+=${k}*.4*cos(uTime*4.6-${k}*3.+R.x*30.);`;
  prop(w, { shape: washing(), items: lines, double: true, vertex: `A.x=bay(A.x,s);float k=part<.9?0.:fract(part+.001)/.45;q.y+=.25*sin(uTime*1.1+R.x*9.)*(1.-position.z*position.z/30.);${WAVE('k', '.42')}`, paint: `${FACE}float i=floor(vPart+.02)-2.;vec3 c=i<-.5?vec3(.3,.25,.2):i<.5?vec3(.72,.62,.48):i<1.5?uP[4]:i<2.5?mix(vec3(.72,.62,.48),uP[3],step(.5,fract(vU.y*3.))):i<3.5?uP[0]*1.3:i<4.5?uP[5]*.9:uP[3];col=lit(c,F,5.)*1.15+c*uP[1]*.12;` });
  const strings = beatPlaces(song, 'rumQuay', 8).map((d, i) => ({ at: [0, 12.6, d, .12 * (i % 2 ? 1 : -1)], size: [1, 1, 1, 0], r: [r(), i % 2, 0, 0] }));
  prop(w, { shape: bunting(), loop: 0, items: strings, double: true, vertex: `float k=part<.9?0.:fract(part+.001)/.45;q.y+=.35*sin(uTime*1.3+R.x*9.)*(1.-position.x*position.x/289.);q.z+=.5*sin(uTime*1.1+R.x*20.)*(1.-position.x*position.x/289.)+k*.55*sin(uTime*6.-k*2.+position.x*1.3);`, paint: `${FACE}vec3 c=vPart<.9?vec3(.3,.24,.18):is(vPart,1.)?uP[3]:is(vPart,2.)?uP[4]:uP[5];col=lit(c,F,5.)*1.2+c*uP[1]*.15;` });

  // Gulls everywhere. Some glide along with the player, some circle, and now and then one dives into the bay.
  const birds = []; for (let i = 0; i < 44; i++) birds.push({ at: [both[i % 2] * (8 + r() * 26), 8.5 + r() * 13, r() * 300, 0], size: [1.7, 1.7, 1.7, 0], r: four() });
  prop(w, { shape: gull(), items: birds, double: true, vertex: `float t=uTime+R.x*60.,hard=smoothstep(.1,.5,sin(t*.55+R.y*9.));if(R.z<.45){float a1=t*(.45+.3*R.w);A.x+=cos(a1)*7.;s+=sin(a1)*9.;yaw=-a1+(.0);A.y+=1.4*sin(t*.7);tip(q,n,vec3(0.),.45);}else if(R.z<.75){s=mod(A.z-uCam*.25,uLoop)-26.;yaw=3.14159+.25*sin(t*.6);A.x+=3.*sin(t*.5);A.y+=1.6*sin(t*.43);tip(q,n,vec3(0.),.35*cos(t*.5));}
    else{float k=fract(t*.13),d1=smoothstep(.55,.72,k)*(1.-smoothstep(.74,.96,k));A.y=mix(A.y,${(WATER + .5).toFixed(1)},d1);yaw=3.14159;s=mod(A.z-uCam*.6-k*10.,uLoop)-26.;swing(q,n,vec3(0.),(k>.55&&k<.73?-.9:k>.73&&k<.96?.5:0.));hard=k>.72?1.:0.;}A.x=sign(A.x)*max(abs(A.x),7.);wings(part,q,n,uTime*(8.+3.*R.w)+R.x*40.,.18+.82*hard);`, paint: GULL_PAINT });
  // Fish jump out of the water next to the pier.
  const jumpers = []; for (let i = 0; i < 18; i++) jumpers.push({ at: [both[i % 2] * (10.5 + r() * 4), WATER, i * 16.6, 0], size: [1.15, 1.15, 1.15, 0], r: four() });
  prop(w, { shape: flyer(), items: jumpers, double: true, vertex: `float j=fract(uBar*.5+R.x)*3.2;float h=j<1.?4.*j*(1.-j):-1.;A.y+=h*(3.2+2.5*R.y)-.3;A.z-=j*7.*min(1.,step(j,1.)+.0);yaw=3.14159;swim(part,q,n,uTime+R.x*9.,1.);swing(q,n,vec3(0.),(.5-sat(j))*1.7);q*=step(j,1.);`, paint: FLYER_PAINT });
  // By night the town lets paper lanterns go.
  const paper = []; for (let i = 0; i < 90; i++) paper.push({ at: [both[i % 2] * (9 + r() * 44), 0, r() * 300, 0], size: [1, 1, 1, 0], r: four() });
  prop(w, { shape: turned([[.3, 0], [.62, .35], [.66, .8], [.45, 1.25], [0, 1.35]], 8), items: paper, vertex: `float k=fract(R.x+uTime*(.022+.02*R.y));A.y=-1.+k*(26.+12.*R.z);A.x+=2.5*sin(uTime*.5+R.w*30.);q*=step(.5,uVisit)*step(uVisit,1.5)*smoothstep(.0,.08,k)*(.75+.5*R.w)*smoothstep(.25,.7,uLife);tip(q,n,vec3(0.,1.,0.),.25*sin(uTime*1.3+R.x*40.));`, paint: `col=mix(uP[5],uP[3],.45*vR.y)*(.75+.65*(1.-vU.y))*(.85+.15*sin(uTime*7.+vR.x*50.))*mix(.5,1.,passing(vS));` });

  // Spray and specks of light in the air.
  const specks = []; for (let i = 0; i < 260; i++) specks.push({ at: [(r() - .5) * 60, r() * 20, r() * 160, 0], size: [.05 + r() * .08, 0, 0, 0], r: four() });
  prop(w, { shape: flat, items: specks, loop: 160, glow: true, order: 7, fog: [60, 140], vertex: `q=vec3(position.xy*B.x*2.,0.);A.x+=sin(uTime*.5+R.x*40.)*1.6;A.y+=sin(uTime*.4+R.y*40.)*1.4;if(abs(A.x)<6.)A.y+=9.;`, paint: `col=mix(uP[1],uP[5],vR.z)*smoothstep(1.,.0,length(vU.xy)*2.)*(.25+.6*uLife)*(.6+.4*sin(uTime*3.+vR.w*50.));` });
  // The sky: peach below, teal above, and long clouds with lit bellies. Behind the arch the sun is about to rise.
  sky(w, `float h=d.y/max(.05,length(d.xz)),an=atan(d.x,-d.z);col=mix(uP[2]*1.04,mix(uP[4],uP[2],.35)*.95,smoothstep(.0,.24,h));col+=uP[1]*(.34*exp(-(an*an*7.+h*h*40.))+.40*exp(-(an*an*90.+h*h*260.)))*(1.-.72*NIGHT);vec2 p=vec2(an*2.2+uTime*.006,h*13.);float n=noise(p)*.55+noise(p*2.3+4.)*.30+noise(p*5.1+uTime*.02)*.15,cl=smoothstep(.50,.66,n)*smoothstep(.02,.07,h);
    col=mix(col,mix(uP[3]*.55+uP[2]*.55,uP[1]*.92,smoothstep(.66,.50,n)*(1.-.5*NIGHT))*mix(1.,.55,NIGHT),cl*.72);if(h>.02)col+=uP[1]*NIGHT*step(.9972,hash2(floor(vec2(an*210.,h*230.))))*.5*smoothstep(.03,.12,h)*(.6+.4*sin(uTime*2.+an*90.));` );
  return w;
}
