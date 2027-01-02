// What the three worlds of Ash Circuit share: their light, their lava, and the two riders who race along through the whole song.
//
// All three worlds use the same order of colors:
//   0 shade, 1 the strong light, 2 haze, 3 fire, 4 bright fire, 5 metal, 6 rock, 7 the second light, 8 the first rider, 9 the second rider
// A world sets `#define KEY` to where its strong light comes from, before it adds LIGHT.
import * as THREE from 'three';
import { prop, shared, SPEED } from '../shaders.js';
import { even } from '../tracks.js';
import { kit, box, tube, ball, hoop, taper, sheet, stalk, pearl, bead, turned, loft, ramp } from '../kit.js';
const TAU = Math.PI * 2, both = [-1, 1];
const sat = x => Math.min(1, Math.max(0, x)), mix = (a, b, k) => a + (b - a) * k, ease = (a, b, x) => { x = sat((x - a) / (b - a)); return x * x * (3 - 2 * x); }, hash = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };

export const LIGHT = /* glsl */`
// Light from the sky and from one strong lamp, and the glow of lava from below. The last number says how much lava is near.
vec3 lit(vec3 c,vec3 N,float hot){return c*(uP[0]*(.85+.55*N.y)+uP[1]*(.05+.95*sat(dot(N,KEY)))+uP[7]*.34*sat(dot(N,normalize(vec3(-KEY.x,.25,-.35))))+mix(uP[3],uP[4],.35)*hot*(.20+.80*sat(.40-.60*N.y)));}
// What bare metal reflects: a dark floor with lava in it, a bright line at the horizon, and the lamp.
vec3 metal(vec3 c,vec3 N,vec3 V,float hot){vec3 R=reflect(-V,N);float h=R.y;vec3 e=mix(uP[3]*.30*hot+uP[0]*.25,uP[2]*.8+uP[0],smoothstep(-.5,.05,h));e=mix(e,uP[0]*1.1+uP[7]*.25,smoothstep(.05,.8,h));e+=uP[1]*.9*exp(-abs(h-.06)*9.);return c*(e*1.25+uP[1]*.22*sat(dot(N,KEY)))+mix(c,uP[1],.5)*pow(sat(dot(R,KEY)),22.)*1.1;}
// Flat facets, for bodywork and rocks: the direction a triangle really faces.
vec3 facet(vec3 p,vec3 V){vec3 N=normalize(cross(dFdx(p),dFdy(p)));return dot(N,V)<0.?-N:N;}
float grain(vec3 p){return noise3(p*.5)*.5+noise3(p*1.7)*.3+noise3(p*5.1)*.2;}
// How far it is to the nearest crack between broken plates.
float cell(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=vec2(hash2(i+g+.5),hash2(i+g+57.5))*.84+.08,d=g+o-f;float r=dot(d,d);if(r<a){b=a;a=r;}else b=min(b,r);}return sqrt(b)-sqrt(a);}
// The color of heat, from 0, cold and black, to 1.
vec3 heat(float k){k=max(k,0.);return uP[3]*smoothstep(.0,.55,k)*(.35+.65*k)+uP[4]*smoothstep(.40,1.,k)*k+vec3(1.,.92,.70)*smoothstep(.86,1.25,k)*.55;}
// A flame. p.x runs from -1 to 1 across it and p.y from 0 to 1 along it.
float flame(vec2 p,float seed,float speed){vec2 q=vec2(p.x*1.5+seed*9.,p.y*2.1-uTime*speed+seed*7.);float n=noise(q)*.6+noise(q*2.4+3.)*.4,w=.98*pow(1.-p.y,.72)*smoothstep(-.08,.13,p.y),f=sat((1.-abs(p.x+(n-.5)*p.y*1.5)/max(w,.04))*1.35-p.y*.30+(n-.48)*1.1);return f*smoothstep(.02,.20,f);}
`;

// ---------------------------------------------------------------- the bikes
// Where they jump across the road: the song time in the middle, half its length, and what each one does up there: 0 swings the bike out flat,
// 1 rolls all the way over, -1 does a backflip. The first time only the second rider changes sides.
const JUMPS = [[4.561, 1.35, 0, 0], [10.356, 1.3, 0, 1], [18.332, 1.3, -1, 0], [26.494, 1.3, 0, 0], [32.49, 1.3, 1, -1], [40.5, 1.3, 0, 0], [46.553, 1.3, 1, 0], [54.661, 1.3, -1, 0], [68.494, 1.3, 0, 1], [74.495, 1.3, 1, -1],
  [84.494, 2.3, 0, 1], [98.495, 2.0, 0, 0], [114.495, 1.6, -1, 0], [126.329, 1.3, 0, -1], [134.328, 1.3, 1, 1], [146.33, 1.3, 0, 0], [156.331, 1.3, -1, 1], [168.33, 1.5, 0, 0], [182.17, 1.5, 1, 1]];
// Front wheels in the air, on both bikes or on one: when they go up, and when they slam down.
const WHEELIES = [[5.3, 6.515, 0], [12.7, 14.2, 2], [22.5, 24.4, 1], [43.0, 44.4, 0], [66.6, 67.6, 1], [72.5, 73.0, 0], [122.4, 124.2, 2], [138.4, 139.6, 1], [148.4, 150.2, 0], [150.4, 152.2, 1], [178.2, 180.0, 2], [186.2, 188.0, 2]];
// The engines are cut in the quiet middle of the song.
const QUIET = [78.495, 120.413];
const RAILS = 20, GAP = 7, SINCE = -14;      // places along the board that the shaders know: how many, how far apart, and where the first one is
const PAST = 24, AGO = .04;      // how many places each bike remembers, and the time between them

// Where both bikes are at any time of the song. `ground(x)` is how high the floor is beside the road, `wall` how far up the sides they go in
// chaos, `ride` is what the board does, so that the bikes jump and roll with it, `lead(T, k)` is how much further ahead they race, `busy` is when they have no time to change sides, and
// `act(T, k, p, life)` lets a world move a bike somewhere else. There `upright(p, w)` takes it off its ride, from 0 to 1.
// On a big ride they race along on both sides of the board, on ribbons of fire: over the top of a loop, around every bend, and through the air over a hill.
// `lie` is how they are turned then (a quaternion), and `loose` how far the rider floats above the seat, from 0 to 1.
const FLAT = [0, 0, 0, 1], LEVEL = [[1, 0, 0], [0, 1, 0], [0, 0, -1]], basis = new THREE.Matrix4(), quat = new THREE.Quaternion(), axis = [0, 1, 2].map(() => new THREE.Vector3());
// Where the board is right now, `s` ahead of a player who is at `d`, seen from the road: to the right, up and ahead, and how it lies there. On a big
// ride the road drifts along below the player, so this is not the place where the player will be later (`ride.meet`).
export const laid = ride => { const rides = ride.list.filter(m => m.track), line = d => { let x = 0, z = d; for (const { from, track: K } of rides) { const u = Math.min(1, (d - from) / K.long); if (u <= 0) break; const e = even(u), [a, , c] = K.place(u * K.long); x += a + K.end[0] * e; z += c - (K.long - K.end[1]) * e; } return [x, z]; };
  return (d, s) => { const [x, , z] = ride.spot(d) || FLAT, a = line(d), b = line(d + s), o = ride.over(d + s), f = ride.flat(d + s, d); return { o, at: [x + b[0] - a[0] + f[0], (o ? o.up : 0) + f[1], z + b[1] - a[1]] }; }; };
// Where they change sides. A board on a big ride bends up in front of the player, so there they cross below it, and only where it's high enough.
const crossings = (ride, busy) => { const rides = ride?.list.filter(m => m.track && m.ride !== 'corkscrew') || [], out = []; for (const [t, half, ...tricks] of JUMPS) { if (busy.some(([a, b]) => t + half > a && t - half < b)) continue;
  const m = rides.find(m => (t + half) * SPEED + 64 > m.from && (t - half) * SPEED + 13 < m.to); if (!m) { out.push({ t, half, tricks }); continue; } let best = null;
  for (let x = m.from / SPEED; x < m.to / SPEED; x += .1) if ([-.7, 0, .7].every(k => ride((x + k * half) * SPEED + 16)[1] > 11) && !out.some(o => Math.abs(o.t - x) < o.half + half) && !busy.some(([a, b]) => x + half > a && x - half < b) && (!best || Math.abs(x - t) < Math.abs(best.t - t))) best = { t: x, half, tricks, under: true }; if (best) out.push(best); }
  return out.sort((a, b) => a.t - b.t); };
