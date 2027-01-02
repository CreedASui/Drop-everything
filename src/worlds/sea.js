// Deep sea. A drowned city, a shipwreck, coral gardens, a river of fish around the road, and a whale.
// The rides: a manta flies the corkscrew together with the board. On the second visit both loopings break through the surface into the evening
// sun: sailing boats rock on the waves, flying fish jump, a whale leaps right beside the board, and then it dives back in among the bubbles.
import * as THREE from 'three';
import { world, prop, strip, sky, rand, join, SPEED } from '../shaders.js';
import { kit, box, tube, ball, hoop, taper, spin, sheet, stalk, finger, pearl, bead, turned, loft } from '../kit.js';
import { moves, clear, slams, spots, FALL } from '../rides.js';

const TAU = Math.PI * 2, PALETTES = [
  // surface, middle, deep, glow A, glow B, coral, sand, whale
  ['#58f0dc', '#0a62a6', '#04143f', '#ff5fb8', '#5ffbe8', '#ff6b5a', '#2f8fa8', '#0c2b5e'],
  ['#ffc46b', '#c03a63', '#2a0b45', '#3dffb0', '#ffe26a', '#ff8a3d', '#b5527a', '#3a1250'],
];

const CAUSTIC = /* glsl */`float caustic(vec2 p,float t){float v=0.;for(int i=0;i<3;i++){p=rot(.9)*p*1.18+vec2(t*.5,-t*.37);p+=sin(p.yx*1.7+t*vec2(.8,-.6))*.55;v+=1.-abs(sin(p.x)*cos(p.y));}v/=3.;return pow(v,7.)*2.6;}`;

// Light under water: bright from the surface, tinted by depth, with moving ripples on everything that faces up.
const WET = /* glsl */`vec3 wet(vec3 base,vec3 N,vec3 at){N=uSky*N;float up=.5+.5*N.y;return base*(mix(uP[2],uP[1],up)*1.5+uP[0]*up*up*.55+.03)+base*uP[0]*caustic(at.xz*.28+at.y*.1,uTime*.55)*sat(N.y)*.9;}`;      // uSky turns a direction to how the world lies, for when the player hangs upside down

// Coral that branches like a small tree. Part numbers go down towards the tips.
function branches(r, depth, spread) {
  const parts = [];
  const grow = (from, to, long, thick, left) => {
    const end = from.map((v, i) => v + to[i] * long); if (!left) { parts.push([finger(from, end, thick), 0]); return; } parts.push([stalk(from, end, thick, thick * .76, left > 1 ? 6 : 4), left]);
    for (let i = 0; i < (left > 1 ? 3 : 2); i++) grow(end, new THREE.Vector3(to[0] + (r() - .5) * spread, to[1] * .8 + .25 + r() * .3, to[2] + (r() - .5) * spread).normalize().toArray(), long * (.62 + r() * .2), thick * .7, left - 1);
  };
  for (let i = 0; i < 3; i++) grow([(r() - .5) * .3, -.1, (r() - .5) * .3], new THREE.Vector3((r() - .5) * 1.1, 1, (r() - .5) * 1.1).normalize().toArray(), .8 + r() * .3, .13, depth); return kit(parts);
}
function sponges(r) { const parts = []; for (let i = 0; i < 6; i++) { const a = i * 1.05 + r() * .5, R = i ? .55 + r() * .3 : 0, h = 1 + r() * 1.5, w = .2 + r() * .12, x = Math.cos(a) * R, z = Math.sin(a) * R; parts.push([turned([[w * .7, 0], [w * .95, h * .5], [w * .9, h * .9], [w * 1.12, h], [w * .84, h]], 9).translate(x, 0, z), 0], [turned([[w * 1.12, h], [w * 1.0, h + .07], [w * .8, h]], 9).translate(x, 0, z), 1], [turned([[w * .84, h], [0, h - .12]], 9).translate(x, 0, z), 2]); } return kit(parts); }
function anemone(r) { const parts = [[turned([[.5, 0], [.42, .3], [.46, .52], [0, .56]], 10), 0]]; for (let i = 0; i < 20; i++) { const a = i * 2.4, R = .08 + .36 * Math.sqrt(i / 20), lean = R * 1.6, c = Math.cos(a), d = Math.sin(a), tip = R + Math.sin(lean) * 1.2, end = [c * tip, .45 + Math.cos(lean) * 1.2, d * tip]; parts.push([stalk([c * R, .45, d * R], end, .06, .035, 4, 2), 1], [pearl(.085, ...end), 2]); } return kit(parts); }
// Giant kelp: one long stem with leaves all the way up. Heights run from 0 to 1, widths are in road units.
function kelpShape() { const parts = [[sheet((u, v) => [(u - .5) * .22 * (1 - v * .7), v, 0], 1, 18), 0]]; for (let i = 0; i < 20; i++) { const y = .05 + i / 21 * .93, a = i * 2.4, c = Math.cos(a), d = Math.sin(a), L = 1.9 * Math.sin(Math.PI * (.2 + .72 * y)) + .25; parts.push([sheet((u, v) => [c * v * L, y + v * .03 - v * v * .035 + (u - .5) * .034 * Math.sin(Math.PI * Math.min(1, v * .9 + .07)), d * v * L], 1, 4), 1]); } return kit(parts); }
// A fish with a tail and fins, nose towards -z.
function fishShape() {
  const fat = v => Math.sin(Math.PI * Math.min(1, v ** .72 * .96 + .02)) ** .8 + .06, body = sheet((u, v) => { const a = u * Math.PI * 2; return [Math.sin(a) * .2 * fat(v), Math.cos(a) * .44 * fat(v), v * 2 - 1]; }, 7, 7);
  const flat = pts => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap(([y, z]) => [0, y, z]), 3)); g.setIndex(pts.length > 3 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]); g.computeVertexNormals(); return g; };
  return kit([[body, 0], [flat([[0, .92], [.52, 1.6], [.1, 1.36], [0, 1.3]]), 1], [flat([[0, .92], [-.52, 1.6], [-.1, 1.36], [0, 1.3]]), 1], [flat([[.38, -.25], [.74, .25], [.24, .62]]), 1], [flat([[-.38, 0], [-.68, .42], [-.2, .62]]), 1]]);
}
function manta() {
  const span = v => 4.6 * Math.sin(Math.PI * Math.min(1, v ** .62)) ** 1.2 + .25, top = sheet((u, v) => { const x = (u * 2 - 1) * span(v), k = Math.abs(x) / 4.8; return [x, .5 * (1 - k) ** 2 * Math.sin(Math.PI * Math.min(1, v * 1.05)), 2.3 - v * 4 - k * k * 2.2]; }, 24, 12);
  return kit([[top, 0], [spin(tube(.07, .015, 5.2, 0, 2.6, 0, 5), 'x', -Math.PI / 2).translate(0, .1, -1.6), 1], [taper(.16, .9, .5, .1, .2).rotateX(1.3).translate(-.7, .1, 2.5), 1], [taper(.16, .9, .5, .1, .2).rotateX(1.3).translate(.7, .1, 2.5), 1]]);
}
function turtle() {
  const flip = (x, z, out, back, chord) => sheet((u, v) => { const wide = chord * (1 - v * .72) * (v < .12 ? .7 + v * 2.5 : 1); return [x * (.72 + v * out), -.04 - .1 * (u - .5) ** 2, z - v * v * back + (.5 - u) * wide]; }, 3, 7);
  return kit([[turned([[0, -.24], [.82, -.16], [1.02, 0], [.9, .24], [.6, .46], [0, .58]], 18).scale(1, 1, 1.25), 0], [ball(.34, 0, .06, 1.78, 10).scale(1, .85, 1), 1], [stalk([0, 0, 1], [0, .06, 1.7], .34, .26, 8), 1], [bead(.07, -.24, .14, 1.98), 3], [bead(.07, .24, .14, 1.98), 3], [flip(1, .78, 1.9, 1.5, .78), 2], [flip(-1, .78, 1.9, 1.5, .78), 2], [flip(1, -.85, .85, .75, .55), 2], [flip(-1, -.85, .85, .75, .55), 2]]);
}
function wreck() {
  const beam = v => 5.4 * Math.sin(Math.PI * (v * .93 + .05)) ** .55, deep = v => 6.4 * Math.sin(Math.PI * (v * .9 + .06)) ** .4, rail = v => 1.7 * (2 * v - 1) ** 2 * 1.5;
  const hull = sheet((u, v) => [-Math.cos(Math.PI * u) * beam(v), -(Math.sin(Math.PI * u) ** .7) * deep(v) + rail(v), (v - .5) * 44], 16, 40), deck = sheet((u, v) => [(u * 2 - 1) * beam(v) * .97, rail(v) - .9, (v - .5) * 43], 8, 36), ribs = [];
  for (let i = 2; i < 19; i++) { const v = i / 20, g = hoop(1, .05, 0, 0, 0, 16, 5); g.scale(beam(v) * .96, deep(v) * .97, 1); const p = g.attributes.position; for (let k = 0; k < p.count; k++) if (p.getY(k) > 0) p.setY(k, 0); ribs.push([g.translate(0, rail(v), (v - .5) * 44), 2]); }
  const sail = (from, wide, drop, z) => sheet((u, v) => [from[0] + (u - .5) * wide * .74, from[1] - (u - .5) * wide * .67 - v * drop * (.8 + .2 * Math.sin(u * 11)), z + Math.sin(v * 2.6) * 1.1], 10, 8);
  const mast = [stalk([0, -2, -7], [-15.6, 13.6, -7], .5, .24, 9), stalk([-5.4, 9.2, -7], [-12.6, 1.6 + 1, -7], .17, .14, 6), stalk([-10.5, 13.6, -7], [-16, 7.9, -7], .13, .1, 6)];
  const g = kit([[hull, 0], [deck, 1], ...ribs, ...mast.map(m => [m, 2]), [sail([-9.4, 5.6], 8.4, 4.4, -7), 4], [tube(.42, .3, 7, 0, 2, 6, 8), 2], [spin(box(.5, .5, 9, 0, 0, 0), 'y', .5).translate(1, 3.6, 7), 2], [box(5, 3, 5, 0, .6, 16.6), 1], [box(5.6, .4, 5.8, 0, 2.3, 16.6), 2], [stalk([0, .8, -20], [0, 5.2, -29], .24, .1, 6), 2], ...[-9, -3, 3, 9].flatMap(z => [[hoop(.55, .1, 0, 0, 0, 14, 6).rotateY(Math.PI / 2).translate(-5.05, -1.4, z), 3], [spin(tube(.3, .26, 1.5, 0, 0, 0, 10), 'z', Math.PI / 2).translate(-5.5, -1.4, z), 2]])]);
  return g.rotateZ(-.16).rotateX(.04);
}
// A stone king's head, half sunk in the sand. It is one surface around the head, pushed in and out to make the face.
function king() {
  const near = (v, at, wide) => Math.exp(-(((v - at) / wide) ** 2)), step = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const skin = sheet((u, v) => {
    const a = (u - .5) * Math.PI * 2, f = Math.abs(a), y = v * 2.4 - 1.35, round = y > .5 ? Math.sqrt(Math.max(0, 1 - ((y - .5) / .551) ** 2)) : 1, jaw = 1 - .30 * step(-.1, -.9, y) - .25 * step(-.9, -1.35, y);
    const beard = step(-.44, -.58, y) * step(1.75, 1.35, f), hair = step(1.15, 1.45, f) * step(-1.2, -.9, y);
    let out = .36 * near(a, 0, .05 + .1 * step(.45, -.05, y)) * step(.48, -.02, y) * step(-.15, -.05, y) + .13 * near(y, .40 + .05 * Math.cos(f * 5), .07) * step(1.05, .8, f) - .17 * near(f, .37, .17) * near(y, .24, .105);
    out += .08 * near(y, -.28, .05) * near(a, 0, .26) + .09 * near(y, -.41, .05) * near(a, 0, .2) + .07 * near(f, .6, .2) * near(y, -.02, .16) + .10 * near(y, -.17, .05) * near(f, .24, .2) + beard * (.15 + .055 * Math.cos(f * 21 + Math.sin(y * 9) * 1.3)) + hair * (.12 + .06 * Math.cos(f * 15 + Math.sin(y * 6) * 1.4));
    const R = jaw * round; return [Math.sin(a) * (.78 * R + out * round), y, Math.cos(a) * (.90 * R + out * round)];
  }, 64, 44);
  const spikes = []; for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2, tall = i ? .34 : .52, c = Math.sin(a), d = Math.cos(a); spikes.push([taper(.3, tall, .07, .03, .03).rotateY(a).translate(c * .92, .86 + tall / 2, d * 1.02), 2], [bead(.055, c * .97, .74, d * 1.07), 4]); }
  return kit([[skin, 3], [turned([[.9, .58], [.98, .6], [.98, .88], [.9, .9]], 30).scale(1, 1, 1.11), 2], ...spikes, [ball(.115, -.31, .245, .735, 10).scale(1, .8, 1), 1], [ball(.115, .31, .245, .735, 10).scale(1, .8, 1), 1]]);
}
const column = (r, whole) => { const h = whole ? 13 : 4 + r() * 6, parts = [[box(2.6, .6, 2.6, 0, .3, 0), 1], [tube(.95, .82, h, 0, h / 2 + .6, 0, 16), 0], [hoop(.98, .14, 0, 0, 0, 16, 6).rotateX(Math.PI / 2).translate(0, .75, 0), 1]]; if (whole) parts.push([tube(.85, 1.3, .7, 0, h + .9, 0, 16), 1], [box(2.7, .5, 2.7, 0, h + 1.5, 0), 1]); return kit(parts); };

