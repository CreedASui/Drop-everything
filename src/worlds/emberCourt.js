// The court of a king made of basalt. The road climbs through the yard of a burning palace, between courtiers who bow, guards who
// open their halberds, and lions who breathe fire. At the far end sits the king himself, as tall as a tower, under a crown of
// nine floating blades. The road runs between his shoes.
import * as THREE from 'three';
import { world, prop, strip, sky, rand, visits, beatPlaces, SPEED } from '../shaders.js';
import { kit, box, tube, ball, hoop, taper, spin, sheet, stalk, finger, pearl, turned, loft, ramp } from '../kit.js';
import { moves, slams, FALL } from '../rides.js';
import { hand, lion, crownPoint } from './giants.js';
import { ONBOARD, FLIES, ALOFT, FACING, crest } from './crown-of-cinders-parts.js';

const PALETTES = [
  // shadow, moonlight, smoke, fire A, fire B, gold, marble, cloth
  ['#1a2033', '#bcd2ff', '#6a2c24', '#ff3a1c', '#ff8c2c', '#f0ad44', '#434a5e', '#a01626'],     // vermilion, graphite and cold blue
  ['#1c1430', '#d6c8ff', '#4c2c80', '#ff9a30', '#ffcb60', '#f4b850', '#453a5c', '#5a2492'],     // funeral violet and ember gold
];
const TAU = Math.PI * 2, both = [-1, 1], STEP = 2.4, RISE = .72, FAR = 222;      // the stairs on both sides, and where the king waits

const LIGHT = /* glsl */`
// Cold moonlight from the upper left, and fire from below and from the right. They keep their places when the board turns over.
vec3 lit(vec3 c,vec3 N,float h){N=uSky*N;return c*(uP[0]*(1.15+.75*N.y)+uP[1]*(.07+.80*sat(dot(N,normalize(vec3(-.70,.60,.38)))))+mix(uP[3],uP[4],.55)*(.34*sat(dot(N,normalize(vec3(.86,-.10,.40))))+.22*sat(.25-N.y))*(.45+.65*exp(-max(h,0.)*.045))*(.92+.08*sin(uTime*7.+h*.7)));}
vec3 gild(vec3 N,vec3 V,float h){vec3 R=reflect(-V,N);return lit(uP[5],N,h)*1.1+mix(uP[5],vec3(1.),.3)*pow(sat(dot(R,normalize(vec3(-.55,.60,.55)))),10.)*.8+uP[4]*pow(sat(dot(R,normalize(vec3(.8,-.2,.5)))),7.)*.45;}
// How far it is to the nearest crack between broken tiles.
float cell(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=vec2(hash2(i+g+.5),hash2(i+g+57.5))*.84+.08,d=g+o-f;float r=dot(d,d);if(r<a){b=a;a=r;}else b=min(b,r);}return sqrt(b)-sqrt(a);}
float split(vec3 p){return smoothstep(.024,.0,abs(noise3(p*.62+3.)*.72+noise3(p*1.9)*.28-.5))*smoothstep(.36,.66,noise3(p*.23+9.));}
vec3 basalt(vec3 p){float n=noise3(p*.45)*.5+noise3(p*1.5)*.3+noise3(p*4.6)*.2;return uP[6]*(.45+1.15*n);}
// What glows inside a crack: hotter with the bass.
vec3 magma(float k){return mix(uP[3],uP[4],.35+.5*k)*k*(.9+1.5*uLife*(.35+.65*uMusic.x)+1.1*uTension);}
float curl(vec2 p){float r=length(p),a=atan(p.y,p.x)/TAU,k=abs(fract(log2(max(r,.03))*1.30-a)-.5);return smoothstep(.19,.10,k-.05*sin(a*TAU*9.)*r)*smoothstep(1.02,.94,r)*step(.05,r);}
// A flame. p.x runs from -1 to 1 across it and p.y from 0 to 1 up.
vec3 fire(vec2 p,float seed){vec2 q=vec2(p.x*1.5+seed*9.,p.y*2.1-uTime*2.1+seed*7.);float n=noise(q)*.6+noise(q*2.4+3.)*.4,w=.98*pow(1.-p.y,.72)*smoothstep(-.06,.15,p.y),f=sat((1.-abs(p.x+(n-.5)*p.y*1.5)/max(w,.04))*1.35-p.y*.30+(n-.48)*1.1);return mix(uP[3]*.9,mix(uP[4],vec3(1.,.90,.64),smoothstep(.62,1.,f)*.75),smoothstep(.12,.70,f))*f*smoothstep(.02,.20,f)*1.25;}
// Fur with black tails on it, the cloth of kings.
vec3 ermine(vec2 p){vec2 g=vec2(p.x+.5*mod(floor(p.y),2.),p.y),f=fract(g)-.5;float t=smoothstep(.16,.08,length(vec2(f.x*(1.3+f.y),f.y*.55)))*step(-.36,f.y);return mix(vec3(.80,.78,.80)*(.8+.3*noise(p*9.)),vec3(.05,.04,.05),t);}
`;

// The face of the king: a round shape with brows, eyes, a long nose, lips and a chin pushed out of it.
const near = (x, at, w) => Math.exp(-(((x - at) / w) ** 2));
function features(a, y) {
  const e = Math.abs(a), nose = y < .30 && y > -.20 ? Math.min(1, (.30 - y) / .36) ** 1.2 * Math.min(1, (y + .20) / .07) : 0;
  return .36 * nose * near(a, 0, .12 + .05 * (1 - Math.min(1, Math.abs(y + .1) * 4))) + .10 * near(e, .34, .25) * near(y, .31, .075) - .13 * near(e, .36, .17) * near(y, .155, .085) + .08 * near(e, .62, .26) * near(y, -.06, .18) + .065 * near(a, 0, .25) * near(y, -.335, .035) - .075 * near(a, 0, .30) * near(y, -.405, .025) + .07 * near(a, 0, .21) * near(y, -.47, .04) + .12 * near(a, 0, .26) * near(y, -.80, .13) - .035 * near(e, .36 + (.1 - y) * .2, .06) * near(y, -.24, .16);
}
const skull = (a, y, R, H) => { const w = y > 0 ? Math.sqrt(Math.max(0, 1 - (y * .93) ** 2.6)) : Math.max(.0, 1 - .42 * (-y) ** 2.1) * Math.sqrt(Math.max(0, 1 - (-y * .985) ** 9)), k = features(a, y); return [Math.sin(a) * R * (w + k * .55), y * H, Math.cos(a) * R * (w * .96 + k)]; };
// The hair of the king: rolls of stone, each one a spiral.
const roll = (x, y, z, k, s) => { const pts = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * TAU * 1.45, R = 2.25 * (1 - i / 14 * .80); pts.push([x + s * Math.cos(a + .6) * R * k, y + Math.sin(a + .6) * R * k, z + i * .05]); } return loft(pts, t => [3.0 * k * (1 - .25 * t), .66 * k * (1 - .35 * t)], { sides: 7, steps: 20, side: [0, 0, 1], cap: true }); };