const turned3 = ([r, u, f]) => { axis[0].set(...r); axis[1].set(...u); axis[2].set(-f[0], -f[1], -f[2]); return quat.setFromRotationMatrix(basis.makeBasis(...axis)).toArray(); };
export function upright(p, w) { const [x, y, z, a] = p.lie, k = 1 - w, b = a * k + w, l = Math.hypot(x * k, y * k, z * k, b) || 1; p.lie = [x * k / l, y * k / l, z * k / l, b / l]; p.loose *= k; if (w > .5) p.on = 0; }
export function race(song, { ground = () => 0, home = 9.5, roam = 1.1, wall = 0, ride = null, lead = () => 0, busy = [], act = () => { } } = {}) {
  const jumps = crossings(ride, busy), now = ride && laid(ride), B = song.bars, bar = t => { let k = 0; while (k < B.length - 2 && B[k + 1] <= t) k++; return k + (t - B[k]) / (B[k + 1] - B[k]); };
  return (T, k, life = 0, kick = 0, level = false) => {
    let side = -1, jump = null, u = 2; const b = bar(T), n = Math.floor(b), f = b - n;      // they set off on the same side
    for (const j of jumps) { if (j === jumps[0] && !k) continue; if (Math.abs(T - j.t) < j.half) { jump = j; u = (T - j.t) / j.half; } else if (T > j.t) side = -side; }
    const p = { x: 0, y: 0, s: 15, roll: 0, pitch: 0, yaw: 0, size: 3.5, air: 0, squat: 0, look: 0, arm: 0, shift: 0, flame: .35 + .5 * kick, spark: .25, dust: 9, lie: FLAT, loose: 0 };
    const under = jump?.under && !level;
    // Weaving from side to side, one way each bar. Leaning goes the other way than the swing, as on a real bike.
    const sway = Math.sin(Math.PI * b + k * .7), wild = ease(.55, .95, life), up = wall * wild * (.5 - .5 * Math.cos(Math.PI * b * .5 + k * 2.4)); let x = side * (home + up) + roam * sway * (1 + .3 * wild);
    p.roll = -(.34 + .16 * wild) * sway; p.yaw = -.15 * Math.cos(Math.PI * b + k * .7) - side * -.20; p.s = 15 + 3.0 * Math.sin(b * .9 + k * Math.PI); p.shift = -sway; p.spark = .18 + .5 * Math.abs(sway) ** 4;
    if (T < 4.2) { p.s += -30 * (1 - ease(-.6, 3.4, T)) + (k ? -4 : 5) * (1 - ease(3.2, 4.6, T)); x = mix(x, side * (home - .2), 1 - ease(3.2, 4.4, T)); }      // the start: they come from behind the player, one after the other
    // A build-up pulls them ahead on their rear wheels, and the drop slams them down.
    for (const d of song.drops) { const a = ease(d.start, d.start + 1.5, T) * (1 - ease(d.t + .05, d.t + 1.7, T)); p.s += 11 * a; p.pitch -= .55 * ease(d.start + .2, d.start + 1.2, T) * (1 - ease(d.t - .02, d.t + .16, T)); if (T > d.t && T < d.t + 2) p.squat += spring(T - d.t - .15); }
    for (const [a, z, who] of WHEELIES) if (who === 2 || who === k) { p.pitch -= (.62 + .06 * Math.sin(T * 9)) * ease(a, a + .5, T) * (1 - ease(z - .14, z, T)); if (T > z && T < z + 2) { p.squat += spring(T - z) * 1.3; p.dust = T - z; p.spark += Math.exp(-(T - z) * 3); } }
    let dip = 0; if (jump && under) {      // the board bends up in front of the player, so they change sides below it, like in a pipe
      const q = ease(-.85, .85, u) * Math.PI; x = side * home * Math.cos(q); dip = -8.8 * Math.sin(q); p.s += (k ? 7 : 1) * Math.sin(q); p.roll = mix(p.roll, -side * .9 * Math.sin(q * 2), Math.sin(q)); p.pitch += .30 * Math.sin(q * 2); p.flame = 1; p.spark = .6;
    } else if (jump) {
      const a = Math.abs(u), fly = sat(a * 2), dir = side, w = a < .5 ? -1.72 * Math.sin(Math.PI * u) : -Math.sign(u) * mix(1.72, 1, ease(.5, 1, a)), high = k ? 14.6 : 12.3, hop = a < .5 ? 1 - fly ** 2.7 : 0, trick = jump.tricks[k], q = ease(-.42, .42, u), far = Math.cos(u * Math.PI / 2) ** 1.5;
      x = side * home * w + roam * sway * ease(.6, 1, a); p.air = ease(.0, .12, 1 - fly); p.s = mix(p.s, k ? 62 : 51, far); p.size *= 1 + .28 * ease(0, .5, 1 - fly);
      const whip = Math.sin(Math.min(1, 1 - fly) * Math.PI / 2); p.roll = mix(p.roll, dir * (a < .5 ? -.55 * whip : .5 * Math.sin((a - .5) * TAU) * -Math.sign(u)), ease(1, .8, a)); p.yaw = mix(p.yaw, dir * (a < .5 ? .42 + .85 * whip * (trick ? .5 : 1) : (u < 0 ? -.35 : .1)), ease(1, .75, a));
      p.pitch = mix(p.pitch, a < .5 ? .42 * Math.sin(u * Math.PI) : u < 0 ? -.32 : .1, ease(1, .8, a)); if (trick > 0) p.roll -= dir * TAU * q; if (trick < 0) p.pitch -= TAU * q;
      p.hop = hop * high; p.flame = .7 + .6 * hop; p.spark = a > .5 ? .8 : .1; p.squat += u > .5 ? spring((u - .5) * jump.half) * 1.6 : 0; if (u > .5) p.dust = (u - .5) * jump.half;
    }
    p.s += lead(T, k);
    // When the board leaves the road the bikes go with it: up beside it, out of the way when it swerves, and around it when it rolls.
    const [aside, up2] = ride ? ride.flat(T * SPEED + p.s, T * SPEED) : [0, 0], fly = ease(.3, 4, up2); if (aside * x > 0 || jump && !under) x += aside * (jump && aside * x < 0 ? .5 : 1);
    const g = ground(Math.abs(x)), slope = (ground(Math.abs(x) + .3) - ground(Math.abs(x) - .3)) / .6, free = (1 - p.air) * (1 - fly), hop = p.hop ? Math.max(0, p.hop - g * .6 * (1 - fly)) : 0; p.x = x; p.y = mix(g, up2 + .2, fly) + hop; p.slope = Math.sign(x) * Math.atan(slope) * free; p.roll -= p.slope;
    if (fly > 0) { p.air = Math.max(p.air, fly * .8); p.flame += fly * .7; p.spark *= 1 - fly; p.pitch -= .5 * (ride.flat(T * SPEED + p.s + 3, T * SPEED)[1] - ride.flat(T * SPEED + p.s - 3, T * SPEED)[1]) / 6; }
    // What the riders do with themselves: they look back at the player, wave, and punch the air.
    const h1 = hash(n * 1.7 + k * 5.3), wave = ease(.05, .25, f) * (1 - ease(.72, .95, f)); if (!jump && T > 3) { if (h1 < .36) p.look = side * 2.35 * wave; else p.look = .5 * Math.sin(b * 2.3 + k) * side; if (h1 > .18 && h1 < .5 || T > 184) p.arm = -side * wave; }
    // A big ride: first they move on a board that lies flat, and then that board is put where it is there, and the way it lies there.
    const { o, at } = ride && !level ? now(T * SPEED, p.s) : {}; if (o || at && Math.abs(at[2] - p.s) > .01) {
      const go = o ? (T * SPEED + p.s - o.m.from) / (o.m.to - o.m.from) : 1, off = ease(.2, 3.5, o ? o.up : 0), bell = (a, b) => go > a && go < b ? Math.sin((go - a) / (b - a) * Math.PI) ** 2 : 0, kind = o?.m.ride;
      // Over the top of a hill they have no weight: they take off and float above their seats. Around a bend the one inside has a knee on the ground.
      // At the top of a loop they wave with their heads down.
      const light = kind === 'hill' ? bell(.16, .62) : 0, top = kind === 'loop' ? bell(.36, .64) : kind === 'spring' ? bell(.17, .37) + bell(.63, .83) : 0, lean = kind === 'twister' && side === o.m.hand ? bell(.2, .74) : 0; p.loose = ease(.12, .8, light); if (top > .05 && !jump) { p.arm = -side * ease(.05, .5, top); p.look = side * 2.1 * ease(.05, .6, top); }
      p.roll += side * lean * .42; p.shift += side * lean * .8; p.pitch -= .30 * light * Math.cos(go * 7); const y = mix(p.y - hop, .2, off) + hop + light * (1.9 + .8 * k) + dip, lie = o?.lie || LEVEL, [r, v] = lie;
      p.x = at[0] + r[0] * x + v[0] * y; p.y = at[1] + r[1] * x + v[1] * y; p.s = at[2] - r[2] * x - v[2] * y; p.roll += p.slope * off; p.slope *= 1 - off; p.lie = turned3(lie); p.air = Math.max(p.air, off * .8); p.flame = Math.max(p.flame, .45 + .55 * off); p.spark = mix(p.spark, .16 + .5 * lean, off); p.on = 1; }
    if (T > QUIET[0] && T < QUIET[1]) { p.flame *= .12; p.spark *= .25; }
    act(T, k, p, life, { b, n, f, side, jump, u }); return p;
  };
}
// How a suspension swings after a bump: seconds since it, and back comes how far it's pushed in.
const spring = t => t < 0 ? 0 : Math.exp(-t * 4.2) * Math.cos(t * 15) * .9;