function whaleShape() {
  const N = 40, M = 20, pos = [], idx = [], L = 46;
  const body = [[0, .5], [.04, 2.1], [.12, 3.9], [.26, 5.2], [.42, 5.1], [.58, 3.9], [.74, 2.2], [.88, 1], [1, .45]];
  const radius = t => { let k = 1; while (k < body.length - 1 && body[k][0] < t) k++; const [a, x] = body[k - 1], [b, y] = body[k], f = (t - a) / (b - a), s = f * f * (3 - 2 * f); return x + (y - x) * s; };
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) {
    const t = i / N, a = j / M * Math.PI * 2, R = radius(t), low = Math.sin(a) < 0;
    pos.push(Math.cos(a) * R * 1.05, Math.sin(a) * R * (low ? .95 : .78) - (low ? .6 * Math.sin(t * 3.1) : 0), L / 2 - t * L);
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j; idx.push(a, a + 1, a + M + 1, a + 1, a + M + 2, a + M + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  // A fin is a thin curved sheet given by its leading and trailing edges.
  const fin = (lead, trail) => {
    const p = [], ix = [], n = lead.length;
    lead.forEach((a, i) => p.push(...a, ...trail[i]));
    for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); f.setIndex(ix); f.computeVertexNormals(); return f;
  };
  const parts = [g];
  for (const s of [-1, 1]) {
    parts.push(fin([[0, 0, -21], [s * 3, .2, -21.6], [s * 6, .5, -23.6], [s * 8.6, .9, -26.6]], [[0, 0, -24.4], [s * 2.6, .2, -25.2], [s * 5.4, .5, -26.4], [s * 8.6, .9, -27.2]]));
    parts.push(fin([[s * 4, -2, 9], [s * 7.5, -4, 7.4], [s * 11, -6.4, 4], [s * 14, -8.4, -.6]], [[s * 4, -2.6, 4.6], [s * 7, -4.6, 3.2], [s * 10.4, -6.9, 1], [s * 14, -8.6, -1.6]]));
  }
  return join(parts);
}

function jellyShape() {
  const dome = new THREE.SphereGeometry(1, 26, 10, 0, Math.PI * 2, 0, Math.PI * .54), parts = [dome];
  for (let k = 0; k < 9; k++) {
    const a = k / 9 * Math.PI * 2, R = .35 + .5 * (k % 2), p = [], ix = [];
    for (let i = 0; i <= 14; i++) for (const s of [-1, 1]) { const y = -i / 14 * (k % 2 ? 3.4 : 2.4) - .02, wide = .05 * (1 - i / 15); p.push(Math.cos(a) * R + s * wide * -Math.sin(a), y, Math.sin(a) * R + s * wide * Math.cos(a)); }
    for (let i = 0; i < 14; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); parts.push(g);
  }
  return join(parts);
}

// A ship's anchor with its chain.
const anchor = () => kit([[taper(.95, 8.6, .95, .62, .62, 0, 5.2, 0), 0], [hoop(1.15, .26, 0, 10.5, 0, 22, 8), 0], [box(6.2, .55, .55, 0, 8.6, 0), 1], [ball(.5, 3.2, 8.6, 0, 9), 1], [ball(.5, -3.2, 8.6, 0, 9), 1], ...[-1, 1].flatMap(s => [[loft([[0, .9, 0], [s * 1.9, .7, 0], [s * 3.5, 1.9, 0], [s * 4.1, 3.9, 0]], t => .62 - .22 * t, { sides: 10, steps: 12, cap: true }), 0], [sheet((u, v) => [s * (3.3 + v * 1.5), 2.6 + v * 2.2 - Math.abs(u - .5) * 1.1, (u - .5) * 2.5 * (1 - v * .9)], 4, 4), 1]]), ...Array.from({ length: 24 }, (_, i) => [hoop(.52, .17, 0, 0, 0, 12, 6).scale(.72, 1, 1).rotateY(i % 2 * Math.PI / 2).translate(0, 12 + i * .86, 0), 2])]);

// The road lies straight under a looping. If it turned there, the way out of the looping would swing right in front of the player.
const straight = (ride, f) => { const long = 30, S = x => x <= 0 ? 0 : x >= 1 ? x - .5 : x ** 3 - x ** 4 / 2, all = ride.list.filter(m => m.ride === 'loop' || m.ride === 'spring'); return d => f(all.reduce((x, m) => x - long * (S((d - m.from) / long + 1) - S((d - m.to) / long)), d)); };
// A sailing boat with somebody at the rudder, the bow towards +z.
const sailboat = () => kit([[sheet((u, v) => { const k = Math.sin(Math.PI * Math.min(1, v * .93 + .05)) ** .6, a = (u - .5) * Math.PI; return [Math.sin(a) * 1.25 * k, .75 - .95 * Math.cos(a) * k + .55 * (2 * v - 1) ** 2, (v - .5) * 7]; }, 8, 12), 0], [box(1.9, .1, 5, 0, .62, -.2), 1], [stalk([0, .5, .5], [0, 9.6, .3], .11, .06, 6), 1], [stalk([0, 1.5, .5], [0, 1.45, -3.1], .07, .06, 5), 1],
  [sheet((u, v) => { const z = (1 - v) * 3.5 * u; return [.55 * Math.sin(Math.PI * u) * (1 - v) + .1, 1.6 + v * 7.7, .35 - z]; }, 6, 8), 2], [sheet((u, v) => { const z = (1 - v) * 2.5 * u; return [.45 * Math.sin(Math.PI * u) * (1 - v), 1.2 + v * 6.9, .6 + z]; }, 5, 7), 3], [turned([[.3, .6], [.36, 1.1], [.3, 1.5], [.1, 1.65]], 8).translate(.2, 0, -2.3), 4], [ball(.25, .2, 1.9, -2.3, 8), 5], ...[-1, 1].map(m => [stalk([.2 + m * .3, 1.45, -2.3], [.2 + m * .62, 2.35, -2.3], .09, .07, 4), 4])]);