// Parts: 0 stone, 1 dark stone, 3 cloth, 4 fur, 5 gold, 6 throne, 7 stockings, 8 shoes, 9 red heels, 10-14 and 20-24 fingers and nails of both hands,
// 15 lace, 17 golden lions, 30 face, 31 eyes, 32 hair, 33 moustache.
function king() {
  const P = [], add = (g, part) => P.push([g, part]);
  // the throne: a gate for the road, arms with lions, and a back with a sun behind the head
  for (const s of both) {
    add(box(12.5, 17, 24, s * 14.9, 8.5, -5), 6); add(box(7.2, 6, 25, s * 21.2, 22.5, -2), 6); add(box(8, .8, 26, s * 21.2, 25.9, -2), 5); add(box(13, .8, 24.6, s * 14.9, 17.3, -5), 5);
    add(turned([[2.9, 0], [2.9, 1.5], [1.7, 2.5], [2.5, 7], [1.5, 12], [2.3, 15], [2.7, 17]], 10).translate(s * 20.6, 0, 9.5), 5); add(turned([[2.4, 17], [1.9, 30], [1.5, 50], [2.6, 52], [1.2, 55], [2.2, 58], [0, 62]], 10).translate(s * 20.5, 0, -16), 5);
    for (const [g, part] of lion()) if (part !== 2) add(g.scale(2.2, 2.2, 2.2).translate(s * 21.2, 15.4, 9.5), part === 3 ? 31 : 17);
  }
  add(box(18, 4.5, 24, 0, 18.7, -5), 6); add(box(39, 44, 3.5, 0, 38, -17.5), 6); add(tube(19.5, 19.5, 3.5, 0, 0, 0, 30).rotateX(Math.PI / 2).translate(0, 58, -17.5), 6); add(hoop(19.5, .9, 0, 58, -15.6, 40, 6), 5);
  for (let i = 0; i < 36; i++) { const a = i / 36 * TAU, L = i % 2 ? 7.5 : 11.5; add(taper(1.7, L, .9, .12, .2).translate(0, 10.5 + L / 2, 0).rotateZ(a).translate(0, 51, -14.6), 5); } add(hoop(10.5, 1.0, 0, 51, -14.4, 32, 6), 5); add(tube(10.3, 10.3, .8, 0, 0, 0, 32).rotateX(Math.PI / 2).translate(0, 51, -14.9), 34);
  // legs, stockings, garters and shoes
  for (const s of both) {
    add(loft([[s * 6.5, 24, -6], [s * 9.5, 26.2, 3], [s * 12.2, 26, 10.5]], ramp([6.2, 6.8, 4.9]), { sides: 14, steps: 9, cap: true }), 3); add(loft([[s * 12.2, 25.5, 11], [s * 13.2, 16, 13.4], [s * 13.9, 8, 12.4], [s * 14.0, 3.6, 12.2]], ramp([4.5, 4.3, 4.5, 3.3, 2.5]), { sides: 13, steps: 12 }), 7);
    add(hoop(4.6, .55, 0, 0, 0, 18, 6).rotateX(Math.PI / 2).translate(s * 12.4, 22.4, 11.6), 5); for (const k of both) add(ball(1, 0, 0, 0, 8).scale(1.7, .9, .7).rotateZ(k * .5).translate(s * 12.4 + k * 1.6, 22.4, 16.2), 5);
    add(loft([[s * 14, 3.8, 9.4], [s * 14, 3.5, 14], [s * 14.3, 2.3, 19.5], [s * 14.6, 1.6, 24.5]], t => [ramp([2.9, 3.2, 3.5, 2.9])(t), ramp([2.6, 2.6, 1.9, 1.3])(t)], { sides: 12, steps: 10, side: [1, 0, 0], cap: true }), 8); add(taper(3.6, 2.6, 3.4, 4.4, 4.2, s * 14, .5, 9.6), 9); add(box(4.2, 3.4, .7, s * 14.15, 4.9, 16.9), 5); add(box(2.6, 1.9, .9, s * 14.15, 4.95, 17.0), 8);
  }
  // body, mantle and collar
  add(loft([[0, 20, -5], [0, 27, -4.5], [0, 34, -3.6], [0, 41, -4.2], [0, 45.5, -5]], t => [ramp([10.5, 9.6, 11.4, 12.6, 6.5])(t), ramp([6.4, 6.6, 7.4, 6.8, 4.6])(t)], { sides: 20, steps: 14, side: [1, 0, 0] }), 3);
  add(sheet((u, v) => { const a = (u - .5) * 4.5, R = 7.4 + 13.5 * v ** .75 + 1.3 * v * Math.cos(a * 11); return [Math.sin(a) * R * (1.02 - .1 * v), 46.5 - 2.5 * v - 27 * v ** 1.5, -Math.cos(a) * R * .55 - 4.5 + 2.2 * v]; }, 52, 12), 3); add(sheet((u, v) => { const a = (u - .5) * 4.9, R = 6.6 + 8.2 * v ** .8; return [Math.sin(a) * R, 47.4 - .5 * v - 7.5 * v ** 1.7, -Math.cos(a) * R * .72 - 4.2 + 1.2 * v]; }, 40, 6), 4);
  for (let i = 0; i < 4; i++) add(sheet((u, v) => [(u - .5) * (4.4 + i * .5) * (.5 + .9 * v), 42.4 - i * 2.3 - v * 3.4, 2.9 + i * .35 + .8 * v + .35 * Math.sin(u * 22) * v], 16, 3), 15);
  for (const s of both) {
    add(loft([[s * 11.5, 42.8, -4.2], [s * 17.5, 38.5, -3.8], [s * 21.6, 31.5, -5], [s * 21.4, 29.6, 1.5]], ramp([4.9, 5.3, 4.9, 4.6]), { sides: 14, steps: 12 }), 3); add(loft([[s * 21.4, 29.7, .8], [s * 21.3, 29.3, 4.6]], () => 5.1, { sides: 14, steps: 2 }), 5);
    add(sheet((u, v) => { const a = u * TAU, R = 3 + 3.2 * v; return [s * 21.3 + Math.cos(a) * R, 29.2 + Math.sin(a) * R, 4.9 + .9 * v + .7 * v * Math.sin(a * 11)]; }, 66, 2), 15);
    for (const [g, part] of hand(8.2, [-.62, -.34, -.06, .22, .46], [[.05, 1.10, -1.0], [.06, 1.12, -1.2], [.06, 1.12, -1.35]])) if (part === 0 || part > 9 || part === 3 && !g.done) { g.scale(s, 1, 1); if (s < 0) { const n = g.index.array; for (let i = 0; i < n.length; i += 3) [n[i], n[i + 1]] = [n[i + 1], n[i]]; g.computeVertexNormals(); } add(g.translate(s * 21.2, 20.6, 9.2), part === 0 ? 0 : part === 3 ? 5 : part); }
  }
  // the head
  add(sheet((u, v) => { const [x, y, z] = skull((u - .5) * 3.7, v * 2 - 1, 5.9, 8.0); return [x, 51.5 + y, z - 1.2]; }, 46, 44), 30);
  for (const s of both) { const [x, y, z] = skull(s * .36, .155, 5.9, 8.0); add(ball(1, 0, 0, 0, 12).scale(1.12, .62, .8).translate(x, 51.5 + y, z - 1.55), 31); add(loft([[s * .3, 49.15, 5.9], [s * 1.5, 48.9, 5.7], [s * 2.7, 49.3, 4.9], [s * 3.3, 50.1, 4.3]], t => .36 * (1 - .7 * t), { sides: 6, steps: 8, cap: true }), 33); }
  add(ball(1, 0, 0, 0, 16).scale(8.0, 9.2, 6.4).translate(0, 53.5, -4.6), 32);
  for (const s of both) for (const [x, y, z, k] of [[3.3, 60.6, .2, 1.18], [7.4, 59.4, -.8, 1.15], [9.2, 55.0, -.6, 1.08], [6.7, 56.2, 2.2, .72], [10.2, 50.5, -.4, 1.08], [7.0, 51.6, 2.4, .76], [10.5, 46.0, .1, 1.05], [7.2, 47.0, 2.9, .82], [9.9, 41.8, 1.2, 1.0], [6.5, 42.8, 3.7, .82], [8.7, 38.2, 2.4, .92], [6.0, 39.4, 4.3, .7]]) add(roll(s * x, y, z, k, s), 32);
  return kit(P);
}