// A skin over rings of points, for bodywork. Each ring is [z, [[x, y], ...]], the right half of a cut through it, from the top to the bottom.
function hull(rings) {
  const P = rings.map(([z, half]) => [...half.map(([x, y]) => [x, y, z]), ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y, z])]), m = P[0].length, pos = P.flat(2), idx = [];
  for (let j = 0; j < P.length - 1; j++) for (let i = 0; i < m; i++) { const a = j * m + i, b = j * m + (i + 1) % m; idx.push(a, b, a + m, b, b + m, a + m); } for (const j of [0, P.length - 1]) for (let i = 1; i < m - 1; i++) idx.push(j * m, j * m + i, j * m + i + 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const REAR = [.335, .70], NOSE = [.315, -.74], lay = (g, y = 0, z = 0) => g.rotateZ(Math.PI / 2).translate(0, y, z);      // the axles: how high and how far along. `lay` tips a turned shape onto its side

// A wheel: tire, rim, a glowing ring on both sides, spokes, hub and brake discs. Parts: 20 tire, 21 rim and spokes, 22 glow, 23 brake disc. The rear wheel has 20 more.
function wheel(R, W, [y, z], more) {
  const out = [], k = R / .335, add = (g, part) => out.push([lay(g).translate(0, y, z), part + more]), ring = (r, x, t) => hoop(r, t, 0, 0, 0, 36, 6).rotateX(Math.PI / 2).translate(0, x, 0);
  add(turned([[.222, -.82], [.262, -1], [.305, -.88], [.327, -.52], [.335, 0], [.327, .52], [.305, .88], [.262, 1], [.222, .82]].map(([a, b]) => [a * k, b * W]), 36), 20);
  add(turned([[.222, -.82], [.204, -.70], [.198, 0], [.204, .70], [.222, .82]].map(([a, b]) => [a * k, b * W]), 30), 21); for (const s of both) add(ring(.216 * k, s * W * .84, .0145), 22);
  for (let i = 0; i < 5; i++) for (const s of both) add(taper(.030, .150 * k, .050, .046, .034, 0, .130 * k, 0).rotateZ(s * .13).rotateX(Math.PI / 2).rotateY(i / 5 * TAU), 21); add(tube(.050, .050, W * 1.7, 0, 0, 0, 12), 21);
  for (const s of more ? [1] : both) add(turned([[.085, -.004], [.150 * k, -.004], [.150 * k, .004], [.085, .004]], 24).translate(0, s * W * .62, 0), 23); return out;
}

// The whole bike with its rider. The nose points away from the player, to -z. In meters, standing on y 0.
// Parts: 0 bodywork, 1 dark plastic, 2 steel, 3 springs and bolts in color, 4 exhaust, 5 its glowing mouth, 6 tail light, 7 head lights, 8 screen, 9 chain,
// 10 suit, 11 armor plates, 12 helmet, 13 eyes, 14 horns, 15 crest, 16 scarf, 20-43 wheels, 50-53 arms, 54-57 legs. A part with .3 more is in color.
function machine() {
  const P = [], add = (g, part = 0) => P.push([g, part]);
  for (const w of wheel(.315, .066, NOSE, 0)) P.push(w); for (const w of wheel(.335, .104, REAR, 20)) P.push(w);
  // the fairing from the nose to behind the engine, then tank, seat and tail
  add(hull([[-1.07, [[0, .84], [.02, .835], [.03, .81], [.03, .79], [.02, .77], [0, .765]]], [-1.0, [[0, .915], [.075, .90], [.125, .83], [.12, .76], [.07, .715], [0, .705]]], [-.86, [[0, 1.0], [.125, .975], [.205, .87], [.20, .75], [.13, .655], [0, .64]]], [-.66, [[0, 1.06], [.15, 1.035], [.245, .92], [.255, .74], [.20, .575], [0, .55]]], [-.44, [[0, 1.05], [.15, 1.02], [.255, .90], [.275, .68], [.235, .43], [0, .38]]],
    [-.22, [[0, 1.0], [.14, .97], [.235, .87], [.262, .62], [.225, .33], [0, .21]]], [.04, [[0, .95], [.12, .93], [.195, .83], [.24, .56], [.212, .285], [0, .16]]], [.28, [[0, .90], [.10, .88], [.14, .79], [.185, .52], [.172, .285], [0, .18]]], [.42, [[0, .87], [.08, .85], [.10, .76], [.12, .54], [.11, .36], [0, .27]]]]), 0);
  add(hull([[-.46, [[0, 1.05], [.06, 1.045], [.11, 1.0], [.12, .90], [0, .86]]], [-.34, [[0, 1.115], [.09, 1.10], [.155, 1.03], [.165, .88], [0, .84]]], [-.12, [[0, 1.125], [.10, 1.105], [.17, 1.03], [.172, .87], [0, .82]]], [.06, [[0, 1.05], [.08, 1.03], [.135, .97], [.14, .84], [0, .80]]], [.19, [[0, .945], [.10, .94], [.135, .91], [.14, .83], [0, .80]]], [.42, [[0, .955], [.10, .95], [.135, .92], [.135, .84], [0, .81]]], [.56, [[0, 1.06], [.07, 1.045], [.115, .98], [.11, .90], [0, .87]]], [.80, [[0, 1.13], [.055, 1.12], [.088, 1.07], [.075, 1.0], [0, .98]]], [1.06, [[0, 1.205], [.03, 1.20], [.052, 1.175], [.045, 1.14], [0, 1.13]]]]), .3);
  for (const s of both) {
    for (const [y, z, w] of [[.80, -.80, .15], [.66, -.62, .13]]) add(sheet((u, v) => [s * (.20 + v * w), y - .05 * v + .012 * Math.sin(u * 3.1), z + (u - .5) * (.17 - .06 * v) + .05 * v], 3, 2), 1);      // little wings that press the nose down
    add(taper(.075, .030, .05, .05, .03, s * .075, .845, -1.01).rotateY(0), 7); add(box(.014, .09, .20, s * .258, .60, -.18), 1); add(box(.014, .07, .17, s * .246, .47, -.04), 1);
    add(stalk([s * .095, .315, -.74], [s * .095, .66, -.60], .034, .034, 9), 1); add(stalk([s * .095, .64, -.61], [s * .095, .96, -.48], .024, .024, 9), 2.3); add(stalk([s * .07, .955, -.485], [s * .315, .925, -.43], .017, .019, 7), 1); add(pearl(.022, s * .33, .922, -.427), 3); add(stalk([s * .13, .955, -.52], [s * .30, .94, -.505], .008, .006, 4), 2);
    add(loft([[s * .105, .47, .16], [s * .135, .42, .38], [s * .138, .345, .66], [s * .138, .335, .76]], ramp([.055, .050, .036, .030]), { sides: 8, steps: 8, cap: true }), 2); add(pearl(.030, s * .165, .335, .70), 3); add(stalk([s * .12, .40, .30], [s * .27, .385, .31], .016, .014, 6), 2);
    add(loft([[s * .12, .235, -.12], [s * .205, .235, .18], [s * .232, .36, .50], [s * .215, .62, .80], [s * .195, .80, 1.02]], ramp([.034, .042, .056, .074, .080]), { sides: 14, steps: 16 }), 4); add(hoop(.081, .012, 0, 0, 0, 18, 6).rotateX(-.68).translate(s * .1945, .802, 1.024), 2); add(new THREE.CircleGeometry(.074, 16).rotateX(-.68).translate(s * .196, .788, 1.008), 5);
    for (const [y, z] of [[.33, .44], [.50, .68]]) add(hoop(.073, .009, 0, 0, 0, 16, 5).rotateX(-.6).translate(s * .228, y + .005, z), 2);
    add(box(.062, .020, .03, s * .048, 1.165, 1.075).rotateZ(0), 6); add(box(.016, .075, .03, s * .075, 1.135, 1.06), 6); add(tube(.085, .085, .03, 0, 0, 0, 16).rotateZ(Math.PI / 2).translate(s * .238, .43, .08), 2); for (let i = 0; i < 6; i++) add(bead(.011, s * .256, .43 + .066 * Math.sin(i / 6 * TAU), .08 + .066 * Math.cos(i / 6 * TAU)), 3);
  }
  add(sheet((u, v) => { const a = (u - .5) * 2.5, w = .155 - .035 * v; return [Math.sin(a) * w, 1.0 + .25 * v - .03 * v * v - (1 - Math.cos(a)) * (.13 - .03 * v), -.86 + .40 * v + .03 * Math.cos(a)]; }, 10, 6), 8);      // the screen
  add(sheet((u, v) => { const a = -.35 + u * 2.0, r = .337; return [(v - .5) * .145, .315 + Math.sin(a) * r, -.74 + Math.cos(a) * r * -1 * -1]; }, 12, 2), .3); add(box(.30, .24, .36, 0, .50, -.02), 1);
  { const coil = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU * 5, t = i / 40; coil.push([Math.cos(a) * .052, .50 + t * .30, .40 - t * .10 + Math.sin(a) * .052]); } add(loft(coil, () => .012, { sides: 5, steps: 80 }), 3); add(stalk([0, .48, .41], [0, .82, .30], .022, .022, 6), 2); }
  add(hoop(.105, .010, 0, 0, 0, 24, 5).rotateY(Math.PI / 2).translate(-.158, .335, .70), 9); for (const [y0, y1] of [[.437, .525], [.233, .415]]) add(stalk([-.158, y0, .70], [-.150, y1, .17], .011, .011, 4), 9);
  // the rider, folded over the tank
  add(ball(1, 0, 0, 0, 12).scale(.175, .125, .16).translate(0, 1.055, .36), 10); add(loft([[0, 1.05, .40], [0, 1.19, .24], [0, 1.305, .04], [0, 1.325, -.15], [0, 1.30, -.24]], t => [ramp([.160, .172, .215, .205, .09])(t), ramp([.120, .125, .138, .120, .07])(t)], { sides: 16, steps: 14, side: [1, 0, 0] }), 10);
  add(ball(1, 0, 0, 0, 10).scale(.080, .062, .165).translate(0, 1.432, .05), 11); for (let i = 0; i < 6; i++) { const t = i / 5, y = 1.185 + .205 * t - .06 * t * t, z = .35 - .36 * t; add(taper(.115 - .03 * Math.abs(t - .5), .030, .075, .07, .035, 0, y + .035, z).translate(0, 0, 0), 11); add(taper(.022, .050, .04, .006, .01, 0, y + .07, z + .01), 11.3); }
  add(box(.345, .035, .05, 0, 1.085, .30), 11); add(ball(1, 0, 0, 0, 16).scale(.142, .152, .178).translate(0, 1.475, -.275), 12); add(ball(1, 0, 0, 0, 10).scale(.100, .070, .11).translate(0, 1.385, -.385), 12.3); add(taper(.17, .022, .10, .12, .05, 0, 1.595, -.145), 12.3);
  for (const s of both) { add(taper(.072, .030, .03, .05, .02, 0, 0, 0).rotateZ(s * .34).rotateX(.1).translate(s * .060, 1.478, -.448), 13); add(loft([[s * .105, 1.56, -.27], [s * .195, 1.625, -.25], [s * .235, 1.74, -.17], [s * .20, 1.84, -.06]], ramp([.040, .034, .020, .004]), { sides: 8, steps: 9, cap: true }), 14); }
  for (let i = 0; i < 8; i++) { const a = -.95 + i * .30, r = .17, t = .13 + .05 * Math.sin(i / 7 * Math.PI); add(taper(.022, t, .085, .008, .02, 0, t / 2, 0, .035).rotateX(a).translate(0, 1.475 + Math.cos(a) * r * .84, -.275 + Math.sin(a) * r), 15); }
  for (const k of [0, 1]) add(sheet((u, v) => [(u - .5) * (.085 + .05 * v) + (k - .5) * .10 * (1 + v), 1.395 + .03 * v + .02 * Math.sin(u * 3 + k), -.10 + v * (1.05 + k * .25)], 3, 12), 16);
  for (const [s, a] of [[1, 50], [-1, 52]]) {
    add(ball(1, 0, 0, 0, 9).scale(.090, .078, .092).translate(s * .225, 1.325, -.12), a + .3); for (let i = 0; i < 3; i++) add(stalk([s * (.235 + i * .022), 1.375 - i * .016, -.155 + i * .045], [s * (.262 + i * .034), 1.455 - i * .030, -.160 + i * .060], .020, .003, 5), a);
    add(loft([[s * .215, 1.30, -.12], [s * .30, 1.20, -.20], [s * .365, 1.10, -.30]], ramp([.070, .064, .052]), { sides: 10, steps: 6, cap: true }), a); add(ball(.060, s * .368, 1.10, -.295, 8), a + 1.3); add(loft([[s * .365, 1.10, -.30], [s * .33, 1.02, -.38], [s * .275, .955, -.455]], ramp([.053, .050, .040]), { sides: 10, steps: 5, cap: true }), a + 1); add(ball(1, 0, 0, 0, 9).scale(.058, .048, .062).translate(s * .268, .945, -.465), a + 1.3);
  }
  for (const [s, a] of [[1, 54], [-1, 56]]) {
    add(loft([[s * .10, 1.02, .36], [s * .235, .985, .14], [s * .335, .875, -.05]], ramp([.112, .100, .074]), { sides: 11, steps: 7, cap: true }), a); add(ball(1, 0, 0, 0, 9).scale(.050, .085, .085).translate(s * .378, .865, -.06), a + .3); add(loft([[s * .335, .875, -.05], [s * .295, .67, .13], [s * .245, .45, .33]], ramp([.072, .066, .046]), { sides: 10, steps: 6 }), a + 1); add(taper(.10, .20, .11, .085, .09, 0, 0, 0).rotateX(.75).translate(s * .285, .62, .16), a + 1.3);
    add(loft([[s * .245, .47, .32], [s * .245, .415, .34], [s * .25, .405, .22], [s * .25, .405, .12]], ramp([.056, .056, .050, .034]), { sides: 9, steps: 7, cap: true }), a + 1.3);
  }
  return kit(P);
}

