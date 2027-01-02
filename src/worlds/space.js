// Outer space. The road is broken slabs that fly together just before you reach them. Around it: floating
// islands with cities under glass, a station the road flies through, ships, satellites, comets, a rocket, and
// astronauts who brought their guitars.
// The rides: two moons crash into each other over the top of the hill, two ships fly the looping together with the board, and up there the board
// strums a guitar as big as a stadium, whose strings answer to the notes the player hits.
import * as THREE from 'three';
import { world, prop, strip, sky, rand, beatPlaces, SPEED } from '../shaders.js';
import { kit, box, tube, ball, hoop, taper, spin, sheet, stalk, pearl, turned, curve, loft } from '../kit.js';
import { moves, along, slams, spots } from '../rides.js';
import { ROWS, ROAD, laneX } from '../lanes.js';

const PALETTES = [
  // empty, dust, far glow, edge A, edge B, planet light, planet dark, rock
  ['#07031a', '#4a1470', '#150a3a', '#ffb43c', '#ff4d8d', '#ffb469', '#b8325c', '#4b3a66'],
  ['#020b18', '#0d5a63', '#062030', '#ff5a3c', '#7df9ff', '#c9f4ff', '#2b6fb0', '#31485c'],
];
const SUN = 'normalize(vec3(-.86,.50,.10))', TAU = Math.PI * 2;

// Things in space have one hard light, the sun, and a thin edge of light from the clouds behind them.
const METAL = /* glsl */`vec3 sunlit(vec3 base,vec3 N,vec3 V){vec3 S=${SUN}*uSky;float L=sat(dot(N,S)),rim=pow(1.-sat(dot(N,V)),3.);return base*(.16+1.15*L+mix(uP[1],uP[4],.3)*.35)+mix(uP[1],uP[4],.3)*rim*.35+vec3(1.,.95,.9)*pow(sat(dot(reflect(-V,N),S)),26.)*.55;}
float panels(vec2 p){vec2 i=floor(p);p.x+=hash(i.y)*.7;vec2 f=abs(fract(p)-.5);return 1.-.45*smoothstep(.455,.48,max(f.x,f.y))-.16*hash2(floor(p)+.5);}
vec3 cells(vec2 p){vec2 f=abs(fract(p)-.5);return mix(vec3(.05,.12,.42),vec3(.55,.65,.8),smoothstep(.43,.47,max(f.x,f.y)))*(.8+.4*hash2(floor(p)));}`;

