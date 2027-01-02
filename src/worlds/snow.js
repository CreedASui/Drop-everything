// A bobsled run down a mountain of snow, at sunrise and under the northern lights. Fans jump behind the ice wall, balloons glow
// with the kick drum, a yeti on a snowboard leaps over the road, and at full chaos an avalanche races along on both sides.
import * as THREE from 'three';
import { world, prop, strip, sky, rand, beatPlaces, SPEED } from '../shaders.js';
import { kit, box, tube, ball, hoop, taper, spin, sheet, stalk, pearl, bead, turned } from '../kit.js';
import { moves, clear, slams } from '../rides.js';

const PALETTES = [
  // shade on the snow, sun or moon, haze, top of the sky, light A, light B, lamps, ice, night (black or white)
  ['#4457b4', '#ffa878', '#e58a9c', '#3767cc', '#ff6f8f', '#ffcf6e', '#ffb040', '#1766bb', '#000000'],
  ['#15205e', '#7ea4ff', '#1b3f80', '#050824', '#2bff9e', '#a452ff', '#ffa83e', '#0c4a98', '#ffffff'],
];
const TAU = Math.PI * 2, EDGE = 8.6, LIP = 2.2, W = TAU / 300;      // where the ice wall ends, how high it is there, and one turn of the hills in road units

// How high the snow is. The mountain rises on the left and falls into the valley on the right. The hills repeat every 300, like the things that stand on them.
const ground = (x, d) => { const e = Math.abs(x), k = Math.min(1, Math.max(0, (e - 10) / 12)); return LIP + (x < 0 ? Math.max(0, e - 12) ** 1.7 * .01995 : -1.3 * Math.max(0, e - 14) ** 1.5 * .0316) + (1.2 * Math.sin(d * W * 3 + x * .11) + .7 * Math.sin(d * W * 8 + x * .23 + 1.3) + .35 * Math.sin(d * W * 17 - x * .41)) * k * k * (3 - 2 * k); };
const rise = (x, d) => `(${LIP.toFixed(2)}+(${x}<0.?pow(max(-(${x})-12.,0.),1.7)*.01995:-1.3*pow(max(${x}-14.,0.),1.5)*.0316)+(1.2*sin((${d})*${(W * 3).toFixed(8)}+(${x})*.11)+.7*sin((${d})*${(W * 8).toFixed(8)}+(${x})*.23+1.3)+.35*sin((${d})*${(W * 17).toFixed(8)}-(${x})*.41))*smoothstep(10.,22.,abs(${x})))`;

const LIGHT = /* glsl */`
#define NIGHT uP[8].x
#define SUN normalize(vec3(-.80,.42,.20))
// Light on everything that isn't snow: the low sun or the moon from the left, blue from the sky, and the colors of the northern lights.
vec3 lit(vec3 c,vec3 N){float up=.5+.5*N.y;return c*(uP[0]*(.5+.9*up)+.075*up+uP[1]*sat(dot(N,SUN)*.9+.1)*(1.05-.35*NIGHT)+mix(uP[4],uP[5],.5+.5*sin(uTime*.4))*NIGHT*(.05+.13*uLife)*up);}
// Snow: blue in the shade, warm where the sun reaches it, a soft edge, and glitter.
vec3 snow(vec3 N,vec3 V,vec3 at){float w=sat(dot(N,SUN)*.72+.28),g=hash3(floor(at*7.)+.5);vec3 c=uP[0]*(.50+.42*N.y)+uP[1]*w*w*(.86-.28*NIGHT)+uP[0]*pow(1.-sat(dot(N,V)),3.)*.35;
 c+=mix(uP[4],uP[5],.5+.5*sin(at.y*.3+uTime*.35))*NIGHT*sat(N.y)*(.035+.12*uLife*(.7+.3*uMusic.x));return c+(uP[1]+.1)*step(.975,g)*pow(.5+.5*sin(g*900.+uTime*2.3+dot(V,vec3(61.,37.,53.))),14.)*.55;}
vec3 facet(vec3 p,vec3 V){vec3 N=normalize(cross(dFdx(p),dFdy(p)));return dot(N,V)<0.?-N:N;}
// Ice: dark and blue inside, bright along its edges, with a light frozen into it.
vec3 ice(vec3 N,vec3 V,vec3 at,vec3 glow){at=vec3(at.x*.8+at.y*.5-at.z*.33,at.y*.82-at.x*.42+at.z*.4,at.z*.85+at.x*.43-at.y*.3);float rim=pow(1.-sat(dot(N,V)),2.4),f=noise3(at*.55)*.5+noise3(at*1.5+3.)*.3+noise3(at*3.7+7.)*.2,vein=smoothstep(.030,.0,abs(noise3(at*.8+11.)-.5))+.6*smoothstep(.024,.0,abs(noise3(at*1.9+19.)-.5));
 return uP[7]*(.16+.60*f*f)+uP[0]*(.25+.5*N.y)*.55+uP[1]*pow(sat(dot(reflect(-V,N),SUN)),22.)*.8+mix(uP[7],uP[1],.35)*(rim*.7+vein*.09)+glow*(.35+.9*f);}
// The folds of a mountain, for the ones far away. They have sharp crests.
float crag(vec2 p){float v=0.,a=.55;for(int i=0;i<4;i++){v+=a*(1.-abs(2.*noise(p)-1.));p=mat2(1.7,1.1,-1.1,1.7)*p+vec2(3.7,1.9);a*=.5;}return v;}
vec3 range(vec2 p,float q,float snowy){float c=crag(p),x=(crag(p+vec2(.07,.02))-c)/.07,y=(crag(p+vec2(0.,.07))-c)/.07,sunny=smoothstep(-.35,.95,x*.9-y*.35);return mix(mix(uP[0]*.85+uP[3]*.08,uP[1]*(.98-.55*NIGHT)+uP[0]*.22,sunny),uP[0]*.34+uP[3]*.05,smoothstep(.95,1.9,abs(y)+.35*abs(x))*(1.-snowy)*.75);}
// A lit window with a cross in it, or nothing.
vec4 pane(vec2 p,vec2 half_){vec2 a=abs(p);if(a.x>half_.x||a.y>half_.y)return vec4(0.);float bar=max(step(a.x,.045),max(step(a.y,.045),step(half_.x-.07,a.x)+step(half_.y-.07,a.y)));return vec4(mix(uP[6]*(1.15-.35*a.y/half_.y),uP[6]*.08,min(bar,1.)),1.);}
`;