export const SIGHT = /* glsl */`
// Around a loop things are seen from all sides. The directions right and up on the screen, as seen from the road at s. For pictures that always face the player.
void screen(float s,out vec3 X,out vec3 Y){vec3 c0,r0,u0;roadFrame(s,c0,r0,u0);mat3 m=mat3(r0,u0,cross(r0,u0));X=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*m;Y=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])*m;}
// From a place (right, up, ahead) to the player's eye: right, up and back. To look at the player: yaw=atan(e.x,e.z).
vec3 toEye(vec3 at){vec3 c0,r0,u0;roadFrame(at.z,c0,r0,u0);return (uEye-c0-r0*at.x-u0*at.y)*mat3(r0,u0,cross(r0,u0));}
// A point of a flame or a spark that streams behind something with the speed v (right, up, back). p.y runs from 0 to 1 along it, and it is the longer the faster that is.
vec3 streak(vec3 p,vec3 v,float s,float wide,float grow){vec3 X,Y;screen(s,X,Y);vec2 f=vec2(dot(v,X),dot(v,Y));float l=length(f);f/=max(l,.01);return -(X*f.x+Y*f.y)*p.y*(wide*1.3+l*grow)+(Y*f.x-X*f.y)*p.x*wide;}
`;
// GLSL for everything that hangs on a bike. Every bike has four numbers four times: place and size, turns, what the rider does, and fire.
const MOUNT = /* glsl */`
uniform vec4 uBike[8],uLie[2],uPast[${PAST * 2}]; uniform vec2 uEnd,uDrift;      // uEnd: where the next gate is, and for how many seconds its sight has been waiting there
uniform vec4 uRail[${RAILS}],uTilt[${RAILS}];
vec3 spun(vec3 v,vec4 a){return v+2.*cross(a.xyz,cross(a.xyz,v)+a.w*v);}
// For things that go along with the board on its rides. p: how far right of the board, above it, and ahead of the player. Gives back where that is above
// the road, and how the board lies there (turn the thing with 'spun').
vec3 beside(vec3 p,out vec4 lie){float f=clamp((p.z-${SINCE}.)/${GAP}.,0.,${RAILS - 1}.-.001);int i=int(f);f=fract(f);vec4 a=uTilt[i],b=uTilt[i+1];lie=normalize(mix(a,dot(a,b)<0.?-b:b,f));vec3 o=spun(vec3(p.xy,0.),lie);return mix(uRail[i].xyz,uRail[i+1].xyz,f)+vec3(o.xy,-o.z);}
${SIGHT}// Puts a point of a bike where that bike is now. A wheelie turns around the rear wheel, leaning around the tires, and a trick in the air around the middle.
void mount(inout vec3 q,inout vec3 n,int k){vec4 P=uBike[k*4],Q=uBike[k*4+1];float air=uBike[k*4+3].z;vec3 o=mix(vec3(0.,0.,.70),vec3(0.,.80,0.),air);mat2 M=rot(Q.y);q-=o;q.yz=M*q.yz;n.yz=M*n.yz;q+=o;
 M=rot(Q.x);q.y-=.80*air;q.xy=M*q.xy;n.xy=M*n.xy;q.y+=.80*air;M=rot(Q.z);q.xz=M*q.xz;n.xz=M*n.xz;q=spun(q*P.w,uLie[k]);n=spun(n,uLie[k]);}
void hinge(inout vec3 q,inout vec3 n,vec3 o,float a){mat2 M=rot(a);q-=o;q.yz=M*q.yz;n.yz=M*n.yz;q+=o;}
// The machine and its rider move on their own joints: wheels, springs, hips, knees, arms, neck and scarf.
void ride(inout vec3 q,inout vec3 n,float part,int k){vec4 D=uBike[k*4+2];float at=abs(part);
 if(at>19.5&&at<44.){bool rear=at>39.5;vec3 o=rear?vec3(0.,${REAR[0]},${REAR[1]}):vec3(0.,${NOSE[0]},${NOSE[1]});float a=-uTime*(rear?13.:14.);if(at<23.5||rear)hinge(q,n,o,a);return;}
 float sink=.055*D.w+.012*uPulse.x;q.y-=sink*(part<9.5?1.-smoothstep(.55,.30,position.y):1.25);
 // Without weight the rider only holds on with the hands, and the legs fly out behind.
 float up9=k==0?uDrift.x:uDrift.y;if(at>9.5&&up9>.01){if(at>53.){float right=at<55.9?1.:-1.,kick=.34*sin(uTime*8.+right*1.5);if(mod(at-54.,2.)>.9)hinge(q,n,vec3(right*.335,.875,-.05),up9*(-1.65+kick));hinge(q,n,vec3(right*.10,1.02,.36),up9*(2.35-kick*.6));}hinge(q,n,vec3(0.,.95,-.46),up9*(.52+.10*sin(uTime*3.1)));}
 if(at>9.5){float h=D.z,body=at>53.?0.:smoothstep(.90,1.30,position.y)*(at>50.5&&at<52.||at>52.5?.35:1.);q.x+=h*.15*body;q.y+=.018*sin(uTime*2.1+float(k)*2.)*body;
  if(at>53.){float right=at<55.9?1.:-1.,knee=mod(at-54.,2.)<.9?sat((.36-position.z)/.40):sat((position.y-.44)/.42);q+=vec3(right*.17*sat(h*right),-.10*sat(h*right),-.03)*knee;q.x+=h*.13*(1.-knee)*step(mod(at-54.,2.),.9);}
  else if(at>49.5){float right=at<51.9?1.:-1.,up=sat(D.y*right),low=mod(at-50.,2.);vec3 o=vec3(right*.215+h*.15,1.29,-.12);if(up>0.){if(low>.9)hinge(q,n,vec3(right*.365,1.10,-.30),up*(.45+.45*sin(uTime*11.)));hinge(q,n,o,-2.30*up+.14*up*sin(uTime*11.+1.));}}
  else if(at>11.5&&at<15.5){vec3 o=vec3(h*.15,1.34,-.20);mat2 M=rot(D.x);q-=o;q.xz=M*q.xz;n.xz=M*n.xz;q+=o;hinge(q,n,o,.10*uPulse.y+.05*sin(uTime*1.7));q.y+=.03*abs(D.x);}
  else if(at>15.5&&at<16.5){float z=max(position.z+.10,0.);q.y+=(sin(z*8.-uTime*17.+float(k)*2.)*.085+sin(z*15.-uTime*23.)*.03)*z+.10*z*z;q.x+=(sin(z*6.-uTime*12.+float(k))*.12-uBike[k*4+1].x*.30*z)*z;n=normalize(vec3(.3*cos(z*6.-uTime*12.),1.,.5*cos(z*8.-uTime*17.)));}}}
// Where bike k was so many seconds ago.
vec4 once(int k,float ago){float f=clamp(ago/${AGO},0.,${PAST - 1}.-.001);int i=int(f);return mix(uPast[k*${PAST}+i],uPast[k*${PAST}+i+1],f-float(i));}
`;
// Light from the bikes on anything near them: x, height and distance ahead. The lamps in front throw it forward.
const SHINE = /* glsl */`
uniform vec4 uBike[8];
vec3 shine(vec3 p){vec3 c=vec3(0.);for(int k=0;k<2;k++){vec4 P=uBike[k*4];vec3 d=p-P.xyz-vec3(0.,1.2,0.);float l=dot(d*vec3(1.,1.,.55),d*vec3(1.,1.,.55)),z=d.z-4.;c+=mix(uP[8],uP[9],float(k))*(.48*exp(-l*.085)+.50*exp(-(d.x*d.x+d.y*d.y)/(2.+max(z,0.)*.55))*smoothstep(0.,3.,z)*exp(-max(z,0.)*.060));}return c;}
`;