// A small silver fish, nose towards -z: two thin leaves and a tail.
const sardine = () => kit([[sheet((u, v) => [0, (u - .5) * .52 * Math.sin(Math.PI * Math.min(1, v * .9 + .07)), v * 1.9 - 1], 2, 4), 0], [sheet((u, v) => [(u - .5) * .26 * Math.sin(Math.PI * Math.min(1, v * .9 + .07)), 0, v * 1.9 - 1], 2, 4), 0], [sheet((u, v) => [0, (u - .5) * (.12 + .5 * v), .85 + v * .42], 1, 1), 1]]);

export function sea(song) {
  // The board rolls through the shoals, and an anchor comes down beside it.
  const fly = moves(song, 'sea', [{ bar: 1, beats: 10, up: 12, spin: 1, visit: 0 }, { bar: 5, shake: .9, visit: 0 }, { bar: 0, from: 14, visit: 1 }, { bar: 2, shake: .9, visit: 1 }, { bar: 4, beats: 12, up: 13, spin: -1, visit: 1 }, { bar: 2, beats: 10, up: 12, spin: 1, visit: 2 }], 'wide');
  // The loopings of the spring go through the surface: that high is the water (without a spring it's never reached). Everything up there grows with the speed of the board, `K` says how much.
  const K = SPEED / 28, r2 = rand(815), more = () => [r2(), r2(), r2(), r2()], num = x => x.toFixed(4), spring = fly.list.find(m => m.ride === 'spring'), at = part => { const d = spring.from + part * (spring.to - spring.from), [x, y, z] = fly.meet(d); return { at: [x, y, z], t: d / SPEED, part }; };
  const HIGH = spring ? spring.track.high * .62 : 9999, through = []; if (spring) for (let k = 1, was = at(0); k <= 600; k++) { const now = at(k / 600); if ((was.at[1] - HIGH) * (now.at[1] - HIGH) < 0) through.push({ ...now, up: now.at[1] > HIGH }); was = now; }
  const AIR = `(uVisit>.5?smoothstep(-2.2,2.2,uRide.y-${num(HIGH)}):0.)`;      // 0 under water, 1 in the evening air above it
  const r = rand(90210), w = world({
    palettes: PALETTES, fog: [45, 235], ride: fly, board: 'mix(uP[4],uP[3],.5+.5*sin(d*.05))',
    haze: `float y=d.y,air=${AIR};vec3 c=mix(uP[2],uP[1],smoothstep(-.5,.16,y));c=mix(c,uP[0],smoothstep(.1,.85,y)*.85);if(air>0.){vec3 k=mix(uP[0]*.62+uP[1]*.22+.04,uP[1]*.42+uP[0]*.13+uP[2]*.5,smoothstep(.0,.20,y));k=mix(k,uP[2]*1.9+uP[1]*.07,smoothstep(.12,.70,y));k=mix(k,uP[2]*1.5+uP[1]*.09,smoothstep(.0,-.16,y));c=mix(c,k,air);}return c;`,
    turn: straight(fly, d => .5 * Math.sin(d * .0052) + .16 * Math.sin(d * .017)),
    climb: straight(fly, d => .16 * Math.sin(d * .0083) + .05 * Math.sin(d * .021 + 1)),
    bank: straight(fly, d => .26 * Math.sin(d * .0096 + .6) + .08 * Math.sin(d * .027)),
  });
  // The whale's leap at the top of the second looping. It flies for real: [right, up] of its middle, t seconds after the highest point, and how steeply it points up.
  const top2 = spring ? at(.69) : { at: [0, 0, -9999], t: -999 }, leap = { x: 22 * K, d: top2.at[2] - 48 * K, y: HIGH + 30 * K, v: -8 * K, t: top2.t };
  w.glsl += CAUSTIC + WET;
  w.move += `
  // Turn a flat picture towards the eye, also where the player looks up or hangs upside down.
  vec3 facing(vec2 p,float s){vec3 c,r,u;roadFrame(s,c,r,u);vec3 d=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*p.x+vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])*p.y;return vec3(dot(d,r),dot(d,u),dot(d,cross(r,u)));}
  // The road drifts along under a looping (see tracks.js). Something that should stay at its place in the looping has to drift the same way: how far it is ahead of where the player meets it, at the part 'at' of the ride.
  float even(float x){x=clamp(x,0.,1.);float y=min(x,1.-x),u=min(1.,y/.3),v=(.3*(u*u*u-.5*u*u*u*u)+max(0.,y-.3))/.7;return x>.5?1.-v:v;}
  float drift(float at){return ${spring ? `${num(spring.to - spring.from - spring.track.end[1])}*(even((uCam-${num(spring.from)})/${num(spring.to - spring.from)})-even(at))` : '0.'};}
  // Put something at p on the board itself (to the right, up, and back), so that it goes through the ride together with the player.
  void aboard(vec3 p,inout vec3 q,inout vec3 n){vec3 c,r,u;roadFrame(0.,c,r,u);vec3 b=cross(r,u),d=p+q-c;q=vec3(dot(d,r),dot(d,u),dot(d,b));n=vec3(dot(n,r),dot(n,u),dot(n,b));}
  vec3 breach(float t){return vec3(${num(leap.x)}+${num(leap.v)}*t,${num(leap.y)}-4.9*t*t,atan(-9.8*t,${num(-leap.v)}));}
  `;
  const FLOOR = -7;
  strip(w, { left: -120, right: 120, y: FLOOR, across: 24, paint: `
    float n=noise(vec2(x,d)*.09),c=caustic(vec2(x,d)*.19,uTime*.55),rip=.5+.5*sin(d*1.7+noise(vec2(x,d)*.25)*9.+x*.5);
    col=uP[6]*(.25+.5*n)*(.72+.28*rip);col=mix(col,mix(uP[5],uP[3],.4)*.34,smoothstep(.62,.8,noise(vec2(x,d)*.21+40.))*.4);
    vec2 g=vec2(x,d)*.42,gi=floor(g),gf=fract(g)-.5;float h=hash2(gi),a5=atan(gf.y,gf.x)+h*6.,star=step(length(gf),.20+.13*cos(a5*5.))*step(.86,h);col=mix(col,mix(uP[5],uP[3],step(.5,fract(h*17.)))*.9,star);
    col+=vec3(.8,.85,.8)*step(length(fract(vec2(x,d)*2.3)-.5),.16)*step(.93,hash2(floor(vec2(x,d)*2.3)))*.25;
    col+=uP[0]*c*(.35+.5*uLife)*mix(1.,.35,smoothstep(30.,150.,s))*mix(1.,.26,smoothstep(3.,20.,uRide.y));col+=hitLight(0.,s,1.)*exp(-abs(x)*.07)*.6;` });
  strip(w, { left: -4.7, right: 4.7, y: .0, clear: true, order: 3, paint: `
    float e=abs(x),ln=fwidth(x),c=caustic(vec2(x*.7,d*.35),uTime*.9);
    col=mix(uP[2],uP[1],.35)*.5+uP[4]*c*.22*(.4+uLife);a=.74;
    col+=uP[4]*.5*laneLines(x,ln);
    float lit=step(s,uMeter*150.);col+=mix(uP[4],uP[3],lit)*smoothstep(.2+ln,.05,abs(e-4.5))*(1.+1.8*lit);
    col+=hitLight(x,s,0.);` });
  // The big sights stand at fixed places. `open` keeps rocks and tall plants from hiding them.
  const KINGS = [[-1, 30], [1, 96], [-1, 140], [1, 262], [-1, 238]], open = (x, d, before = 30) => !KINGS.some(([side, at]) => side * x > 8 && d > at - before && d < at + 5) && !(x > 8.5 && d > 158 && d < 226);
  const rocks = [], brains = [];
  for (let i = 0; i < 70; i++) { const side = i % 2 ? 1 : -1, k = 1.6 + r() * 4.6; const x = side * (9.5 + k * .6 + r() ** 1.5 * 44), d = i * 4.28 + r() * 2; if (open(x, d)) rocks.push({ at: [x, FLOOR - .4, d, r() * 6], size: [k, k * (.6 + r() * 1.1), k, 0], r: [r(), r(), r(), r()] }); }
  for (let i = 0; i < 84; i++) { const side = i % 2 ? 1 : -1, k = .9 + r() ** 2 * 2.5; brains.push({ at: [side * (6.6 + k * .8 + r() ** 1.8 * 26), FLOOR - .2, i * 3.57 + r() * 2, r() * 6], size: [k, k * (.7 + r() * .3), k, 0], r: [r(), r(), r(), r()] }); }
  prop(w, { shape: new THREE.IcosahedronGeometry(1, 2), items: rocks, vertex: `float b=noise3(position*2.3+R.x*40.);q*=.66+.62*b;`, paint: `
    N=normalize(cross(dFdx(vW),dFdy(vW)));if(dot(N,V)<0.)N=-N;float up=sat(N.y*.5+.5),pol=smoothstep(.56,.74,noise3(vQ*1.3+vR.y*9.)),dot3=smoothstep(.34,.2,length(fract(vQ*2.6)-.5));vec3 c=mix(uP[5],uP[3],step(.55,vR.z)),st=mix(uP[2]*2.2,uP[6]*.6,.3+.4*noise3(vQ*.9))*(.8+.2*sin(vQ.y*7.+noise3(vQ)*6.));
    col=wet(mix(st,c*.8,pol*(.35+.65*up)),N,vW)*1.25+c*pol*dot3*(.12+.9*uLife*(.4+.6*uPulse.x));col+=hitLight(0.,vS,1.)*.25;` });
  prop(w, { shape: new THREE.SphereGeometry(1, 22, 10, 0, Math.PI * 2, 0, Math.PI * .55), items: brains, vertex: `q*=.90+.16*noise3(position*2.+R.x*40.);`, paint: `
    vec3 c=vR.x<.35?uP[5]:vR.x<.6?uP[3]:vR.x<.85?mix(uP[4],uP[1],.35):mix(uP[3],uP[5],.5);float m=abs(sin(noise3(vU*2.7+vR.y*9.)*26.+noise3(vU*9.)*1.5)),g=smoothstep(.22,.62,m);
    N=normalize(N+(g-.5)*.25*normalize(vU));col=wet(mix(c*.28,c,g),N,vW)*1.3+mix(uP[4],uP[3],step(.5,vR.w))*(1.-g)*(.04+.85*uLife*(.35+.65*uPulse.x))*smoothstep(160.,30.,vS);col+=hitLight(0.,vS,1.)*.3;` });
  // Coral gardens along both sides, thickest near the road.
  const beds = (n, from, wide, low, high, turn = 6.28) => Array.from({ length: n }, (_, i) => { const side = i % 2 ? 1 : -1, k = low + r() ** 1.6 * (high - low); return { at: [side * (from + r() ** 1.7 * wide), FLOOR - .15, i * 300 / n + r() * 2, r() * turn], size: [k, k * (.85 + r() * .4), k, 0], r: [r(), r(), r(), r()] }; });
  const CORAL = `vec3 c=vR.x<.3?uP[5]:vR.x<.55?uP[3]:vR.x<.8?uP[4]:mix(uP[3],uP[5],.5);`, GLOW = `(.10+1.1*uLife*(.4+.6*uPulse.x))`;
  for (let i = 0; i < 3; i++) prop(w, { shape: branches(r, 3, 1.5 + i * .3), items: beds(54, 6.5, 20, 1.1, 3).filter((_, k) => k % 10 < 6), vertex: `q.x+=sin(uTime*.9+R.y*20.+position.y)*.03*B.x*position.y;`, paint: CORAL + `float tip=1.-sat(vPart/3.);col=wet(mix(c*.55,c*1.1,tip),N,vW)*1.25;col+=c*step(vPart,.5)*${GLOW}+hitLight(0.,vS,1.)*.35;` });
  prop(w, { shape: sponges(r), items: beds(70, 6.2, 22, .8, 2.2), paint: CORAL + `col=is(vPart,2.)?uP[2]*.3:wet(c*(.75+.25*sin(vU.y*26.)),N,vW)*1.2+c*(is(vPart,1.)?${GLOW}:0.);col+=hitLight(0.,vS,1.)*.3;` });
  prop(w, { shape: anemone(r), items: beds(80, 5.9, 12, .8, 1.9), vertex: `float wv=max(0.,position.y-.4);q.x+=sin(uTime*1.9+R.x*30.+position.z*3.)*wv*.34*B.x;q.z+=cos(uTime*1.6+R.y*30.+position.x*3.)*wv*.34*B.x;q*=1.+.12*uPulse.x*uLife;`, paint: CORAL + `col=is(vPart,2.)?mix(c,vec3(1.),.45)*(.4+${GLOW}*1.3):wet(is(vPart,1.)?mix(c,uP[0],.3):c*.5,N,vW)*1.2;col+=hitLight(0.,vS,1.)*.4;` });
  prop(w, { shape: sheet((u, v) => { const a = Math.PI * (.12 + .76 * u), R = .25 + 2.2 * v; return [Math.cos(a) * R, Math.sin(a) * R, .12 * Math.sin(u * 9) * v]; }, 16, 6), items: beds(64, 7, 20, .8, 1.9, 1.2), double: true, vertex: `q.z+=sin(uTime*1.1+R.x*20.+position.y)*.14*position.y;`, paint: CORAL + `
    float an=atan(vU.y,vU.x)*16.,R=length(vU.xy),web=min(abs(fract(an+noise(vU.xy*2.)*1.6)-.5),abs(fract(R*4.2+noise(vU.xy*3.)*.8)-.5));if(web>.20&&R<2.3)discard;col=wet(c,abs(N),vW)*1.3+c*smoothstep(1.4,2.4,R)*${GLOW}+hitLight(0.,vS,1.)*.35;` });
  // Shells that light up along the edges of the road.
  const studs = []; for (let i = 0; i < 120; i++) studs.push({ at: [(i % 2 ? 1 : -1) * 4.95, -.02, Math.floor(i / 2) * 5, 0], size: [.3, .2, .42, 0], r: [r(), r(), i % 2, r()] });
  prop(w, { shape: new THREE.SphereGeometry(1, 10, 6), items: studs, paint: `float fan=.6+.4*abs(sin(atan(vU.x,vU.z)*6.));col=mix(uP[4],uP[3],vR.z)*fan*(.35+1.1*uLife+.5*uPulse.y*uLife)*mix(.5,1.,passing(vS));` });

  // The drowned city: broken columns, temple gates over the road, and stone kings.
  const STONE = `float fl=is(vPart,0.)?.82+.18*cos(atan(vU.z,vU.x)*16.):1.,moss=smoothstep(.42,.7,noise3(vW*.35+vR.x*9.));vec3 st=mix(vec3(.62,.66,.62),uP[6],.35)*fl*(.75+.4*noise3(vQ*1.7));st=mix(st,mix(uP[4],uP[1],.6)*.5,moss*sat(.4+N.y));col=wet(st,N,vW)*1.15+hitLight(0.,vS,1.)*.22;`;
  const standing = [], broken = []; for (let i = 0; i < 26; i++) { const side = i % 2 ? 1 : -1, k = .8 + r() * .5; const x = side * (10.5 + r() * 14), d = i * 11.5 + r() * 4; if (open(x, d)) (r() < .5 ? standing : broken).push({ at: [x, FLOOR - .3, d, r() * 6], size: [k, k, k, 0], r: [r(), (r() - .5) * .3, (r() - .5) * .3, r()] }); }
  const lean = `q.xy=rot(R.y)*q.xy;n.xy=rot(R.y)*n.xy;q.yz=rot(R.z)*q.yz;n.yz=rot(R.z)*n.yz;`;
  prop(w, { shape: column(r, true), items: standing, vertex: lean, paint: STONE }); prop(w, { shape: column(r, false), items: broken, vertex: lean, paint: STONE });
  const pillar = x => [[box(3, .7, 3, x, .35, 0), 1], [tube(1.15, .98, 17, x, 9.2, 0, 18), 0], [tube(1, 1.55, .9, x, 18.1, 0, 18), 1], [box(3.2, .6, 3.2, x, 18.8, 0), 1]], roof = sheet((u, v) => [(u * 2 - 1) * 13 * (1 - v), 21.2 + v * 4.6, 1.5], 1, 1);
  const gate = kit([...pillar(-9.6), ...pillar(9.6), [box(25, 1.6, 3, 0, 19.9, 0), 1], [box(26, .5, 3.6, 0, 20.9, 0), 1], [roof, 1], [roof.clone().translate(0, 0, -3), 1], [spin(box(14.2, .6, 3.8), 'z', .34).translate(-6.6, 23.6, 0), 1], [spin(box(14.2, .6, 3.8), 'z', -.34).translate(6.6, 23.6, 0), 1], [hoop(1.5, .28, 0, 22.7, 1.6, 26, 8), 2]]);
  const old = [r(), r()], gates = clear(fly, Array.from({ length: Math.ceil(song.seconds * SPEED / 300) * 2 }, (_, i) => ({ at: [0, FLOOR, 60 + i * 150, 0], size: [1, 1, 1, 0], r: [old[i % 2], i % 2, 0, 0] })), 3); w.passes = gates.map(g => g.at[2]);
  prop(w, { shape: gate, loop: 0, items: gates, double: true, paint: STONE + `if(is(vPart,2.))col=mix(uP[3],uP[4],vR.y)*(.5+1.8*uLife*(.5+.5*uPulse.x));float rune=step(.55,hash(floor(vQ.x*1.1)+3.))*step(abs(vQ.y-19.9),.42)*step(.25,fract(vQ.x*1.1))*step(abs(N.z),2.)*step(.5,abs(N.z));col+=mix(uP[4],uP[3],vR.y)*rune*(.15+1.1*uLife)*passing(vS);` });
  const kings = KINGS.map(([side, d]) => { const k = 5.6 + r() * 1.8; return { at: [side * (13.5 + k * .5 + r() * 3), FLOOR + k * (.62 + r() * .3), d, -side * (.42 + r() * .25)], size: [k, k, k, 0], r: [r(), side * (.06 + r() * .18), -.06 - r() * .12, r()] }; });
  prop(w, { shape: king(), items: kings, double: true, vertex: lean, paint: STONE + `if(is(vPart,1.))col=mix(uP[4],uP[3],step(.5,vR.w))*(.5+2.2*uLife*(.35+.65*uPulse.x))*mix(.5,1.,passing(vS));if(is(vPart,2.))col=wet(mix(vec3(.85,.62,.22),uP[4]*.6,smoothstep(.5,.7,noise3(vU*6.))*.7),N,vW)*1.6+vec3(.9,.8,.5)*pow(sat(dot(reflect(-V,N),vec3(0.,1.,0.))),8.)*.4;if(is(vPart,4.))col=uP[3]*(.5+1.2*uLife);` });
  // The anchor hits the sand, throws up a cloud of it, and leans over.
  const dropped = slams(fly, 12, 1.6).map(i => ({ ...i, at: [i.at[0], FLOOR - 1, i.at[2], .5] })), sand = dropped.flatMap(a => Array.from({ length: 26 }, () => ({ ...a, at: [a.at[0], FLOOR, a.at[2], 0], size: [r(), r(), r(), 0] })));
  prop(w, { shape: anchor(), loop: 0, items: dropped, double: true, vertex: FALL(46, .8) + `float tip=.34*smoothstep(0.,.9,T)*R.y;q.xy=rot(-tip)*q.xy;n.xy=rot(-tip)*n.xy;if(is(part,2.))q.x+=sin(position.y*.35+uTime*2.)*.12*(position.y-11.)*smoothstep(0.,1.,T);`, paint: `
    vec3 F=dot(N,V)<0.?-N:N,c=mix(vec3(.16,.19,.22),vec3(.46,.20,.09),smoothstep(.42,.66,noise3(vU*1.7)))*(.75+.5*noise3(vU*6.));col=wet(c,F,vW)*1.7+vec3(.8,.9,1.)*pow(sat(dot(reflect(-V,F),vec3(0.,1.,0.))),9.)*.35+mix(uP[4],uP[3],step(0.,vR.y))*.22*pow(1.-sat(dot(F,V)),3.)+hitLight(0.,vS,1.)*.3;` });
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), loop: 0, items: sand, clear: true, double: true, order: 5, vertex: `float T=uCam/uSpeed-R.x,k=1.-exp(-max(T,0.)*(1.2+B.z)),a1=B.x*TAU;q=vec3(rot(B.y*6.+T*.5)*position.xy*(1.+k*6.5),0.);A.x+=cos(a1)*k*6.;A.y+=.6+k*(1.5+4.*B.y)-T*.3;s+=sin(a1)*k*6.;R.w=T;if(T<0.||T>2.6)s=-99.;`, paint: `col=mix(uP[6],uP[0],.25)*(.5+.35*vU.y);a=smoothstep(.5,.1,length(vU.xy))*.42*exp(-vR.w*1.25);` });
  // Jars, whole and fallen, left on the sand.
  const jars = []; for (let i = 0; i < 34; i++) { const k = .7 + r() * 1.1, fallen = r() < .6; jars.push({ at: [(i % 2 ? 1 : -1) * (6.2 + r() * 13), FLOOR + (fallen ? k * .42 : -.1), i * 8.8 + r() * 4, r() * 6], size: [k, k, k, 0], r: [r(), fallen ? 1.45 + r() * .3 : (r() - .5) * .3, 0, r()] }); }
  prop(w, { shape: kit([[turned([[.24, 0], [.34, .12], [.58, .7], [.6, 1.05], [.42, 1.45], [.22, 1.65], [.2, 1.95], [.3, 2.05], [.2, 2.02]], 14), 0], [hoop(.3, .05, .36, 1.62, 0, 12, 5), 1], [hoop(.3, .05, -.36, 1.62, 0, 12, 5), 1]]), items: jars, vertex: lean, paint: `
    float y=vU.y,band=step(abs(y-.95),.16)*step(.5,fract(atan(vU.z,vU.x)*2.55+step(.95,y)*.5))+step(abs(y-1.28),.03)+step(abs(y-.62),.03)+step(abs(y-.3),.05);vec3 clay=mix(vec3(.72,.34,.18),uP[5]*.7,vR.w*.5);col=wet(mix(clay,vec3(.10,.07,.09),sat(band)*step(vPart,.5)),N,vW)*1.35+hitLight(0.,vS,1.)*.25;` });
  // A wrecked ship rests on the right every fourteen seconds.
  prop(w, { shape: wreck(), loop: 600, double: true, items: [{ at: [19, FLOOR + 4.4, 190, .2], size: [1.25, 1.25, 1.25, 0], r: [0, 0, 0, 0] }], paint: `
    float hole=noise3(vU*vec3(.34,.42,.30)+5.);if(is(vPart,0.)&&hole>.66)discard;if(is(vPart,1.)&&hole>.60)discard;float plank=step(.07,fract(vU.y*1.5+vU.x*.4))*step(.03,fract(vU.z*.24+floor(vU.y*1.5)*.37)),moss=smoothstep(.45,.75,noise3(vU*.5+20.));
    vec3 wood=mix(vec3(.30,.20,.13),vec3(.42,.30,.20),hash(floor(vU.y*1.5)+floor(vU.z*.24)))*(.55+.45*plank);wood=mix(wood,mix(uP[4],uP[1],.5)*.55,moss*.7);vec3 F=gl_FrontFacing?N:-N;col=wet(wood,F,vW)*(gl_FrontFacing?2.2:.9);if(is(vPart,3.))col=vec3(.9,.65,.25)*.6+uP[4]*(.2+1.4*uLife);if(is(vPart,4.)){if(noise3(vU*vec3(.8,.9,.8)+3.)>.62)discard;col=wet(mix(vec3(.75,.70,.55),uP[4]*.4,smoothstep(.4,.7,noise3(vU*.9))*.6)*(.8+.2*step(.5,fract(vU.y*.7))),F,vW)*1.1;}
    col+=mix(uP[3],uP[4],step(.5,fract(vU.z*.13)))*smoothstep(.60,.66,hole)*step(hole,.66)*(.1+1.3*uLife)*(is(vPart,0.)?1.:0.);col+=hitLight(0.,vS,1.)*.3;` });
  const kelp = [];
  for (let i = 0; i < 104; i++) { const side = i % 2 ? 1 : -1; const x = side * (10.5 + r() ** 1.3 * 34), d = i * 2.88 + r() * 2; if (open(x, d)) kelp.push({ at: [x, FLOOR - .4, d, r() * 6], size: [.75 + r() * .6, 10 + r() * 24, 0, 0], r: [r(), r(), r(), r()] }); }
  prop(w, { shape: kelpShape(), items: kelp, double: true, vertex: `q.z=position.z*B.x;n=normal;float h=position.y,o=length(position.xz);q.y-=o*(.35+.35*sin(uTime*1.7+h*30.+R.y*9.));q.x+=(sin(uTime*1.1+h*4.5+R.x*20.)*1.5+uPulse.x*uLife*1.1*sin(h*9.))*h*(1.+uLife);q.z+=cos(uTime*.9+h*5.+R.y*20.)*1.1*h;`,
    paint: `float h=vU.y,o=length(vU.xz);vec3 c=mix(mix(uP[1],vec3(.24,.42,.10),.55),mix(uP[4],vec3(.75,.85,.25),.45),sat(h*.7+o*.25));col=c*(.16+.62*h+.25*sat(N.y*.5+.5))+uP[0]*caustic(vW.xz*.3,uTime*.55)*.12;col+=mix(uP[4],uP[3],vR.w)*smoothstep(1.1,2.1,o)*(.05+.75*uLife*(.35+.65*uPulse.x))*(.3+h);col+=hitLight(0.,vS,1.)*.35;` });
  // Fish: a river of them around the road, and bigger ones living in the reef. Each has one of four coats.
  const COAT = `float z=vU.z,y=vU.y;vec3 a1=vR.w<.25?vec3(1.,.38,.06):vR.w<.5?uP[4]:vR.w<.75?uP[3]:vec3(1.,.82,.15),b1=vR.w<.25?vec3(1.,.97,.92):vR.w<.5?vec3(.02,.05,.25):vR.w<.75?uP[7]*1.5:vec3(.10,.25,.9);
    float band=vR.w<.25?step(abs(z+.38),.10)+step(abs(z-.12),.11)+step(abs(z-.66),.06):vR.w<.5?smoothstep(.02,.06,y-.16*sin(z*3.+1.)):vR.w<.75?step(.5,fract(z*3.2+y*.4)):step(.30,z);vec3 c=mix(a1,b1,sat(band));
    if(vPart>.5)c=mix(a1,b1,step(.75,fract(length(vU.yz)*5.))*.5)*.9;float ey=length(vU.zy-vec2(-.70,.07));if(vPart<.5&&ey<.10)c=ey<.055?vec3(.01):vec3(1.);
    vec3 F=gl_FrontFacing?N:-N;float sh=pow(sat(dot(reflect(-V,F),normalize(vec3(.2,1.,.3)))),5.);`;
  const school = []; for (let i = 0; i < 520; i++) school.push({ at: [0, 0, r() * 300, 0], size: [.6 + r() * .5, .6 + r() * .5, .6 + r() * .5, 0], r: [r(), r(), r(), r()] });
  prop(w, { shape: fishShape(), items: school, double: true, vertex: `
    s=mod(A.z-uCam*.45-uTime*2.,uLoop)-26.;float an=R.x*TAU+s*.045+uTime*(.5+.5*uLife),lift=smoothstep(.5,5.,boardAt(s).y),rad=9.+R.y*R.y*15.-2.2*uPulse.x*uLife+6.*lift;
    A.x=cos(an)*rad*1.3;A.y=5.+3.*lift+sin(an)*rad*.75;q.x+=sin(uTime*13.+R.z*30.-position.z*1.6)*.16*(position.z+.4);q.xy=rot(-.5*cos(an))*q.xy;q*=smoothstep(10.,34.,s);`,
    paint: COAT + `col=c*(.28+.6*sat(F.y*.5+.5)+.35*uLife)+vec3(1.)*sh*.8+c*uPulse.x*uLife*.5;` });
  const locals = []; for (let g = 0; g < 16; g++) { const side = g % 2 ? 1 : -1, x = side * (7.5 + r() * 9), y = -4.5 + r() * 7, d = g * 18.7 + r() * 6, kind = r(), k = 1 + r() * .9; for (let i = 0; i < 5; i++) locals.push({ at: [x + (r() - .5) * 5, y + (r() - .5) * 3.4, d + (r() - .5) * 7, side * (.7 + r() * 1.6)], size: [k * .9, k * (1 + r() * .25), k, 0], r: [r(), r(), r(), kind] }); }
  prop(w, { shape: fishShape(), items: locals, double: true, vertex: `float t2=uTime*(.5+R.y*.4)+R.x*30.;A.x+=sin(t2)*1.6;A.y+=sin(t2*1.7)*.5;A.z+=cos(t2)*1.6;s=mod(A.z-uCam,uLoop)-26.;yaw+=.6*cos(t2);q.x+=sin(uTime*8.+R.z*30.-position.z*1.7)*.13*(position.z+.5)*B.x;`,
    paint: COAT + `col=wet(c,F,vW)*1.7+vec3(1.)*sh*.5+c*(.10+.5*uLife*uPulse.x);col+=hitLight(0.,vS,1.)*.25;` });
  const jelly = [];
  for (let i = 0; i < 30; i++) { const side = i % 2 ? 1 : -1, k = 1.7 + r() ** 2 * 5; jelly.push({ at: [side * (9 + k + r() * 22), 5 + r() * 22, i * 10 + r() * 5, r() * 6], size: [k, k, k, 0], r: [r(), r(), r(), r()] }); }
  prop(w, { shape: jellyShape(), items: jelly, glow: true, order: 6, vertex: `
    float push=gust(A.x,A.y,s);A.x+=sign(A.x-boardAt(s).x)*6.*push;q.xz*=1.+.30*push;q.y*=1.-.35*push;if(uVisit>.5)A.y=min(A.y,${num(HIGH - 9)});
    float ph=uTime*1.3+R.x*TAU,sq=.5+.5*sin(ph),hang=max(0.,-position.y),puls=mix(sq,uPulse.y,uLife*.7);
    float wide=1.+.2*(puls-.5)*(1.-step(.02,hang))*(1.2-position.y);q.xz*=wide*(hang>.02?1.:1.+.05*sin(atan(position.z,position.x)*12.)*(1.-sat(position.y*3.)));q.y*=1.-.16*(puls-.5);
    q.x+=sin(uTime*1.8+position.y*2.1+R.y*9.)*hang*.22*B.x;q.z+=cos(uTime*1.5+position.y*1.9+R.z*9.)*hang*.2*B.x;A.y+=sin(ph)*1.4;`,
    paint: `float hang=max(0.,-vU.y),fr=pow(1.-abs(dot(N,V)),1.6);vec3 c=mix(uP[3],uP[4],step(.5,vR.w));
    float an=atan(vU.z,vU.x),rib=.5+.5*cos(an*16.);col=hang>.03?c*.34*exp(-hang*.5):c*(.10+fr*1.05+rib*.10*sat(vU.y*2.))+vec3(1.,.9,1.)*pow(fr,5.)*.5;
    col*=.45+1.1*uLife+.6*uPulse.x;col+=hitLight(0.,vS,1.)*(.15+.5*fr);` });
  prop(w, { shape: whaleShape(), loop: 0, double: true, items: [{ at: [0, 0, 0, 0], size: [1, 1, 1, 0], r: [0, 0, 0, 0] }], vertex: `
    float go=fract(uStay/17.+.16),k=sat((2.-position.z)/24.);s=mix(128.,66.,go);A.x=mix(-92.,104.,go);A.y=10.+4.*sin(go*5.-.6);q*=1.25;
    q.y+=sin(uTime*1.5-position.z*.09)*(.5+5.*k*k);q.x+=sin(uTime*.5+position.z*.05)*2.*k;float flap=max(0.,abs(position.x)-4.)*step(position.z,12.)*step(-5.,position.z);q.y+=sin(uTime*1.5+1.)*flap*.32;yaw=1.22+.16*cos(go*6.);q.y+=q.z*.10*cos(go*5.-.6);
    if(uVisit>.5){float t=uCam/uSpeed-${num(leap.t)},z1=position.z;vec3 P=breach(t);s=abs(t)>4.2?-99.:${num(leap.d)}-uCam;A.x=P.x;A.y=P.y;q=position*${num(1.25 * K)};n=normal;q.y+=sin(t*3.-z1*.10)*(.4+4.*k*k);if(abs(position.x)>4.&&z1<12.&&z1>-5.)q.y+=(abs(position.x)-4.)*(.35+.25*sin(t*3.5));float ro=.55+.45*t;q.xy=rot(ro)*q.xy;n.xy=rot(ro)*n.xy;q.yz=rot(-P.z)*q.yz;n.yz=rot(-P.z)*n.yz;yaw=-1.45;}`,
    paint: `float belly=smoothstep(.15,-.5,N.y)*step(-14.,vU.z),gro=.5+.5*sin(vU.x*6.5);float rim=pow(1.-abs(dot(N,V)),2.5);
    col=mix(uP[7]*(.9+1.5*sat(N.y*.5+.5)),mix(uP[6],vec3(1.),.35)*(.35+.35*gro),belly*.75*step(-2.,vU.z));
    col+=uP[0]*rim*1.0+uP[0]*caustic(vW.xz*.16,uTime*.6)*sat(N.y)*.35;
    float dots=smoothstep(.82,.9,noise3(vU*vec3(1.1,1.1,.8)))*(1.-belly);col+=mix(uP[3],uP[4],step(0.,sin(vU.z*.6)))*dots*(.3+2.2*uLife*(.35+.65*uPulse.x));col+=(uP[0]*.34+.03)*pow(sat(.3+.7*dot(uSky*N,normalize(vec3(-.5,.35,-.8)))),1.5)*${AIR};col+=hitLight(0.,vS,1.)*.35;` });
  // Mantas glide by, turtles row along, and a small submarine overtakes the player once in every visit.
  const mantas = []; for (let i = 0; i < 7; i++) { const side = i % 2 ? 1 : -1; mantas.push({ at: [side * (9 + r() * 15), 4 + r() * 9, i * 43, 0], size: [.9 + r() * .7, 1, 1, 0], r: [r(), 6 + r() * 9, side, r()] }); }
  prop(w, { shape: manta(), items: mantas, double: true, vertex: `q=position*B.x;s=mod(A.z-uCam+uTime*R.y,uLoop)-26.;float k=abs(position.x)/4.6,ph=uTime*1.9+R.x*20.;q.y+=sin(ph-k*1.7)*k*k*2.3*B.x;A.y+=sin(ph)*-.5;A.x+=sin(uTime*.35+R.x*9.)*3.;yaw=3.14159+.25*cos(uTime*.35+R.x*9.);q.xy=rot(.3*cos(uTime*.35+R.x*9.))*q.xy;`, paint: `
    vec3 F=gl_FrontFacing?N:-N;float top=step(0.,F.y),sp=smoothstep(.16,.10,length(fract(vU.xz*1.3)-.5))*step(.45,hash2(floor(vU.xz*1.3)));vec3 c=mix(mix(vec3(.85,.9,.95),uP[1],.2),uP[7]*2.6+vec3(.02,.03,.06),top);col=wet(c,F,vW)*1.3+mix(uP[4],uP[3],vR.w)*sp*top*(.25+1.6*uLife*(.4+.6*uPulse.x))+uP[0]*pow(1.-abs(dot(N,V)),3.)*.5;` });
  const turtles = []; for (let i = 0; i < 7; i++) turtles.push({ at: [(i % 2 ? 1 : -1) * (7.5 + r() * 9), 1 + r() * 7, i * 43 + 20, 0], size: [1, 1, 1, 0], r: [r(), 20 + r() * 8, r(), r()] });
  prop(w, { shape: turtle(), items: turtles, double: true, vertex: `s=mod(A.z-uCam+uTime*R.y,uLoop)-26.;yaw=3.14159+.22*sin(uTime*.5+R.x*9.);float st=uTime*2.2+R.x*20.;if(is(part,2.)){float o=max(0.,abs(position.x)-.75);q.y+=(sin(st+(position.z>-.4?0.:1.6))*.42+.1)*o;q.z+=cos(st)*o*.18;}A.y+=sin(st+1.)*.18;q.yz=rot(.10+.06*sin(uTime*.7+R.y*9.))*q.yz;`, paint: `
    vec3 F=gl_FrontFacing?N:-N,c;float sc=0.;if(is(vPart,0.)){vec2 h=vU.xz*vec2(2.3,2.);h.x+=.5*mod(floor(h.y),2.);vec2 hf=abs(fract(h)-.5);sc=smoothstep(.34,.46,max(hf.x,hf.y));float ray=.5+.5*sin(atan(fract(h.y)-.5,fract(h.x)-.5)*9.);c=vU.y<-.02?vec3(.85,.78,.5):mix(mix(vec3(.45,.27,.10),vec3(.72,.50,.20),ray),vec3(.16,.10,.05),sc);}
    else{vec2 g2=vU.xz*5.;g2.x+=.5*mod(floor(g2.y),2.);float pl=smoothstep(.48,.34,length(fract(g2)-.5));c=mix(vec3(.80,.82,.52),mix(vec3(.20,.34,.20),uP[4]*.5,.3),pl);}if(is(vPart,3.))c=vec3(.01);
    col=wet(c,F,vW)*1.75+vec3(1.)*pow(sat(dot(reflect(-V,F),vec3(0.,1.,0.))),10.)*.35*(is(vPart,0.)?1.:0.)+uP[4]*sc*(.9*uLife*uPulse.x);` });
  const sub = kit([[ball(1.5, 0, 0, 0, 20).scale(1, .95, 1.8), 0], [ball(.95, 0, .1, 2.05, 16), 1], [tube(.55, .5, 1, 0, 1.75, -.3, 12), 0], [hoop(1.02, .12, 0, .1, 1.95, 22, 6), 2], [box(3.8, .12, .9, 0, -.2, -2), 2], [box(.12, 2.4, .9, 0, .2, -2.2), 2], [spin(tube(.5, .5, .5, 0, 0, 0, 12), 'x', Math.PI / 2).translate(0, 0, -2.9), 2], ...[0, 1, 2].map(i => [spin(box(.2, 1.5, .08), 'z', i * 2.09).translate(0, 0, -3.2), 2]), [ball(.22, -1.05, -.5, 1.9, 8), 3], [ball(.22, 1.05, -.5, 1.9, 8), 3], ...[-.7, .1, .9].flatMap(z => [[hoop(.3, .07, 0, 0, 0, 12, 5).rotateY(Math.PI / 2).translate(-1.46, .2, z - .4), 2], [hoop(.3, .07, 0, 0, 0, 12, 5).rotateY(Math.PI / 2).translate(1.46, .2, z - .4), 2]])]), dive = `float go=(uStay-7.)/8.;s=go<0.||go>1.?-99.:mix(-34.,300.,go*go*.5+go*.5);A.x=mix(-9.,-15.,go)+sin(uTime*.6)*.8;A.y=3.+4.*go+sin(uTime*.9)*.5;yaw=3.14159+.1;`;
  prop(w, { shape: sub, items: [{ at: [0, 0, 0, 0], size: [1.15, 1.15, 1.15, 0], r: [0, 0, 0, 0] }], loop: 0, vertex: dive, paint: `vec3 c=is(vPart,0.)?mix(vec3(1.,.42,.10),vec3(.95,.92,.85),step(abs(vU.y+.25),.16)):vec3(.35,.4,.45);col=wet(c,N,vW)*.9+c*(.22+.45*sat(N.y*.5+.5))+vec3(1.)*pow(sat(dot(reflect(-V,N),vec3(0.,1.,0.))),12.)*.5;if(is(vPart,1.))col=mix(uP[0],vec3(1.,.9,.6),.6)*(.9+.5*uLife);if(is(vPart,3.))col=vec3(3.,2.8,2.2);` });
  prop(w, { shape: spin(tube(4.5, .3, 26, 0, -13, 0, 18), 'x', -Math.PI / 2 - .12).translate(0, -.5, 2.4), items: [{ at: [0, 0, 0, 0], size: [1.15, 1.15, 1.15, 0], r: [0, 0, 0, 0] }], loop: 0, glow: true, order: 5, vertex: dive, paint: `float c=abs(dot(N,V));col=vec3(1.,.95,.75)*.20*c*c*pow(1.-sat((vU.z-2.)/26.),1.5);` });
  // ---- On the rides.
  // In the corkscrew a manta dances with the board. It comes down from above, rolls along beside the player, glides over to the other side while the board hangs upside down, and leaves again.
  const dances = fly.list.filter(m => m.ride === 'corkscrew').map(m => ({ at: [0, 0, 0, 0], size: [1.9, 1, 1, 0], r: [m.from, m.to, m.hand, .3] }));
  prop(w, { shape: manta(), loop: 0, items: dances, double: true, fixed: true, vertex: `float part_=(uCam-R.x)/(R.y-R.x),join=smoothstep(-.12,.12,part_)*smoothstep(1.08,.90,part_),side=R.z*1.12*(1.-2.*smoothstep(.34,.66,part_));s=part_<-.12||part_>1.08?-99.:0.;vec2 o=vec2(sin(side),cos(side));vec3 P=vec3(o.x*15.,3.+o.y*8.5,-34.)+vec3(o*34.,-20.)*(1.-join);
    float k=abs(position.x)/4.6,ph=uBar*TAU-k*1.7,over=.80+.40*sin(uBar*TAU*.5);q=position*B.x;q.y+=sin(ph)*k*k*2.5*B.x;q.yz=rot(over)*q.yz;n.yz=rot(over)*n.yz;q.xz=-q.xz;n.xz=-n.xz;vec2 Y=-o,X=vec2(Y.y,-Y.x);q.xy=X*q.x+Y*q.y;n.xy=X*n.x+Y*n.y;A=vec4(0.);yaw=0.;aboard(P,q,n);`, paint: `vec3 F=gl_FrontFacing?N:-N;float sp=smoothstep(.17,.10,length(fract(vU.xz*1.3)-.5))*step(.4,hash2(floor(vU.xz*1.3))),edge=smoothstep(.75,1.,abs(vU.x)/4.6);vec3 c=mix(uP[7]*3.+vec3(.03,.05,.09),vec3(.50,.56,.62),.18+.5*edge);col=wet(c,F,vW)*1.5+c*.16+mix(uP[4],uP[3],.3)*sp*(.30+.9*uLife*(.4+.6*uPulse.y))+uP[0]*pow(1.-abs(dot(N,V)),3.)*.45;` });
  // Balls of small silver fish where the spring goes up. They see the board coming, and open up for it.
  const shoals = !spring ? [] : [.115, .56].map(at).flatMap(c => Array.from({ length: 460 }, () => { const y = r2() * 2 - 1, a = r2() * TAU, R = 8.5 * Math.cbrt(.25 + .75 * r2()), q = Math.sqrt(1 - y * y); return { at: [c.at[0], c.at[1] + 5, c.at[2], c.part], size: [Math.cos(a) * q * R, y * R * .8, Math.sin(a) * q * R, .62 + .3 * r2()], r: [c.t, r2(), r2(), r2()] }; }));
  prop(w, { shape: sardine(), loop: 0, items: shoals, double: true, fixed: true, vertex: `float T=uCam/uSpeed-R.x,turn=uTime*(.9+.5*R.y),go=smoothstep(-1.0,-.05,T);s+=drift(A.w);yaw=0.;vec3 o=B.xyz;o.xz=rot(turn)*o.xz;float l=length(o.xy+vec2(0.,1.));o.xy+=normalize(o.xy+vec2(.001,1.))*(sqrt(l*l+150.)-l)*go;q=position*B.w*(1.+.1*sin(uTime*9.+R.z*30.));q.x+=sin(uTime*15.+R.z*40.-position.z*2.)*.14*(position.z+.6);float a1=atan(-B.z,B.x)-turn;q.xz=rot(-turn-atan(B.z,B.x)+go*2.*(R.w-.5))*q.xz;A.xy+=o.xy;s+=o.z;if(uVisit<.5)s=-99.;`, paint: `vec3 F=gl_FrontFacing?N:-N;float sh=pow(sat(dot(reflect(-V,F),normalize(vec3(.3,.9,.3)))),3.),y1=vU.y/.24;col=mix(mix(uP[2]*3.+vec3(.05,.07,.12),vec3(.52,.54,.60),smoothstep(.45,-.25,y1)),vec3(.66,.64,.66),.5*sh)*(.8+.3*sin(vR.y*40.));col=mix(col,vec3(.02),is(vPart,0.)?smoothstep(.085,.06,length(vU.zy-vec2(-.68,.05))):.35);` });

  // The surface. From below it's a bright, trembling ceiling. From above it's the evening sea, with foam where the board or the whale went through.
  const holes = [...through.map(c => [c.at[0], c.at[2], c.t, 1]), ...(spring ? [[leap.x - leap.v * 2.3, leap.d, leap.t - 2.3, 2.2], [leap.x + leap.v * 2, leap.d, leap.t + 1.7, 2.6]] : [])];
  strip(w, { left: -340, right: 340, y: HIGH, across: 6, clear: true, order: 8, paint: `
    if(uVisit<.5)discard;vec3 c0,r0,u0;roadFrame(s,c0,r0,u0);float near=length(vW-uEye);vec2 p=vec2(x,d);float n1=noise(p*.12+uTime*vec2(.20,.35)),n2=noise(p*.37-uTime*vec2(.45,.25)),n3=noise(p*1.25+uTime*vec2(.7,.9)),n4=noise(p.yx*.12+9.),n5=noise(p.yx*.37+uTime*.4),foam=0.;
    ${holes.map(([x, d, t, k]) => `{float g=uCam/uSpeed-${num(t)},l=length(p-vec2(${num(x)},${num(d)}))/${num(k)};if(g>-.3&&g<4.)foam+=smoothstep(3.2,.4,abs(l-3.-g*8.*exp(-g*.2)))*exp(-max(g,0.)*1.1)*.8*(.4+n3)+smoothstep(8.,2.,l+5.*(n3-.5))*smoothstep(-.3,0.,g)*exp(-max(g,0.)*.5);}`).join('')}
    foam=sat(foam)*smoothstep(.30,.62,.5*n3+.5*noise(p*2.9-uTime*.6)+.22*sat(foam));
    if(dot(V,u0)>0.){float far=smoothstep(150.,30.,near);vec3 N=normalize(u0+r0*((n1-.5)*.34+(n2-.5)*.42+(n3-.5)*.34*far)+cross(r0,u0)*((n4-.5)*.34+(n5-.5)*.42));vec3 rd=uSky*reflect(-V,N);rd.y=abs(rd.y)+.015;rd.z=-abs(rd.z);rd=normalize(rd);col=mix(uP[2]*1.7+uP[1]*.05,haze(rd),.07+.75*pow(1.-sat(dot(N,V)),3.))+uP[0]*pow(sat(dot(rd,normalize(vec3(-.42,.12,-1.)))),70.)*1.3;col=mix(col,vec3(.62,.50,.47),sat(foam)*.75);a=.975;col=mix(col,haze(normalize(uSky*-V)),smoothstep(110.,330.,abs(x)));}
    else{col=mix(uP[0],vec3(.9,.7,.6),.35)*(.20+.8*caustic(p*.11,uTime*.6)+.30*n2);a=.36*smoothstep(190.,30.,near)+.3*sat(foam);col=mix(col,vec3(.75,.62,.6),sat(foam)*.5);}` });
  // Drops: where the board breaks through, and off the whale's back. Water is heavy, so they fly in arcs and fall back.
  const drops = [...through.flatMap(c => Array.from({ length: 200 }, () => ({ at: [c.at[0], HIGH, c.at[2], 0], size: more(), r: [c.t, c.up ? 1 : 0, r2(), r2()] }))), ...(spring ? Array.from({ length: 260 }, () => ({ at: [0, 0, leap.d, 0], size: more(), r: [leap.t, 2, r2(), r2()] })) : [])];
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), loop: 0, items: drops, double: true, clear: true, order: 9, fixed: true, fog: [200, 300], vertex: `float T=uCam/uSpeed-R.x,g=T+.32,wide=.14+.62*R.w*R.w*R.w;vec3 o;
    if(R.y<1.5){float a1=B.x*TAU,out1=5.5+1.5*B.z;vec3 v=vec3(cos(a1)*(2.+9.*B.z),mix(9.,17.,R.y)+15.*B.y,sin(a1)*(2.+9.*B.z));g-=.12*R.z;o=vec3(cos(a1)*out1,0.,sin(a1)*out1)+v*max(g,0.)-vec3(0.,6.5*g*g,0.);if(g<0.||o.y<-.5)s=-99.;}
    else{float born=mix(-2.4,1.4,R.z);g=T-born;vec3 P=breach(born);float along_=(B.x-.5)*${num(50 * K)};o=vec3(P.x-cos(P.z)*along_+(B.y-.5)*6.,P.y+sin(P.z)*along_-2.,(B.z-.5)*9.)+thrown(vec3(${num(leap.v * .6)},3.*B.w,0.),g);wide*=1.7;if(g<0.||o.y<${num(HIGH)}||P.y+sin(P.z)*along_<${num(HIGH)})s=-99.;}
    if(uVisit<.5)s=-99.;A.xy+=o.xy;s+=o.z;q=facing(position.xy*wide*(1.+.3*g)*vec2(.75,1.5),s);R=vec4(smoothstep(0.,.1,g),B.w,0.,0.);yaw=0.;`, paint: `vec2 p=vU.xy*2.;float l=length(p);col=mix(uP[0]*.5+uP[1]*.25,vec3(.72,.58,.54),.35+.4*vR.y)*(.75+.35*p.y);a=smoothstep(1.,.5,l)*.72*vR.x*smoothstep(3.,12.,length(vW-uEye));` });
  // The air that the board takes down with it: bubbles all around on the way back into the deep. They wobble and rise.
  const air = !spring ? [] : through.filter(c => !c.up).flatMap(c => Array.from({ length: 240 }, () => { const p = at(c.part + .002 + r2() ** 1.3 * .09), a = r2() * TAU, R = 6 + 6 * r2(); return { at: [p.at[0] + Math.cos(a) * R, p.at[1], p.at[2] + Math.sin(a) * R, p.part], size: more(), r: [p.t, r2(), r2(), r2()] }; }));
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), loop: 0, items: air, double: true, clear: true, order: 7, fixed: true, vertex: `float T=uCam/uSpeed-R.x,g=max(T+1.1,0.);A.y+=g*(2.5+4.*R.y)-3.;A.x+=sin(g*3.+R.z*30.)*.5;s+=drift(A.w);yaw=0.;q=facing(position.xy*(.35+1.5*B.x*B.x),s)*smoothstep(0.,.5,g)*step(A.y,${num(HIGH)});if(uVisit<.5)s=-99.;`, paint: `float l=length(vU.xy)*2.,shine=smoothstep(.34,.12,length(vU.xy-vec2(-.15,.17))*2.);col=mix(uP[0]*.55+uP[1]*.15+.06,vec3(.74,.68,.62),.35+.65*shine);a=(smoothstep(1.,.92,l)*smoothstep(.55,.95,l)*.70+.12*step(l,1.)+.6*shine)*smoothstep(6.,26.,length(vW-uEye));` });
  // Up there: three sailing boats that rock on the wave the board made, and flying fish.
  const top1 = spring ? at(.30) : null, burst = through[0], boats = !top1 ? [] : [[-23, -27, 1.1], [27, -44, -1.9], [13, -84, 1.4]].map(([x, d, turn]) => ({ at: [x * K, HIGH - .5, top1.at[2] + d * K, turn], size: [1.9 * K, 1.9 * K, 1.9 * K, 0], r: [burst.t, Math.hypot(x, d) * K, r2(), r2()] }));
  prop(w, { shape: sailboat(), loop: 0, items: boats, double: true, fog: [200, 330], vertex: `float T=uCam/uSpeed-R.x-R.y/55.,g=max(T,0.),sway=.06*sin(uTime*1.1+R.z*9.)+.62*smoothstep(0.,.5,g)*exp(-g*.28)*sin(g*2.1)*${num(40 * K)}/max(R.y,20.);q.xy=rot(sway)*q.xy;n.xy=rot(sway)*n.xy;q.yz=rot(sway*.45)*q.yz;A.y+=.35*sin(uTime*.9+R.w*9.)+2.4*smoothstep(0.,.4,g)*exp(-g*.5)*sin(g*2.1+.6);if(uVisit<.5||uRide.y<${num(HIGH - 1)})s=-99.;`, paint: `N=dot(N,V)<0.?-N:N;vec3 M=uSky*N,c=is(vPart,0.)?mix(vec3(.50,.45,.42),uP[1]*.7,step(.95,vU.y)):is(vPart,1.)?vec3(.30,.18,.11):is(vPart,2.)?mix(vec3(.60,.52,.46),uP[1]*.45+vec3(.10,.07,.07),step(.5,fract(vU.y*.32))):is(vPart,3.)?vec3(.60,.52,.46):is(vPart,4.)?uP[4]*.5:vec3(.62,.40,.28);col=c*(uP[0]*(.18+.75*sat(.35+.65*dot(M,normalize(vec3(-.42,.35,-.8)))))+uP[2]*1.2+.20+.14*M.y);` });
  const flying = !burst ? [] : [through[0], through[2] || through[0]].flatMap((c, n) => Array.from({ length: 46 }, () => ({ at: [(r2() - .5) * 90 * K, HIGH - 1, c.at[2] + (4 - 66 * r2()) * K, 0], size: [2, 2, 2, 0], r: [c.t + r2() * 1.1, r2(), r2(), r2()] })));
  prop(w, { shape: sardine(), loop: 0, items: flying, double: true, fixed: true, vertex: `float g=uCam/uSpeed-R.x;vec3 v=vec3((R.y<.5?-1.:1.)*(7.+8.*R.z),9.+7.*R.w,0.);vec3 o=thrown(v,g);if(g<0.||o.y<-.5||uVisit<.5||abs(A.x+o.x)<9.)s=-99.;A.xy+=o.xy;float a1=atan(v.y-9.8*g,abs(v.x));q.x+=sin(g*24.)*.10*(position.z+.6);q.x+=sign(position.x)*abs(position.x)*3.*step(-.4,position.z)*step(position.z,.2);q.yz=rot(a1)*q.yz;yaw=(v.x<0.?1.:-1.)*1.5708;`, paint: `vec3 F=gl_FrontFacing?N:-N;float sh=pow(sat(dot(reflect(-V,F),normalize(vec3(-.4,.6,.4)))),3.);col=mix(uP[2]*3.+uP[1]*.2,vec3(.60,.52,.52),.35+.5*sh)+uP[0]*sh*.4;` });
  if (spring) w.passes.push(...through.map(c => c.t * SPEED), leap.t * SPEED);

  // Shafts of light from the surface, and plankton in the water.
  const shafts = []; for (let i = 0; i < 18; i++) shafts.push({ at: [(r() - .5) * 90, 26, i * 16.6, (r() - .5) * .8], size: [5 + r() * 9, 66, 1, 0], r: [r(), r(), r(), r()] });
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), items: shafts, glow: true, order: 5, fog: [90, 300], vertex: `q.x+=position.y*14.+sin(uTime*.2+R.x*20.)*4.*position.y;`, paint: `if(uVisit>.5&&26.+vQ.y>${num(HIGH)})discard;float b=noise(vec2(vU.x*7.+vR.x*40.,uTime*.25+vR.y*9.))*.7+.3*noise(vec2(vU.x*19.,uTime*.4));col=uP[0]*.20*smoothstep(.3,.9,b)*smoothstep(.5,.15,abs(vU.x))*smoothstep(-.5,.5,vU.y)*(.6+.6*uLife)*smoothstep(8.,40.,vS);` });
  const motes = []; for (let i = 0; i < 420; i++) motes.push({ at: [(r() - .5) * 50, FLOOR + r() * 26, r() * 140, 0], size: [.05 + r() * .07, 0, 0, 0], r: [r(), r(), r(), r()] });
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), items: motes, loop: 140, glow: true, order: 7, fog: [60, 112], vertex: `q=vec3(position.xy*B.x*2.,0.);A.x+=sin(uTime*.7+R.x*40.)*.9;A.y+=sin(uTime*.5+R.y*40.)*.9+uPulse.x*uLife*R.z*.8;`, paint: `col=mix(uP[0],mix(uP[4],uP[3],step(.5,vR.w)),.5)*smoothstep(1.,.0,length(vU.xy)*2.)*(.35+.9*uLife);` });
  const bubbles = [];
  for (let i = 0; i < 260; i++) bubbles.push({ at: [(r() - .5) * 60, 0, r() * 150, 0], size: [.06 + r() ** 3 * .34, 0, 0, 0], r: [r() * 44, 2 + r() * 5, r(), 0] });
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), items: bubbles, loop: 150, glow: true, order: 7, fog: [70, 122], vertex: `q=vec3(position.xy*B.x*2.,0.);A.y=mod(R.x+uTime*R.y*(1.+2.*uPulse.x*uLife),44.)-8.;A.x+=sin(uTime*2.+R.z*30.)*.4;if(uVisit>.5&&A.y>${num(HIGH - .5)})q*=0.;`,
    paint: `float l=length(vU.xy)*2.;col=uP[4]*(smoothstep(1.,.9,l)*smoothstep(.62,.95,l)*.8+smoothstep(.3,.1,length(vU.xy-vec2(-.16,.18))*2.)*.8)*.8;` });
  sky(w, `
    float up=d.y,a=atan(d.x,-d.z+.35),dry=${AIR};
    float ray=pow(noise(vec2(a*7.+uTime*.07,uTime*.06))*.6+noise(vec2(a*19.-uTime*.11,3.))*.5,3.)*smoothstep(-.35,.75,up)*(1.-smoothstep(.55,1.,up)*.3);
    col+=mix(uP[0],vec3(1.),.25)*ray*(.9+.6*uLife)*(1.-dry);
    if(up>.25){vec2 p=d.xz/up;col+=mix(uP[0],vec3(1.),.5)*caustic(p*2.2,uTime*.5)*smoothstep(.25,.8,up)*.9*(1.-dry);}
    if(dry>0.){float m=dot(d,normalize(vec3(-.42,.12,-1.))),az=atan(d.x,-d.z),cl=noise(vec2(az*2.6+uTime*.01,up*24.+2.))*.6+noise(vec2(az*7.,up*58.))*.4;vec3 k=uP[0]*(smoothstep(.9962,.9974,m)*.95+exp((m-1.)*70.)*.42+exp((m-1.)*9.)*.20)*smoothstep(-.01,.01,up);k+=mix(uP[1],uP[0],.45)*.30*smoothstep(.50,.74,cl)*smoothstep(.01,.06,up)*smoothstep(.5,.12,up);col+=k*dry;}` );
  return w;
}