// A pine with seven skirts of branches, each with a wavy edge that hangs down under the snow. The part is the height inside a skirt.
function pine(r, skirts = 7, sides = 16) {
  const parts = [[stalk([0, -1.2, 0], [0, 2, 0], .34, .26, 6), 9]];
  for (let i = 0; i < skirts; i++) { const k = i / skirts, y = .9 + i * 8.2 / skirts, tall = 2.5 - k * .9, R = 2.45 * (1 - k * .86), turn = r() * 6; parts.push([sheet((u, v) => { const a = u * TAU, tip = 1 + .2 * Math.cos(a * 8 + turn) * (1 - v), q = R * (1 - v) ** .85 * tip + .03; return [-Math.sin(a) * q, y + tall * v - .5 * (1 - v) * (tip - .9) * (1.3 - k), Math.cos(a) * q]; }, sides, 2), i % 2]); }
  return kit(parts);
}
function chalet() {
  const A = .675, parts = [[box(6.5, 1.5, 5.5, 0, .5, 0), 1], [box(6, 2.7, 5, 0, 2.5, 0), 0], [taper(6, 2.4, 5, .05, 5, 0, 5.05, 0), 0]];
  for (const s of [-1, 1]) parts.push([spin(box(4.8, .2, 6.6), 'z', -s * A).translate(s * 1.84, 4.82, 0), 2], [spin(taper(4.9, .6, 6.8, 4.5, 6.3), 'z', -s * A).translate(s * 2.1, 5.16, 0), 3]);
  parts.push([box(.9, 2.2, .9, 1.7, 6.2, -1), 1], [taper(1.15, .35, 1.15, .8, .8, 1.7, 7.45, -1), 3], [box(6.7, .14, 1.3, 0, 3.72, 3.05), 2], [box(6.7, .09, .1, 0, 4.5, 3.66), 2], [box(1.3, 2, .12, -1.5, 2.15, 2.54), 2]);
  for (let i = 0; i < 14; i++) parts.push([box(.09, .75, .06, -3.2 + i * .493, 4.12, 3.66), 2]); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const k = i / 8, x = s * (.15 + 3.6 * k), y = 6.28 - Math.tan(A) * (.15 + 3.6 * k); parts.push([pearl(.1, x, y - .1, 3.36), 4]); if (i % 2 === 0) parts.push([stalk([s * 3.72, 3.3, -3 + k * 6], [s * 3.72, 2.75 - (i % 3) * .2, -3 + k * 6], .07, .01, 3), 5]); }
  return kit(parts);
}
// Somebody behind the wall with both arms in the air. Some hold up a scarf.
const fan = () => kit([...[-1, 1].map(s => [stalk([s * .15, -.3, 0], [s * .13, .8, 0], .13, .15, 4), 1]), [turned([[.31, .72], [.36, 1.05], [.29, 1.46], [.1, 1.58]], 8), 0], [turned([[.2, 1.48], [.25, 1.55], [.19, 1.63]], 8), 4], [ball(.18, 0, 1.76, 0, 7), 2], [turned([[.2, 1.78], [.205, 1.88], [.13, 2], [0, 2.03]], 8), 3], [pearl(.08, 0, 2.08, 0), 4], ...[-1, 1].flatMap(s => [[stalk([s * .3, 1.4, 0], [s * .55, 1.68, .05], .1, .085, 4), 0], [stalk([s * .55, 1.68, .05], [s * .44, 2.14, .06], .085, .07, 4), 0], [pearl(.09, s * .43, 2.2, .06), 3]]), [box(.96, .27, .03, 0, 2.2, .1), 5]]);
const snowman = () => kit([[ball(.85, 0, .7, 0, 11), 0], [ball(.62, 0, 1.75, 0, 10), 0], [ball(.44, 0, 2.55, 0, 10), 0], [turned([[.62, 2.86], [.62, 2.93], [.38, 2.94], [.36, 3.45], [0, 3.46]], 12), 1], [turned([[.4, 2.94], [.4, 3.06]], 12), 2], [spin(turned([[.085, 0], [.05, .3], [0, .55]], 6), 'x', Math.PI / 2).translate(0, 2.55, .4), 3], [pearl(.06, -.15, 2.68, .39), 1], [pearl(.06, .15, 2.68, .39), 1], ...[0, 1, 2].map(i => [pearl(.07, 0, 1.45 + i * .27, .6 - Math.abs(i - 1) * .04), 1]), ...[-2, -1, 0, 1, 2].map(i => [pearl(.035, i * .075, 2.4 - .03 * (2 - Math.abs(i)), .42), 1]), [turned([[.4, 2.1], [.5, 2.2], [.38, 2.32]], 10), 2], [box(.2, .75, .08, .26, 1.85, .56), 2], ...[-1, 1].flatMap(s => [[stalk([s * .55, 1.9, 0], [s * 1.3, 2.5, .1], .05, .035, 4), 4], [stalk([s * 1.12, 2.35, .08], [s * 1.2, 2.72, .1], .03, .02, 3), 4], [stalk([s * 1.12, 2.35, .08], [s * 1.5, 2.45, .1], .03, .02, 3), 4]])]);
// A skier in a racing crouch, seen from the front at +z.
const skier = () => kit([...[-1, 1].flatMap(s => [[sheet((u, v) => [s * .28 + (u - .5) * .17, .05 + .5 * Math.max(0, v - .86) * 3.2 * (v > .86), -1.1 + v * 2.6], 1, 8), 4], [stalk([s * .28, .1, .1], [s * .3, .55, .42], .12, .12, 5), 1], [stalk([s * .3, .55, .42], [s * .2, .85, -.1], .14, .16, 5), 1], [box(.22, .22, .42, s * .28, .16, .12), 5], [stalk([s * .28, 1.25, .35], [s * .45, .95, .6], .1, .08, 5), 0], [stalk([s * .45, .95, .6], [s * .3, 1.05, .95], .08, .07, 5), 0], [pearl(.09, s * .3, 1.06, .98), 3], [stalk([s * .3, 1.06, .98], [s * .62, .65, -.9], .025, .02, 3), 5]]), [stalk([0, .85, -.15], [0, 1.3, .38], .27, .25, 8), 0], [ball(.2, 0, 1.45, .58, 9), 3], [spin(tube(.16, .16, .1, 0, 0, 0, 8), 'x', Math.PI / 2).translate(0, 1.47, .74), 2]]);
// A bobsled with four people in it.
function bob() {
  const hull = sheet((u, v) => { const a = (u - .5) * Math.PI * 1.25, k = Math.sin(Math.PI * Math.min(1, v * .78 + .2)) ** .55, n = v < .12 ? (v / .12) ** .5 : 1; return [-Math.sin(a) * .62 * k * n, .52 - Math.cos(a) * .42 * k * n + .12 * (1 - v), 2.1 - v * 4.2]; }, 12, 14);
  return kit([[hull, 0], ...[-1, 1].flatMap(s => [[box(.07, .1, 1.3, s * .5, .0, 1.05), 1], [box(.07, .1, 1.5, s * .5, .0, -1.1), 1], [box(.07, .3, .1, s * .5, .2, 1.05), 1], [box(.07, .3, .1, s * .5, .2, -1.1), 1], [box(.05, .3, .9, s * .62, .82, -1.4), 2]]), ...[.45, -.2, -.85, -1.5].flatMap((z, i) => [[ball(.24, 0, 1.12 + (i === 3 ? .1 : 0), z, 9), 3], [turned([[.34, .55], [.3, .9], [.14, 1.02]], 8).translate(0, 0, z), 4], [box(.3, .1, .06, 0, 1.13 + (i === 3 ? .1 : 0), z + .22), 5]])]);
}
// The yeti, with ski goggles, a scarf and a snowboard. It faces +z and stands on y 0.
function yeti(r) {
  const tuft = (x, y, z, k = 1) => { const a = Math.atan2(x, z), out = .34 * k; return [stalk([x, y, z], [x + Math.sin(a) * out, y - .42 * k, z + Math.cos(a) * out], .17 * k, .0, 3), 0]; }, parts = [], body = [[.75, .9], [1.25, 1.6], [1.5, 2.5], [1.42, 3.3], [1.15, 4], [.7, 4.5]];
  parts.push([turned(body, 14).scale(1, 1, .82), 0], [ball(.98, 0, 4.85, .12, 13).scale(1, 1, 1), 0], [ball(.72, 0, 4.72, .48, 12).scale(1, .86, .9), 1]);
  for (const [R, y] of body) for (let i = 0; i < 11; i++) { const a = (i + r()) / 11 * TAU; parts.push(tuft(Math.sin(a) * R * .96, y + r() * .3, Math.cos(a) * R * .80)); } for (let i = 0; i < 22; i++) { const a = (i + r() * .6) / 22 * TAU, up = .2 + r() * .7; if (Math.cos(a) > .45 && up < .62) continue; parts.push(tuft(Math.sin(a) * .97 * Math.cos(up - .1), 4.85 + .95 * Math.sin(up), .12 + Math.cos(a) * .97 * Math.cos(up - .1), .8)); }
  for (const s of [-1, 1]) {
    parts.push([stalk([s * 1.15, 3.75, .1], [s * 2.35, 4.15, .5], .52, .42, 8), 0], [stalk([s * 2.35, 4.15, .5], [s * 2.7, 5.5, .55], .42, .34, 8), 0], [ball(.42, s * 2.72, 5.75, .58, 9), 1]); for (let f = 0; f < 4; f++) parts.push([stalk([s * (2.5 + f * .15), 6, .6], [s * (2.38 + f * .23), 6.42, .68], .11, .06, 4), 1]);
    for (let i = 0; i < 9; i++) { const k = i / 9; parts.push(tuft(s * (1.4 + k * 1.3), 3.75 + Math.max(0, k - .5) * 2.6 + .1, .3 + (i % 3 - 1) * .34, .9)); }
    parts.push([stalk([s * .62, 1.35, 0], [s * .85, .25, .05], .6, .5, 8), 0], [ball(.52, s * .88, .22, .2, 9).scale(1, .62, 1.3), 1], [stalk([s * .55, 5.55, .1], [s * .95, 6.05, .05], .2, .13, 6), 2], [stalk([s * .95, 6.05, .05], [s * .98, 6.55, .2], .13, .0, 6), 2], [spin(tube(.3, .3, .22, 0, 0, 0, 12), 'x', Math.PI / 2).translate(s * .34, 5.0, 1.02), 3], [box(.13, .2, .06, s * .2, 4.36, 1.1), 2]);
    parts.push([tuft(s * .9, .7, .3)[0], 0], [tuft(s * 1.15, .75, 0)[0], 0]);
  }
  parts.push([sheet((u, v) => { const a = (u - .5) * 2.1; return [Math.sin(a) * .5, 4.52 - .30 * Math.cos(a) * v - .03, 1.09 + .04 * Math.cos(a)]; }, 8, 1), 4], [box(1.75, .2, .16, 0, 5.02, .78), 4], [turned([[1.05, 3.98], [1.25, 4.16], [1, 4.36]], 14).scale(1, 1, .95), 5], [box(.5, 1.7, .14, .62, 3.25, 1.26), 5]);
  parts.push([sheet((u, v) => { const k = Math.abs(v * 2 - 1), w = 1.05 * (1 - .35 * Math.max(0, k - .75) * 4 * .6); return [(v - .5) * 6.6, -.28 + .85 * Math.max(0, k - .74) ** 1.5 * 2.6, (u - .5) * w * 1.25 + .15]; }, 2, 14), 6]); return kit(parts);
}
// A hot-air balloon: 26 high, its basket at y 0.
function balloon() {
  const skin = [[1.1, 7.2], [2.6, 8.6], [4.9, 11], [6.9, 13.8], [7.9, 16.6], [8.1, 18.6], [7.6, 20.8], [6.2, 22.9], [4, 24.4], [1.8, 25.2], [.02, 25.4]], low = 7.2;
  return kit([[turned(skin, 20), 0], [taper(1.5, 1.5, 1.5, 1.8, 1.8, 0, .75, 0), 1], [box(1.9, .16, 1.9, 0, 1.55, 0), 2], ...[-1, 1].flatMap(x => [-1, 1].map(z => [stalk([x * .8, 1.5, z * .8], [x * 1.1, low + .3, z * 1.1], .05, .05, 3), 2])), [turned([[.3, 3], [.45, 3.6], [.2, 4.6], [0, 5.4]], 8), 3], ...[-.4, .35].map((x, i) => [turned([[.28, 1.4], [.3, 1.9], [.1, 2.25]], 7).translate(x, 0, i * .3 - .1), 4]), ...[-.4, .35].map((x, i) => [ball(.19, x, 2.42, i * .3 - .1, 7), 5])]);
}
const gondola = () => kit([[box(1.9, 1.5, 2.5, 0, -3.1, 0), 0], [taper(2.05, .5, 2.7, 1.5, 2.1, 0, -2.1, 0), 1], [taper(1.5, .35, 2.1, 1.95, 2.55, 0, -4.02, 0), 1], [stalk([0, -1.9, 0], [0, -.05, 0], .08, .08, 4), 2], [box(.25, .2, .9, 0, 0, 0), 2], ...[-.45, .4].map(x => [turned([[.26, -3.8], [.28, -3.2], [.1, -2.95]], 7).translate(x, 0, .3), 3]), ...[-.45, .4].map(x => [ball(.17, x, -2.78, .3, 6), 4])]);
// One mast of the gondola lift, and the two cables to the next one, 75 further.
function lift() { const rope = x => Array.from({ length: 8 }, (_, i) => { const at = k => [x, -2.2 * 4 * k * (1 - k), -75 * k]; return [stalk(at(i / 8), at((i + 1) / 8), .05, .05, 3), 1]; }); return kit([[stalk([0, -34, 0], [0, .6, 0], .55, .3, 8), 0], [box(6.4, .3, .5, 0, .55, 0), 0], ...[-2.6, 2.6].flatMap(x => [[box(.35, .3, 1.8, x, .2, 0), 0], ...rope(x)]), [box(1.2, .1, 1.2, 0, .9, 0), 2]]); }
// An arch of ice blocks over the run, with icicles and a star of ice on top.
function arch(r) {
  const parts = [], R = 9.6, at = a => [-Math.cos(a) * R, 9 + Math.sin(a) * R * 1.02]; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) parts.push([spin(taper(2.7, 2.15, 2.5, 2.5, 2.3), 'y', (r() - .5) * .2).translate(s * R, 1.6 + i * 2.05, 0), i % 2]);
  for (let i = 0; i <= 11; i++) { const a = (i + .5) / 12 * Math.PI, [x, y] = at(a); parts.push([spin(box(2.35, 2.7, 2.3 + r() * .3), 'z', Math.PI / 2 - a).translate(x, y, 0), i % 2]); if (i > 1 && i < 10) for (let k = 0; k < 2; k++) { const b = a + (r() - .5) * .22, h = .9 + r() * 1.7; parts.push([stalk([-Math.cos(b) * (R - 1.25), 9 + Math.sin(b) * (R - 1.25), (r() - .5) * 1.5], [-Math.cos(b) * (R - 1.3), 9 + Math.sin(b) * (R - 1.25) - h, (r() - .5) * 1.5], .2, .0, 5), 2]); } }
  parts.push([sheet((u, v) => { const a = (.14 + u * .72) * Math.PI, q = R + 1.3 + .42 * Math.sin(v * Math.PI) * (1 + .3 * Math.sin(u * 23)); return [-Math.cos(a) * q, 9 + Math.sin(a) * q, (.5 - v) * 2.9]; }, 20, 4), 3]);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, c = Math.cos(a), s = Math.sin(a), y = 22.6, p = (l, o) => [c * l - s * o, y + s * l + c * o, 0]; parts.push([stalk(p(.3, 0), p(2.3, 0), .24, .12, 5), 4]); for (const o of [-1, 1]) parts.push([stalk(p(1.25, 0), p(1.85, o * .62), .14, .07, 4), 4]); } return kit(parts);
}
// The giant snowflake at the end of the run, 50 wide. The player flies through the hole in its middle.
function flake() {
  const parts = [], bar = (a, l0, l1, o0, o1, t0, t1, part) => { const c = Math.cos(a), s = Math.sin(a), p = (l, o) => [c * l - s * o, s * l + c * o, 0]; parts.push([stalk(p(l0, o0), p(l1, o1), t0, t1, 6), part]); const d = Math.hypot(l1 - l0, o1 - o0), q = p(l1 + (l1 - l0) / d * t1 * 2.2, o1 + (o1 - o0) / d * t1 * 2.2); parts.push([stalk(p(l1, o1), q, t1, .0, 6), part]); };
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, b = (i + 1) / 6 * TAU; bar(a, 5, 24, 0, 0, 1.15, .6, 0); for (const [l, far, side] of [[9.5, 3.4, 3.9], [14, 4.4, 5.2], [18.6, 2.6, 3.2]]) for (const s of [-1, 1]) bar(a, l, l + far, 0, s * side, .62, .36, 1); parts.push([stalk([Math.cos(a) * 5.2, Math.sin(a) * 5.2, 0], [Math.cos(b) * 5.2, Math.sin(b) * 5.2, 0], .95, .95, 6), 2], [stalk([Math.cos(a) * 8, Math.sin(a) * 8, 0], [Math.cos(b) * 8, Math.sin(b) * 8, 0], .4, .4, 5), 1]); }
  return kit(parts);
}
// A cloud of an avalanche: a ball covered in smaller balls. Each point faces away from the middle of the one it belongs to.
function lump(r) {
  const g = new THREE.IcosahedronGeometry(1, 5), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), t = new THREE.Vector3(), seeds = Array.from({ length: 34 }, (_, i) => { const y = 1 - (i + .5) / 17, a = i * 2.39996 + r() * .5, q = Math.sqrt(1 - y * y); return [new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q), .8 + r() * .4]; });
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.set(Math.round(v.x * 1e3) / 1e3, Math.round(v.y * 1e3) / 1e3, Math.round(v.z * 1e3) / 1e3).normalize(); let best = -9, at = seeds[0]; for (const s of seeds) { const k = v.dot(s[0]) * 1 - (1 - s[1]) * .05; if (k > best) { best = k; at = s; } } const up = Math.sqrt(Math.max(0, 1 - (Math.max(0, 1 - best) / .105) ** 1.1)), R = .68 + .30 * up * at[1]; t.copy(v).multiplyScalar(R).addScaledVector(at[0], -.66).addScaledVector(v, .10).normalize(); p.setXYZ(i, v.x * R, v.y * R, v.z * R); n.setXYZ(i, t.x, t.y, t.z); }
  return g;
}