// Adds both riders to a world: the bikes, fire from their exhausts, tracks, sparks, dust, and light on the road.
export function riders(w, r, song, options = {}) {
  const at = race(song, options), now = Array.from({ length: 8 }, () => new THREE.Vector4()), past = Array.from({ length: PAST * 2 }, () => new THREE.Vector4());
  const lie = [0, 1].map(() => new THREE.Vector4(0, 0, 0, 1)), loose = new THREE.Vector2(), end = new THREE.Vector2(), gates = [...song.drops.map(d => d.t), song.seconds + 4];
  const rail = Array.from({ length: RAILS }, () => new THREE.Vector4()), tilts = rail.map(() => new THREE.Vector4(0, 0, 0, 1)), place = options.ride && laid(options.ride); w.uniforms.uRail = { value: rail }; w.uniforms.uTilt = { value: tilts };
  w.uniforms.uBike = { value: now }; w.uniforms.uPast = { value: past }; w.uniforms.uEnd = { value: end }; w.uniforms.uLie = { value: lie }; w.uniforms.uDrift = { value: loose }; w.move += MOUNT; w.glsl += SHINE;
  // Before each picture, work out where they are now and where they were a moment ago.
  w.scene.onBeforeRender = () => {
    const T = shared.uCam.value / SPEED, life = shared.uLife.value, kick = shared.uPulse.value.x, stay = w.uniforms.uStay.value, g = gates.findIndex(t => t > T - Math.min(2, Math.max(0, stay - .4))); end.set(gates[g] * SPEED, g ? T - gates[g - 1] - 2 : 9);      // a world that is being left keeps its gate for two more seconds
    const level = shared.uNear.value < .1;      // with fewer flashes the board stays on the road, and so do they
    rail.forEach((v, i) => { const s = SINCE + i * GAP, { o, at } = place && !level ? place(T * SPEED, s) : { at: [...(options.ride?.flat(T * SPEED + s, T * SPEED, true).slice(0, 2) || [0, 0]), s] }; v.set(...at, 0); tilts[i].set(...(o ? turned3(o.lie) : FLAT)); });
    for (const k of [0, 1]) {
      const p = at(T, k, life, kick, level); now[k * 4].set(p.x, p.y, p.s, p.size); now[k * 4 + 1].set(p.roll, p.pitch, p.yaw, p.slope); now[k * 4 + 2].set(p.look, p.arm, p.shift, p.squat); now[k * 4 + 3].set(p.flame, p.spark, p.air, p.dust); lie[k].set(...p.lie); loose.setComponent(k, p.loose);
      for (let i = 0; i < PAST; i++) { const o = i ? at(T - i * AGO, k, life, kick, level) : p; past[k * PAST + i].set(o.x, o.y, o.s - i * AGO * SPEED, (o.on ? 20 : o.air > .3 ? 10 : 0) + o.slope); }
    }
  };
  const pair = [0, 1].map(k => ({ at: [0, 0, 0, 0], size: [1, 1, 1, 0], r: [r(), r(), r(), k] })), MINE = `int k=int(R.w+.5);`, PUT = `A=vec4(uBike[k*4].xy,0.,0.);s=uBike[k*4].z;yaw=0.;`, none = { loop: 0, fog: [300, 400] };
  prop(w, { ...none, shape: machine(), items: pair, double: true, vertex: MINE + `ride(q,n,part,k);if(is(part,14.)&&k==1||is(part,15.)&&k==0)q=vec3(0.,1.4,-.27);mount(q,n,k);` + PUT, paint: `
    vec3 F=dot(N,V)<0.?-N:N,own=mix(uP[8],uP[9],vR.w),black=vec3(.030,.032,.040);float kind=floor(vPart+.01),tint=step(.2,fract(vPart+.01)),edge=pow(1.-sat(dot(F,V)),2.6);int k=int(vR.w+.5);vec3 rim=(uP[1]*.42+own*.28)*edge;
    if(kind<.5){ // Bodywork: black, with the rider's own pattern: flames on one, lightning on the other.
     F=facet(vW,V);float z=vU.z,y=vU.y,lick=vR.w<.5?y-.60-.13*sin(z*13.+1.)-.10*sin(z*27.+y*9.)+.28*z:abs(fract(z*2.1+.4*y)-.5)*.9+y*.9-.95+.2*z,p=smoothstep(.0,.012,lick),line=smoothstep(.030,.012,abs(lick+.005));vec3 c=mix(black,own*.62,tint>.5?1.:p);if(tint>.5)c=mix(own*.62,black,smoothstep(.035,.03,abs(vU.x)));c*=.85+.3*noise(vU.zy*40.);
     col=lit(c,F,.5)*1.35+metal(vec3(.16),F,V,.4)*.55*(.4+.6*dot(c,vec3(1.)))+own*.55*line*(1.-tint)+rim*.55;float seam=smoothstep(.006,.002,abs(fract(z*2.6+.1)-.5)/2.6)*step(y,.9);col*=1.-.6*seam;}
    else if(kind<1.5)col=lit(black*1.5*(.8+.4*step(.5,fract((vU.y+vU.z)*60.))),F,.5)+rim*.5;
    else if(kind<2.5)col=metal(tint>.5?uP[5]*.9:vec3(.52,.54,.60),F,V,.6)+rim*.3;
    else if(kind<3.5)col=lit(own*.8,F,.5)+own*.15+rim*.4;
    else if(kind<4.5){float t=smoothstep(-.1,1.0,vU.z);vec3 c=mix(vec3(.58,.56,.55),mix(vec3(.55,.36,.16),vec3(.22,.24,.52),smoothstep(.55,.85,t)),smoothstep(.2,.55,t));c=mix(c,vec3(.10),smoothstep(.90,1.0,vU.z));col=metal(c,F,V,.9)*1.15+heat(.55*smoothstep(.55,1.,vU.z)*(.4+.6*uBike[k*4+3].x))*.5+rim*.3;}
    else if(kind<5.5)col=heat(.75+.5*uBike[k*4+3].x)*1.4;
    else if(kind<6.5)col=mix(vec3(1.,.06,.04),own,.35)*(1.5+.9*uPulse.y);
    else if(kind<7.5)col=mix(own,vec3(1.,.95,.85),.7)*2.2;
    else if(kind<8.5)col=metal(vec3(.14,.16,.20),F,V,.7)*1.4+own*.5*edge;
    else if(kind<9.5)col=metal(vec3(.55,.50,.42),F,V,.5)*(.45+.75*step(.5,fract(vU.z*24.+(vU.y>.40?1.:-1.)*uTime*9.)));
    else if(kind<10.5||kind>49.5&&tint<.5){float fold=.72+.28*noise(vec2(vU.y*26.+vU.x*9.,vU.z*22.));vec3 c=vec3(.060,.058,.070)*fold;float piping=smoothstep(.016,.006,abs(abs(vU.x)-.105))*step(kind,10.5)*step(1.,vU.y);col=lit(c,F,.6)*1.4+rim*1.1+own*.9*piping;}
    else if(kind<11.5||kind>49.5){vec3 c=tint>.5&&kind<12.?own:mix(vec3(.12),own*.7,kind>49.5?.75:.25);col=lit(c,facet(vW,V),.6)*1.3+metal(vec3(.25),F,V,.5)*.5+rim*.7+own*(kind<12.&&tint>.5?.9+.6*uPulse.y:0.);}
    else if(kind<12.5){vec3 c=tint>.5?vec3(.05):mix(own*.75,vec3(.04),smoothstep(.030,.024,abs(vU.x))+smoothstep(.0,.01,abs(vU.y-1.40)-.3));c=mix(c,vec3(.015),step(vU.z,-.33)*step(abs(vU.y-1.478),.052)*(1.-tint));col=lit(c,F,.5)*1.3+metal(vec3(.35),F,V,.5)*.6+rim;}
    else if(kind<13.5)col=mix(own,vec3(1.,.9,.7),.5)*(1.9+.8*uPulse.y);
    else if(kind<14.5)col=lit(mix(vec3(.10,.08,.07),vec3(.85,.76,.62),smoothstep(1.56,1.80,vU.y))*(.75+.4*step(.5,fract(length(vU.xy)*36.))),F,.5)*1.3+rim;
    else if(kind<15.5)col=lit(mix(own*.5,own,smoothstep(1.6,1.8,vU.y)),F,.5)*1.3+own*.35+rim;
    else if(kind<16.5){float z=vU.z+.1,burn=smoothstep(.80,1.12,z+.10*noise(vec2(vU.x*40.,z*9.)));col=lit(own*(.7+.3*sin(z*24.)),F,.7)*1.25+own*.14+rim*.5;col=mix(col,vec3(.02),burn*.8)+heat(.95)*smoothstep(.15,.0,abs(burn-.45))*.9;}
    else {float g=kind>39.5?kind-20.:kind;vec3 o=kind>39.5?vec3(0.,${REAR[0]},${REAR[1]}):vec3(0.,${NOSE[0]},${NOSE[1]}),d=vU-o;float a=atan(d.y,d.z)/TAU,l=length(d.yz);
     if(g<20.5){float tr=step(.5,fract(a*26.+abs(d.x)*7.))*step(.285,l)*smoothstep(.008,.014,abs(d.x));col=lit(vec3(.045)*(1.-.75*tr),F,.7)+rim*.5+heat(.5)*tr*.35*(.4+uBike[k*4+3].y);}
     else if(g<21.5)col=metal(mix(vec3(.10),own*.3,.3),F,V,.5)*1.2+own*.10;else if(g<22.5)col=own*(1.35+.55*uPulse.y+.5*uLife);else col=metal(vec3(.5),F,V,.5)*(.6+.4*step(.3,abs(fract(a*18.)-.5)*2.))+heat(.6)*.5*sat(uBike[k*4+2].w*2.);}
    col+=hitLight(0.,vS,1.)*.12;` });
  // Fire from both exhausts of each bike, longer with every kick.
  const pipes = [0, 1].flatMap(k => both.map(s => ({ at: [0, 0, 0, 0], size: [1, 1, 1, 0], r: [r(), s, r(), k] })));
  prop(w, { ...none, shape: kit([[sheet((u, v) => [(u - .5) * 2, 0, v], 1, 7), 0], [sheet((u, v) => [0, (u - .5) * 2, v], 1, 7), 1]]), glow: true, order: 8, items: pipes, vertex: MINE + `float f=uBike[k*4+3].x,L=(.25+1.05*f)*(.85+.3*sin(uTime*31.+R.x*20.));vec2 wv=position.xy*(.085+.05*position.z)*(.7+.5*f);q=vec3(R.y*.195+wv.x,.80+wv.y+position.z*L*.55,1.03+position.z*L*.84);mount(q,n,k);` + PUT, paint: `
    vec3 own=mix(uP[8],uP[9],vR.w);float x=is(vPart,0.)?vU.x:vU.y,f=flame(vec2(x,vU.z),vR.x,5.);col=(mix(own,uP[4],smoothstep(.55,.0,vU.z)*.75)*1.6+vec3(1.,.85,.6)*smoothstep(.22,.0,vU.z)*.6)*f;` });
  // Two burning tracks on the floor. In a jump they become ribbons of fire across the sky.
  prop(w, { ...none, shape: sheet((u, v) => [(u - .5) * 2, v * (PAST - 1), 0], 1, PAST - 1), glow: true, order: 5, items: pair, vertex: MINE + `int i=int(position.y+.5);vec4 P=uPast[k*${PAST}+i];float on=step(15.,P.w),sky=step(5.,P.w),a=P.w-10.*sky,wide=mix(.30,.20+.030*position.y,sky);q=vec3(0.);n=vec3(0.,1.,0.);A=vec4(P.x+cos(a)*position.x*wide,P.y+sin(a)*position.x*wide+.09+sky*1.5,0.,0.);s=P.z+(i==0?1.5:0.);yaw=0.;
    if(on>.5){vec4 P2=uPast[k*${PAST}+min(i+1,${PAST - 1})],P1=uPast[k*${PAST}+max(i-1,0)];vec3 c1,r1,u1,c2,r2,u2,c3,r3,u3;roadFrame(P1.z,c1,r1,u1);roadFrame(P2.z,c2,r2,u2);roadFrame(P.z,c3,r3,u3);vec3 at3=c3+r3*P.x+u3*P.y,go=c1+r1*P1.x+u1*P1.y-c2-r2*P2.x-u2*P2.y,w3=normalize(cross(go,uEye-at3)+1e-4)*position.x*(.34+.035*position.y)*clamp(length(uEye-at3)*.032,.06,1.);q=vec3(dot(w3,r3),dot(w3,u3),dot(w3,cross(r3,u3)));A=vec4(P.xy,0.,0.);s=P.z;}`, paint: `
    vec3 own=mix(uP[8],uP[9],vR.w);float e=abs(vU.x),t=vU.y/${PAST - 1}.;col=(own*smoothstep(1.,.2,e)*.9+mix(own,uP[4],.5)*smoothstep(.45,.0,e)*.9*exp(-t*4.))*pow(1.-t,1.6)*mix(.45,1.,smoothstep(-6.,10.,vS))*(.7+.4*uLife);` });
  // A pool of light and a shadow under each bike.
  prop(w, { ...none, shape: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), clear: true, order: 2, items: pair, vertex: MINE + `vec4 P=uBike[k*4];float a=uBike[k*4+1].w,air=uBike[k*4+3].z;q=vec3(position.x*9.,position.x*9.*tan(a)+.05,position.z*13.);q*=1.-smoothstep(.25,.6,air);A=vec4(P.x,P.y-air*40.,0.,0.);s=P.z;yaw=0.;`, paint: `
    vec2 p=vU.xz*vec2(2.,2.);float l=length(p),dark=smoothstep(.62,.10,length(p*vec2(1.7,1.05)));vec3 own=mix(uP[8],uP[9],vR.w);col=own*.55*(1.-dark);a=max(dark*.75,smoothstep(1.,.25,l)*.38);` });
  // Sparks from the rear tires, and from the knees when they lean far over.
  const bits = []; for (let i = 0; i < 300; i++) bits.push({ at: [0, 0, 0, 0], size: [1, 1, 1, 0], r: [r(), r(), r(), i % 2] });
  prop(w, { ...none, shape: new THREE.PlaneGeometry(1, 1), glow: true, order: 7, items: bits, vertex: MINE + `float ago=fract(R.x*7.3+uTime*(1.2+R.y*.9))*.62,on=step(R.z,uBike[k*4+3].y*1.15);vec4 P=once(k,ago);float a=R.y*TAU*3.,v=3.+9.*R.x;vec2 dir=vec2(cos(a)*.9-sign(P.x)*.5,abs(sin(a))+.25)*v,at=dir*ago-vec2(0.,15.*ago*ago);at.y=abs(at.y);vec2 go=normalize(dir-vec2(0.,30.*ago));q=on*vec3(go*position.y*(.30+.55*R.x)+vec2(-go.y,go.x)*position.x*.085,0.)*(1.2-1.5*ago);A=vec4(P.x+at.x,P.y+at.y+.2,0.,0.);s=P.z-2.4+16.*ago;yaw=0.;`, paint: `col=mix(mix(uP[8],uP[9],vR.w),vec3(1.,.82,.5),.5)*smoothstep(1.,.1,length(vU.xy)*2.)*2.3;` });
  // Smoke and dust from the tires. A landing or a slammed front wheel throws up a big puff.
  const puffs = []; for (let i = 0; i < 56; i++) puffs.push({ at: [0, 0, 0, 0], size: [1, 1, 1, 0], r: [r(), r(), r(), i % 2] });
  prop(w, { ...none, shape: new THREE.PlaneGeometry(1, 1), clear: true, order: 4, items: puffs, vertex: MINE + `float ago=fract(R.x*3.7+uTime*1.15)*.85,slam=exp(-uBike[k*4+3].w*1.3);vec4 P=once(k,ago);float big=(.8+3.6*ago)*(.55+.9*slam);q=vec3(rot(R.y*6.+ago*2.)*position.xy*big*step(R.z,.35+.9*slam),0.);A=vec4(P.x+(R.y-.5)*(1.+9.*slam)*ago+sign(P.x)*ago*1.2,P.y+.5+ago*(1.2+4.*slam*R.z),0.,0.);s=P.z-2.6+5.*ago;yaw=0.;n.x=ago;`, paint: `
    float l=length(vU.xy)*2.,f=noise(vU.xy*4.+vR.xy*20.)*.6+noise(vU.xy*9.+vR.yz*20.)*.4;col=uP[2]*.55+uP[0]*.5+mix(uP[8],uP[9],vR.w)*.10*(1.-l);a=smoothstep(1.,.25,l+.5*(f-.5))*.30*smoothstep(-4.,8.,vS)*(.4+f);` });
  return at;
}