// A wheel-shaped station. The road goes through the ring in its middle.
function station() {
  const parts = [[hoop(25, 2, 0, 0, 0, 72, 12), 0], [hoop(29.4, .2, 0, 0, 0, 72, 5), 4], [hoop(12.4, .85, 0, 0, 0, 54, 8), 5], [hoop(11.9, .14, 0, 0, 1, 54, 5), 3], [hoop(11.9, .14, 0, 0, -1, 54, 5), 3]];
  for (let k = 0; k < 6; k++) {
    const a = k / 6 * TAU, half = a + TAU / 12, add = (g, part, turn = a) => parts.push([g.rotateZ(turn), part]), bar = (p, q, w = .12) => stalk(p, q, w, w, 4);
    add(spin(tube(.7, .7, 11, 0, 0, 0, 10), 'z', Math.PI / 2).translate(18, 0, 0), 0);
    for (let i = 0; i < 5; i++) { const x = 13.2 + i * 1.95; add(bar([x, 1.3, 0], [x + 1.95, i % 2 ? 1.3 : .8, 1.1]), 4); add(bar([x, -1.3, 0], [x + 1.95, i % 2 ? -1.3 : -.8, 1.1]), 4); } add(bar([13, 1.3, 0], [23, 1.3, 0], .16), 4); add(bar([13, -1.3, 0], [23, -1.3, 0], .16), 4);
    add(turned([[0, -5.4], [1.5, -5.1], [2.7, -4.2], [3, -3], [3, 3], [2.7, 4.2], [1.5, 5.1], [0, 5.4]], 16).rotateX(Math.PI / 2).translate(25, 0, 0), 2);
    add(hoop(3.05, .16, 0, 0, 0, 20, 5).translate(25, 0, 3), 3); add(hoop(3.05, .16, 0, 0, 0, 20, 5).translate(25, 0, -3), 4);
    add(bar([26, 0, 0], [47, 0, 0], .28), 4, half); for (const [x, y] of [[32.4, 3.3], [32.4, -3.3], [41.4, 3.3], [41.4, -3.3]]) { add(box(8.4, 5.6, .14, x, y, 0), 1, half); add(box(8.8, .16, .3, x, y > 0 ? .55 : -.55, 0), 4, half); } add(pearl(.42, 47.2, 0, 0), 6, half);
    add(turned([[0, 0], [1.1, .25], [1.9, .8], [2.1, 1.2]], 14).rotateX(Math.PI / 2).translate(25, 4.6, 1.6), k % 2 ? 5 : 0); add(bar([25, 4.6, 1.6], [25, 4.6, 4]), 4); add(pearl(.22, 25, 4.6, 4), 6);
    add(box(2.6, 1.2, 3.4, 21.4, 0, -2.2), 5); add(box(1.1, 3.4, 1.4, 27.6, 1.4, 1), 4); add(box(.9, 2.2, 1.1, 27.4, -2.2, -.8), 0);
  }
  return kit(parts);
}
function astronaut() {
  const limb = (a, b, from, to) => stalk(a, b, from, to, 9), disc = (R, x, y, z, deep) => spin(tube(R, R, deep, 0, 0, 0, 18), 'x', Math.PI / 2).translate(x, y, z), tilt = g => g.rotateZ(.38).translate(-.14, .34, .6);
  return kit([[ball(.43, 0, 1.3, 0, 18), 0], [ball(.4, 0, 1.3, .1, 16).scale(1, 1, 1), 1], [hoop(.33, .07, 0, 0, 0, 18, 6).rotateX(Math.PI / 2).translate(0, .95, 0), 2], [turned([[0, -.12], [.34, -.04], [.42, .25], [.47, .6], [.4, .88], [.2, 1]], 14), 0], [box(.72, .86, .36, 0, .56, -.5), 2], [box(.2, .2, .1, .18, .7, .45), 6], [hoop(.43, .05, 0, 0, 0, 16, 5).rotateX(Math.PI / 2).translate(0, .12, 0), 6],
    ...[-1, 1].flatMap(s => [[limb([s * .21, 0, 0], [s * .34, -.6, .26], .21, .18), 0], [limb([s * .34, -.6, .26], [s * .3, -1.14, -.08], .18, .16), 0], [ball(.19, s * .34, -.6, .26, 8), 6], [box(.28, .2, .46, s * .3, -1.24, 0), 2], [ball(.2, s * .5, .78, 0, 9), 0]]),
    [limb([.5, .78, 0], [.86, .46, .34], .17, .15), 0], [limb([.86, .46, .34], [.78, .7, .72], .15, .12), 0], [ball(.14, .78, .7, .74, 9), 2], [limb([-.5, .78, 0], [-.76, .36, .3], .17, .15), 0], [limb([-.76, .36, .3], [-.3, .38, .78], .15, .12), 5], [ball(.14, -.28, .38, .8, 9), 5],
    [tilt(disc(.37, -.2, 0, 0, .16)), 3], [tilt(disc(.28, .2, .02, 0, .16)), 3], [tilt(box(1.15, .1, .07, .95, .02, .07)), 4], [tilt(box(.3, .2, .07, 1.62, .03, .06)), 3], [tilt(disc(.1, .12, 0, .09, .02)), 4], [tilt(box(.05, .26, .05, -.3, 0, .1)), 7], [tilt(box(.05, .22, .05, -.06, 0, .1)), 7]]);
}
const satellite = () => kit([[box(1.1, 1.4, 1.1), 0], [tube(.34, .2, .4, 0, .9, 0, 10), 4], [box(8.8, .1, .1), 4], ...[-1, 1].flatMap(s => [0, 1, 2].map(i => [box(1.1, 2.3, .06, s * (1.35 + i * 1.2), 0, 0), 1])), [turned([[0, 0], [.5, .1], [.86, .36], [.95, .55]], 14).rotateX(Math.PI / 2).translate(0, -.2, .5), 2], [stalk([0, -.2, .5], [0, -.2, 1.5], .04, .04), 4], [pearl(.1, 0, -.2, 1.5), 6], [pearl(.12, 4.5, 0, 0), 6], [pearl(.12, -4.5, 0, 0), 6], [stalk([.3, .7, -.3], [.6, 2.1, -.5], .03, .02), 4]]);
// A small ship, nose towards -z.
function ship() {
  const wing = s => sheet((u, v) => [s * (.35 + v * 2.3), -.05 - v * .32, .1 + v * 1.25 + (u - .5) * (1.9 - v * 1.35)], 2, 3), fin = s => sheet((u, v) => [s * (.3 + v * .35), .2 + v * .95, 1.15 + v * .6 + (u - .5) * (.95 - v * .5)], 1, 2);
  return kit([[turned([[0, -2.9], [.16, -2.3], [.4, -1], [.5, .2], [.42, 1.5], [.3, 1.8]], 10).rotateX(Math.PI / 2).scale(1.15, .8, 1), 0], [ball(.34, 0, .24, -.5, 10).scale(1, .9, 1.9).translate(0, .02, .3), 1], [wing(1), 5], [wing(-1), 5], [fin(1), 5], [fin(-1), 5], ...[-1, 1].flatMap(s => [[spin(tube(.26, .2, 1.5, 0, 0, 0, 9), 'x', -Math.PI / 2).translate(s * .62, -.05, 1.1), 2], [spin(tube(.21, .21, .04, 0, 0, 0, 9), 'x', Math.PI / 2).translate(s * .62, -.05, 1.9), 3], [spin(tube(.05, .05, 1.3, 0, 0, 0, 5), 'x', Math.PI / 2).translate(s * 2.55, -.36, .9), 4]])]);
}
function rocket() {
  const fin = a => sheet((u, v) => [1.75 + v * 2.6, -5.4 - v * 3.6 + (.5 - u) * (5.4 - v * 2.2), 0], 2, 3).rotateY(a), side = a => [[turned([[.45, -9.6], [.95, -8.9], [1, -7.6], [1, .6], [.8, 2.2], [.3, 3.3], [0, 3.6]], 12).translate(2.9, 0, 0).rotateY(a), 2], [turned([[.95, -10.8], [.5, -9.5]], 12).translate(2.9, 0, 0).rotateY(a), 4]];
  return kit([[turned([[0, -9.2], [1.6, -9.1], [1.95, -8], [2.05, -2], [2, 4], [1.72, 7.4], [1.05, 10], [.4, 11.7], [.08, 12.4], [.05, 14], [0, 14]], 22), 0], [turned([[1.5, -11], [.8, -9.1]], 16), 4], ...[0, 1, 2, 3].map(k => [fin(k * TAU / 4 + TAU / 8), 5]), ...side(0), ...side(Math.PI), ...[6.3, 3.6, .9].flatMap(y => [[hoop(.52, .13, 0, 0, 0, 16, 6).translate(0, y, y > 5 ? 1.82 : 2), 4], [ball(.5, 0, 0, 0, 12).scale(1, 1, .35).translate(0, y, y > 5 ? 1.78 : 1.96), 1]])]);
}
// A floating island, flat on top and ragged below, with a little city under a glass dome.
function island(r) {
  const rough = (a, y) => 1 + .15 * Math.sin(a * 3 + y * 4 + 1) + .09 * Math.sin(a * 7 - y * 9) + .05 * Math.sin(a * 13 + y * 17), round = (R, y) => { const a = r() * TAU; return [Math.cos(a) * R, y, Math.sin(a) * R]; };
  const parts = [[sheet((u, v) => { const a = u * TAU; if (v < .2) { const R = v / .2 * rough(a, 0); return [Math.cos(a) * R, 0, Math.sin(a) * R]; } const k = (v - .2) / .8, R = (1 - k) ** .75 * rough(a, k) * (k ? 1.04 : 1); return [Math.cos(a) * R, -k * 1.3 - .12 * k * Math.sin(a * 5), Math.sin(a) * R]; }, 26, 14), 0], [hoop(.66, .025, 0, 0, 0, 30, 5).rotateX(Math.PI / 2).translate(0, .02, 0), 4]];
  for (let i = 0; i < 17; i++) { const R = .08 + .4 * Math.sqrt(i / 17), a = i * 2.4, tall = (.62 - R) * (.5 + r() * .55) + .05, w = .05 + r() * .045; parts.push([box(w, tall, w, Math.cos(a) * R, tall / 2, Math.sin(a) * R), 2]); if (i % 4 === 0) parts.push([stalk([Math.cos(a) * R, tall, Math.sin(a) * R], [Math.cos(a) * R, tall + .09, Math.sin(a) * R], .006, .003), 4]); }
  for (let i = 0; i < 20; i++) { const [x, , z] = round(.5 + r() * .11, 0), h = .05 + r() * .05; parts.push([stalk([x, 0, z], [x, h, z], .01, .007), 4], [pearl(.035 + r() * .02, x, h + .03, z), 5]); }
  parts.push([tube(.15, .15, .03, .82, .015, .1, 18), 4], [hoop(.13, .01, 0, 0, 0, 18, 4).rotateX(Math.PI / 2).translate(.82, .035, .1), 3], [stalk([-.8, 0, .2], [-.8, .62, .2], .022, .008), 4], [stalk([-.9, .3, .2], [-.7, .3, .2], .008, .008), 4], [pearl(.026, -.8, .64, .2), 6], [turned([[0, 0], [.07, .02], [.12, .07]], 10).rotateX(.7).translate(-.62, .1, .55), 1], [stalk([-.62, 0, .55], [-.62, .1, .55], .015, .015), 4]);
  for (let i = 0; i < 6; i++) { const a = i * 1.05, R = .42 + r() * .25, drop = .9 + r() * .5; parts.push([stalk([Math.cos(a) * R, -.5, Math.sin(a) * R], [Math.cos(a) * R, -drop - .3, Math.sin(a) * R], .01, .006), 4], [pearl(.035, Math.cos(a) * R, -drop - .32, Math.sin(a) * R), 3]); }
  return kit(parts);
}
// Six-sided crystals growing out of a lump of rock.
const crystals = () => kit([[pearl(.4, 0, -.05, 0).scale(1.1, .6, 1.1), 3], ...Array.from({ length: 12 }, (_, i) => { const a = i * 2.4, lean = i ? .10 + .055 * i : 0, tall = [1.9, 1.25, 1.55, .95, 1.4, .8, 1.15, .7, 1.05, .6, .85, .55][i], w = [.17, .12, .13, .11, .12, .1, .11, .09, .1, .08, .09, .08][i]; return [turned([[w * .85, 0], [w, tall * .7], [0, tall]], 6).rotateZ(-lean).rotateY(-a).translate(Math.cos(a) * .024 * i, 0, Math.sin(a) * .024 * i), i % 3]; })]);
// A hexagon of machinery to fly through.
function gate() {
  const parts = []; for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, add = (g, part, turn = a) => parts.push([g.rotateZ(turn), part]); add(box(.34, 9.4, .6, 9.42, 0, 0), 0); add(box(.14, 8.8, .2, 9.17, 0, 0), 3); add(box(.3, 3.2, 1, 9.8, 0, 0), 5); add(box(.2, 1.3, .3, 10.05, 2.9, 0), 4); add(box(.2, 1.3, .3, 10.05, -2.9, 0), 4); add(box(1, 1.2, 1.1, 10.6, 0, 0), 4, a + TAU / 12); add(taper(.9, 1.6, .5, .2, .2).rotateZ(-Math.PI / 2).translate(11.8, 0, 0), 5, a + TAU / 12); add(pearl(.2, 12.7, 0, 0), 6, a + TAU / 12); } return kit(parts);
}