export function snow(song) {
  // The board takes the jumps of a ski run: a flight with a roll, a leap under the yeti, and boulders of ice that come down the mountain.
  const fly = moves(song, 'snow', [{ bar: 1, beats: 8, up: 14, spin: 1, visit: 0 }, { bar: 6, beats: 5, up: 9, visit: 0 }, { bar: 0, from: 14, visit: 1 }, { bar: 2, shake: 1, visit: 1 }, { bar: 5, beats: 4, up: 8, visit: 1 }, { bar: 2, beats: 8, up: 14, spin: -1, visit: 2 }, { bar: 2, loop: 1, visit: 0 }], 'wide');
  const r = rand(4711), w = world({
    palettes: PALETTES, fog: [120, 310], ride: fly, board: 'mix(uP[4],uP[5],.5+.5*sin(d*.04))',
    haze: `float k=sat(dot(d,normalize(vec3(-.60,.13,-.79))));return mix(uP[2],uP[3],smoothstep(-.02,.33,d.y))+uP[1]*(pow(k,5.)*.28+pow(k,40.)*.5)*(1.-uP[8].x);`,
    turn: d => .42 * Math.sin(d * .0066 + 2) + .13 * Math.sin(d * .019), climb: d => -.07 + .10 * Math.sin(d * .0079) + .03 * Math.sin(d * .021), bank: d => .22 * Math.sin(d * .0066 + 2.4) + .06 * Math.sin(d * .019),
  });
  w.glsl += LIGHT;
  const visits = song.stops.flatMap((s, i) => s.world === 'snow' ? [[s.t * SPEED - 60, (song.stops[i + 1]?.t ?? song.seconds) * SPEED]] : []), flat = new THREE.PlaneGeometry(1, 1), four = () => [r(), r(), r(), r()];

  // The run: dark ice with cracks in it and the scratches of every sled before you, between two walls that curve up.
  strip(w, { left: -4.72, right: 4.72, y: 0, clear: true, order: 3, paint: `
    float e=abs(x),ln=fwidth(x),n=noise(vec2(x*.9,d*.22))*.65+noise(vec2(x*2.3,d*.7))*.35,crack=smoothstep(.030,.0,abs(noise(vec2(x*.55+3.,d*.16))-.5))*.8+smoothstep(.022,.0,abs(noise(vec2(x*1.1,d*.34+9.))-.5))*.5,far=smoothstep(20.,90.,s);
    col=uP[7]*(.07+.10*n)+uP[3]*.03+uP[0]*.05;a=.90;col+=(uP[7]*.35+uP[1]*.06)*crack*(1.-far);float sc=fract(x*2.7+.2*noise(vec2(d*.05,floor(x*2.7))));col+=uP[0]*.28*smoothstep(.05+ln*2.,.0,abs(sc-.5))*smoothstep(.45,.8,noise(vec2(floor(x*2.7)*7.,d*.11)))*(1.-far);
    col+=mix(uP[2],uP[3],.5)*pow(1.-sat(V.y),4.)*.10+mix(uP[7],uP[1],.35)*.42*laneLines(x,ln);float on=step(s,uMeter*150.);col+=mix(uP[4],uP[5],on)*smoothstep(.2+ln,.05,abs(e-4.5))*(.9+1.6*on);col+=hitLight(x,s,0.);` });
  for (const side of [-1, 1]) strip(w, { left: side < 0 ? -EDGE : 4.7, right: side < 0 ? -4.7 : EDGE, across: 7, height: `${LIP.toFixed(2)}*pow((abs(x)-4.7)/${(EDGE - 4.7).toFixed(2)},2.)`, paint: `
    float k=sat((abs(x)-4.7)/3.9),ln=fwidth(k),n=noise(vec2(d*.35,k*7.)),sw=noise(vec2(d*.06,k*3.+4.)),near=passing(s);vec3 glow=mix(uP[4],uP[5],smoothstep(-.4,.4,sin(d*.0187)));
    col=ice(N,V,vec3(d*.5,k*5.,x*.3),glow*(.10+.55*uLife)*exp(-pow((k-.42)*5.,2.))*(.35+.65*uPulse.y)*near)*(.75+.5*sw);col+=uP[0]*.22*smoothstep(.08,.0,abs(fract(k*6.+.3*sw)-.5))*n;
    float run=smoothstep(.055+ln,.02,abs(k-.42));col+=glow*run*(.35+uLife*1.1)*(.35+.65*uPulse.y)*near;
    float kerb=smoothstep(.70-ln,.70+ln,k)*smoothstep(.83+ln,.83-ln,k),dash=mix(.5,step(.5,fract(d/9.)),smoothstep(16.,48.,s)*smoothstep(190.,110.,s));col=mix(col,lit(mix(vec3(.72,.05,.09),vec3(.62,.66,.78),dash),N),kerb*.85);
    col=mix(col,snow(N,V,vec3(x,d,0.)),smoothstep(.84,.90,k+.05*(n-.5)));col+=hitLight(0.,s,1.)*.16*(1.-k*.6);` });
  // The snow beside it, with the tracks of skis.
  const SNOW = `float e=abs(x),n=noise(vec2(x*.9,d*.35))*.6+noise(vec2(x*2.6,d*1.1))*.4,m=noise(vec2(x*.13,d*.05));N=normalize(N+vec3((n-.5)*.42,0.,(noise(vec2(x*.7+9.,d*.6))-.5)*.42)*smoothstep(160.,20.,s));col=snow(N,V,vec3(x,d,0.))*(.90+.2*m);
    float ln=fwidth(x),tr=0.;for(int i=0;i<4;i++){float f=float(i),c=abs(e-(14.5+f*4.3)-2.3*sin(d*(.045+f*.009)+f*2.));tr+=smoothstep(.09+ln,.02,abs(c-.28));}col=mix(col,uP[0]*.42,sat(tr)*.6*smoothstep(110.,30.,s));col+=hitLight(0.,s,1.)*.10*exp(-max(0.,e-8.)*.10);`;
  strip(w, { left: -98, right: -EDGE, across: 26, height: rise('x', 'd'), paint: SNOW }); strip(w, { left: EDGE, right: 98, across: 26, height: rise('x', 'd'), paint: SNOW });

  // Pines, and their long blue shadows.
  const pines = [], woods = []; for (let i = 0; i < 124; i++) { const s = i % 5 < 3 ? -1 : 1, x = s * (14.5 + r() ** 1.5 * 40), d = r() * 300, k = .75 + r() * .75; pines.push({ at: [x, ground(x, d) - .2, d, r() * 6], size: [k, k * (1 + r() * .35), k, 0], r: four() }); } for (let i = 0; i < 430; i++) { const s = i % 3 ? -1 : 1, x = s * (44 + r() * 52), d = r() * 300, k = .9 + r() * .9; woods.push({ at: [x, ground(x, d) - .4, d, r() * 6], size: [k, k * (1 + r() * .4), k, 0], r: four() }); }
  const PINE = `float k=is(vPart,9.)?-1.:fract((vU.y-.9)*7./8.2+.02);N=dot(N,V)<0.?-N:N;vec3 green=mix(vec3(.030,.10,.085),vec3(.05,.13,.07),vR.x);if(k<0.)col=lit(vec3(.16,.09,.06),N);else{float cover=smoothstep(.50,.78,N.y+.55*noise(vec2(atan(vU.x,vU.z)*5.,vU.y*3.))-.62*k+.12);col=mix(lit(green*(.6+.7*noise(vU.xz*6.+vU.y)),N),snow(N,V,vU*2.),cover*.94);`;
  prop(w, { shape: pine(r), items: pines, double: true, vertex: `q.x+=sin(uTime*1.2+R.x*40.)*.012*position.y*position.y*.3;`, paint: PINE + `
    if(vR.w<.42){vec2 g=vec2(atan(vU.x,vU.z)*8./6.2831853+vR.y,(vU.y-.9)*7./8.2);float id=hash2(floor(g)+vR.z*9.),b=smoothstep(.20,.07,length((fract(g)-vec2(.5,.14))*vec2(1.,1.7)))*step(.45,id);vec3 c=id>.82?uP[6]:id>.63?uP[4]:uP[5];col=mix(col,c*(.5+1.5*uLife*(mod(uBar+floor(id*40.),2.)<.5?uPulse.y:1.-uPulse.y))*passing(vS)*(.5+NIGHT*.7),b);}}` });
  prop(w, { shape: pine(r, 4, 7), items: woods, double: true, paint: PINE + '}' });
  prop(w, { shape: sheet((u, v) => [v, 0, u - .5], 1, 7), items: pines.map(p => ({ at: [p.at[0], 0, p.at[2], 0], size: [18 * p.size[1], 1, 4.2 * p.size[0], 0], r: p.r })), double: true, clear: true, order: 1, vertex: `q.z-=q.x*.22;q.y=${rise('(A.x+q.x)', '(A.z-q.z)')}+.07;A.y=0.;if(abs(A.x+q.x)<9.)q.y=.05+2.2*pow(max(abs(A.x+q.x)-4.7,0.)/3.9,2.);`, paint: `float k=vU.x,wide=(1.-k)*.5*(1.-.25*abs(sin(k*22.)))+.02;col=uP[0]*.40;a=smoothstep(wide,wide*.5,abs(vU.z))*smoothstep(0.,.05,k)*(.62-.30*NIGHT)*1.;` });

  // Wooden houses with lights in the windows and smoke from the chimney.
  const homes = [[-23, 18, .5], [-31, 74, .75], [26, 46, -.6], [-21, 131, .35], [31, 118, -.8], [-38, 176, .8], [24, 196, -.45], [-25, 232, .55], [34, 262, -.7]].map(([x, d, turn]) => ({ at: [x, ground(x, d) - .1, d, -turn], size: [1.12, 1.12, 1.12, 0], r: four() }));
  prop(w, { shape: chalet(), items: homes, paint: `vec2 p=vU.xy;bool z=abs(vU.z)>2.4&&vU.y>1.2;vec3 wood=mix(vec3(.30,.15,.07),vec3(.20,.10,.055),hash(floor(vU.y*2.6)+vR.x*9.))*(.7+.5*noise(vec2((z?vU.x:vU.z)*1.6,vU.y*13.)));
    if(is(vPart,3.))col=snow(N,V,vU*2.);else if(is(vPart,5.))col=ice(N,V,vU*3.,vec3(0.))*1.2;else if(is(vPart,4.))col=uP[6]*(.9+1.1*uLife*uPulse.y)*mix(.6,1.,passing(vS));else{col=lit(is(vPart,1.)?vec3(.28,.27,.32)*(.6+.6*hash2(floor(vec2((z?vU.x:vU.z)*1.5,vU.y*2.)))):is(vPart,2.)?wood*.75:wood,N);
    if(is(vPart,0.)){vec4 g=vec4(0.);if(z){g=pane(p-vec2(1.35,2.55),vec2(.72,.6));g+=pane(p-vec2(0.,5.1),vec2(.55,.5));g+=pane(p-vec2(-1.9,5.-.6),vec2(.4,.4));g+=pane(p-vec2(1.9,5.-.6),vec2(.4,.4));}else if(vU.y<3.8){g=pane(vec2(abs(vU.z)-1.3,vU.y-2.6),vec2(.55,.6));}col=mix(col,g.rgb*(.85+.45*NIGHT),g.a);}
    col+=uP[6]*.30*exp(-length(vec3(max(abs(vU.x)-2.,0.),vU.y-3.,vU.z-4.2))*.6)*step(0.,vU.z)*(.3+.7*NIGHT);}` });
  const puffs = homes.flatMap((h, i) => Array.from({ length: 6 }, (_, k) => ({ at: [h.at[0] + 1.9 * Math.cos(h.at[3]) - 1.12 * Math.sin(h.at[3]), h.at[1] + 8.5, h.at[2] + 1.9 * Math.sin(h.at[3]) + 1.12 * Math.cos(h.at[3]), 0], size: [1, 1, 1, 0], r: [k / 6, r(), r(), 0] })));
  prop(w, { shape: flat, items: puffs, double: true, clear: true, order: 4, vertex: `float k=fract(uTime*.13+R.x);q=vec3(rot(R.y*6.+k)*position.xy*(1.2+k*5.),0.);A.y+=k*9.;A.x+=k*k*5.+sin(k*7.+R.z*6.)*.5;B.w=k;`, paint: `float k=fract(uTime*.13+vR.x);col=mix(uP[0]*1.3,uP[1]*.55+uP[2]*.35,.45-.3*NIGHT);a=smoothstep(.5,.1,length(vU.xy))*.34*(1.-k)*smoothstep(0.,.12,k);` });

  // The fans behind the wall, the boards in front of them, flags on every beat, and a few snowmen.
  const fans = []; for (let i = 0; i < 118; i++) { const s = i % 2 ? 1 : -1, x = s * (9.5 + (i % 3) * .85 + r() * .4), d = Math.floor(i / 2) * 5.1 % 300 + r() * 3.2; fans.push({ at: [x, ground(x, d) - .05 + (i % 3) * .12, d, -s * (.9 + r() * .5)], size: [1.05, 1 + r() * .2, 1.05, 0], r: four() }); }
  const COATS = `vec3 coat=vR.x<.17?vec3(.75,.06,.10):vR.x<.34?vec3(.95,.48,.05):vR.x<.50?vec3(.05,.42,.50):vR.x<.66?vec3(.16,.20,.62):vR.x<.82?vec3(.62,.10,.45):vec3(.85,.72,.16),other=vR.y<.3?vec3(.85,.80,.72):vR.y<.6?vec3(.10,.12,.24):vec3(.85,.18,.20);`;
  prop(w, { shape: fan(), items: fans, vertex: `if(is(part,5.)){if(R.w>.45)q*=0.;q.y+=sin(uTime*9.+position.x*6.+R.x*9.)*.05;}float up=uPulse.y*(.15+.85*uLife)*(.5+.5*R.z);A.y+=up*.55;A.x+=sin(uTime*2.+R.x*30.)*.08;if(position.y>1.6&&abs(position.x)>.25)q.x+=sin(uTime*7.+R.z*30.)*.10*uLife;`, paint: COATS + `vec3 c=is(vPart,0.)?coat:is(vPart,1.)?other*.5:is(vPart,2.)?mix(vec3(.85,.58,.42),vec3(.36,.20,.13),step(.6,vR.z)):is(vPart,3.)?mix(coat.zxy,vec3(.8),.2):is(vPart,4.)?other:(mod(floor(vU.x*5.2+10.),2.)<.5?coat:vec3(.85));col=lit(c,N)*1.5+c*hitLight(0.,vS,1.)*.45;` });
  const boards = []; for (let i = 0; i < 48; i++) { const s = i % 2 ? 1 : -1, d = Math.floor(i / 2) * 12.5; boards.push({ at: [s * 8.85, LIP - .05, d, 0], size: [1, 1, 1, 0], r: [s, Math.floor(i / 2) % 4, r(), r()] }); }
  prop(w, { shape: kit([[box(.22, 1.05, 11.6, 0, .55, 0), 0], [box(.34, .16, 11.7, 0, 1.13, 0), 1]]), items: boards, paint: `if(is(vPart,1.))col=snow(N,V,vU*2.);else{float z=vU.z,y=vU.y-.55,t=vR.y<.5?step(.5,fract(z*.35+abs(y)*.7)):vR.y<1.5?step(.0,sin(z*1.6)*.35-y):vR.y<2.5?step(length(vec2(fract(z*.5)-.5,y)*vec2(2.,1.)),.33):step(.5,fract(z*.9))*step(-.25+.5*hash(floor(z*.9)),-y+.1);vec3 A_=vR.z<.5?uP[4]:uP[5],B_=uP[0]*.55;col=lit(mix(B_,mix(A_,vec3(.8),.15),t),N)*1.1+A_*t*(.06+.5*uLife*uPulse.y)*passing(vS);}` });
  const flags = beatPlaces(song, 'snow', 1).flatMap((d, i) => [-1, 1].map(s => ({ at: [s * 8.1, 1.7, d, 0], size: [1, 1, 1, 0], r: [s, i % 2, r(), 0] })));
  prop(w, { shape: kit([[stalk([0, 0, 0], [0, 2.9, 0], .05, .04, 5), 0], [sheet((u, v) => [u * .01, 2.8 - v * .85, -u * 1.5], 6, 2), 1]]), loop: 0, items: flags, double: true, vertex: `if(is(part,1.)){float k=-position.z/1.5;q.x+=sin(k*5.-uTime*13.+R.z*9.)*.22*k;q.y+=sin(k*3.-uTime*9.)*.05*k;}q.z=-q.z;`, paint: `N=dot(N,V)<0.?-N:N;vec3 c=is(vPart,0.)?vec3(.5,.52,.6):vR.y<.5?vec3(.86,.07,.12):vec3(.06,.26,.85);col=lit(c,N)*1.5+c*(.10+.6*uLife*uPulse.y)*step(.5,vPart)*passing(vS);` });
  const men = []; for (let i = 0; i < 14; i++) { const s = i % 2 ? 1 : -1, x = s * (12.3 + r() * 1.2), d = i * 21.4 + 8; men.push({ at: [x, ground(x, d) - .1, d, -s * .7], size: [1.15, 1.15, 1.15, 0], r: four() }); }
  prop(w, { shape: snowman(), items: men, vertex: `float t=sin(uTime*3.4+R.x*9.)*.10*(.3+uLife);if(position.y>1.3)q.x+=(position.y-1.3)*t;if(abs(position.x)>.9)q.y+=uPulse.y*.35*uLife;`, paint: `vec3 sc=vR.y<.5?vec3(.85,.10,.14):vec3(.10,.55,.42);col=is(vPart,0.)?snow(N,V,vU*3.)*1.05:lit(is(vPart,1.)?vec3(.035):is(vPart,2.)?mix(sc,vec3(.85),step(.5,fract(vU.x*3.+vU.y*3.))*.5):is(vPart,3.)?vec3(1.,.36,.04):vec3(.16,.09,.05),N)*1.3;` });

  // Arches of ice over the run, one in every bar.
  const arches = clear(fly, beatPlaces(song, 'snow', 4).map((d, i) => ({ at: [0, 0, d, 0], size: [1, 1, 1, 0], r: [i % 2, r(), r(), 0] })), 4); w.passes = arches.map(a => a.at[2]);
  prop(w, { shape: arch(r), loop: 0, items: arches, double: true, vertex: `if(is(part,4.)){q.xy=rot(uTime*.5)*(q.xy-vec2(0.,22.6))*(1.+.18*uPulse.z)+vec2(0.,22.6);}`, paint: `vec3 tint=vR.x<.5?uP[4]:mix(uP[7]*2.2+uP[1]*.08,uP[5],NIGHT),glow=tint*(.12+.75*uLife*(.35+.65*uPulse.z))*mix(.45,1.,passing(vS));if(is(vPart,3.))col=snow(N,V,vU);else{N=facet(vW,V);float gap=is(vPart,0.)?1.:.82;col=ice(N,V,vU*.8+vR.y*20.,glow*gap)*gap;if(is(vPart,4.))col=mix(tint,vec3(1.),.35)*(.5+1.1*uLife+.5*uPulse.z)*mix(.5,1.,passing(vS));if(is(vPart,2.))col*=1.25;}col+=hitLight(0.,vS,1.)*.10;` });

  // Skiers race the player down the slope and throw snow behind them. Some of them jump.
  const SKI = `float ph=uTime*(.9+R.x*.5)+R.y*40.,sp=mix(34.,54.,R.z);s=mod(A.z-uCam+uTime*sp,uLoop)-26.;float ax=A.x+3.6*sin(ph),hop=R.w>.5?pow(max(sin(ph*.5+R.x*9.),0.),3.)*3.4:0.;`;
  const team = []; for (let i = 0; i < 16; i++) { const s = i % 4 < 3 ? -1 : 1; team.push({ at: [s * (15.5 + r() * 15), 0, i * 37.5 + r() * 12, 0], size: [1.25, 1.25, 1.25, 0], r: four() }); }
  prop(w, { shape: skier(), loop: 600, items: team, double: true, vertex: SKI + `A.y=${rise('ax', '(s+uCam)')}+hop;A.x=ax;yaw=3.14159-.55*cos(ph);if(R.w>.75){float f=smoothstep(0.,1.,hop/3.4)*3.14159*(cos(ph*.5+R.x*9.)>0.?1.:-1.)+(cos(ph*.5+R.x*9.)>0.?0.:6.28318);if(hop>.01){q.y-=.8;q.yz=rot(f)*q.yz;q.y+=.8;}}q.xy=rot(.42*sin(ph))*q.xy;n.xy=rot(.42*sin(ph))*n.xy;`, paint: COATS + `N=dot(N,V)<0.?-N:N;vec3 c=is(vPart,0.)?coat:is(vPart,1.)?other*.6:is(vPart,2.)?vec3(.95,.55,.12):is(vPart,3.)?coat.yzx:is(vPart,4.)?vec3(.85,.75,.20):vec3(.06);col=lit(c,N)*1.5+(is(vPart,2.)?vec3(.5,.22,.02):vec3(0.));` });
  const spray = team.flatMap(t => Array.from({ length: 9 }, () => ({ at: t.at, size: [r(), r(), r(), r()], r: t.r })));
  prop(w, { shape: flat, loop: 600, items: spray, double: true, clear: true, order: 4, vertex: SKI + `float k=fract(uTime*(1.5+B.x)+B.y),back=k*5.5+.6;s-=back;ph-=back*.03;ax=A.x+3.6*sin(ph)-cos(ph)*(.3+k*1.6)+(B.z-.5)*(.5+k*1.3);A.y=${rise('ax', '(s+uCam)')}+.25+k*(1.-k)*(2.6+2.*B.w)*(hop>.3?0.:1.);A.x=ax;q=vec3(rot(B.w*6.)*position.xy*(.5+k*1.9),0.);R.x=k;`, paint: `col=snow(vec3(0.,1.,0.),V,vU)*1.15;a=smoothstep(.5,.12,length(vU.xy))*.55*(1.-vR.x);` });

  // The gondola lift and hot-air balloons over the valley.
  prop(w, { shape: lift(), items: [0, 1, 2, 3].map(i => ({ at: [27, 19, i * 75, 0], size: [1, 1, 1, 0], r: four() })), paint: `col=is(vPart,2.)?vec3(1.,.15,.1)*(.5+.5*sin(uTime*3.+vR.x*9.)):lit(is(vPart,1.)?vec3(.05):vec3(.35,.38,.46),N)*1.2;` });
  const cabins = []; for (let i = 0; i < 12; i++) cabins.push({ at: [27 + (i % 2 ? 2.6 : -2.6), 19, i * 25 + 9, 0], size: [1.15, 1.15, 1.15, 0], r: [r(), i % 2 ? 1 : -1, r(), r()] });
  prop(w, { shape: gondola(), items: cabins, vertex: `s=mod(A.z-uCam+uTime*7.*R.y,uLoop)-26.;float k=fract((s+uCam)/75.);A.y-=8.8*k*(1.-k);q.xy=rot(.05*sin(uTime*1.3+R.x*9.))*q.xy;`, paint: COATS + `vec3 c=is(vPart,1.)?coat:is(vPart,2.)?vec3(.1):is(vPart,3.)?other:is(vPart,4.)?vec3(.8,.55,.4):coat*.8;col=lit(c,N)*1.4;if(is(vPart,0.)){vec2 p=abs(N.x)>.5?vU.zy:vU.xy;float g=step(abs(p.y+3.05),.5)*step(.10,abs(fract(p.x*1.05+.5)-.5)*1.);col=mix(col,uP[6]*(.45+.5*NIGHT)*(.8+.3*noise(p*3.)),g);}` });
  const fleet = []; for (let i = 0; i < 9; i++) { const near = i < 3; fleet.push({ at: [near ? 44 + r() * 22 : (r() < .25 ? -1 : 1) * (62 + r() * 60), near ? 2 + r() * 12 : 18 + r() * 42, i * 66 + r() * 20, r() * 6], size: near ? [1, 1, 1, 0] : [1.2, 1.2, 1.2, 0], r: four() }); }
  prop(w, { shape: balloon(), loop: 600, items: fleet, double: true, fog: [200, 330], vertex: `A.y+=sin(uTime*.5+R.x*30.)*1.3;A.x+=sin(uTime*.31+R.y*30.)*1.5;yaw+=uTime*.08*(R.z-.5);`, paint: `float an=atan(vU.x,vU.z)/6.2831853*20.,g=floor(an),h=vU.y,fire=pow(uPulse.x,1.5)*(.35+.65*uLife)*mix(.6,1.,hash(vR.y*9.));vec3 a1=vR.x<.25?vec3(.90,.10,.12):vR.x<.5?vec3(.12,.28,.85):vR.x<.75?vec3(.98,.42,.06):vec3(.50,.12,.62),a2=vR.x<.25?vec3(.95,.72,.15):vR.x<.5?vec3(.92,.90,.85):vR.x<.75?vec3(.10,.55,.55):vec3(1.,.55,.60);
    if(is(vPart,0.)){float t=vR.z<.33?step(.5,fract(an*.25)):vR.z<.66?step(.5,fract(an*.125+h*.10)):step(.5,fract(h*.22+.5*step(.5,fract(an*.25))));vec3 c=mix(a1,a2,t);if(h>11.5&&h<13.6)c=mix(a2,a1,step(.5,fract(an*.5+floor((h-11.5)/1.05)*.5)));col=lit(c,N)*(1.25-.35*NIGHT)+c*uP[6]*((.05+.75*fire)*(.35+.65*NIGHT))*smoothstep(27.,8.,h);col*=.88+.12*smoothstep(.0,.12,abs(fract(an)-.5)*1.);}
    else col=is(vPart,3.)?vec3(1.,.55,.14)*(.3+2.4*fire):lit(is(vPart,1.)?vec3(.45,.27,.12)*(.7+.5*step(.5,fract(vU.y*5.+step(.5,fract(vU.x*4.))*.5))):is(vPart,2.)?vec3(.22,.12,.06):is(vPart,4.)?a1:vec3(.8,.55,.4),N)*1.4;` });

  // Another bobsled overtakes on the ice wall. Later a yeti on a snowboard comes past and jumps over the whole road.
  const PASS = `float T=uStay-1.9,go=T/6.4;`, ONE = [{ at: [0, 0, 0, 0], size: [1, 1, 1, 0], r: [0, 0, 0, 0] }];
  prop(w, { shape: bob(), loop: 0, items: ONE, double: true, vertex: PASS + `s=T<0.||go>1.?-99.:mix(-24.,300.,go*go*.5+go*.5);float h=7.05+.45*sin(T*2.1),k=(h-4.7)/3.9,ro=atan(4.4*k/3.9)*.95;q=q*1.22;q.xy=rot(ro)*q.xy;n.xy=rot(ro)*n.xy;A.x=h;A.y=2.2*k*k+.16;yaw=3.14159;`, paint: `N=dot(N,V)<0.?-N:N;float band=step(.5,fract(vU.z*.9+abs(vU.x)));vec3 c=is(vPart,0.)?mix(vec3(.85,.05,.10),vec3(.95,.90,.85),band*step(-.2,vU.z)):is(vPart,2.)?vec3(.95,.90,.85):is(vPart,3.)?vec3(.95,.72,.10):is(vPart,4.)?vec3(.10,.16,.48):is(vPart,5.)?vec3(.03,.10,.16):vec3(.5,.52,.6);col=lit(c,N)*1.7+c*.05;if(is(vPart,3.)||is(vPart,5.))col+=uP[1]*pow(sat(dot(reflect(-V,N),SUN)),18.)*.8;` });
  const LEAP = `float t=uStay-6.6+DELAY,k=smoothstep(1.9,3.9,t);s=t<0.||t>7.5?-99.:t<1.9?mix(-22.,46.,smoothstep(-.4,1.9,t)):46.+(t-1.9)*9.+pow(max(t-3.9,0.),2.)*15.;float ax=mix(-12.6,13.4,k),air=4.*k*(1.-k);A.y=mix(${rise('ax', '(s+uCam)')},2.5,min(air*6.,1.))+air*11.5;A.x=ax;`;
  prop(w, { shape: yeti(r), loop: 0, items: ONE, double: true, vertex: LEAP.replace('+DELAY', '') + `float flap=sin(uTime*11.)*.12;if(abs(position.x)>1.6&&position.y>3.5)q.y+=flap*(abs(position.x)-1.6);if(is(part,5.)&&position.z>1.1)q.z+=.25*sin(uTime*14.+position.y*3.)*(4.1-position.y)*.5;float tilt=air*.5*sin(k*6.2832)+.10*sin(uTime*3.);q.y-=2.;q.xy=rot(tilt)*q.xy;n.xy=rot(tilt)*n.xy;q.y+=2.3;q*=1.45;yaw=mix(1.25,-1.25,smoothstep(.1,.9,k))+6.2831853*smoothstep(.12,.88,k);`, paint: `
    N=dot(N,V)<0.?-N:N;float hair=noise(vec2(atan(vU.x,vU.z)*9.,vU.y*2.2))*.6+noise(vec2(atan(vU.x,vU.z)*21.,vU.y*5.))*.4;vec3 fur=mix(uP[0]*1.2,vec3(.80,.86,.98),.45+.5*hair),c=is(vPart,1.)?vec3(.20,.30,.52):is(vPart,2.)?vec3(.72,.62,.44):is(vPart,4.)?vec3(.03,.03,.06):is(vPart,5.)?mix(vec3(.88,.10,.14),vec3(.95,.85,.75),step(.5,fract(vU.y*2.2+vU.x*.2))):is(vPart,6.)?mix(uP[4],uP[5],step(.5,fract(vU.x*.6)))*.9:fur;col=lit(c,N)*1.55;if(is(vPart,0.))col+=fur*(.10+.07*NIGHT)+uP[1]*pow(1.-sat(dot(N,V)),3.)*.35;if(is(vPart,3.))col=mix(vec3(1.,.45,.06),vec3(1.,.12,.35),sat(vU.y-4.6))*.55+uP[1]*pow(sat(dot(reflect(-V,N),SUN)),20.);` });
  const powder = []; for (let i = 0; i < 110; i++) powder.push({ at: [0, 0, 0, 0], size: [r(), r(), r(), r()], r: four() });
  prop(w, { shape: flat, loop: 0, items: powder, double: true, clear: true, order: 5, vertex: LEAP.replace('DELAY', '(-R.x*1.25)') + `float old=R.x*1.25,z=step(t,0.);A.x+=(B.x-.5)*(1.6+old*3.)-old*(k>.01&&k<.99?4.:0.);A.y+=-.1+(B.y-.3)*1.5*(.3+old)-old*old*4.5*step(.02,air);A.y=max(A.y,1.9);s-=old*6.*(1.-step(.02,air))+(B.z-.5)*2.;q=vec3(rot(B.w*6.+old)*position.xy*(.55+old*2.3),0.);if(uStay-6.6<0.||z>.5)s=-99.;`, paint: `col=snow(vec3(-.3,.9,.2),V,vU)*1.2;a=smoothstep(.5,.1,length(vU.xy))*.62*(1.-vR.x);` });

  // A boulder of ice and snow bounces down the mountain and lands beside the run.
  const rolled = slams(fly, 15, 4.4).map(i => ({ ...i, at: [i.at[0], ground(i.at[0], i.at[2]) + 3.2, i.at[2], 0] })), crumbs = rolled.flatMap(a => Array.from({ length: 40 }, () => ({ ...a, size: [r(), r(), r(), r()] })));
  prop(w, { shape: lump(r), loop: 0, items: rolled, vertex: `float T=uCam/uSpeed-R.x,f=max(-T,0.),hop=abs(sin(min(f,1.9)*3.3));if(T<-1.9)s=-99.;A.x+=R.y*(f*30.)+R.y*min(T,0.)*0.;A.y+=f*9.+hop*(7.+f*3.)*step(.001,f);s+=f*20.;float ro=(f>0.?uTime*7.:0.);q.yz=rot(ro)*q.yz;n.yz=rot(ro)*n.yz;q.xy=rot(ro*.6)*q.xy;n.xy=rot(ro*.6)*n.xy;`, paint: `float h=noise3(vU*3.1+vR.z*9.);col=mix(snow(N,V,vU*3.),ice(N,V,vU*2.,mix(uP[4],uP[5],step(0.,vR.y))*.5),smoothstep(.5,.62,h));` });
  prop(w, { shape: lump(r), loop: 0, items: crumbs, vertex: `float T=uCam/uSpeed-R.x,a1=B.x*TAU,out1=(4.+10.*B.y)*T,up=(6.+12.*B.z)*T-14.*T*T;q=position*(.2+.7*B.w*B.w);A.x+=cos(a1)*(2.5+out1);A.y+=up-1.;s+=sin(a1)*(2.5+out1);q.yz=rot(T*9.)*q.yz;if(T<0.||T>2.2)s=-99.;`, paint: `col=snow(N,V,vU*3.);` });
  // The avalanche. It wakes up when the player is on a long streak.
  const FALL = `float wake=smoothstep(.64+.16*R.x,.84+.16*R.x,uLife);s=mod(A.z-uCam+uTime*66.,uLoop)-26.;A.x+=sign(A.x)*(1.-wake)*9.;`, mass = []; for (let i = 0; i < 128; i++) { const s = i % 2 ? 1 : -1, row = (i >> 1) % 5, [e, k, y] = row < 2 ? [13.6 + r() * 4, 1.7 + r() * 1.5, 0] : row < 4 ? [18 + r() * 9, 3 + r() * 2.2, r() * 4] : [28 + r() * 24, 5 + r() * 3, 2 + r() * 10]; mass.push({ at: [s * e, y, i * 2.35 + r() * 3, r() * 6], size: [k * (1 + r() * .3), k, k * (1 + r() * .5), 0], r: four() }); }
  prop(w, { shape: lump(r), items: mass, vertex: FALL + `float b=.5+.5*sin(uTime*(2.4+R.y*2.)+R.z*40.),roll=-uTime*(1.3+R.y*.8)-R.z*9.;A.y=(A.y+b*1.2)*wake+${rise('A.x', '(s+uCam)')}-B.y*(1.2-1.05*wake);q.yz=rot(roll)*q.yz;n.yz=rot(roll)*n.yz;q*=(.3+.7*wake)*(1.+.10*sin(uTime*3.+R.w*30.+position.x*2.));if(wake<.01)s=-99.;`, paint: `float h=noise3(vU*3.1+vR.xyz*9.)*.6+noise3(vU*7.3+vR.yzx*9.)*.4;N=normalize(N+.9*(vec3(noise3(vU*5.+20.),noise3(vU*5.+40.),noise3(vU*5.+60.))-.5));col=mix(uP[0]*(.52+.25*NIGHT)+uP[1]*.03,snow(N,V,vU*4.)*1.08,smoothstep(.62,.93,length(vU)+(h-.5)*.16))*(.84+.32*h);` });
  const dust = []; for (let i = 0; i < 64; i++) { const s = i % 2 ? 1 : -1, back = i % 4 > 1, k = back ? 14 + r() * 9 : 7 + r() * 4; dust.push({ at: [s * (back ? 28 + r() * 20 : 15 + r() * 8), (back ? 6 + r() * 9 : 1.8 + r() * 2.5), i * 4.7 + r() * 4, 0], size: [k, k, 1, 0], r: four() }); }
  prop(w, { shape: flat, items: dust, double: true, clear: true, order: 5, vertex: FALL + `A.y+=${rise('A.x', '(s+uCam)')}+sin(uTime*1.7+R.y*30.)*.8;q=vec3(rot(R.z*6.+uTime*(R.w-.5)*.8)*q.xy*(.5+.5*wake),0.);if(wake<.01)s=-99.;B.w=wake;`, paint: `vec2 p=vU.xy*2.;float l=length(p),h=noise(p*2.3+vR.xy*20.+uTime*.25)*.6+noise(p*5.1-uTime*.4+vR.zw*20.)*.4,wake=smoothstep(.64+.16*vR.x,.84+.16*vR.x,uLife);col=snow(normalize(vec3(p.x*.5,.75+p.y*.4,.3)),V,vec3(0.))*(.92+.3*h);a=smoothstep(1.,.25,l+(h-.5)*.75)*.62*wake*smoothstep(4.,30.,vS);` });

  // Skiers with torches come down the mountain at night, and snow falls.
  const torches = []; for (let i = 0; i < 64; i++) torches.push({ at: [0, 0, 0, 0], size: [1.5, 1.5, 1, 0], r: [i / 64, Math.floor(i / 32), r(), r()] });
  prop(w, { shape: flat, loop: 0, items: torches, glow: true, order: 6, vertex: `float k=fract(R.x*2.*.72+uTime*.014+R.y*.37),e=92.-k*62.;s=150.+R.y*70.+46.*sin(k*17.+R.y*2.)*(1.-.35*k);A.x=-e;A.y=${rise('A.x', '(s+uCam)')}+1.9;q*=step(.01,k)*(1.+.25*sin(uTime*13.+R.z*50.));`, paint: `float l=length(vU.xy)*2.;col=mix(vec3(1.,.34,.06),vec3(1.,.8,.4),smoothstep(.5,.0,l))*(exp(-l*5.)*2.2+exp(-l*2.)*.12)*smoothstep(1.,.7,l)*NIGHT;` });
  const flakes = []; for (let i = 0; i < 460; i++) { const big = r(); flakes.push({ at: [(r() - .5) * 64, r() * 26, r() * 120, 0], size: [.035 + big * .05, .035 + big * .05, .25 + r() * .5, 0], r: four() }); }
  prop(w, { shape: new THREE.BoxGeometry(1, 1, 1), items: flakes, loop: 120, clear: true, order: 7, fog: [60, 110], vertex: `A.y=mod(A.y-uTime*(1.6+R.x*1.8),26.)-3.;A.x=mod(A.x+32.+uTime*(1.2+R.y)+sin(uTime*.9+R.z*40.)*1.2,64.)-32.;if(abs(A.x)<4.6&&A.y<7.)A.x+=sign(A.x+.001)*5.;q.xyz*=.8+.9*uLife*R.w;`, paint: `col=uP[1]*.55+uP[0]*.8+.05;a=.62*smoothstep(3.,14.,vS);` });
  // The giant snowflake. It waits at the end of every visit, lights up during the build-up, and the player flies through it on the drop.
  const ends = visits.map(([a, b]) => ({ at: [0, 0, b + 13, 0], size: [1, 1, 1, 0], r: [a, b + 40, 0, 0] })), come = `s=uCam<R.x||uCam>R.y?-99.:min(s,236.);A.y+=mix(4.7,17.,smoothstep(0.,150.,s));`;
  prop(w, { shape: flake(), loop: 0, items: ends, double: true, fog: [420, 620], vertex: come + `q.xy=rot(uTime*.16)*q.xy;n.xy=rot(uTime*.16)*n.xy;q*=1.+.05*uPulse.x;`, paint: `float l=length(vU.xy);vec3 tint=mix(uP[4],uP[5],.5+.5*sin(l*.42-uTime*1.7));N=facet(vW,V);col=ice(N,V,vU*.7,tint*(.35+.5*uLife+1.2*uTension))+mix(tint,vec3(1.),.35)*(.16+.35*uPulse.x*uLife+.9*uTension)*smoothstep(24.,2.,l);` });
  prop(w, { shape: flat, loop: 0, glow: true, order: 2, fog: [420, 620], items: ends.map(e => ({ ...e, size: [96, 96, 1, 0] })), vertex: come + `s+=5.;`, paint: `vec2 p=vU.xy*96.;float l=length(p),an=atan(p.y,p.x),ray=.35+.65*pow(.5+.5*cos(an*6.-uTime*.96),3.);col=mix(uP[4],uP[5],.5+.5*sin(an*3.+uTime*.4))*(exp(-l*.085)*ray*.75+exp(-l*.22)*.4)*(.28+.4*uLife+.3*uPulse.x*uLife+1.*uTension)*smoothstep(48.,34.,l);` });

  // The sky: a range of mountains and one great peak, the sun behind them or northern lights above them. Only the lowest third of it is ever on the screen.
  sky(w, `
    float az=atan(d.x,-d.z),h=d.y/max(length(d.xz),.001);
    if(NIGHT<.5){float disc=dot(d,normalize(vec3(-.60,.13,-.79))),c1=noise(vec2(az*3.1+uTime*.01,h*26.))*.6+noise(vec2(az*9.+h*8.,h*70.+3.))*.4;col=mix(col,mix(uP[5],uP[4],smoothstep(.05,.24,h))*1.02,smoothstep(.50,.78,c1)*smoothstep(.03,.10,h)*.72);col+=uP[1]*smoothstep(.9982,.9988,disc)*1.3;}
    else{vec3 g=d*330.,gi=floor(g);float st=hash3(gi);col+=vec3(.75,.85,1.)*step(.988,st)*smoothstep(.42,.05,length(fract(g)-.5))*smoothstep(.03,.16,d.y)*(.5+.5*sin(uTime*(1.+hash(st*77.)*3.)+st*900.))*1.1;
      vec3 m=normalize(vec3(.40,.215,-.86));float disc=dot(d,m);col+=uP[1]*(pow(sat(disc),260.)*.40+pow(sat(disc),30.)*.10);col=mix(col,vec3(.84,.90,1.)*(.66+.34*noise(d.xy*60.)),smoothstep(.9992,.9994,disc));
      for(int i=0;i<4;i++){float f=float(i),wav=.040*sin(az*(2.2+f*.5)+uTime*(.13+f*.03)+f*2.1)+.022*sin(az*6.1-uTime*.21+f*4.)+.022*noise(vec2(az*7.+f*7.,uTime*.16)),base=.105+f*.042+wav,up=h-base,ray=.10+1.05*noise(vec2(az*52.+f*13.+sin(uTime*.2+f)*2.,uTime*.55+f))*(.35+.65*noise(vec2(az*10.-uTime*.15,f*5.)))*1.5,len=15.-5.5*uLife;
        float v=smoothstep(-.006,.008,up)*exp(-max(up,0.)*(len+f))*ray;col+=mix(uP[4],mix(uP[5],uP[4],.12),sat(up*11.-.06))*v*(.20+.40*uLife+.22*uMusic.x*uLife)*(1.-f*.10)*smoothstep(0.,.08,h);}}
    float rg=0.,am=.5,fr=2.9;for(int i=0;i<5;i++){rg+=am*(1.-abs(2.*noise(vec2(az*fr+11.,float(i)*7.3))-1.));fr*=2.13;am*=.5;}
    float back=.020+.115*rg*rg;if(h<back)col=mix(range(vec2(az*15.,h*24.),back-h,.5),uP[2],.30+.58*smoothstep(back,-.01,h));
    float pa=az-.24,side=pa<0.?-pa*.92:pa*1.25,jag=.020*(noise(vec2(az*34.,2.))-.5)+.010*(noise(vec2(az*90.,5.))-.5),peak=.232-side*(1.-.50*smoothstep(0.,.24,abs(pa)))+jag*smoothstep(0.,.03,abs(pa));
    if(h<peak){float q=peak-h;vec3 mt=range(vec2(az*19.+q*3.,h*21.+4.),q,.25);float ridge=pa+.035*(noise(vec2(h*40.,3.))-.5)+q*.10*sin(h*60.);mt*=mix(1.12,.50,smoothstep(-.006,.008,ridge));mt+=uP[1]*.10*smoothstep(.030,.0,q)*(1.-NIGHT*.6);col=mix(mt,uP[2],.04+.80*smoothstep(.15,-.01,h));}
    if(h<.012)col=mix(col,uP[2],smoothstep(.012,-.012,h));` );
  return w;
}