// ---------------------------------------------------------------- the little devils who run the race
// One devil, 2 high, facing the player. Parts: 0 body, 1 head, 2 eyes, 3 horns and claws, 4 ears, 5 tail, 6 right arm, 7 its lower half, 8 and 9 the left arm,
// 10 right leg, 11 its lower half, 12 and 13 the left leg, 14 what the right hand holds, 15 belt and buckles, 16 lower jaw, 17 what sits on the head.
// `fine` is 1 for the ones that come close, and less for a crowd.
export function imp({ fine = 1, held = [], hat = [] } = {}) {
  const P = [], add = (g, part = 0) => P.push([g, part]), n = k => Math.max(4, Math.round(k * fine)), limb = (pts, rs, sides = 8, steps = 5) => loft(pts, ramp(rs), { sides: n(sides), steps: Math.max(2, Math.round(steps * fine)), cap: fine > .6 });
  add(turned([[0, .58], [.22, .61], [.325, .76], [.315, .94], [.235, 1.14], [.15, 1.28], [0, 1.33]], n(14))); add(hoop(.318, .035, 0, 0, 0, n(18), 4).rotateX(Math.PI / 2).translate(0, .80, 0), 15); add(box(.13, .10, .05, 0, .80, .325), 15);
  add(ball(1, 0, 0, 0, n(16)).scale(.37, .33, .34).translate(0, 1.60, .03), 1); add(ball(1, 0, 0, 0, n(10)).scale(.25, .11, .22).translate(0, 1.375, .13), 16); add(bead(.045, 0, 1.585, .385), 3);
  for (const s of both) {
    add(ball(1, 0, 0, 0, n(9)).scale(.090, .080, .05).translate(s * .145, 1.665, .315), 2); add(limb([[s * .17, 1.84, .05], [s * .30, 1.98, .05], [s * .33, 2.16, .09], [s * .24, 2.30, .14]], [.082, .066, .042, .006], 8, 8), 3); add(loft([[s * .30, 1.62, 0], [s * .50, 1.70, -.04], [s * .68, 1.80, -.10]], t => [.085 * (1 - .85 * t), .035], { sides: n(6), steps: n(5), side: [0, 1, 0] }), 4);
    const a = s > 0 ? 6 : 8, l = s > 0 ? 10 : 12; add(limb([[s * .20, 1.17, 0], [s * .36, 1.08, .02], [s * .50, .97, .04]], [.082, .072, .060]), a); add(limb([[s * .50, .97, .04], [s * .57, .86, .12], [s * .63, .76, .20]], [.060, .060, .050]), a + 1); add(ball(.080, s * .645, .735, .215, n(8)), a + 1);
    if (fine > .6) add(hoop(.064, .018, 0, 0, 0, 12, 4).rotateX(1.1).translate(s * .595, .82, .155), 15.3); for (const k of [-1, 0, 1]) add(stalk([s * .655 + k * .035, .71, .24], [s * .68 + k * .055, .62, .31], .022, .004, 3), a + 1);
    add(limb([[s * .13, .68, 0], [s * .18, .52, .06], [s * .20, .36, .09]], [.115, .090, .070]), l); add(limb([[s * .20, .36, .09], [s * .205, .20, .02], [s * .205, .07, .0]], [.070, .058, .052]), l + 1); add(ball(1, 0, 0, 0, n(9)).scale(.095, .065, .165).translate(s * .21, .065, .07), l + 1);
  }
  add(loft([[0, .70, -.26], [0, .52, -.52], [.05, .56, -.86], [.13, .86, -1.08], [.12, 1.12, -1.05]], ramp([.070, .048, .036, .030, .022]), { sides: n(7), steps: n(14) }), 5); add(taper(.20, .20, .035, .01, .01, .118, 1.20, -1.045), 5); add(taper(.20, .09, .035, .03, .02, 0, 0, 0).rotateZ(Math.PI).translate(.118, 1.06, -1.05), 5);
  for (const [g, part = 14] of held) add(g, part); for (const [g, part = 17] of hat) add(g, part); return kit(P);
}
// The same devil for the back rows, in fifty triangles. Parts: 0 body, 1 head with a painted face, 3 horns, 6 and 8 arms.
export const impling = () => kit([[new THREE.CylinderGeometry(.16, .34, .8, 5, 1, true).translate(0, .95, 0), 0], [pearl(.36, 0, 1.58, .02), 1], ...both.flatMap(s => [[stalk([s * .18, 1.78, .02], [s * .34, 2.16, .06], .09, .01, 3), 3], [stalk([s * .18, 1.20, 0], [s * .64, .80, .16], .085, .07, 3), s > 0 ? 6 : 8]])]);
// How a devil moves. arms: right up, right elbow, left up, left elbow. legs: right hip, right knee, left hip, left knee. rest: turn of the head, nod, bend of the back, open mouth.
export const IMP = /* glsl */`
void swing(inout vec3 q,inout vec3 n,vec3 o,float a){mat2 M=rot(a);q-=o;q.xy=M*q.xy;n.xy=M*n.xy;q+=o;}
void tip(inout vec3 q,inout vec3 n,vec3 o,float a){mat2 M=rot(a);q-=o;q.yz=M*q.yz;n.yz=M*n.yz;q+=o;}
void imp(inout vec3 q,inout vec3 n,float part,vec4 arms,vec4 legs,vec4 rest,float beat){
 if(is(part,16.))q.y-=.13*rest.w;
 if(part>.5&&part<4.5||is(part,16.)||is(part,17.)){vec3 o=vec3(0.,1.34,0.);mat2 M=rot(rest.x);q-=o;q.xz=M*q.xz;n.xz=M*n.xz;q+=o;tip(q,n,o,-rest.y);swing(q,n,o,.16*sin(beat*3.14159));if(is(part,4.)){float w=max(abs(position.x)-.3,0.);q.y+=w*.5*sin(uTime*7.+beat);}}
 if(is(part,5.)){float w=max(-position.z-.26,0.);q.x+=sin(uTime*3.1+position.z*3.+beat)*.45*w;q.y+=sin(uTime*2.3+position.z*2.)*.14*w;}
 if(is(part,7.)||is(part,14.))swing(q,n,vec3(.50,.97,.04),-arms.y);if(is(part,6.)||is(part,7.)||is(part,14.))swing(q,n,vec3(.20,1.17,0.),-arms.x);
 if(is(part,9.))swing(q,n,vec3(-.50,.97,.04),arms.w);if(is(part,8.)||is(part,9.))swing(q,n,vec3(-.20,1.17,0.),arms.z);
 if(part<9.5||part>13.5)tip(q,n,vec3(0.,.70,0.),rest.z);
 if(is(part,11.))tip(q,n,vec3(.20,.36,.09),legs.y);if(is(part,10.)||is(part,11.))tip(q,n,vec3(.13,.68,0.),-legs.x);if(is(part,13.))tip(q,n,vec3(-.20,.36,.09),legs.w);if(is(part,12.)||is(part,13.))tip(q,n,vec3(-.13,.68,0.),-legs.z);}
`;
// Their paint. `seed` is GLSL for a number that picks the colors of each one. What they hold or wear is up to the world: parts 14 and 17.
export const DEVIL = (seed, hot = .5) => `
  vec3 F=dot(N,V)<0.?-N:N,skin,c;float id=hash(${seed}*71.3),e1=pow(1.-sat(dot(F,V)),2.4);skin=id<.26?mix(uP[3]*.42,uP[6]*1.3,.40):id<.60?mix(uP[7]*.75,uP[6],.35):id<.86?uP[6]*1.5+uP[0]*.6:uP[5]*.50;c=skin*(.80+.35*noise3(vU*6.+id*40.));
  if(is(vPart,0.)||is(vPart,10.)||is(vPart,12.)){vec3 wear=id<.5?vec3(.055,.055,.07):mix(uP[8],uP[9],step(.75,id))*.42;c=vU.y<.80||vPart>9.?wear*.8:mix(c,wear*(.85+.3*step(.5,fract(vU.y*9.))*step(.5,fract(id*7.))),step(.10,abs(vU.x)+.35*step(vU.z,0.)));}
  if(is(vPart,1.)||is(vPart,16.)){vec2 m=vec2(vU.x,vU.y-1.475+.42*vU.x*vU.x*-1.);float grin=step(abs(m.y+.0),.055)*step(abs(vU.x),.235)*step(.12,vU.z);c=mix(c,mix(vec3(.02,.01,.01),vec3(.80,.74,.58),step(.18,abs(fract(vU.x*13.)-.5)*2.)*step(abs(m.y),.040)),grin);c*=1.-.5*smoothstep(.16,.10,length((vU.xy-vec2(sign(vU.x)*.145,1.665))*vec2(1.,1.1)))*step(.15,vU.z);}
  if(is(vPart,3.))c=mix(vec3(.10,.08,.07),vec3(.72,.62,.48),sat((vU.y-1.85)*2.6))*(.8+.3*step(.5,fract(vU.y*16.)));if(is(vPart,15.))c=uP[5]*.8;col=lit(c,F,${hot.toFixed(2)})*1.25+(uP[1]*.30+uP[3]*.16)*e1;if(is(vPart,15.))col+=metal(uP[5]*.6,F,V,.5)*.5;
  if(is(vPart,2.)){vec2 g=vU.xy-vec2(sign(vU.x)*.145,1.665);float blink=step(.965,fract(uTime*.23+id*9.));col=mix(mix(uP[4],uP[5],.3)*(1.25+.5*uPulse.y),vec3(.02),max(smoothstep(.030,.018,abs(g.x-.02*sin(uTime*.9+id*20.)))*step(abs(g.y),.058),blink));}`;
// A face painted on a head without one, for the back rows.
export const FACE = `vec3 F=dot(N,V)<0.?-N:N;float id=hash(vR.x*71.3),e1=pow(1.-sat(dot(F,V)),2.4);vec3 skin=id<.26?mix(uP[3]*.42,uP[6]*1.3,.40):id<.60?mix(uP[7]*.75,uP[6],.35):id<.86?uP[6]*1.5+uP[0]*.6:uP[5]*.50,c=skin;if(is(vPart,0.))c=id<.5?vec3(.055,.055,.07):mix(uP[8],uP[9],step(.75,id))*.42;if(is(vPart,3.))c=vec3(.45,.38,.30);col=lit(c,F,.5)*1.2+(uP[1]*.26+uP[3]*.12)*e1;
  if(is(vPart,1.)&&vU.z>.05){vec2 g=vec2(abs(vU.x)-.15,vU.y-1.64);col=mix(col,mix(uP[4],uP[5],.3)*(1.1+.5*uPulse.y),smoothstep(.085,.055,length(g*vec2(1.,1.2)))*step(fract(uTime*.19+id*9.),.95));col*=1.-.85*step(abs(vU.y-1.46),.045)*step(abs(vU.x),.2);}`;