// The road lies straight under a looping. If it turned there, the way out of the looping would swing right in front of the player.
const straight = (ride, f) => { const long = 30, S = x => x <= 0 ? 0 : x >= 1 ? x - .5 : x ** 3 - x ** 4 / 2, all = ride.list.filter(m => m.ride === 'loop' || m.ride === 'spring'); return d => f(all.reduce((x, m) => x - long * (S((d - m.from) / long + 1) - S((d - m.to) / long)), d)); };
// A guitar that is only a frame, lying flat, 130 long. Its strings cross the hole in its body, from the bridge at x 25 to the nut at x -84. `stringAt(i, x)` says how far string i is from the middle there.
const FRAME = [[-23, -5], [-35, -15], [-27, -23], [-10, -18.5], [4, -16], [20, -23], [32, -17], [36, 0], [32, 17], [20, 23], [4, 16], [-8, 17.5], [-21, 20], [-27, 12], [-23, 5]], stringAt = (i, x) => (i - (ROWS - 1) / 2) * (5 - 3.7 * (25 - x) / 109);
function frame() {
  const line = curve(FRAME.map(([x, z]) => [x, 0, z])), at = (v, out, y) => { const p = line.getPointAt(v), t = line.getTangentAt(v); return [p.x + t.z * out, y, p.z - t.x * out]; }, rail = out => loft(Array.from({ length: 70 }, (_, i) => at(i / 69, out, 0)), () => .42, { sides: 6, steps: 130, side: [0, 1, 0] });
  const parts = [...[-1, 1].flatMap(m => [[-3, -1, 7], [-1, 1, 8], [1, 3, 9]].map(([a, b, part]) => [sheet((u, v) => at(v, a + (b - a) * u, m), 1, 120), part])), [sheet((u, v) => at(v, 3, u * 2 - 1), 1, 120), 9], [sheet((u, v) => at(v, -3, u * 2 - 1), 1, 120), 7], [rail(3.1), 3], [rail(-3.1), 3], [taper(66, 2.4, 11, 66, 9.6, -55, -.4, 0), 2], [box(10, 3, 8, -24, -.6, 0), 0], [box(3.4, 2.6, 5.4 * (ROWS - 1) + 4, 25.6, .2, 0), 4], [box(9, 1.8, 7, 31, 0, 0), 0], [box(4, 1.6, 5 * (ROWS - 1) + 5, 17, -1.6, 0), 4], ...[-1, 1].map(m => [box(9, .7, .9, 21, -1.6, m * 4), 4])];
  for (let i = 1; i < 13; i++) parts.push([box(.5, .5, 9.6, 25 - 109 * 2 ** (-i / 12), .95, 0), 3]); for (const x of [-69.3, -59.3, -50.2, -42]) parts.push([tube(.9, .9, .3, x, .95, 0, 12), 6]);
  parts.push([taper(15, 2.2, 15, 15, 12, -93, -.6, 0), 0], [box(1, 1, 9.4, -84.4, 1, 0), 4]); for (let i = 0; i < ROWS; i++) { const m = i % 2 ? 1 : -1, x = -88.5 - (i >> 1) * 5; parts.push([tube(.8, .7, 2.6, x, 1.4, m * 4.4, 10), 4], [stalk([x, -.4, m * 6], [x, -.4, m * 9.6], .4, .4, 6), 4], [ball(1.5, x, -.4, m * 10.6, 9).scale(1, 1, 1), 5]); }
  for (const [x, z] of [[29, 9.5], [24.5, 13.5], [18.5, 16.2]]) parts.push([tube(1.9, 1.7, 1.8, x, 3.4, z, 14), 5], [box(.3, .25, 1.7, x, 4.4, z - .8), 6]); return kit(parts);
}