// A lady of the court, with a mask, a tower of hair and a fan. Parts: 1 dress, 2 mask, 3 hair, 4 arms, 5 fan, 6 gold.
const lady = () => kit([[turned([[1.02, 0], [1.05, .10], [.86, .52], [.52, 1.02], [.20, 1.36], [.27, 1.62], [.22, 1.88], [.07, 2.02]], 14), 1], [turned([[1.05, .05], [1.09, .14], [1.0, .2]], 14), 6], [ball(.205, 0, 2.22, 0, 9), 2], [turned([[.17, 2.26], [.28, 2.40], [.27, 2.80], [.19, 3.14], [0, 3.24]], 9).translate(0, 0, -.05), 3], [pearl(.09, .12, 3.26, 0), 6], [stalk([.25, 1.80, 0], [.46, 1.42, .26], .085, .06, 5), 4], [stalk([.46, 1.42, .26], [.24, 1.62, .52], .06, .05, 5), 4], [stalk([-.25, 1.80, 0], [-.46, 1.42, .26], .085, .06, 5), 4], [stalk([-.46, 1.42, .26], [-.22, 1.30, .50], .06, .05, 5), 4], [sheet((u, v) => { const a = (u - .5) * 2.5; return [.24 + Math.sin(a) * v * .58, 1.62 + Math.cos(a) * v * .58, .54 + .03 * Math.sin(u * 38)]; }, 12, 1), 5]]);
// A gentleman with a cane and a feathered hat.
const lord = () => kit([[stalk([-.14, 0, 0], [-.13, .95, 0], .085, .13, 6), 7], [stalk([.14, 0, 0], [.13, .95, 0], .085, .13, 6), 7], [ball(1, 0, 0, 0, 7).scale(.10, .07, .19).translate(-.14, .06, .07), 6], [ball(1, 0, 0, 0, 7).scale(.10, .07, .19).translate(.14, .06, .07), 6], [turned([[.54, .58], [.44, .92], [.27, 1.28], [.33, 1.68], [.25, 1.94], [.08, 2.05]], 12), 1], [ball(.205, 0, 2.25, 0, 9), 2], [ball(1, 0, 0, 0, 9).scale(.31, .36, .25).translate(0, 2.22, -.10), 3], [turned([[.50, 2.46], [.24, 2.50], [.21, 2.70], [0, 2.74]], 12), 1], [loft([[.1, 2.55, .2], [.25, 2.85, -.1], [.1, 2.95, -.5], [-.05, 2.75, -.8]], t => .11 * (1 - .6 * t), { sides: 5, steps: 6 }), 5], [stalk([.29, 1.82, 0], [.54, 1.40, .18], .09, .065, 5), 4], [stalk([.54, 1.40, .18], [.58, 1.25, .48], .065, .05, 5), 4], [stalk([-.29, 1.82, 0], [-.52, 1.42, .15], .09, .065, 5), 4], [stalk([-.52, 1.42, .15], [-.20, 1.45, .40], .065, .05, 5), 4], [stalk([.58, 0, .5], [.58, 1.38, .5], .025, .03, 5), 6], [pearl(.07, .58, 1.42, .5), 6], [box(.09, .62, .04, 0, 1.45, .32), 6]]);
// An armored guard as tall as a house. Parts: 0 armor, 1 glowing visor, 2 cloth, 6 gold, 8 the halberd.
function guard() {
  const P = []; for (const s of both) P.push([turned([[.20, 0], [.17, .12], [.13, .45], [.17, .62], [.14, .70]], 9).translate(s * .22, 0, 0), 0], [turned([[.15, .68], [.21, .95], [.19, 1.12]], 9).translate(s * .2, 0, 0), 0], [ball(.15, s * .21, .69, .05, 8), 6], [ball(1, 0, 0, 0, 8).scale(.15, .10, .28).translate(s * .22, .07, .1), 0], [ball(1, 0, 0, 0, 10).scale(.26, .22, .26).translate(s * .48, 1.78, 0), 0], [hoop(.24, .03, 0, 0, 0, 14, 4).rotateX(1.2).translate(s * .48, 1.72, 0), 6]);
  P.push([turned([[.44, .92], [.40, 1.12], [.27, 1.25], [.38, 1.62], [.34, 1.86], [.12, 1.96]], 12).scale(1, 1, .78), 0], [turned([[.47, .90], [.50, .94], [.45, 1.0]], 12).scale(1, 1, .8), 6], [turned([[.17, 1.92], [.22, 2.02], [.24, 2.22], [.19, 2.40], [.06, 2.48], [0, 2.50]], 12), 0], [box(.30, .045, .1, 0, 2.20, .185), 1], [box(.04, .22, .09, 0, 2.14, .20), 6], [loft([[0, 2.46, -.05], [0, 2.78, -.14], [0, 2.84, -.42], [0, 2.58, -.72], [0, 2.20, -.80]], t => [.07, .15 * (1 - .6 * t)], { sides: 6, steps: 10, side: [1, 0, 0] }), 2], [sheet((u, v) => [(u - .5) * (.72 + .55 * v), 1.84 - 1.72 * v, -.30 - .28 * v + .06 * Math.cos(u * 19) * v], 12, 6), 2],
    [loft([[.50, 1.76, 0], [.70, 1.44, .10], [.62, 1.32, .42]], () => .11, { sides: 8, steps: 7 }), 0], [ball(.12, .60, 1.33, .48, 8), 0], [loft([[-.50, 1.76, 0], [-.68, 1.40, .06], [-.46, 1.14, .30]], () => .11, { sides: 8, steps: 7 }), 0], [ball(.12, -.44, 1.12, .32, 8), 0],
    [stalk([.62, 0, .5], [.62, 3.3, .5], .038, .034, 6), 8.01], [sheet((u, v) => { const a = (v - .5) * 2.1; return [.66 + u * (.34 + .16 * Math.cos(a * 1.5)), 2.92 + Math.sin(a) * (.10 + .34 * u), .5]; }, 3, 8), 8], [taper(.12, .62, .05, .005, .01, .62, 3.55, .5), 8], [finger([.58, 2.94, .5], [.28, 2.82, .5], .05, 5), 8], [pearl(.07, .62, 2.62, .5), 8.02]);
  return kit(P);
}
// A column twisted like a rope, with a golden vine.
function column() {
  const H = 25, swirl = (a, y, R) => { const t = y * .62, o = .62 * Math.min(1, y / 4, (H - y) / 4); return [Math.cos(a) * R + Math.cos(t) * o, y, Math.sin(a) * R + Math.sin(t) * o]; };
  const leaves = Array.from({ length: 5 }, (_, i) => { const a = i / 5 * TAU; return [taper(1.3, 1.9, .35, .4, .3, 0, 0, 0, .55).rotateY(a).translate(Math.sin(a) * 1.5, H + .4, Math.cos(a) * 1.5), 1]; });
  return kit([[sheet((u, v) => swirl(-u * TAU, v * H, 1.45 + .20 * Math.cos(u * TAU * 2 + v * 30)), 10, 19), 0], [sheet((u, v) => swirl(v * H * .62 * 1.0 + 2.2 + (u - .5) * .42, .6 + v * (H - 1.2), 1.74), 1, 30), 1], [turned([[2.7, -3.6], [2.7, -2.4], [2.2, -2.1], [2.6, -.7], [1.5, .5]], 8), 0], [turned([[1.3, H - .6], [1.9, H + .5], [2.7, H + 1.5], [2.7, H + 2.2], [0, H + 2.2]], 8), 1], ...leaves, [turned([[.5, H + 2.1], [.7, H + 2.6], [2.1, H + 4.1]], 8), 1]]);
}
const brazier = () => kit([[turned([[.35, 1.5], [.9, 1.75], [1.15, 2.3], [1.05, 2.35], [.8, 2.1], [0, 2.0]], 12), 0], ...[0, 1, 2].flatMap(i => { const a = i / 3 * TAU + .5, x = Math.cos(a), z = Math.sin(a); return [[loft([[x * .9, 2.0, z * .9], [x * .75, 1.1, z * .75], [x * .85, .4, z * .85], [x * 1.1, .05, z * 1.1]], t => .11 + .03 * t, { sides: 5, steps: 6, cap: true }), 0], [pearl(.17, x * 1.05, 2.2, z * 1.05), 1]]; }), ...Array.from({ length: 7 }, (_, i) => [pearl(.30, Math.cos(i * 2.4) * .2 * Math.sqrt(i) * 1.3, 2.22 + (i % 3) * .08, Math.sin(i * 2.4) * .2 * Math.sqrt(i) * 1.3), 2])]);