export function space(song) {
  // The board leaves its stones behind, rolls, and swings out to the side. Meteors miss it by a little.
  const fly = moves(song, 'space', [{ bar: 1, beats: 10, up: 13, spin: -1, visit: 0 }, { bar: 5, shake: .8, visit: 0 }, { bar: 0, from: 12, visit: 1 }, { bar: 2, beats: 6, side: 10, visit: 1 }, { bar: 4, beats: 10, up: 13, spin: 1, visit: 1 }, { bar: 7, shake: .8, visit: 1 }, { bar: 2, beats: 12, up: 14, spin: 1, visit: 2 }, { bar: 7, beats: 6, side: -10, visit: 2 }, { bar: 2, loop: -1, visit: 1 }], 'wide');
  const r = rand(1969), w = world({
    palettes: PALETTES, fog: [150, 300], reach: 165, ride: fly, board: 'mix(uP[3],uP[4],sat(s/120.))',
    haze: `return mix(uP[0],uP[2],.5+.5*sin(d.y*2.+d.x));`,
    turn: straight(fly, d => .5 * Math.sin(d * .0049) + .2 * Math.sin(d * .0127)),
    climb: straight(fly, d => .34 * Math.sin(d * .0062) + .1 * Math.sin(d * .019)),
    bank: straight(fly, d => .8 * Math.sin(d * .0046) + 1.1 * Math.sin(d * .0021)),
  });
  w.glsl += METAL;
  // Where the rides go. Everything up there grows with the speed of the board, `K` says how much. What isn't there lies far behind.
  const K = SPEED / 28, r2 = rand(815), more = () => [r2(), r2(), r2(), r2()], num = x => x.toFixed(4), first = (kind, part) => spots(fly, [kind], part)[0] || { at: [0, 0, -9999, 0], t: -999 };
  const up = first('loop', .40), guitar = { y: up.at[1], d: up.at[2] }, crest = first('hill', .40), crash = { y: crest.at[1] + 13.5 * K, d: crest.at[2] + 50 * K, t: crest.t };
  w.move += `
  // The road drifts along under a looping (see tracks.js). The big guitar stays at its place in the looping, so it has to drift the same way: how far it is ahead of where the player meets it.
  float even(float x){x=clamp(x,0.,1.);float y=min(x,1.-x),u=min(1.,y/.3),v=(.3*(u*u*u-.5*u*u*u*u)+max(0.,y-.3))/.7;return x>.5?1.-v:v;}
  float drift(){return ${up.m ? `${num(up.m.to - up.m.from - up.m.track.end[1])}*(even((uCam-${num(up.m.from)})/${num(up.m.to - up.m.from)})-even(.40))` : '0.'};}
  // Rocks and crystals keep away from it.
  float room(vec2 at,float d){return smoothstep(.9,1.2,length(vec3(at.x+${num(20 * K)},(at.y-${num(guitar.y)})*2.6,(d-(${num(guitar.d)})-drift())*2.2))/${num(76 * K)});}
  // Put something at p on the board itself (to the right, up, and back), so that it goes through every ride together with the player.
  void aboard(vec3 p,inout vec3 q,inout vec3 n){vec3 c,r,u;roadFrame(0.,c,r,u);vec3 b=cross(r,u),d=p+q-c;q=vec3(dot(d,r),dot(d,u),dot(d,b));n=vec3(dot(n,r),dot(n,u),dot(n,b));}
  // How far string i swings: plucked by every note the player hits in its lane, and by the board when it flies through.
  float pluck(float i){float a=0.;for(int k=0;k<6;k++){vec4 h=uHits[k];if(abs(h.x-i)<.5)a+=h.z*exp(-h.y*2.6)*(1.-exp(-h.y*40.));}float t1=uCam/uSpeed-${num(up.t)}+.05*i;if(t1>0.)a+=1.2*exp(-t1*1.5);return min(a,1.6);}
  `;
  const BLINK = `if(is(vPart,6.))col=mix(vec3(1.,.15,.1),uP[4],step(.5,hash(floor(vU.x*3.)+vR.x*9.)))*(.25+2.2*smoothstep(.72,.95,sin(uTime*2.4+vU.x*.7+vR.x*30.)));if(is(vPart,3.))col=mix(uP[3],uP[4],step(.5,fract(vR.x*7.)))*(.5+1.3*uLife)*passing(vS);`;
  const slab = new THREE.BoxGeometry(1, 1, 1), tiles = [];
  for (let row = 0; row < 86; row++) for (let lane = 0; lane < ROWS; lane++) tiles.push({ at: [laneX(lane), -.2, row * 3.5, 0], size: [ROAD / ROWS * .94, .34, 3.3, 0], r: [r(), r(), r(), lane] });
  prop(w, { shape: slab, items: tiles, loop: 301, vertex: `
    float away=smoothstep(74.,205.,s);away*=away*(1.15-.45*uLife);
    A.x+=(R.x-.5)*64.*away;A.y+=(R.y-.5)*46.*away;q.xy=rot((R.z-.5)*14.*away)*q.xy;n.xy=rot((R.z-.5)*14.*away)*n.xy;yaw+=(R.x-.5)*9.*away;
    A.y+=.55*uPulse.x*uLife*smoothstep(14.,46.,s)*R.z;`,
    paint: `bool top=vU.y>.495;vec2 e=.5-abs(vU.xz);e*=vec2(LW*.94,3.3);float line=smoothstep(.10,.02,min(e.x,e.y)),L=sat(dot(N,${SUN}*uSky));
    col=mix(uP[2],uP[7],.35)*(.35+.65*L);if(top){col=uP[2]*.8+uP[7]*.22*L;col+=mix(uP[3],uP[4],sat(vS/150.))*line*(.22+.55*uLife);
     vec3 h=hitLight(laneX(vR.w)+vU.x*LW,vS,0.);col+=h*(.7+line);}
    else col+=mix(uP[3],uP[4],vR.x)*(.3+1.3*uLife*uPulse.x)*.8;` });
  strip(w, { left: -4.95, right: 4.95, y: .02, glow: true, order: 3, paint: `
    float e=abs(x),lit=step(s,uMeter*150.);col=mix(uP[4],uP[3],lit)*smoothstep(.34,.0,abs(e-4.5))*(.35+1.6*lit)*smoothstep(150.,40.,s);` });
  // Where the islands float, and the station. Both come round every 600 units. Rocks keep out of their way.
  const ISLES = [[-33, -7, 60, 12], [36, 1, 128, 13], [-38, 4, 342, 14], [31, -9, 402, 11], [-30, -6, 482, 10], [38, 3, 556, 13]], STATION = 254;
  const open = (x, y, d, k) => !ISLES.some(([ix, , at, R]) => Math.abs(x - ix) < R + k && Math.abs(d - at % 300) < R + k + 2) && !(d > STATION - 24);
  const rocks = [];
  for (let i = 0; i < 210; i++) { const a = r() * 6.283, R = 15 + r() ** 1.2 * 66, k = .6 + r() ** 4 * 8, x = Math.cos(a) * (R + k), y = Math.sin(a) * (R * .75 + k) + 3, d = i * 1.1; if (open(x, y, d, k)) rocks.push({ at: [x, y, d, 0], size: [k, k, k, 0], r: [r(), r(), r(), r()] }); }
  prop(w, { shape: new THREE.IcosahedronGeometry(1, 3), items: rocks, vertex: `
    float b=noise3(position*1.7+R.x*60.),cr=0.;for(int i=0;i<3;i++){vec3 c=normalize(vec3(hash(R.x*9.+float(i)),hash(R.y*7.+float(i)*3.),hash(R.z*5.+float(i)*7.))-.5);cr-=.16*smoothstep(.42,.24,distance(position,c))-.05*smoothstep(.10,.0,abs(distance(position,c)-.45));}
    q*=.55+.8*b+cr;A.xy=aside(A.xy,s,15.+B.x);q*=room(A.xy,s+uCam);float sp=uTime*(R.y-.5)*1.4;q.xz=rot(sp)*q.xz;q.yz=rot(sp*.7+R.z*6.)*q.yz;A.xy*=1.+.05*uPulse.x*uLife;`,
    paint: `N=normalize(cross(dFdx(vW),dFdy(vW)));if(dot(N,V)<0.)N=-N;float L=sat(dot(N,${SUN}*uSky)),rim=pow(1.-sat(dot(N,V)),3.);
    col=mix(uP[7],uP[7].zyx*.8+.05,hash(vR.x*17.)*.5)*(.10+1.25*L)*(.72+.5*noise3(vU*7.+vR.x*9.))+mix(uP[1],uP[4],.3)*rim*.5;float vein=smoothstep(.05,.0,abs(noise3(vU*2.6+vR.x*9.)-.5))*step(.45,vR.y);
    col+=mix(uP[3],uP[4],step(.5,vR.w))*vein*(.1+2.1*uLife*(.35+.65*uPulse.x));col+=hitLight(0.,vS,1.)*.45;` });
  // Clusters of crystal that ring with the kick drum.
  const shards = []; for (let i = 0; i < 40; i++) { const a = r() * TAU, R = 9 + r() * 24, k = 1.1 + r() ** 2 * 3.2, x = Math.cos(a) * R, y = Math.sin(a) * R * .8 + 2, d = i * 5.6 + r() * 3; if (open(x, y, d, k) && (Math.abs(x) > 8 || y < -4)) shards.push({ at: [x, y, d, r() * 6], size: [k, k, k, 0], r: [r(), r() * 6, r(), r()] }); }
  prop(w, { shape: crystals(), items: shards, vertex: `A.xy=aside(A.xy,s,12.+B.x);q*=room(A.xy,s+uCam);float sp=R.y+uTime*(R.x-.5)*.6;q.xy=rot(sp)*q.xy;n.xy=rot(sp)*n.xy;q*=1.+.08*uPulse.x*uLife;`, paint: `
    N=normalize(cross(dFdx(vW),dFdy(vW)));if(dot(N,V)<0.)N=-N;vec3 c=mix(uP[3],uP[4],step(.5,vR.w));float f=pow(1.-sat(dot(N,V)),2.),h=sat(length(vU)/1.4);if(is(vPart,3.))c=uP[7]*.6;col=c*(.10+.25*h+.7*f)+sunlit(c*.5,N,V)+vec3(1.)*pow(h,3.)*.25;col+=c*(.15+1.1*uLife*(.35+.65*uPulse.x))*h;col*=mix(.6,1.,passing(vS));` });
  prop(w, { shape: island(r), loop: 600, items: ISLES.map(([x, y, d, k], i) => ({ at: [x, y, d, i * 1.7], size: [k, k, k, 0], r: [r(), i % 2, r(), r()] })), vertex: `A.y+=sin(uTime*.5+R.x*20.)*.7;`, paint: `
    if(is(vPart,0.)){float top=step(-.02,vU.y)*step(.6,N.y),h=-vU.y;vec3 rk=mix(uP[7]*1.1,uP[1]*1.3,.25+.35*sin(h*22.+noise3(vU*5.)*5.))*(.6+.6*noise3(vU*8.));vec3 gr=mix(mix(vec3(.16,.42,.22),uP[4]*.5,.35),uP[7]*1.2,smoothstep(.72,.8,length(vU.xz)));float path=smoothstep(.045,.03,abs(abs(vU.x+.02)-.0))+smoothstep(.035,.02,abs(vU.z-.1))*step(.0,vU.x);gr=mix(gr,vec3(.75,.7,.62),sat(path)*step(.62,length(vU.xz)+.0));col=sunlit(mix(rk,gr*(.7+.5*noise3(vU*30.)),top),N,V);float vein=smoothstep(.05,.0,abs(noise3(vU*3.+vR.x*9.)-.5))*(1.-top);col+=mix(uP[3],uP[4],vR.y)*vein*(.1+1.5*uLife*(.4+.6*uPulse.x));}
    if(is(vPart,1.)||is(vPart,4.))col=sunlit(vec3(.55,.58,.66),N,V);if(is(vPart,5.))col=sunlit(mix(vec3(.15,.55,.22),uP[3]*.8,step(.6,hash(floor(vU.x*9.)+vR.x))),N,V);
    if(is(vPart,2.)){vec2 p=vec2(vU.x+vU.z,vU.y)*vec2(60.,46.),c=floor(p),f=fract(p)-.5;float on=step(.42,hash2(c+vR.x*40.))*step(max(abs(f.x),abs(f.y)),.3);col=sunlit(vec3(.30,.32,.42),N,V)*.7+mix(vec3(1.,.82,.5),mix(uP[3],uP[4],hash(c.x)),.4)*on*(.8+.9*uLife)*step(abs(N.y),.5);}
    if(is(vPart,3.))col=mix(uP[3],uP[4],step(.5,fract(vU.x*5.)))*(.7+1.6*uLife*(.5+.5*uPulse.y));if(is(vPart,6.))col=vec3(1.,.2,.15)*(.3+2.5*step(.5,sin(uTime*3.+vR.x*9.)));col+=hitLight(0.,vS,1.)*.12;` });
  // The glass over each city, and light pouring off the edge.
  const pour = a => sheet((u, v) => { const w = .09 * (u - .5), R = 1.0 + .1 * Math.sin(v * 1.5); return [Math.cos(a) * R - Math.sin(a) * w, .02 - v * 2.1, Math.sin(a) * R + Math.cos(a) * w]; }, 1, 10);
  prop(w, { shape: kit([[new THREE.SphereGeometry(.66, 26, 9, 0, TAU, 0, Math.PI / 2), 0], [pour(1.9), 1], [pour(4.4), 1]]), loop: 600, glow: true, order: 5, items: ISLES.map(([x, y, d, k], i) => ({ at: [x, y, d, i * 1.7], size: [k, k, k, 0], r: [r(), i % 2, 0, 0] })), vertex: `A.y+=sin(uTime*.5+R.x*20.)*.7;`, paint: `
    if(is(vPart,0.)){float f=pow(1.-abs(dot(N,V)),2.5),g=step(.94,fract(atan(vU.z,vU.x)*2.546))+step(.93,fract(vU.y*7.));col=mix(uP[4],vec3(1.),.4)*(f*.7+g*.10+.03)+vec3(1.)*pow(sat(dot(reflect(-V,N),${SUN}*uSky)),40.)*1.2;}
    else{float h=-vU.y/2.1;col=mix(uP[3],uP[4],vR.y)*(.25+.75*noise(vec2(vU.x*40.+vU.z*40.,vU.y*5.+uTime*3.)))*(1.-h)*(.5+.9*uLife);}` });
  const gates = beatPlaces(song, 'space', 4), near = d => { const s = ((d - STATION + 26) % 600 + 600) % 600; return s > 30 && s < 570; };
  prop(w, { shape: gate(), loop: 0, items: along(fly, gates.filter(near).map((d, i) => ({ at: [0, 2.5, d, 0], size: [1, 1, 1, 0], r: [i / 7 % 1, i % 2, 0, 0] }))),
    vertex: `float sp=s*.010+uTime*.22*(R.y*2.-1.);q.xy*=1.+.05*uPulse.x*uLife;q.xy=rot(sp)*q.xy;n.xy=rot(sp)*n.xy;`, paint: `float an=atan(vU.y,vU.x);vec3 c=is(vPart,5.)?mix(vec3(.9,.9,.95),vec3(.06),step(.5,fract((vU.x+vU.y+vU.z)*.9))):is(vPart,4.)?vec3(.25,.26,.32):vec3(.62,.64,.72)*panels(vec2(an*9.,vU.z*2.));col=sunlit(c,N,V);` + BLINK + `if(is(vPart,3.))col=mix(uP[3],uP[4],vR.y)*(.5+1.5*uLife+.4*uPulse.x)*passing(vS);col+=hitLight(0.,vS,1.)*.12;` });
  prop(w, { shape: station(), loop: 600, items: [{ at: [0, 3, STATION, 0], size: [1, 1, 1, 0], r: [.1, 0, 0, 0] }], vertex: `float sp=uTime*.13;q.xy=rot(sp)*q.xy;n.xy=rot(sp)*n.xy;`, paint: `
    float an=atan(vU.y,vU.x),R=length(vU.xy);vec3 c=vec3(.78,.80,.86);col=vec3(0.);
    if(is(vPart,0.)){c*=panels(vec2(an*26.,(vU.z+R)*.55));col=sunlit(c,N,V);vec2 p=vec2(an*58.,vU.z*1.6),f=fract(p)-.5;float on=step(.35,hash2(floor(p)))*step(abs(f.x),.3)*step(abs(f.y),.28)*step(abs(vU.z),1.25)*step(20.,R);col+=vec3(1.,.85,.55)*on*(.5+.9*uLife);}
    if(is(vPart,1.))col=sunlit(cells(vU.xy*mat2(1.,.0,.0,1.)*.9),N,V)+mix(uP[3],uP[4],.5)*.05;if(is(vPart,2.)){vec2 p=vec2(atan(vU.x*sin(an)-vU.y*cos(an),R-25.)*3.2,vU.z*1.5),f=fract(p)-.5;c*=panels(p*.5);col=sunlit(c,N,V)+mix(vec3(1.,.85,.55),uP[4],step(.8,hash2(floor(p)+3.)))*step(.4,hash2(floor(p)))*step(abs(f.x),.28)*step(abs(f.y),.26)*(.6+uLife);}
    if(is(vPart,4.))col=sunlit(vec3(.30,.32,.38),N,V);if(is(vPart,5.))col=sunlit(mix(uP[3],vec3(.9),step(.5,fract(an*6.+vU.z*.5))*.85),N,V);` + BLINK + `col+=hitLight(0.,vS,1.)*.10;` });
  const sats = []; for (let i = 0; i < 9; i++) { const side = i % 2 ? 1 : -1, k = 1.3 + r() * 1.1; sats.push({ at: [side * (12 + r() * 15), -4 + r() * 17, i * 24 + 6, side * .5 + r() - .5], size: [k, k, k, 0], r: [r(), r(), r(), r()] }); }
  prop(w, { shape: satellite(), items: sats, vertex: `A.xy=aside(A.xy,s,14.);float sp=uTime*(.1+R.y*.25)+R.x*6.;q.xy=rot(sin(sp)*.7)*q.xy;n.xy=rot(sin(sp)*.7)*n.xy;q.yz=rot(sin(sp*.7)*.5)*q.yz;n.yz=rot(sin(sp*.7)*.5)*n.yz;`, double: true, paint: `
    col=is(vPart,0.)?sunlit(mix(vec3(1.,.72,.25),vec3(.8,.45,.12),noise3(vU*9.)),N,V)+vec3(1.,.8,.4)*pow(noise3(vU*12.+V*4.),6.)*1.5:is(vPart,1.)?sunlit(cells(vU.xy*3.2),N,V):sunlit(is(vPart,2.)?vec3(.9):vec3(.4),N,V);` + BLINK + `col+=hitLight(0.,vS,1.)*.2;` });
  const crew = [[-9.5, 3, 84], [10.5, 6.5, 176], [-11, 7, 214]].map(([x, y, d], i) => ({ at: [x, y, d, x < 0 ? .5 : -.5], size: [1.7, 1.7, 1.7, 0], r: [i / 3, r(), r(), r()] }));
  prop(w, { shape: astronaut(), items: crew, vertex: `A.xy=aside(A.xy,s,10.);A.y+=sin(uTime*.9+R.x*20.)*.8;if(is(part,5.))q.y+=(.16*uPulse.y-.06)*B.x*smoothstep(-.8,-.3,position.x);float sp=sin(uTime*.7+R.x*20.)*.45;q.xy=rot(sp)*q.xy;n.xy=rot(sp)*n.xy;q.yz=rot(.25*sin(uTime*.5+R.x*9.))*q.yz;`, paint: `
    vec3 c=vec3(.95,.95,1.);col=sunlit(c,N,V)+c*.06;if(is(vPart,1.)){vec3 rf=reflect(-V,N);col=mix(vec3(.9,.55,.12),vec3(.25,.05,.30),sat(.5-rf.y))*(.35+.5*sat(rf.y))+vec3(1.,.9,.7)*pow(sat(dot(rf,${SUN}*uSky)),18.)*1.6;}if(is(vPart,2.))col=sunlit(vec3(.45,.48,.55),N,V);
    if(is(vPart,3.))col=sunlit(mix(uP[3],uP[4],step(.5,vR.y)),N,V)*1.2+mix(uP[3],uP[4],step(.5,vR.y))*(.15+.7*uLife*uPulse.y);if(is(vPart,4.))col=sunlit(vec3(.22,.12,.07),N,V);if(is(vPart,6.))col=mix(uP[3],uP[4],step(.5,vR.z))*.8;if(is(vPart,7.))col=vec3(.9);col+=hitLight(0.,vS,1.)*.25;` });
  // Ships: some overtake, some come the other way, each with a trail of light.
  const fleet = []; for (let i = 0; i < 12; i++) { const side = i % 2 ? 1 : -1, back = i % 3 === 0 ? 1 : 0, k = .8 + r() * .5; fleet.push({ at: [side * (8.5 + r() * 15), -3 + r() * 15, i * 25, 0], size: [k, k, k, 0], r: [r(), back ? -70 - r() * 40 : 62 + r() * 46, back, r()] }); }
  const swoop = `s=mod(A.z-uCam+uTime*R.y,uLoop)-26.;float wv=uTime*.8+R.x*20.;A.x+=sin(wv)*2.4;A.y+=cos(wv*.8)*1.3;A.xy=aside(A.xy,s,11.);q.xy=rot(-.5*cos(wv))*q.xy;n.xy=rot(-.5*cos(wv))*n.xy;yaw=R.z*3.14159;`;
  const SHIP = `vec3 F=gl_FrontFacing?N:-N,t=mix(uP[3],uP[4],step(.5,vR.w));col=sunlit(is(vPart,5.)?mix(t,vec3(.92),step(.3,abs(fract(abs(vU.x)*.8)-.5))):is(vPart,2.)||is(vPart,4.)?vec3(.3):vec3(.85,.87,.92)*panels(vU.xz*2.6),F,V);if(is(vPart,1.))col=vec3(.03,.06,.12)+uP[4]*pow(1.-sat(dot(F,V)),2.)+vec3(1.)*pow(sat(dot(reflect(-V,F),${SUN}*uSky)),20.);if(is(vPart,3.))col=mix(t,vec3(1.),.5)*2.2;`;
  prop(w, { shape: ship(), items: fleet, double: true, vertex: swoop, paint: SHIP });
  prop(w, { shape: kit([-.62, .62].map(x => [sheet((u, v) => [x + (u - .5) * .34 * (1 - v), -.05, 1.9 + v * 15], 1, 6), 0])), items: fleet, glow: true, order: 6, vertex: swoop, paint: `float v=sat((vU.z-1.9)/15.);col=mix(uP[3],uP[4],step(.5,vR.w))*pow(1.-v,2.)*1.3*passing(vS);` });
  // ---- On the rides.
  // The big guitar floats flat across the looping. Every note the player hits plucks the string of its lane, and then the board flies up between the strings and makes the whole guitar rock.
  const big = up.m ? [{ at: [0, guitar.y, guitar.d, 0], size: [K, K, K, 0], r: [up.t, 0, 0, 0] }] : [], ROCK = `float t1=max(uCam/uSpeed-R.x,0.),tip=.07*smoothstep(0.,.4,t1)*exp(-t1*.5)*sin(t1*1.9)+.03*sin(uTime*.5);s+=drift();A.y+=.7*sin(uTime*.45);q.xy=rot(tip)*q.xy;n.xy=rot(tip)*n.xy;`;
  prop(w, { shape: frame(), loop: 0, items: big, double: true, fixed: true, fog: [300, 400], vertex: ROCK, paint: `N=dot(N,V)<0.?-N:N;vec3 c=vPart>6.5?(is(vPart,7.)?vec3(.66,.33,.10):is(vPart,8.)?vec3(.38,.11,.04):vec3(.12,.035,.03))*(.8+.35*noise(vec2(vU.x*.25,vU.z*2.2))):is(vPart,0.)?vec3(.15,.05,.04):is(vPart,2.)?vec3(.50,.33,.18)*(.8+.35*noise(vec2(vU.x*.2,vU.z*3.))):is(vPart,5.)?mix(vec3(.75,.6,.35),uP[3],.3):is(vPart,6.)?vec3(.42,.42,.40):vec3(.13,.14,.18);col=sunlit(c,N,V)*1.25+c*.08;if(is(vPart,3.))col=mix(uP[3],uP[4],sat(.5+vU.x/70.))*(.34+.45*uLife*uPulse.y)*smoothstep(4.,40.,length(vW-uEye));` });
  prop(w, { shape: kit(Array.from({ length: ROWS }, (_, i) => [stalk([25, 1.6, stringAt(i, 25)], [-84, 1.6, stringAt(i, -84)], .16, .12, 4, 72), i])), loop: 0, items: big, double: true, fixed: true, fog: [300, 400], vertex: `float u1=(25.-position.x)/109.,a1=pluck(part);q*=1.;q.y+=B.y*a1*(2.1*sin(3.14159*u1)*sin(uTime*33.+part*1.7)+.7*sin(9.42478*u1)*sin(uTime*57.+part));q.z+=B.y*a1*.9*sin(3.14159*u1)*sin(uTime*29.+part*2.9);R.z=a1;` + ROCK, paint: `vec3 c=uLane[int(vPart+.5)];col=mix(c,vec3(.55),.30)*(.42+1.05*vR.z)*mix(.5,1.,smoothstep(3.,26.,length(vW-uEye)));` });
  // Two ships come up from behind, fly the whole looping in formation with the board, and turn away to both sides at the end.
  const wing = fly.list.filter(m => m.ride === 'loop').flatMap(m => [-1, 1].map(k => ({ at: [0, 0, 0, 0], size: [3, 3, 3, 0], r: [m.from / SPEED, m.to / SPEED, k, k > 0 ? .8 : .2] }))), FORM = `float T=uCam/uSpeed,in_=smoothstep(R.x-1.,R.x+1.4,T),off=max(T-R.y+.9,0.);s=T<R.x-1.||off>2.6?-99.:0.;float wv=uTime*1.3+R.z*1.1,bank=R.z*(-.55*smoothstep(.4,0.,off)+.16*sin(wv)+1.1*smoothstep(0.,.5,off)+.5*(1.-in_));
    vec3 P=vec3(R.z*(15.5+.9*sin(wv)+11.*off*off+16.*(1.-in_)),5.+.8*cos(wv*.8)+5.*off*off,mix(30.,-24.,in_)-16.*off);q.yz=rot(-.22*in_)*q.yz;n.yz=rot(-.22*in_)*n.yz;q.xy=rot(bank)*q.xy;n.xy=rot(bank)*n.xy;A=vec4(0.);yaw=0.;aboard(P,q,n);`;
  prop(w, { shape: ship(), loop: 0, items: wing, double: true, fixed: true, vertex: FORM, paint: SHIP }); prop(w, { shape: kit([-.62, .62].map(x => [sheet((u, v) => [x + (u - .5) * .34 * (1 - v), -.05, 1.9 + v * 15], 1, 6), 0])), loop: 0, items: wing, glow: true, order: 6, fixed: true, vertex: FORM, paint: `float v=sat((vU.z-1.9)/15.);col=mix(uP[3],uP[4],step(.5,vR.w))*pow(1.-v,1.5)*(.8+.3*noise(vec2(vU.x*9.,vU.z*.8-uTime*14.)))*smoothstep(6.,26.,length(vW-uEye));` });

  // Two moons drift towards each other above the top of the hill. They crash right in front of the player, who flies through below the pieces. There's no air, so nothing slows them down.
  const moons = crest.m ? [-1, 1].map(k => ({ at: [0, crash.y, crash.d, 0], size: [10.5 * K, 10.5 * K, 10.5 * K, 0], r: [crash.t, k, r2(), r2()] })) : [], rubble = moons.flatMap(m => Array.from({ length: 46 }, () => { const a = r2() * TAU, y = r2() * 1.5 - .5, q = Math.sqrt(Math.max(0, 1 - y * y)), R = Math.cbrt(r2()); return { at: [m.r[1] * 9.5 * K + Math.cos(a) * q * R * 8 * K, crash.y + y * R * 8 * K, crash.d + Math.sin(a) * q * R * 8 * K, (1.1 + 3.6 * r2() ** 2) * K], size: (() => { const out = 3 + 15 * r2(); return [m.r[1] * out, out < 8 ? 3 + 7 * r2() : -8 + 17 * r2(), -3 + 25 * r2(), r2()]; })(), r: [crash.t, r2(), r2(), r2()] }; }));
  const ROCKY = `N=normalize(cross(dFdx(vW),dFdy(vW)));if(dot(N,V)<0.)N=-N;`;
  prop(w, { shape: new THREE.IcosahedronGeometry(1, 4), loop: 0, items: moons, fixed: true, fog: [200, 300], vertex: `float g=uCam/uSpeed-R.x;if(g>.05)s=-99.;A.x=R.y*(${num(9.9 * K)}+${num(14 * K)}*max(-g,0.));float b=noise3(position*1.9+R.z*40.),cr=0.;for(int i=0;i<5;i++){vec3 c1=normalize(vec3(hash(R.z*9.+float(i)),hash(R.w*7.+float(i)*3.),hash(R.z*5.+float(i)*7.))-.5);cr-=.13*smoothstep(.40,.24,distance(position,c1))-.05*smoothstep(.1,.0,abs(distance(position,c1)-.43));}q*=.88+.20*b+cr;float ro=uTime*.3*R.y;q.xz=rot(ro)*q.xz;`, paint: ROCKY + `float heat=smoothstep(-2.5,0.,uCam/uSpeed-vR.x);col=sunlit(mix(uP[7]*1.3,vec3(.42,.38,.42),.4)*(.75+.5*noise3(vU*6.)),N,V)+mix(uP[3],uP[4],.25)*(.10+.9*heat)*smoothstep(.06,.0,abs(noise3(vU*3.1+vR.z*9.)-.5));` });
  prop(w, { shape: new THREE.IcosahedronGeometry(1, 1), loop: 0, items: rubble, fixed: true, fog: [200, 300], vertex: `float g=uCam/uSpeed-R.x;if(g<0.||g>4.5)s=-99.;q=position*A.w*(.6+.8*noise3(position*2.+R.y*50.));yaw=0.;float sp=g*(1.+2.5*R.z);q.xy=rot(sp)*q.xy;q.yz=rot(sp*.7+R.w*6.)*q.yz;vec3 o=B.xyz*${num(K)}*(g+.35*(1.-exp(-g*6.)));A.xy+=o.xy;s+=o.z;`, paint: ROCKY + `float g=uCam/uSpeed-vR.x;col=sunlit(mix(uP[7]*1.3,vec3(.42,.38,.42),.4)*(.7+.5*noise3(vU*4.+vR.y*9.)),N,V)+mix(vec3(1.,.30,.05),uP[3],.5)*(.25+.9*smoothstep(.45,.7,noise3(vU*2.3+vR.z*9.)))*exp(-g*1.1);` });
  const ash = moons.slice(0, 1).flatMap(m => Array.from({ length: 150 }, () => ({ at: [0, crash.y, crash.d, 0], size: more(), r: [crash.t, r2(), r2(), r2()] })));
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), loop: 0, items: ash, glow: true, order: 5, fixed: true, fog: [200, 300], vertex: `float g=uCam/uSpeed-R.x,a1=B.x*TAU,v1=(5.+22.*B.y)*${num(K)};if(g<0.||g>3.)s=-99.;A.x+=(B.z-.5)*(4.+6.*g)*${num(K)};A.y+=sin(a1)*v1*g;s+=cos(a1)*v1*g;A.y=max(A.y,boardAt(s).y+6.);q=vec3(rot(B.w*6.+g*.4)*position.xy*(2.5+7.*g)*${num(K)},0.);R.y=g;`, paint: `vec2 p=vU.xy*2.;float l=length(p),g=vR.y;col=mix(mix(uP[3],vec3(1.,.5,.2),.5),uP[1]*1.6,smoothstep(0.,1.1,g))*smoothstep(1.,.1,l+.5*(noise(p*3.+vR.zw*9.)-.5))*.30*exp(-g*1.5)*smoothstep(4.,24.,length(vW-uEye));` });

  const comets = [0, 1, 2].map(i => ({ at: [0, 0, 0, 0], size: [1, 1, 1, 0], r: [i / 3 + .1, [-1, 1, -1][i], .6 + i * .25, i] }));
  prop(w, { shape: kit([[ball(2.2, 0, 0, 0, 12), 0], [spin(tube(1.9, .2, 70, 0, 35, 0, 14), 'z', -Math.PI / 2), 1]]), loop: 0, glow: true, order: 2, fog: [500, 600], items: comets, vertex: `float go=fract(uTime/11.+R.x);s=235.-R.w*20.;A.x=R.y*mix(-190.,190.,go);A.y=mix(104.,34.,go)*R.z+14.*sin(R.w*3.);q.x*=-R.y;n.x*=-R.y;q.xy=rot(R.y*.19)*q.xy;q*=smoothstep(0.,.1,go)*smoothstep(1.,.9,go);`, paint: `float v=sat(abs(vU.x)/70.),f=abs(dot(N,V));vec3 c=mix(uP[4],vec3(1.),.45);col=is(vPart,0.)?c*(.4+1.6*pow(f,2.)):c*pow(1.-v,2.4)*f*(.5+.3*noise(vec2(vU.x*.3+uTime*8.,vU.y)));` });
  // Meteors that shoot past the board and burst against a rock.
  const hits = slams(fly, 9.5, 2.3).map(i => ({ ...i, at: [i.at[0], -2.5, i.at[2], 0] })), chips = hits.flatMap(a => Array.from({ length: 34 }, () => ({ ...a, size: [r(), r(), r(), r()] })));
  prop(w, { shape: new THREE.IcosahedronGeometry(1, 3), loop: 0, items: hits, vertex: `float T=uCam/uSpeed-R.x,b=noise3(position*1.8+R.z*40.);q*=.6+.75*b;if(T<-.9||T>.06)s=-99.;A.xy+=vec2(R.y*58.,40.)*-min(T,0.);s+=min(T,0.)*-30.;q.yz=rot(uTime*5.)*q.yz;`, paint: `N=normalize(cross(dFdx(vW),dFdy(vW)));if(dot(N,V)<0.)N=-N;col=sunlit(vec3(.30,.22,.20),N,V)+mix(vec3(1.,.35,.06),vec3(1.,.8,.35),noise3(vU*4.))*(.5+1.2*smoothstep(.45,.7,noise3(vU*3.)));` });
  prop(w, { shape: spin(tube(.95, .05, 15, 0, 7.5, 0, 14), 'z', 0), loop: 0, glow: true, order: 6, items: hits, vertex: `float T=uCam/uSpeed-R.x;if(T<-.9||T>.06)s=-99.;A.xy+=vec2(R.y*58.,40.)*-min(T,0.);s+=min(T,0.)*-30.;q.xy=rot(R.y*.97)*q.xy;`, paint: `float v=sat(vU.y/15.);col=mix(vec3(1.,.75,.35),vec3(1.,.22,.04),v)*pow(1.-v,1.6)*(.7+.5*noise(vec2(vU.x*4.,vU.y*1.4+uTime*16.)))*1.5;` });
  prop(w, { shape: new THREE.TetrahedronGeometry(1), loop: 0, items: chips, vertex: `float T=uCam/uSpeed-R.x,z=B.x*2.-1.,a1=B.y*TAU,k=(1.-exp(-max(T,0.)*1.9))*(6.+15.*B.z),fl=sqrt(1.-z*z);vec3 o=vec3(cos(a1)*fl,sin(a1)*fl,z)*k;q=position*(.16+.55*B.w*B.w)*2.;q.xy=rot(T*(3.+6.*B.x))*q.xy;q.yz=rot(T*(2.+5.*B.y))*q.yz;A.xy+=o.xy;s+=o.z;R.w=T;if(T<0.||T>2.8)s=-99.;`, paint: `N=normalize(cross(dFdx(vW),dFdy(vW)));if(dot(N,V)<0.)N=-N;col=sunlit(vec3(.34,.25,.22),N,V)+mix(vec3(1.,.28,.05),vec3(1.,.75,.3),exp(-vR.w*3.))*2.2*exp(-vR.w*2.1);` });
  // Once in every visit a rocket takes off beside the player.
  const LIFT = 7, climb = `float T=uStay-${LIFT.toFixed(1)};`, where = `vec3 path(float t){return vec3(-15.5-t*.9,-34.+t*7.+t*t*2.3,58.-t*3.);}`;
  w.glsl += where; const pathIn = code => `float tx=T;vec3 P=vec3(-15.5-tx*.9,-34.+tx*7.+tx*tx*2.3,58.-tx*3.);` + code;
  prop(w, { shape: rocket(), loop: 0, double: true, items: [{ at: [0, 0, 0, .5], size: [1, 1, 1, 0], r: [0, 0, 0, 0] }], vertex: climb + pathIn(`s=T<0.||T>7.5?-99.:P.z;A.x=P.x;A.y=P.y;q.xz=rot(uTime*.3)*q.xz;n.xz=rot(uTime*.3)*n.xz;q.xy=rot(.06)*q.xy;q.x+=sin(uTime*47.)*.03;`), paint: `
    vec3 F=gl_FrontFacing?N:-N,c=vec3(.93,.93,.97)*panels(vec2(atan(vU.z,vU.x)*2.6,vU.y*.5));if(is(vPart,0.)){float y=vU.y;c=mix(c,uP[3],step(8.6,y)+step(abs(y+1.4),.5)+step(abs(y+2.5),.16));c=mix(c,vec3(.05),step(abs(y+7.),1.)*step(.5,fract(atan(vU.z,vU.x)*.955+step(-7.,y)*.5)));}
    if(is(vPart,2.))c=mix(c,uP[4],step(1.6,vU.y));if(is(vPart,5.))c=uP[3];if(is(vPart,4.))c=vec3(.25);col=sunlit(c,F,V);if(is(vPart,1.))col=vec3(1.,.85,.5)*.9;col+=vec3(1.,.55,.2)*smoothstep(-4.,-11.,vU.y)*.55;` });
  prop(w, { shape: kit([[turned([[1.2, -10.4], [1.9, -13], [1.5, -20], [0, -34]], 14), 0], [turned([[.7, -10.4], [1.1, -12.5], [.8, -17], [0, -25]], 10).translate(2.9, 0, 0), 1], [turned([[.7, -10.4], [1.1, -12.5], [.8, -17], [0, -25]], 10).translate(-2.9, 0, 0), 1]]), loop: 0, glow: true, order: 5, items: [{ at: [0, 0, 0, .5], size: [1, 1, 1, 0], r: [0, 0, 0, 0] }], vertex: climb + pathIn(`s=T<0.||T>7.5?-99.:P.z;A.x=P.x;A.y=P.y;q.xz=rot(uTime*.3)*q.xz;q.xy=rot(.06)*q.xy;`), paint: `float h=sat((-vU.y-10.)/24.),f=abs(dot(N,V));col=mix(vec3(1.,.95,.8),mix(vec3(1.,.5,.1),uP[4],.3),sat(h*2.2))*pow(1.-h,1.6)*(.5+1.1*f)*(.75+.5*noise(vec2(vU.y*.9+uTime*30.,vU.x*2.)));` });
  const smoke = []; for (let i = 0; i < 130; i++) smoke.push({ at: [(r() - .5) * 2.2, (r() - .5) * 2.2, 0, 0], size: [1, 1, 1, 0], r: [i / 130 * 7.4, r(), r(), r()] });
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), loop: 0, glow: true, order: 4, items: smoke, fog: [110, 200], vertex: climb + `float born=R.x,age=T-born,tx=born;vec3 P=vec3(-15.5-tx*.9,-34.+tx*7.+tx*tx*2.3,58.-tx*3.);float k=3.4+age*6.5;s=age<0.||age>2.6?-99.:P.z-age*42.;A.x+=P.x+(R.y-.5)*age*5.;A.y+=P.y-11.+(R.z-.5)*age*5.;q=vec3(rot(R.w*6.+age*.6)*position.xy*k,0.);A.w=age;yaw=0.;vU=vec3(position.xy*2.,age);`, paint: `float l=length(vU.xy),a2=vU.z/2.6;col=mix(vec3(1.,.55,.22),mix(uP[1],vec3(.8,.75,.8),.5)*.8,smoothstep(.0,.35,a2))*smoothstep(1.,.1,l+.35*noise(vU.xy*3.+vR.xy*9.))*(1.-a2)*.62*smoothstep(4.,18.,vS);` });
  const dust = [];
  for (let i = 0; i < 320; i++) { const a = r() * 6.283, R = 6.5 + r() * 46; dust.push({ at: [Math.cos(a) * R, Math.sin(a) * R + 2, r() * 300, 0], size: [.035 + r() * .05, .035 + r() * .05, 2 + r() * 7, 0], r: [r(), r(), r(), r()] }); }
  prop(w, { shape: slab, items: dust, glow: true, order: 6, vertex: `s=mod(A.z-uCam*(1.3+R.x)-uTime*14.,uLoop)-26.;q.z*=1.+2.2*uLife+1.8*exp(-uPulse.w*1.4);`,
    paint: `col=mix(vec3(.8,.85,1.),mix(uP[3],uP[4],vR.y),.25+.6*uLife)*(.5+.5*uLife)*sat(vU.z+.6);` });
  sky(w, `
    vec3 p=d*2.1;float n=0.,am=.5;for(int i=0;i<5;i++){n+=am*noise3(p+uTime*.008);p=p*2.07+vec3(3.1,1.7,.4);am*=.5;}
    float m=noise3(d*3.3+n*2.4);col=uP[0];col+=uP[1]*pow(n*1.3,4.)*1.5;col+=mix(uP[4],uP[3],m*m)*pow(sat(n*m*2.1-.42),2.)*1.9*(.5+.6*uLife);
    for(int i=0;i<2;i++){vec3 g=d*(70.+80.*float(i));vec3 c=floor(g),f=fract(g)-.5;float h=hash3(c);if(h>.93){float tw=.6+.4*sin(uTime*(2.+h*4.)+h*90.);col+=mix(vec3(1.),mix(uP[3],uP[4],hash(h*71.)),.35)*smoothstep(.16,.0,length(f-.3*(vec3(hash(h),hash(h*3.),hash(h*7.))-.5)))*tw*(1.3-.4*float(i));}}
    {vec3 G=normalize(vec3(-.62,.46,-1.)),gx=normalize(cross(G,vec3(.3,1.,.1))),gy=cross(G,gx);vec2 g=vec2(dot(d,gx),dot(d,gy)*2.3)/max(.05,dot(d,G));float gr=length(g);if(dot(d,G)>.5&&gr<.42){float arm=.5+.5*cos(2.*atan(g.y,g.x)-log(gr+.012)*5.2+uTime*.05);col+=(mix(uP[4],vec3(1.),.5)*pow(arm,2.2)*exp(-gr*9.)*1.1+mix(uP[3],vec3(1.),.6)*exp(-gr*34.)*1.6)*(.75+.5*noise(g*70.));}}
    vec3 S=${SUN};float su=dot(d,S);col+=uP[3]*(exp((su-1.)*900.)*6.+exp((su-1.)*60.)*.9+exp((su-1.)*9.)*.22);
    vec3 C=normalize(vec3(.40,.27,-1.));float R=.27,b=dot(d,C),q=b*b-1.+R*R;vec3 U=normalize(vec3(.28,1.,.22));
    float tr=dot(C,U)/dot(d,U);vec3 rp=d*tr-C;float rr=length(rp)/R;bool ring=tr>0.&&rr>1.32&&rr<2.2;
    float bands=.55+.45*sin(rr*46.)*sin(rr*17.+1.),ra=ring?smoothstep(1.32,1.4,rr)*smoothstep(2.2,2.0,rr)*(.35+.55*bands):0.;
    vec3 rc=mix(uP[6],uP[5],bands*.8+.1*sin(rr*160.))*.62;bool back=tr>b;
    float shade=ring?smoothstep(.95,1.06,length(rp-S*dot(rp,S))/R+step(0.,dot(rp,S))*2.):1.;
    if(back)col=mix(col,rc*(.12+.88*shade),ra);
    if(q>0.){float t=b-sqrt(q);vec3 n3=(d*t-C)/R;float la=dot(n3,U),wv=noise3(n3*4.+vec3(0.,la*6.,0.)),L=sat(dot(n3,S)*1.15+.08);
     vec3 pc=mix(uP[6],uP[5],smoothstep(.25,.75,.5+.5*sin(la*17.+wv*3.6)));pc=mix(pc,uP[3],smoothstep(.62,.8,wv)*.35);
     float fr=pow(1.-sat(dot(n3,-d)),3.);col=pc*(.015+1.15*L)+mix(uP[5],uP[4],.4)*fr*(.25+1.3*L);}
    else col+=mix(uP[5],uP[4],.4)*exp(-(sqrt(max(0.,1.-b*b))-R)*26.)*.35*sat(dot(normalize(d-C*b),S)+.35)*step(0.,b);
    if(!back)col=mix(col,rc*(.12+.88*shade),ra);
    {vec3 M=normalize(vec3(-.22,.52,-1.));float mr=.055,mb=dot(d,M),mq=mb*mb-1.+mr*mr;if(mq>0.&&mb>0.){vec3 mn=(d*(mb-sqrt(mq))-M)/mr;float crt=noise3(mn*3.4)*.6+noise3(mn*8.)*.4;col=vec3(.82,.80,.86)*(.55+.6*crt)*(.03+1.15*sat(dot(mn,S)+.05))+uP[4]*pow(1.-sat(dot(mn,-d)),4.)*.15;}}`, { dome: false } );
  w.passes = [...gates, ...(up.m ? [up.t] : []).map(t => t * SPEED), ...(crest.m ? [crash.t * SPEED] : [])]; return w;
}