export function emberCourt(song) {
  // The board flies over the bowing court and rolls. Burning pieces of the palace come down beside it.
  const fly = moves(song, 'emberCourt', [{ bar: 2, beats: 8, up: 13, spin: 1, visit: 0 }, { bar: 6, shake: 1, visit: 0 }, { bar: 8, beats: 4, up: 7, visit: 0 }, { bar: 0, from: 14, visit: 1 }, { bar: 2, shake: 1, visit: 1 }, { bar: 4, beats: 5, up: 8, visit: 1 }, { bar: 1, beats: 8, up: 13, spin: -1, visit: 2 }, { bar: 5, shake: 1, visit: 2 }], 'tall');
  const stays = visits(song, 'emberCourt'), r = rand(1661), w = world({
    palettes: PALETTES, fog: [84, 275], ride: fly, board: 'mix(uP[3],uP[4],.5+.5*sin(d*.05))',
    haze: `return mix(uP[2]*.85,uP[0]*.60,smoothstep(.0,.30,d.y));`,
    turn: d => .20 * Math.sin(d * .0051 + 2) + .05 * Math.sin(d * .017), climb: d => .07 * Math.sin(d * .0067 + 1) + .03 * Math.sin(d * .021), bank: d => .09 * Math.sin(d * .0079),
  });
  const K = SPEED / 28, big = fly.list.filter(m => m.track && m.ride !== 'corkscrew'), fuses = big.flatMap(m => (m.ride === 'spring' ? [[.12, .26], [.56, .74]] : [[.14, .5]]).map(([a, b]) => [(m.from + (m.to - m.from) * a) / SPEED, fly.meet(m.from + (m.to - m.from) * b)[2]]));      // when and where the court catches fire below a ride
  // How hot the ornaments of the court are at the place d: the fire runs along them in both directions, and dies down.
  w.glsl += LIGHT + `float blaze(float d){float b=0.,T;${fuses.map(([t, z]) => `T=uCam/uSpeed-${t.toFixed(3)}-abs(d-${z.toFixed(1)})/${(46 * K).toFixed(1)};if(T>0.)b=max(b,exp(-T*.13)*(.95+1.4*exp(-T*4.)));`).join('')}return b;}\n`; w.move = FLIES; const HIT = k => `hitLight(0.,vS,1.)*${k}`, BOW = 'smoothstep(74.,40.,s)*(1.-.75*smoothstep(.55,.9,uLife))', ROAR = 'step(.5,uVisit+step(12.34,uStay))*pow(uPulse.z,.7)*(.4+.6*uLife)';

  // Broken marble with dark seams. Here and there fire shows in them, and it widens with the bass.
  strip(w, { left: -58, right: 58, y: -.55, across: 12, paint: `
    float e=abs(x),n=noise(vec2(x,d)*.5);vec2 fan=vec2(x*.9,d+e*e*.016);float k=cell(fan*.155),hot=smoothstep(.50,.72,noise(vec2(x*.05+7.,d*.031)))*smoothstep(5.2,7.5,e),wide=.012+.05*uMusic.x*uLife+.03*uTension;vec3 m=uP[6]*(.26+.34*n)*(.7+.6*hash2(floor(fan*.155)+3.));float vein=smoothstep(.035,.0,abs(noise(vec2(x,d)*.30+4.)-.5));m=mix(m,uP[1]*.34,vein*.45);
    col=lit(m,transpose(uSky)*vec3(0.,1.,0.),.4);col=mix(col,vec3(0.),.75*smoothstep(.055,.02,k));col+=magma(smoothstep(wide+.022,wide*.4,k)*hot);
    float in1=smoothstep(.16,.10,abs(e-5.25)),in2=curl(vec2(mod(d,3.4)-1.7,(e-6.6)*(mod(floor(d/3.4),2.)*2.-1.))/1.15);col=mix(col,uP[5]*(.22+.26*uP[1]),sat(in1+in2*.8)*.75);col+=hitLight(0.,s,1.)*exp(-e*.06)*.14;` });
  strip(w, { left: -4.7, right: 4.7, y: 0, clear: true, order: 3, paint: `
    float e=abs(x),ln=fwidth(x),k=cell(vec2(x,d)*.20+3.);col=mix(uP[6],uP[0],.5)*(.20+.10*noise(vec2(x*2.,d)))*(1.-.5*smoothstep(.05,.015,k));a=.90;col+=uP[5]*.42*laneLines(x,ln);col+=uP[1]*.05*pow(sat(.5+.5*sin(x*4.+d*.1)),6.);
    float on=step(s,uMeter*150.);col+=mix(uP[3],uP[5],on)*smoothstep(.2+ln,.05,abs(e-4.5))*(1.15+1.7*on);col+=hitLight(x,s,0.);` });

  // Stairs on both sides, up to the columns. On the second visit they rise out of the floor.
  const stairs = []; for (let i = 0; i < 30; i++) for (const s of both) stairs.push({ at: [s * 8, -.55, i * 10 + 5, s > 0 ? 0 : Math.PI], size: [1, 1, 1, 0], r: [r(), s, i, 0] });
  const BUCKLE = `float wave=(R.y<0.?1.:-1.)*.0+A.z*.02,bk=step(.5,uVisit)*step(uVisit,1.5)*(1.-smoothstep(.0,2.2,uStay-fract(wave)*.5));`;
  prop(w, { shape: kit(Array.from({ length: 6 }, (_, i) => [box(STEP * (6 - i), RISE, 10.06, STEP * i + STEP * (6 - i) / 2, RISE * (i + .5), 0), i]).concat([[box(38, RISE * 6, 10.06, STEP * 6 + 19, RISE * 3, 0), 6]])), items: stairs, vertex: BUCKLE + `q.y-=bk*${(RISE * 6).toFixed(2)}*(.3+.14*min(part,5.));R.w=s+uCam;`, paint: `
    vec3 P=vec3(vU.x,vU.y,vU.z+vR.z*10.);float up=step(.5,(uSky*N).y),k=up>.5?cell(P.xz*.21+vR.y*9.):1.,edge=up*smoothstep(.16,.06,vU.x-vPart*${STEP.toFixed(2)})+(1.-up)*smoothstep(.10,.03,abs(fract(vU.y/${RISE.toFixed(2)})-.86));vec3 m=uP[6]*(.42+.42*noise(P.xz*.6))*(up>.5?1.:.6)*(.8+.4*hash2(floor(P.xz*.21)));col=lit(m,N,vU.y)*(1.-.6*smoothstep(.05,.015,k)*up);col=mix(col,gild(N,V,2.)*.8,edge*.8);
    if(up<.5){vec2 f=vec2(mod(P.z,2.4)-1.2,(fract(vU.y/${RISE.toFixed(2)})-.42)*${RISE.toFixed(2)}*3.2)/1.1;col=mix(col,gild(N,V,2.)*.5,curl(f)*.45*smoothstep(90.,40.,vS));}if(vPart>5.5&&up>.5){float d=vR.w-vR.y*vU.z,x=vU.x-32.5;vec2 o=vec2(mod(d,24.)-12.,x*(mod(floor(d/24.),2.)*2.-1.))/11.6;float orn=max(curl(o),max(smoothstep(.34,.20,abs(abs(x)-13.3)),smoothstep(.55,.30,abs(length(vec2(mod(d+12.,24.)-12.,abs(x)-9.))-2.2))));col=mix(col,gild(N,V,2.)*.45,orn*.5);float hot=blaze(d);col+=(mix(uP[3],uP[4],sat(hot*.7))*orn*(.75+.25*noise(vec2(d*1.5,x*1.5-uTime*3.)))+uP[3]*.05)*hot;}col+=${HIT('.16')};` });

  // The court. Everyone bows when the player comes by, and cheers when the crowd goes wild.
  const ladies = [], lords = []; for (let i = 0; i < 300; i++) { const s = i % 2 ? 1 : -1, row = Math.floor(r() * 5), d = i; if (r() < .68) (r() < .5 ? ladies : lords).push({ at: [s * (8 + STEP * (row + .55)), RISE * (row + 1) - .55, d + r() * .5, -s * (1.15 + r() * .35)], size: [1.18, 1.1 + r() * .22, 1.18, 0], r: [r(), s, row, r()] }); }
  const COURT = BUCKLE + `A.y-=bk*${(RISE * 6).toFixed(2)}*(.3+.14*R.z);float bow=${BOW}*(.85+.25*sin(uBar*TAU+R.x*2.)),ch=smoothstep(.55,.9,uLife),waist=smoothstep(1.02,1.30,position.y);vec2 o=vec2(1.1,0.),m=q.yz-o;mat2 B2=rot(-bow*1.05*waist);q.yz=B2*m+o;n.yz=B2*n.yz;q.y-=bow*.14;
    if(is(part,4.)||is(part,5.)){float up=ch*(.55+.45*sin(uBar*TAU*2.+R.x*9.)),sd=sign(position.x+.001);if(abs(position.x)>.2||is(part,5.)){vec2 h2=q.xy-vec2(sd*.27,1.84);mat2 C=rot(-sd*up*2.1);q.xy=C*h2+vec2(sd*.27,1.84);}}q.y+=ch*abs(sin(uBar*TAU*2.+R.x*6.))*.16;
    if((is(part,3.)||position.y>2.40)&&!is(part,2.)){float T=((38.-s)/uSpeed-R.w*.10)*smoothstep(17.,10.,uRide.y);if(T>0.){vec3 o3=vec3(0.,2.7*B.y,0.),m3=q-o3;tumble(m3,n,T*(4.+3.*R.x)*(R.w-.5),-T*(3.+2.*R.w));q=m3+o3+vec3((R.w-.5)*3.*T,(8.+2.5*R.x)*T-5.2*T*T,-3.5*T);}}`;      // the wind of the board takes their wigs and hats
  const NOBLE = `vec3 F=dot(N,V)<0.?-N:N,P=vU*3.+vR.x*40.,c1=hash(vR.x*71.)<.45?uP[7]:hash(vR.x*71.)<.75?uP[6]*1.3:mix(uP[0]*2.,uP[1],.3),c;float fold=.72+.28*sin(atan(vU.x,vU.z)*15.);c=c1*fold;if(is(vPart,1.)&&vU.y<.6)c=mix(c,c1*1.3,step(.5,fract(vU.y*3.+.2*sin(atan(vU.x,vU.z)*8.))));
    if(is(vPart,3.))c=vec3(.66,.64,.68)*(.65+.35*sin(vU.y*36.));if(is(vPart,4.))c=c1*.9;if(is(vPart,7.))c=vec3(.62,.60,.66);col=lit(c,F,1.5);if(is(vPart,2.)){col=gild(F,V,1.);if(vU.z>.06){float ex=abs(abs(vU.x)-.075),ey=abs(vU.y-2.25);if(ex<.045&&ey<.026)col=uP[4]*(.8+1.2*uLife);if(length((vU.xy-vec2(0.,2.14))*vec2(1.,1./(.3+1.3*uMusic.y)))<.045)col=vec3(.02);}}
    if(is(vPart,5.)){col=lit(mix(c1,uP[5],step(.5,fract(length(vU.xy-vec2(.24,1.62))*6.))),F,1.);}if(is(vPart,6.))col=gild(F,V,1.);col+=${HIT('.20')};col*=mix(.55,1.,smoothstep(-2.,34.,vS));`;
  prop(w, { shape: lady(), items: ladies, double: true, vertex: COURT, paint: NOBLE }); prop(w, { shape: lord(), items: lords, double: true, vertex: COURT, paint: NOBLE });

  // Twisted columns on the beat, with fire on top, and torn banners between them.
  const beats = beatPlaces(song, 'emberCourt', 2), posts = beats.flatMap((d, i) => both.map(s => ({ at: [s * 29, RISE * 6 + 3, d, s * .4], size: [1, 1, 1, 0], r: [r(), s, i, 0] })));
  prop(w, { shape: column(), loop: 0, double: true, items: posts, paint: `vec3 F=dot(N,V)<0.?-N:N,P=vU+vR.x*50.;col=is(vPart,1.)?gild(F,V,vU.y):lit(basalt(P)*1.15,F,vU.y*.6)+magma(split(P*.8))*.8;col+=${HIT('.14')};` });
  const fires = [], bowls = []; for (let i = 0; i < 8; i++) for (const s of both) bowls.push({ at: [s * 6.9, -.5, i * 37.5 + 6, 0], size: [1.05, 1.05, 1.05, 0], r: [r(), s, 0, 0] });
  prop(w, { shape: brazier(), items: bowls, paint: `col=is(vPart,2.)?mix(uP[3],uP[4],noise(vU.xz*4.+uTime))*(1.2+.5*uPulse.x):is(vPart,1.)?gild(N,V,1.):lit(uP[6]*.9,N,1.)+uP[4]*.5*smoothstep(1.6,2.4,vU.y);col*=mix(.6,1.,passing(vS));` });
  const FLAME = `col=fire(vec2(vU.x*2.,vU.y),vR.x)*(.75+.5*uLife+.35*uPulse.x*uLife)*mix(.45,1.,passing(vS));`, pane = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0);
  prop(w, { shape: pane, items: bowls.map(b => ({ ...b, at: [b.at[0], 1.7, b.at[2], 0], size: [3.0, 4.6, 1, 0] })), glow: true, order: 6, vertex: 'q.y*=1.+.25*uPulse.x*uLife;', paint: FLAME });
  prop(w, { shape: pane, loop: 0, items: posts.map(b => ({ ...b, at: [b.at[0], b.at[1] + 28.4, b.at[2], 0], size: [5.5, 9, 1, 0] })), glow: true, order: 6, vertex: 'q.y*=1.+.25*uPulse.x*uLife;', paint: FLAME });
  const cloth = []; beats.slice(1).forEach((d, i) => { const mid = (d + beats[i]) / 2; if (d - beats[i] < 90) for (const s of both) cloth.push({ at: [s * 26, 25, mid, -s * .42], size: [1, 1, 1, 0], r: [r(), s, i % 2, 0] }); });
  prop(w, { shape: kit([[sheet((u, v) => [(u - .5) * 7.6, -v * 19, 0], 7, 12), 0], [spin(tube(.16, .16, 9.2, 0, 0, 0, 6), 'z', Math.PI / 2), 1], [pearl(.4, 4.7, 0, 0), 1], [pearl(.4, -4.7, 0, 0), 1]]), loop: 0, double: true, items: cloth, vertex: `float fall=-position.y/19.;if(is(part,0.)){q.z+=(sin(uTime*1.7+position.y*.45+R.x*20.)*.9+sin(uTime*2.9+position.x*.8+R.x*9.)*.35)*fall;q.x+=sin(uTime*1.1+position.y*.3+R.x*9.)*.5*fall;n.xz+=vec2(.35*cos(uTime*2.9+position.x*.8+R.x*9.)*fall,0.);}`, paint: `
    vec3 F=dot(N,V)<0.?-N:N;if(is(vPart,1.))col=gild(F,V,5.);else{vec2 p=vec2(vU.x/3.8,-vU.y/19.);float burn=p.y+.16*noise(vec2(vU.x*1.1+vR.x*30.,p.y*6.))+.05*noise(vec2(vU.x*5.,p.y*40.)+vR.x*9.)+.05*abs(p.x);if(burn>1.02)discard;float side=step(.80,abs(p.x))+step(p.y,.05);vec3 c=mix(vR.z<.5?uP[7]:mix(uP[0]*2.2,uP[7],.25),uP[7]*.6,.25*sin(vU.x*3.+vU.y*.5)+.25);
     vec2 q2=vec2(vU.x,-vU.y-7.2);float sun=smoothstep(.14,.0,abs(length(q2)-1.25))+smoothstep(.5,.3,abs(fract(atan(q2.y,q2.x)/TAU*12.)-.5)*3.*smoothstep(3.,1.4,length(q2)))*step(1.4,length(q2))*step(length(q2),2.7)+step(length(q2),.95)*.85,crown=step(abs(q2.y+4.2),.35)*step(abs(q2.x),1.5)+step(abs(q2.y+4.9-.9*abs(fract(q2.x+.5)-.5)),.55)*step(abs(q2.x),1.5)*step(q2.y+4.2,0.);col=lit(c,F,5.);col=mix(col,gild(F,V,5.)*.85,sat(sun+crown));if(side>.5)col=lit(ermine(vec2(vU.x*1.6,vU.y*1.1)),F,5.)*.8;
     col=mix(col,col*.18,smoothstep(.72,.98,burn));col+=mix(uP[3],uP[4],.5)*smoothstep(.93,1.02,burn)*1.6*(.6+.4*noise(vec2(vU.x*4.,uTime*3.)));}col+=${HIT('.14')};` });

  // The palace on both sides. It is on fire, and its roof is gone.
  const PART = 37.5, front = []; for (let i = 0; i < 8; i++) for (const s of both) front.push({ at: [s * 57, 3.4, (i + .5) * PART, -s * Math.PI / 2], size: [PART + .1, 46, 1, 0], r: [i * 2 + (s > 0 ? 1 : 0), s, r(), 0] });
  prop(w, { shape: new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), items: front, paint: `
    vec2 p=vQ.xy;float top=33.+9.*noise(vec2(p.x*.12+vR.x*9.,1.))+3.*noise(vec2(p.x*.7+vR.x*5.,2.));if(p.y>top)discard;float row=floor(p.y/11.5),bay=floor((p.x+${(PART / 2).toFixed(2)})/7.5);vec2 f=vec2(p.x+${(PART / 2).toFixed(2)}-(bay+.5)*7.5,p.y-row*11.5);float o=f.y<7.6?max(abs(f.x)-2.2,1.6-f.y):length(vec2(f.x,f.y-7.6))-2.2,id=hash2(vec2(bay+vR.x*7.,row));
    vec3 c=uP[6]*(.42+.35*noise(p*.5+vR.x)+.12*step(.5,fract(p.y/1.15)))*(.8+.3*hash2(floor(p/vec2(2.3,1.15))));c=mix(c,c*.35,smoothstep(.0,3.,noise(vec2(p.x*.4,p.y*.12-2.))*3.-1.2)*step(0.,o));col=lit(c,N,p.y*.5);col=mix(col,gild(N,V,6.)*.5,smoothstep(.30,.20,abs(o-.35))+smoothstep(.35,.2,abs(f.y-.5)));
    if(o<0.){vec2 q=vec2(f.x/2.6,(f.y-1.)/9.5);float bars=step(abs(f.x),.13)+step(abs(f.y-4.6),.13);col=(uP[3]*.20+uP[2]*.35)*(.35+.65*step(.42,id))+fire(vec2(q.x*.8,q.y),id*3.+vR.x)*(.45+.45*uLife)*step(.42,id);col*=1.-.9*sat(bars);}col+=mix(uP[3],uP[4],.4)*smoothstep(2.4,.0,top-p.y)*(.5+.5*noise(vec2(p.x*2.,uTime*2.)))*.8+${HIT('.10')};` });

  // Two guards at a time cross their halberds over the road, and open them for the player.
  const open = beatPlaces(song, 'emberCourt', 12).filter(d => fly(d)[1] < 2), gates = open.flatMap((d, i) => both.map(s => ({ at: [s * 13.2, -.55, d + 3, s > 0 ? -.12 : .12], size: [s * 7.4, 7.4, 7.4, 0], r: [r(), s, i, 0] })));
  prop(w, { shape: guard(), loop: 0, double: true, items: gates, vertex: `n.x*=R.y;float shut=smoothstep(66.,104.,s);if(part>7.5){q.y+=uPulse.y*.5*(1.-shut)*step(.5,fract(uBar*2.));vec2 o=vec2(R.y*.62*7.4,0.),m=q.xy-o;mat2 T=rot(-R.y*shut*.80);q.xy=T*m+o;n.xy=T*n.xy;}if(is(part,2.)&&position.y<1.9)q.z-=.4*sin(uTime*1.6+position.y*3.+R.x*9.)*(1.9-position.y);`, paint: `
    vec3 F=dot(N,V)<0.?-N:N,P=vU*7.+vR.x*60.;vec3 c=uP[6]*(.65+.4*noise3(P*.6));col=lit(c,F,vU.y*4.)*1.15+uP[1]*.55*pow(sat(dot(reflect(-V,F),normalize(vec3(-.6,.6,.5)))),12.)+uP[4]*.5*pow(sat(dot(reflect(-V,F),normalize(vec3(.8,-.1,.5)))),8.);if(is(vPart,1.))col=uP[4]*(1.1+1.2*uLife);if(is(vPart,2.))col=lit(uP[7]*(.8+.3*sin(vU.x*22.)),F,4.);if(is(vPart,6.))col=gild(F,V,4.);if(is(vPart,8.)&&vPart>8.005)col=vPart>8.015?gild(F,V,6.):lit(vec3(.26,.15,.09),F,5.);col+=magma(split(P*.5))*.35*step(vPart,.5)+${HIT('.16')};` });

  // A burning piece of the palace wall crashes onto the stairs.
  const ruin = slams(fly, 12.4, 1).map(i => ({ ...i, at: [i.at[0], 1.9, i.at[2], .5] })), embers = ruin.flatMap(a => Array.from({ length: 44 }, () => ({ ...a, at: [a.at[0], 1.5, a.at[2], 0], size: [r(), r(), r(), r()] })));
  prop(w, { shape: kit([[box(6.4, 5.2, 3.4, 0, 2.2, 0), 0], [box(7.0, .7, 4.0, 0, 5.0, 0), 1], [box(7.0, .6, 4.0, 0, .2, 0), 1], [box(2.3, 3.0, 2.6, 3.9, 1.3, .4), 0], [box(1.9, 2.0, 2.2, -3.9, .9, -.5), 0]]), loop: 0, items: ruin, double: true, vertex: FALL(44, .9) + `float tip=.26*R.y+min(T,0.)*2.1*R.y;q.y-=2.;q.xy=rot(tip)*q.xy;n.xy=rot(tip)*n.xy;q.y+=2.;`, paint: `
    vec3 P=vU+vR.z*30.;float seam=smoothstep(.06,.02,min(abs(fract(P.y/1.1)-.5),abs(fract(P.x/2.3+floor(P.y/1.1)*.5)-.5)*2.)),hot=noise3(P*.8+vec3(0.,-uTime*.7,0.));col=is(vPart,1.)?gild(N,V,3.)*.8:lit(uP[6]*(.55+.5*noise3(P*1.3))*(1.-.5*seam),N,vQ.y);col+=mix(uP[3],uP[4],hot)*smoothstep(.52,.72,hot)*(1.2+.8*uPulse.x)+magma(split(P*.6))*.9+${HIT('.18')};` });
  prop(w, { shape: pane, loop: 0, items: ruin.flatMap(a => [-2.3, 0, 2.3].map((x, i) => ({ ...a, at: [a.at[0] + x, a.at[1] + 3.2, a.at[2], 0], size: [4.2, 7.5 + i % 2 * 2, 1, 0] }))), glow: true, order: 6, vertex: FALL(44, .9), paint: FLAME });
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), loop: 0, items: embers, glow: true, order: 7, vertex: `float T=uCam/uSpeed-R.x,a1=B.x*TAU,out1=(5.+11.*B.y)*T,up=(8.+15.*B.z)*T-13.*T*T;A.x+=cos(a1)*(1.5+out1);A.y+=up;s+=sin(a1)*(1.5+out1);q=vec3(position.xy*vec2(.20,.34)*(1.+B.w*1.6)*max(0.,1.4-T*.6),0.);R.w=T;if(T<0.||T>2.2||up<-1.5)s=-99.;`, paint: `col=mix(uP[3],uP[4],vR.z)*smoothstep(1.,.1,length(vU.xy)*2.)*2.*exp(-vR.w*1.1);` });
  // Golden lions breathe fire on every bar, from the moment the king's own lions wake up. Near the end they leap away.
  const cats = []; for (let i = 0; i < 4; i++) for (const s of both) cats.push({ at: [s * 9.6, 1.7, i * 75 + 42, -s * .55], size: [1.12, 1.12, 1.12, 0], r: [r(), s, i, 0] });
  const GONE = `float gone=step(1.5,uVisit)*smoothstep(9.9,11.2,uStay);`, LION = `vec3 F=dot(N,V)<0.?-N:N;col=gild(F,V,1.5)*(is(vPart,1.)?.85+.3*sin(vU.y*14.+vU.x*9.):1.);if(is(vPart,3.))col=uP[3]*(1.2+1.5*uLife);if(is(vPart,4.))col=vec3(.8);if(is(vPart,2.))col=gild(F,V,1.)*.7;col+=${HIT('.16')};`, JAW = `float ro=${ROAR};if(is(part,2.)){q.y-=ro*.32;q.z-=ro*.1;}`;
  prop(w, { shape: kit([...lion(), [box(3.2, 1.9, 4.9, 0, -.98, -.3), 6], [box(3.5, .25, 5.2, 0, -.12, -.3), 7], [box(3.5, .25, 5.2, 0, -1.82, -.3), 7]]), items: cats, double: true, vertex: JAW + GONE + `if(part<5.5){q.y+=gone*18.;q.z+=gone*12.;q*=1.-gone;}`, paint: `if(vPart>5.5){col=is(vPart,7.)?gild(N,V,1.):lit(basalt(vU+vR.x*40.),N,1.)+magma(split(vU*1.3+vR.x*40.));}else{${LION}}` });
  prop(w, { shape: pane, items: cats, glow: true, order: 6, vertex: GONE + `float ro=(${ROAR})*(1.-gone);q=vec3(position.x*3.4*(.3+.7*ro),position.y*9.5*ro,0.);q.yz=rot(-.95)*q.yz;q.y+=4.6;q.z+=2.4;`, paint: `col=fire(vec2(vU.x*2.,vU.y),vR.x)*1.1*mix(.35,1.,passing(vS));` });

  // The king. He waits at the far end and nods to the music. When the player holds a build-up, he leans forward. On the last visit his
  // throne breaks in two. Between the halves hangs what is left of the stone: molten threads.
  const ends = [0, 1, 2].map(i => (stays[i] || stays[stays.length - 1]).to + 26), sit = `s=(uVisit<.5?R.x:uVisit<1.5?R.y:R.z)-uCam;s=s<-46.?-99.:min(s,${FAR}.);`, seats = [{ at: [0, -.4, 0, 0], size: [1, 1, 1, 0], r: [...ends, r()] }];
  const BREAK = `float crackX=3.2*sin(position.y*.33)+1.6*sin(position.y*.91+1.),apart=step(1.5,uVisit)*(smoothstep(.1,1.4,uStay)*3.2+smoothstep(8.,18.,uStay)*5.)*smoothstep(4.,30.,position.y),sd=position.x>crackX?1.:-1.;`;
  prop(w, { shape: king(), loop: 0, double: true, fog: [560, 900], items: seats, vertex: sit + BREAK + `
    float beatUp=uBar*4.,nod=.045*sin(uBar*TAU)*(.5+uLife)+.20*uTension,k=mod(part,10.);if(part>9.5&&part<14.5||part>19.5&&part<24.5){float e=uBar*4.,i=floor(e),dn=step(.5,hash(i*1.7+k*3.1+sd));float wt=part>19.5?1.:smoothstep(29.,22.,position.y);q.y+=wt*((1.-dn)*1.5*smoothstep(1.,.5,fract(e))+uTension*2.5)+step(1.5,uVisit)*wt*3.*sin(uTime*6.+k);}
    float up=smoothstep(40.,49.,position.y)*(part>29.5||part<4.5?1.:0.);vec3 o=vec3(0.,43.,-5.),m=q-o;m.yz=rot(-nod*up)*m.yz;n.yz=rot(-nod*up)*n.yz;q=o+m;if(is(part,30.)&&position.y<48.35&&position.y>43.)q.y-=(.25+1.9*uMusic.y*(.4+uLife))*smoothstep(48.35,47.6,position.y);if(is(part,32.))q.x+=.25*sin(uTime*1.2+position.y*.3)*smoothstep(56.,40.,position.y);
    q.x+=sd*apart;q.y-=apart*.25*abs(position.x)*.10;`, paint: `
    vec3 F=dot(N,V)<0.?-N:N,P=vU*.55+20.,c=mix(uP[6]*1.9,uP[1]*.46,.45)*(.72+.42*noise3(P));float ck=split(P*.9),h=vU.y*.35;col=lit(c*(1.-.6*ck),F,h)*1.25+magma(ck)*.8;
    if(is(vPart,3.)){col=lit(uP[7]*(.95+.35*noise3(vU*.8))*(.82+.25*sin(vU.x*1.5+vU.y*.15)),F,h)*1.3;if(abs(vU.x)<1.7&&vU.y<42.&&F.z>.3)col=gild(F,V,h)*(.7+.4*step(.5,fract(vU.y*.55)));}
    if(is(vPart,4.))col=lit(ermine(vec2(atan(vU.x,-vU.z-4.2)*9.,vU.y*.62+length(vU.xz)*.35)),F,h)*.95;if(is(vPart,5.))col=gild(F,V,h);if(is(vPart,6.)){col=lit(basalt(P*.7)*.55,F,h);vec2 f=vec2(abs(vU.x)-15.,mod(vU.y,13.)-6.5);col=mix(col,gild(F,V,h)*.7,(smoothstep(.5,.3,abs(max(abs(f.x)-3.6,abs(f.y)-5.)))+curl(f/3.1)*.8)*step(.5,abs(F.z)));}
    if(is(vPart,34.)){float l=length(vU.xy-vec2(0.,51.))/10.3;col=mix(uP[4]*1.5,uP[3]*1.1,smoothstep(.1,1.,l))*(.75+.35*uPulse.z+.3*uLife)*(.85+.3*noise(vec2(atan(vU.x,vU.y-51.)*6.,l*4.-uTime)));}
    if(is(vPart,7.)){float a2=atan(vU.x-sign(vU.x)*13.3,vU.z-12.6);col=lit(mix(uP[6]*1.6,uP[7]*.55,.35)*(.85+.12*sin(vU.y*5.)),F,h)*1.2;col=mix(col,gild(F,V,h)*.8,smoothstep(.16,.08,abs(a2))*step(vU.y,19.));}if(is(vPart,8.))col=lit(vec3(.05,.05,.07),F,h)+uP[1]*.6*pow(sat(dot(reflect(-V,F),normalize(vec3(-.5,.7,.5)))),14.);if(is(vPart,9.))col=lit(vec3(.8,.05,.06),F,h);if(is(vPart,15.))col=lit(vec3(.74,.73,.78)*(.7+.3*noise(vU.xy*3.)),F,h);if(is(vPart,17.))col=gild(F,V,h);
    if(is(vPart,30.)){float mouth=smoothstep(.55,.15,abs(vU.y-48.28))*smoothstep(1.9,1.2,abs(vU.x))*step(4.,vU.z),gap=smoothstep(.06,.5,abs(vQ.y-vU.y+.25));col=mix(col,mix(uP[3],uP[4],.5)*1.5,mouth*gap);float seal=step(.5,uVisit)*step(uVisit,1.5)*smoothstep(7.4,8.6,uStay);col+=magma(smoothstep(.12,.0,abs(vU.x-2.2-.9*sin(vU.y*1.4)))*smoothstep(46.,58.,vU.y))*seal;}
    if(is(vPart,31.))col=mix(uP[3],uP[4],.6)*(uVisit<.5?smoothstep(.4,1.3,uStay):1.)*(1.1+1.5*uLife*(.5+.5*uPulse.y)+1.5*uTension);if(is(vPart,32.))col=lit(mix(uP[6]*2.,vec3(.72,.73,.80),.62)*(.80+.22*sin(vU.z*5.+vU.y*1.2)),F,h)*1.2;if(is(vPart,33.))col=lit(uP[6]*.6,F,h);
    col+=uP[2]*.55*pow(1.-sat(dot(F,V)),2.6);float tear=step(1.5,uVisit)*smoothstep(.94,.70,abs(vQ.x-vU.x)/(3.2*smoothstep(.1,1.4,uStay)+5.*smoothstep(8.,18.,uStay)+.001)/max(.01,smoothstep(4.,30.,vU.y)))*step(8.,vU.y)*smoothstep(.1,.8,uStay);col=mix(col,mix(uP[3],uP[4],noise(vU.xy*1.5))*1.4,sat(tear));col=mix(col,haze(normalize(uSky*-V)),.22*smoothstep(60.,210.,vS));` });
  // His crown. First visit: nine blades rise from both sides of the road and meet over his head. Second: it comes down on him. Last: it leaves him,
  // and hangs over the road in front of the player.
  const blades = Array.from({ length: 9 }, (_, i) => ({ ...seats[0], r: [...ends, i] }));
  prop(w, { shape: kit(crownPoint()), loop: 0, double: true, fog: [560, 900], items: blades, vertex: sit + `
    float i=R.w,an=i/9.*TAU+uBar*TAU*.125+uTension*2.,T=uStay,ks=s,cy=64.+sin(uBar*TAU*.5)*.8,rad=8.6,k=1.,big=.92;if(uVisit<.5){k=smoothstep(.15+i*.10,1.5+i*.12,T);}else if(uVisit<1.5){cy+=34.*(1.-smoothstep(.0,1.7,T))-3.5;rad=7.6;}
    vec3 C=vec3(cos(an)*rad,cy,-sin(an)*rad-4.);if(uVisit>1.5){float g=smoothstep(9.96,14.6,T);C=mix(C+vec3(0.,1.5*sin(T*2.),0.),vec3(cos(an)*12.5,13.6+.6*sin(uTime*1.4),-sin(an)*12.5),g);ks=mix(ks,min(ks,84.),g);big=mix(big,.62,g);}
    vec3 from=vec3((mod(i,2.)*2.-1.)*(13.+i),-8.,-i*6.);float kk=k*k*(3.-2.*k);vec3 at=mix(from,C,kk);at.y+=sin(kk*3.14159)*26.;ks=mix(min(ks,58.+i*14.),ks,kk);q*=big;n=n;float fa=-an+1.5708;q.zy=rot(.16)*q.zy;q.xz=rot(fa)*q.xz;n.xz=rot(fa)*n.xz;q+=at;s=s<-90.?-99.:ks;`, paint: `
    vec3 F=dot(N,V)<0.?-N:N;col=gild(F,V,2.)*1.15+uP[4]*.18*(1.+uPulse.y);if(is(vPart,1.))col=uP[3]*(.7+1.1*uPulse.y*uLife+.8*pow(1.-abs(dot(F,V)),2.));if(is(vPart,2.))col=mix(uP[1],vec3(1.),.4)*(.5+.5*pow(sat(dot(F,V)),3.));` });
  // In the end two lions leap from the throne and pull the crown away.
  prop(w, { shape: kit(lion(true)), loop: 0, double: true, items: both.map(s => ({ at: [s, 0, 0, 0], size: [1.7, 1.7, 1.7, 0], r: [...ends, s] })), vertex: sit + `
    float T=uStay-9.9,g=smoothstep(0.,4.6,T);s=uVisit<1.5||T<0.||s<-90.?-99.:mix(s-10.,66.,g);A.x=R.w*mix(20.,15.5,g);A.y=mix(18.,8.6+1.1*sin(uTime*3.+R.w),g)+sin(g*3.14159)*26.;float run=sin(uTime*9.+position.z*.6+R.w)*.16;q.y+=run*(1.+abs(position.z)*.5)*1.7;if(is(part,2.))q.y-=.4;yaw=3.14159+R.w*.2;`, paint: LION });

  // ---------------------------------------------------------------- what the rides meet

  const nowhere = [{ at: [0, -99, -9999, 0], size: [1, 1, 1, 0], r: [-9999, 0, 0, 0] }], some = list => list.length ? list : nowhere, between = (lo, hi) => lo + r() * (hi - lo);
  // A burning hoop hangs on top of every hill and at the start of a loop. Golden lions come leaping through it from the other side, and sail past the board on both sides.
  const tops = big.filter(m => m.ride === 'hill').map(m => crest(fly, m)), RING = 17, hoops = [...tops.map(c => c.t + .45), ...big.filter(m => m.ride !== 'hill').map(m => (m.from + (m.to - m.from) * (m.ride === 'loop' ? .22 : .13)) / SPEED)].map(t => ({ at: [0, 3.6, t * SPEED, 0], size: [1, 1, 1, 0], r: [r(), t, 0, 0] }));
  prop(w, { shape: kit([[hoop(RING, .55, 0, 0, 0, 76, 8), 0], [hoop(RING, .22, 0, 0, .62, 76, 5), 1], [hoop(RING, .22, 0, 0, -.62, 76, 5), 1], ...Array.from({ length: 20 }, (_, i) => [pearl(.50, Math.cos(i * TAU / 20) * (RING + .55), Math.sin(i * TAU / 20) * (RING + .55), 0), 2])]), loop: 0, uniforms: ONBOARD, items: some(hoops), vertex: `{float S=A.z-uCam;vec3 c,r,u;airFrame(S,c,r,u);vec3 W=c+r*q.x+u*(A.y+q.y)+cross(r,u)*q.z,M=r*n.x+u*n.y+cross(r,u)*n.z;` + ALOFT + `}`, paint: `col=is(vPart,0.)?lit(basalt(vU)*1.2,N,2.)+magma(split(vU*.9))*1.2:gild(N,V,2.);if(is(vPart,2.))col=uP[3]*.8+gild(N,V,2.)*.4;col+=mix(uP[3],uP[4],.5)*.35;col*=mix(.4,1.,smoothstep(0.,30.,vS));` });
  prop(w, { shape: pane, loop: 0, glow: true, order: 6, uniforms: ONBOARD, items: some(hoops.flatMap(h => Array.from({ length: 54 }, (_, i) => ({ at: h.at, size: [between(3.2, 5.2), between(4.2, 7.5), i / 54 * TAU, 0], r: [r(), r(), 0, 0] })))), vertex: `{float S=A.z-uCam;vec3 c,r,u,c0,r0,u0;airFrame(S,c,r,u);roadFrame(0.,c0,r0,u0);vec3 o=r*cos(B.z)+u*sin(B.z),P=c+u*A.y+o*${RING.toFixed(1)},up=normalize(u0+o*.55+.001),sd=normalize(cross(up,uEye-P));vec3 W=P-up*.6+sd*position.x*B.x+up*position.y*B.y*(.85+.2*sin(uTime*9.+R.y*40.)),M=u;` + ALOFT + `}`, paint: `col=fire(vec2(vU.x*2.,vU.y),vR.x)*(.80+.3*uLife)*mix(.30,1.,passing(vS));` });
  const leapers = tops.flatMap(c => [[.10, -10.8], [.28, 10.8], [.95, -14.5], [1.15, 14.5]].map(([after, x]) => { const t = c.t + after, [, y, z] = fly.meet(t * SPEED); return { at: [x, y - 6.5, z + 13 * .35, 0], size: [0, -13, 1.95, 0], r: [t - .35, r(), Math.sign(x), r()] }; }));
  prop(w, { shape: kit(lion(true)), loop: 0, fixed: true, double: true, items: some(leapers), vertex: `float T=uCam/uSpeed-R.x,rise=sqrt(max(A.y,.1)/4.9);if(abs(T)>rise)s=-99.;else{A.y-=4.9*T*T;s+=B.y*T;q=position;n=normal;if(is(part,2.))q.y-=.50*smoothstep(-1.6,-.6,T);if(is(part,1.))q.y+=.10*sin(uTime*13.+position.x*5.)*abs(position.x);if(position.z<-3.)q.x+=.25*sin(uTime*5.+position.y)*(-3.-position.z)*.4;q*=B.z;float a=clamp(atan(-9.8*T,15.),-.8,.8);vec3 o=vec3(0.,2.7*B.z,0.),m=q-o;m.yz=rot(a)*m.yz;n.yz=rot(a)*n.yz;q=m+o;yaw=-R.z*.16;}`, paint: LION + `col+=mix(uP[3],uP[4],.5)*.22*pow(1.-abs(dot(F,V)),2.);` });

  // Embers gather beside the board and become a bird of fire. It flies the loop or the roll with the player, wing to wing, and falls apart at the end.
  const nests = fly.list.filter(m => ['loop', 'spring', 'corkscrew', 'twister'].includes(m.ride)), ash = nests.flatMap(m => Array.from({ length: 1500 }, () => ({ at: [m.from, m.to - m.from, -m.hand, 0], size: [between(.22, .60), r(), 0, 0], r: [r(), r(), r(), r()] })));
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), loop: 0, glow: true, order: 7, uniforms: ONBOARD, items: some(ash), vertex: `{
    float S=21.+2.*sin(uTime*.8),u1=(uCam+S-A.x)/A.y,life=fract(uTime*(.45+.35*B.y)+R.w*7.),off=max(0.,life-.70)/.30,g=smoothstep(.04,.17,u1)*smoothstep(1.,.90,u1),t=uTime*5.2,w1=.12+.58*sin(t),w2=.52*sin(t-.9);if(u1<0.||u1>1.)s=-99.;else{vec3 p;
    if(R.x<.58){float sd=R.x<.29?-1.:1.,a=pow(R.y,.85),x=a*7.,i=min(x,2.8),e=max(x-2.8,0.),chord=(3.7-1.3*a)*(1.+.40*R.z*R.z*sin(a*27.));p=vec3(sd*(.45+cos(w1)*i+cos(w1+w2)*e),sin(w1)*i+sin(w1+w2)*e,-1.5-1.2*sin(a*2.3)+3.3*a*a+chord*R.z);}
    else if(R.x<.74){float a=R.y*TAU,q1=.98*sin(3.1416*pow(R.z,.75))*sqrt(R.w);p=vec3(cos(a)*q1,sin(a)*q1,mix(-2.9,2.9,R.z));}
    else if(R.x<.85){float a=R.y*TAU,b=R.z*2.-1.;p=vec3(0.,.85,-3.4)+.62*vec3(sqrt(1.-b*b)*cos(a),b,sqrt(1.-b*b)*sin(a));if(R.w>.62)p=vec3((floor(R.y*3.)-1.)*.45*R.z,1.3+1.9*R.z,-3.2+1.7*R.z*R.z);if(R.w<.14)p=vec3(0.,.70-.15*R.z,-3.9-1.0*R.z);}
    else{float k=floor(R.y*3.)-1.,b=R.z;p=vec3(k*1.7*b+.9*sin(b*6.-uTime*4.+k)*b,-.3+.9*sin(b*5.-uTime*3.6+k*2.)*b,2.5+10.*b)+vec3(fract(R.w*9.)-.5,fract(R.w*17.)-.5,0.)*(.35+1.7*smoothstep(.72,1.,b));}
    p.y-=.5*sin(t);p+=vec3((R.w-.5)*3.,-.8+R.y*1.6,8.*(.4+R.z))*off*off;float an=R.y*TAU+uTime*(.8+R.z),ra=3.+9.*R.w;p=mix(vec3(cos(an)*ra,sin(an)*ra*.8,(R.z-.5)*26.),p,g*g);
    vec3 c,r,u;airFrame(S,c,r,u);p*=1.45;vec3 W=c+r*(A.z*16.+p.x)+u*(1.8+p.y)+cross(r,u)*p.z+` + FACING('position.xy*B.x*1.5*(1.-.8*off)*mix(.7,1.,g)') + `,M=u;if(abs(A.z*16.+p.x)<5.4)s=-99.;else{R.y=off;R.z=R.x<.58?abs(p.x)*.10:.3;` + ALOFT + `}}}`, paint: `float l=length(vU.xy)*2.;col=mix(uP[4],uP[3],sat(vR.z+.5*vR.y))*(smoothstep(1.,.0,l)*.75+smoothstep(.45,.0,l)*.8)*(1.-vR.y)*(.75+.35*sin(uTime*9.+vR.w*60.));` });

  // Sparks and ash rise everywhere.
  const sparks = []; for (let i = 0; i < 520; i++) sparks.push({ at: [(r() - .5) * 64, r() * 26, r() * 200, 0], size: [.07 + r() * .12, 0, 0, 0], r: [r(), 1.5 + r() * 4, r(), r()] });
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), items: sparks, loop: 200, glow: true, order: 7, fog: [80, 190], vertex: `float up=fract(R.x+uTime*R.y*.035);A.y=-.5+up*27.;A.x+=sin(uTime*(.5+R.z)+R.x*40.)*2.2*up+step(abs(A.x),6.)*sign(A.x+.01)*6.*step(A.y,11.);q=vec3(position.xy*vec2(1.,1.6)*B.x*(1.3-up),0.);`, paint: `col=mix(uP[3],uP[4],vR.z)*smoothstep(1.,.0,length(vU.xy)*2.)*(1.+1.4*uLife)*(.6+.4*sin(uTime*9.+vR.w*60.));` });
  // The night: smoke lit from below, a cold moon, and the towers of the palace.
  sky(w, `float h=d.y/max(.05,length(d.xz)),an=atan(d.x,-d.z);vec2 p=vec2(an*2.6,h*5.5);float n=noise(p+vec2(uTime*.03,-uTime*.02))*.5+noise(p*2.2+vec2(4.,-uTime*.04))*.3+noise(p*4.9+2.)*.2;col=mix(uP[2]*1.15+uP[3]*.16,uP[0]*.55,smoothstep(.0,.26,h));
    vec2 m=vec2(an+.62,h-.205);float l=length(m);col+=uP[1]*(smoothstep(.050,.046,l)*(.95-.3*noise(m*60.))+.20*exp(-l*9.)+.10*exp(-l*26.));float cl=smoothstep(.42,.72,n);col=mix(col,mix(uP[2]*.55+uP[3]*.10*exp(-max(h,0.)*9.),uP[0]*.8,smoothstep(.02,.28,h)),cl*.85);col+=mix(uP[3],uP[4],.4)*.10*smoothstep(.10,.0,abs(n-.44))*exp(-max(h,0.)*9.);
    float tx=an*13.,id=floor(tx),f=fract(tx)-.5,tall=.018+.075*hash(id*1.7)*step(.35,hash(id*3.3)),wd=.20+.2*hash(id*5.1),tw=step(abs(f),wd)*step(h,tall)+step(abs(f),wd*(1.-(h-tall)/.022))*step(tall,h)*step(h,tall+.022);if(tw>.5&&h>-.02){col=uP[0]*.55+uP[2]*.12;vec2 wn=vec2(f*13.,h*170.);col+=uP[4]*step(.66,hash2(floor(wn)+id))*step(max(abs(fract(wn.x)-.5),abs(fract(wn.y)-.5)*.8),.26)*.7;}` );
  w.passes = open; return w;
}
