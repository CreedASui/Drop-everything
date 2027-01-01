// A city in orbit that is a loom. Two banks of towers face each other, a third one hangs upside down above them, and hundreds of threads of light
// run over the road between needles as tall as houses. On every beat the pattern of the threads changes. At the far end waits a flower of
// towers, a giant antenna, and it opens when the crowd goes wild.
import * as THREE from 'three';
import { world, prop, strip, sky, rand, visits, SPEED } from '../shaders.js';
import { kit, box, tube, ball, hoop, taper, sheet, stalk, pearl, bead, turned, loft, ramp } from '../kit.js';
import { TAU, both, THREAD, STRAND, ribbon, courier, person } from './neon-perihelion-parts.js';

const PALETTES = [
  // shadow, key light, horizon, apricot, thread, copper, graphite, the deep
  ['#12384a', '#ffe2c6', '#1b7f8e', '#ff8f45', '#ffc088', '#e39a70', '#2c3a48', '#03141f'],     // petrol blue and apricot
  ['#321650', '#ffd6e4', '#86309a', '#ff4a78', '#ff9ec6', '#e98fa4', '#352a48', '#10061f'],     // orchid purple and molten rose
];
const SIDE = 16, TOP = 22.5, FAR = 236, RING = 17, MIDDLE = 13;      // where the needles stand, how high the threads go, and the flower at the far end

const MOVE = /* glsl */`
// The loom works on every beat: this goes from -1 to 1 and back, with a little spring in it. Each arch is half a beat later than the one before.
float shed(float n){float e=uBar*4.-n*.5,i=floor(e),f=fract(e);return (1.-2.*mod(i,2.))*(2.*smoothstep(.0,.36,f)-1.+.30*sin(f*26.)*exp(-f*6.)*smoothstep(.16,.40,f));}
float bow(float x){return ${TOP.toFixed(1)}+5.*(1.-x*x/${(SIDE * SIDE).toFixed(1)});}
// The two ends of thread k (0 to 1) of an arch. Straight threads from a needle to the bow over the road draw a curve, and every beat draws another one.
void warp(float k,float side,float S,out vec3 a,out vec3 b){float g=exp2(S*.72),x=side*${SIDE.toFixed(1)}*(1.-1.5*pow(k,1./g));a=vec3(side*${SIDE.toFixed(1)},-7.+${(TOP + 7).toFixed(1)}*pow(k,g),0.);b=vec3(x,bow(x),0.);}
// Where hand j of a weaver is: 0 and 1 are the high ones, 2 and 3 the low ones, left first. On every beat she pulls one half of the threads up and the other half down.
vec3 grip(float j,float S){float sd=mod(j,2.)<.5?-1.:1.,k=S*sd;return j<1.5?vec3(sd*1.30+.16*S,4.75+1.05*k,.80-.25*k):vec3(sd*1.42+.10*S,2.75-.75*k,1.05+.20*k);}
// How far a tower leans over the road at height y, when the crowd goes wild.
float lean(float y,float side){return side*smoothstep(.55,1.,uLife)*max(0.,y+6.)*.16;}
// The direction from a thing at p to the courier, as an angle sideways and an angle up.
vec2 aim(vec3 p){vec3 g=fly(uBar)-p;return vec2(atan(g.x,-g.z),atan(g.y,length(g.xz)));}
`;
const LIGHT = /* glsl */`
// Cool light from the glow at the far end and from above, and warm light from the threads over the road. side says on which side a thing stands.
vec3 lit(vec3 c,vec3 N,float side){return c*(uP[0]*(1.25+.95*N.y)+uP[2]*(.45*sat(-N.z*.7+.3)+.16)+mix(uP[3],uP[4],.5)*(.80*pow(sat(-side*N.x*.85+.25*N.y+.1),1.8)+.20*sat(-N.y))*(.75+.35*uLife)+uP[1]*.05);}
// The walls of the towers: dark, and a thin warm edge where they face the loom.
vec3 slate(vec3 c,vec3 N,vec3 V,float side){vec3 R=reflect(-V,N);return c*(uP[0]*(1.2+.9*N.y)+uP[2]*(.5*sat(-N.z*.7+.3)+.2))+mix(uP[2],uP[0],.35)*(.26*exp(-abs(R.y)*5.)+.10*pow(1.-sat(dot(N,V)),2.))+uP[3]*.045*sat(-side*N.x);}
vec3 facet(vec3 p,vec3 V){vec3 N=normalize(cross(dFdx(p),dFdy(p)));return dot(N,V)<0.?-N:N;}
vec3 copper(vec3 N,vec3 V,float side){vec3 R=reflect(-V,N);return lit(uP[5]*.75,N,side)+uP[5]*(.55*exp(-abs(R.y-.05)*7.)+.9*pow(sat(dot(R,normalize(vec3(-side*.6,.5,.5)))),14.));}
vec3 steel(vec3 N,vec3 V,float side){vec3 R=reflect(-V,N);return lit(uP[6]*1.1,N,side)+mix(uP[2],uP[4],.2)*.55*exp(-abs(R.y-.03)*8.)+uP[4]*.9*pow(sat(dot(R,normalize(vec3(-side*.8,.35,.45)))),18.);}
// A wall of windows. p is along the wall and up. Lit windows stand above each other in runs. x is how bright it is, y if somebody has a cooler lamp.
vec2 panes(vec2 p,float id){vec2 g=p/vec2(.46,1.3),i=floor(g),f=abs(fract(g)-.5);float px=max(fwidth(g.x),fwidth(g.y)),w=smoothstep(.22+px,.22-px*.5,f.x)*smoothstep(.34+px,.34-px*.5,f.y),h=hash2(i+id*57.),run=noise(vec2(i.x*.83+id*31.,i.y*.09+id*9.));
 float on=smoothstep(.72-.12*uLife,.78-.12*uLife,run)*(.45+.55*h)*step(.10,h);return vec2(on*mix(w,.24,smoothstep(.35,1.2,px)),step(.90,hash2(i*1.7+id*13.)));}
// A far bank of towers, painted on the night. a runs along the horizon, h away from it, and edge is where the towers end. x: is there a tower? y: its windows.
vec2 bank(float a,float h,float id,float edge){float f=fract(a)-.5,wd=.20+.24*hash(id*5.1),o=h-edge,k=hash(id*7.7),w=o<0.?wd:o<.010?wd*(1.-o*(k<.5?45.:80.)):o<.036+.03*k?.05*(1.-(o-.010)/.055):0.;if(abs(f)>w)return vec2(0.);vec2 q=vec2(f*13.,h*230.),i=floor(q),g=abs(fract(q)-.5);return vec2(1.,step(.70,noise(vec2(i.x*.9+id*7.,i.y*.12+id*3.)))*step(g.x,.26)*step(g.y,.30)*step(o,-.004));}
`;

// A needle as tall as a house, with a long eye near its end. Parts: 0 steel, 1 copper, 2 light.
const needle = () => kit([[loft([[0, -80, 0], [0, -20, 0], [0, 6, 0], [0, 21.4, 0]], ramp([.30, .78, .88, .66]), { sides: 12, steps: 9 }), 0], ...both.map(s => [loft([[0, 20.8, 0], [s * .98, 22.8, 0], [s * 1.20, 26, 0], [s * .98, 29.2, 0], [0, 31.2, 0]], ramp([.55, .38, .33, .38, .58]), { sides: 8, steps: 14 }), 0]), [turned([[.60, 30.8], [.64, 31.6], [.36, 33.4], [0, 36]], 12), 0],
  ...[-5, 2.2, 3, 10, 18.6, 19.5].map(y => [hoop(.90, .12, 0, 0, 0, 20, 6).rotateX(Math.PI / 2).translate(0, y, 0), 1]), ...both.map(s => [loft([[s * .60, 22.3, .05], [s * .80, 26, .05], [s * .60, 29.7, .05]], () => .06, { sides: 4, steps: 10 }), 2])]);

// Towers. They are as deep as they are high, because the city has no ground. Their crown starts at y 0. Parts: 0 windows, 1 dark metal, 2 wound thread, 3 fins, 4 copper, 5 lights.
const bobbin = () => kit([[turned([[2.9, -130], [2.9, 0]], 8), 0], [turned([[2.9, 0], [4.3, .6], [4.3, 1.1], [3.0, 1.7]], 20), 4], [turned([[3.0, 1.7], [3.5, 4], [3.68, 7], [3.5, 10], [3.0, 12.3]], 20), 2], [turned([[3.0, 12.3], [4.2, 12.8], [4.2, 13.3], [2.3, 14.2]], 20), 4], [turned([[2.3, 14.2], [1.5, 17], [.55, 21], [.16, 23]], 10), 1], [stalk([0, 23, 0], [0, 35, 0], .14, .05, 5), 4], [pearl(.34, 0, 35, 0), 5]]);
function reed() { const P = [[box(5.6, 130, 2.6, 0, -65, 0), 0], [box(6.2, .6, 3.2, 0, .30, 0), 4]]; for (let i = 0; i < 11; i++) { const x = -2.6 + i * .52, h = 7 + 12 * Math.sin(Math.PI * (i + .9) / 12.6) ** 1.3; P.push([box(.17, h, 2.1, x, .6 + h / 2, 0), 3], [pearl(.17, x, .8 + h, 0), 5]); } return kit(P); }
const leaf = () => kit([...both.map(s => [sheet((u, v) => { const x = (u - .5) * 2, k = Math.max(0, 1 - x * x), top = 15 * (1 - ((x + .55) / 1.62) ** 2); return [s * x * 3.3, v < .01 ? -130 : -4 + (top + 4) * (v - .1) / .9, s * (2.2 * k * (1 - .35 * Math.max(0, v - .3)) + .05)]; }, 12, 8), 0]), ...both.map(s => [loft([[-3.3, -60, 0], [-3.3, 2, 0], [-2.1, 12.5, 0], [-.2, 15.8, 0]], t => .16, { sides: 4, steps: 10 }), 4])]);

// One petal of the flower: a slender tower with a rib, curved like a leaf. Its hinge is at y 0. `leafy` is its outline, in JavaScript and in GLSL.
const leafy = v => (.34 + .66 * Math.sin(Math.PI * Math.min(1, .12 + v * .90)) ** .8) * (v > .9 ? Math.sqrt(Math.max(0, 1 - ((v - .9) / .1) ** 2)) : 1), LEAFY = `((.34+.66*pow(sin(3.14159*min(1.,.12+v*.90)),.8))*(v>.9?sqrt(1.-pow((v-.9)/.1,2.)):1.))`;
const petal = (long, wide) => kit([[sheet((u, v) => { const x = (u - .5) * 2; return [x * wide * leafy(v), v * long, 1.5 * (1 - Math.abs(x)) * (1 - v * .6) - 5 * v * v]; }, 6, 18), 0], [loft([[0, 0, 1.6], [0, long * .5, -.05], [0, long * .98, -4.5]], t => .30 * (1 - .6 * t), { sides: 5, steps: 12 }), 1], [pearl(.6, 0, long, -4.9), 2]]);

// A bridge over the road, and one carriage of the train on it. Parts: 0 dark, 1 copper, 2 lights.
function bridge() {
  const P = [[box(60, .5, 2.7, 0, 0, 0), 0], [box(60, .12, .12, 0, -.28, 1.34), 2], [box(60, .12, .12, 0, .9, 1.36), 1], [box(60, .12, .12, 0, .9, -1.36), 1]]; for (const z of [-1.2, 1.2]) P.push([loft([[-29, -7.4, z], [-16, -2.6, z], [0, -.75, z], [16, -2.6, z], [29, -7.4, z]], () => .19, { sides: 5, steps: 22 }), 1]);
  for (let i = -13; i <= 13; i++) { const x = i * 2.15, y = -.7 - 6.7 * (Math.abs(x) / 29) ** 1.8; if (Math.abs(i) > 2) for (const z of [-1.2, 1.2]) P.push([stalk([x, y, z], [x, -.2, z], .06, .06, 4), 0]); P.push([stalk([x, .2, 1.36], [x, .9, 1.36], .05, .05, 4), 0]); } return kit(P);
}
const carriage = () => kit([[loft([[-1.95, 0, 0], [-1.7, 0, 0], [1.7, 0, 0], [1.95, 0, 0]], ramp([.55, .96, .96, .55]), { sides: 12, steps: 8, side: [0, 1, 0], cap: false }), 0], [box(3.2, .16, 1.95, 0, .0, 0), 1], ...both.map(s => [tube(.3, .3, .2, 0, 0, 0, 10).rotateX(Math.PI / 2).translate(s * 1.1, -.92, .7), 1]), [pearl(.16, 1.9, .1, .3), 2], [pearl(.16, -1.9, .1, .3), 2]]);

// A weaver: an android as tall as a house, with four arms, a skirt of silk and a halo of pins. Parts: 0 body, 1 silk, 2 copper, 3 head, 4 pins, 5 her spool, 10-17 arms.
function weaver() {
  const P = [[turned([[1.15, 0], [1.12, .10], [.84, .9], [.54, 1.9], [.38, 2.5]], 20).scale(1, 1, .86), 1], [turned([[.36, 2.42], [.50, 2.85], [.66, 3.34], [.52, 3.62], [.17, 3.78], [.13, 3.98]], 14).scale(1, 1, .70), 0], [ball(1, 0, 0, 0, 13).scale(.27, .40, .30).translate(0, 4.27, .03), 3], [turned([[.30, -.34], [.30, -.28], [.17, -.24], [.17, .24], [.30, .28], [.30, .34]], 12).rotateZ(Math.PI / 2).translate(0, 2.62, -.50), 5]];
  for (const [y, R] of [[2.46, .40], [3.02, .565], [3.72, .25]]) P.push([hoop(R, .045, 0, 0, 0, 20, 5).rotateX(Math.PI / 2).scale(1, 1, .74).translate(0, y, 0), 2]); for (let i = 0; i < 9; i++) { const a = (i - 4) * .33; P.push([stalk([Math.sin(a) * .34, 4.27 + Math.cos(a) * .44, -.10], [Math.sin(a) * 1.0, 4.27 + Math.cos(a) * 1.15, -.22], .03, .018, 4), 4], [bead(.07, Math.sin(a) * 1.03, 4.27 + Math.cos(a) * 1.19, -.225), 4.1]); }
  for (let j = 0; j < 4; j++) P.push([turned([[.10, 0], [.15, .05], [.12, .4], [.095, .95], [.06, 1]], 8), 10 + j * 2], [turned([[.06, 0], [.11, .05], [.10, .4], [.065, .96], [.04, 1]], 8), 11 + j * 2], [ball(1, 0, 0, 0, 7).scale(.13, .13, .13).translate(0, 0, 0), 11 + j * 2 + .1], [ball(1, 0, 0, 0, 7).scale(.12, .15, .07).translate(0, 1.06, 0), 11 + j * 2 + .1]); return kit(P);
}
// A balcony. Parts: 0 floor, 1 copper, 2 pots, 3 leaves, 4 a hanging lamp, 5 the lit door behind it.
function balcony() {
  const P = [[turned([[0, -1.9], [.35, -1.7], [.9, -.75], [2.15, -.28], [2.35, -.2], [2.35, 0], [0, 0]], 22), 0], [hoop(2.30, .055, 0, 0, 0, 26, 5).rotateX(Math.PI / 2).translate(0, .98, 0), 1], [hoop(2.33, .07, 0, 0, 0, 26, 5).rotateX(Math.PI / 2).translate(0, .02, 0), 1]]; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; P.push([stalk([Math.cos(a) * 2.3, 0, Math.sin(a) * 2.3], [Math.cos(a) * 2.3, .98, Math.sin(a) * 2.3], .025, .025, 3), 1]); }
  for (const [x, z, k] of [[-1.55, 1.25, 1], [1.72, .95, .8]]) { P.push([turned([[.17, 0], [.27, .34], [.31, .36], [.31, .42], [0, .40]], 9).scale(k, k, k).translate(x, 0, z), 2]); for (let i = 0; i < 8; i++) { const a = i * 2.4, R = (.34 + .22 * (i % 3)) * k, h = (.62 + .34 * (i % 4)) * k; P.push([sheet((u, v) => [x + Math.cos(a) * R * v * v + Math.sin(a) * (u - .5) * .19 * Math.sin(Math.PI * Math.min(1, v + .08)), .38 * k + h * v - .34 * v ** 3, z + Math.sin(a) * R * v * v - Math.cos(a) * (u - .5) * .19 * Math.sin(Math.PI * Math.min(1, v + .08))], 1, 4), 3]); } }
  P.push([loft([[0, 0, .2], [.05, 2.4, .25], [.3, 3.1, .7], [.5, 2.95, 1.1]], () => .04, { sides: 4, steps: 10 }), 1], [stalk([.5, 2.95, 1.1], [.5, 2.55, 1.1], .012, .012, 3), 4], [ball(1, 0, 0, 0, 8).scale(.17, .24, .17).translate(.5, 2.33, 1.1), 4.1], [sheet((u, v) => [(u - .5) * 1.5, v < .7 ? v * 2.9 : 2.03 + .75 * Math.sin((v - .7) / .3 * Math.PI / 2) * Math.sqrt(Math.max(0, 1 - (u * 2 - 1) ** 2)), .06], 8, 6), 5]); return kit(P);
}
// A silk sail on a mast. The wind and the music move it. Parts: 0 silk, 1 mast and boom, 2 ropes.
const sail = () => kit([[sheet((u, v) => { const y = 1.0 + 6.4 * v; return [u * 4.8, y * (1 - u) + 1.5 * u, 0]; }, 9, 9), 0], [stalk([0, 0, 0], [0, 7.8, 0], .09, .05, 6), 1], [stalk([0, .9, 0], [5.1, 1.42, 0], .06, .05, 5), 1], [pearl(.14, 0, 7.9, 0), 1], [stalk([5.0, 1.4, 0], [1.4, 0, .8], .02, .02, 3), 2], [stalk([0, 7.6, 0], [-1.2, 0, 0], .02, .02, 3), 2]]);
// A round window with two lids, like an eye. Parts: 0 frame, 1 the light behind it, 2 and 3 the lids (y is how far a point is from the edge), 4 lashes.
const eye = () => kit([[hoop(1.06, .12, 0, 0, 0, 32, 6), 0], [hoop(1.32, .05, 0, 0, 0, 32, 5), 0], [new THREE.CircleGeometry(1.04, 28), 1], ...[2, 3].map(k => [sheet((u, v) => [(u - .5) * 2.06, v, .09], 16, 2), k]), ...Array.from({ length: 12 }, (_, i) => { const a = i / 12 * TAU; return [taper(.10, .42, .06, .03, .03).translate(0, 1.56, 0).rotateZ(a), 4]; })]);
const lift = () => kit([[turned([[0, -.95], [.42, -.85], [.55, -.6], [.55, .55], [.40, .85], [0, .95]], 10), 0], [hoop(.57, .05, 0, 0, 0, 12, 4).rotateX(Math.PI / 2).translate(0, .58, 0), 1], [hoop(.57, .05, 0, 0, 0, 12, 4).rotateX(Math.PI / 2).translate(0, -.62, 0), 1], [pearl(.10, 0, 1.05, 0), 2], [stalk([0, -14, -.35], [0, 14, -.35], .05, .05, 4), 3]]);
// A dish that follows the courier. It looks towards +z.
const dish = () => kit([[turned([[0, 0], [.7, .12], [1.35, .48], [1.72, .95], [1.66, .98], [1.28, .56], [.66, .20], [0, .10]], 18).rotateX(Math.PI / 2), 0], [stalk([0, 0, .1], [0, 0, 1.5], .05, .04, 5), 1], [pearl(.16, 0, 0, 1.56), 2], ...[0, 1, 2].map(i => [stalk([Math.cos(i * TAU / 3) * 1.3, Math.sin(i * TAU / 3) * 1.3, .55], [0, 0, 1.5], .03, .03, 3), 1]), [turned([[.5, -2.6], [.34, -2.4], [.24, -1.2], [.30, -.25], [0, -.2]], 9), 3]]);
// What the people on the balconies hold: a watering can with drops (20), a violin (21) and its bow (22).
const holding = () => [[turned([[.13, 0], [.15, .04], [.14, .28], [.05, .32]], 9).translate(0, -.34, .05), 20], [stalk([0, -.28, .15], [0, -.02, .48], .035, .05, 5), 20], [hoop(.13, .02, 0, 0, 0, 12, 4).rotateY(Math.PI / 2).translate(0, -.08, -.10), 20], ...[0, 1, 2, 3, 4].map(i => [bead(.035, (i % 2 - .5) * .05, 0, 0), 20.2 + i * .05]),
  [ball(1, 0, 0, 0, 9).scale(.13, .05, .12).translate(0, 0, .10), 21], [ball(1, 0, 0, 0, 9).scale(.105, .05, .10).translate(0, 0, .27), 21], [stalk([0, .03, .34], [0, .03, .66], .025, .02, 4), 21], [stalk([-.5, 0, 0], [.5, 0, 0], .014, .014, 4), 22]];

export function nightLoom(song) {
  const stays = visits(song, 'nightLoom'), r = rand(2221), w = world({
    palettes: PALETTES, fog: [60, 285],
    haze: `return mix(uP[2]*.74,uP[7],smoothstep(.0,.36,abs(d.y-.02)))+uP[3]*.04*exp(-abs(d.y)*9.);`,
    turn: d => .26 * Math.sin(d * .0049) + .07 * Math.sin(d * .0151), climb: d => .06 * Math.sin(d * .0069 + 1) + .03 * Math.sin(d * .019), bank: d => .17 * Math.sin(d * .0049 + 2.2) + .05 * Math.sin(d * .0127),
  });
  w.glsl += STRAND + LIGHT; w.move = THREAD + MOVE; const HIT = k => `hitLight(0.,vS,1.)*${k}`, LEAN = `q.x-=lean(q.y+A.y,R.y);`;
  // What stands on the beat is placed by bars instead of meters, so a few copies are enough for the whole song: thing n of a row passes the player at beat n * every.
  const bar = (song.bars[song.bars.length - 1] - song.bars[0]) / (song.bars.length - 1) * SPEED, every = bar / 2 < 30 ? 4 : 2, step = bar * every / 4, arches = 2 * Math.ceil(152 / step), ON = (n, e = every) => `s=mod(A.z-uBar*${bar.toFixed(3)},${(n * bar * e / 4).toFixed(3)})-26.;`;

  // The road: graphite tiles laid like the threads of a cloth, and amber arrows on its lips that run ahead of the player.
  strip(w, { left: -7.9, right: 7.9, y: -.12, across: 6, paint: `
    float e=abs(x),z=abs(fract(x*.25)-.5)*4.,v=(d+z*1.6)/1.25,f=abs(fract(v)-.5),px=fwidth(v);vec3 tile=uP[6]*(.34+.20*hash2(vec2(floor(v),floor(x*.5)))+.10*noise(vec2(x,d)*3.));tile*=1.-.55*smoothstep(.44-px,.5,f)*smoothstep(.9,.2,px);col=lit(tile,vec3(0.,1.,0.),0.)*1.2;
    float a=(d-abs(e-6.)*1.5)/4.2,w0=fwidth(a),arrow=smoothstep(.10+w0,.10-w0,abs(fract(a)-.5))*smoothstep(.62,.50,abs(e-6.)),run=exp(-fract(floor(a)*.125-uBar*1.)*3.5);col+=uP[3]*arrow*(.10+.65*run*(.3+.7*uLife))*mix(.5,1.,passing(s));
    col=mix(col,uP[5]*.9,smoothstep(.12,.05,abs(e-7.72)));col+=uP[4]*smoothstep(.05,.02,abs(e-7.45))*.6;col+=hitLight(0.,s,1.)*.10;` });
  strip(w, { left: -4.7, right: 4.7, y: 0, clear: true, order: 3, paint: `
    float e=abs(x),ln=fwidth(x),weave=.5+.5*sin(x*14.)*sin(d*3.);col=mix(uP[7],uP[6],.35)*(.35+.15*weave*smoothstep(60.,10.,s));a=.90;col+=uP[5]*.40*laneLines(x,ln);float on=step(s,uMeter*150.);col+=mix(uP[3],uP[4],on)*smoothstep(.2+ln,.05,abs(e-4.5))*(1.0+1.7*on);col+=hitLight(x,s,0.);` });

  // The loom. Two needles and a bow over the road hold the threads of every arch, and long threads tie the arches together.
  const needles = [], threads = [], ties = []; for (let n = 0; n < arches; n++) { const d = n * step + 26; for (const s of both) { needles.push({ at: [s * SIDE, 0, d, 0], size: [1, 1, 1, 0], r: [r(), s, n, 0] }); for (let k = 0; k < 26; k++) threads.push({ at: [0, 0, d, 0], size: [1, 1, 1, 0], r: [k / 25, s, n, r()] }); for (const y of [-4, 8, 20.5]) ties.push({ at: [0, 0, d, 0], size: [1, 1, 1, 0], r: [y, s, n, r()] }); } }
  prop(w, { shape: needle(), items: needles, loop: 300, vertex: ON(arches) + `q.x+=(.10*sin(uTime*.9+R.z*2.+R.y)+R.y*.14*uPulse.x*uLife)*smoothstep(-20.,20.,position.y);`, paint: `
    col=steel(N,V,vR.y)*(.8+.2*smoothstep(.4,.5,abs(fract(vU.y*.5)-.5)));if(is(vPart,1.))col=copper(N,V,vR.y);if(is(vPart,2.))col=uP[4]*(.9+.8*uPulse.y*uLife);col=mix(col,haze(normalize(uSky*-V)),smoothstep(-4.,-50.,vU.y));col+=${HIT('.16')};` });
  prop(w, { shape: loft([[-SIDE, TOP, 0], [-SIDE * .6, TOP + 3.2, 0], [0, TOP + 5, 0], [SIDE * .6, TOP + 3.2, 0], [SIDE, TOP, 0]], () => .16, { sides: 6, steps: 24 }), items: needles.filter(a => a.r[1] > 0).map(a => ({ ...a, at: [0, 0, a.at[2], 0] })), vertex: ON(arches), paint: `col=copper(N,V,sign(vU.x));` });
  prop(w, { shape: ribbon(6), items: threads, glow: true, order: 4, vertex: ON(arches) + `
    float t=position.y,S=shed(R.z),odd=mod(floor(R.x*25.+.5),2.)*2.-1.;vec3 a,b;warp(R.x,R.y,S,a,b);a.z=odd*S*1.5;b.z=-a.z;vec3 P=mix(a,b,t),T=normalize(b-a);float hit=exp(-fract(uBar*4.-R.z*.5)*5.);P.z+=sin(t*3.1416)*sin(uTime*40.+R.x*50.)*hit*.5*uLife;P.y+=sin(t*3.1416)*sin(uTime*37.+R.x*30.)*hit*.16*uLife;P.z+=s;vU.z=hit;q=wire(P,T,position.x,.04);q.z=s-q.z;A.xy=vec2(0.);`, paint: `
    float run=exp(-abs(vU.y-fract(uBar*4.-vR.z*.5)*1.6+vR.x*.3)*7.);vec3 c=vR.y>0.?mix(uP[3],uP[4],.5):mix(uP[2]*1.9,uP[1],.10);col=c*strand(vU.x,.9)*(.42+.20*uLife+1.0*run*(.25+.75*uLife))*mix(.35,1.,passing(vS))*(.16+.84*smoothstep(120.,60.,vS))*smoothstep(200.,150.,vS);` });
  prop(w, { shape: ribbon(8), items: ties, glow: true, order: 4, vertex: ON(arches) + `
    float t=position.y;vec3 a=vec3(R.y*${SIDE.toFixed(1)},R.x,0.),b=a+vec3(0.,0.,${step.toFixed(2)}),P=mix(a,b,t);P.y-=(1.4+.25*sin(uTime*1.3+R.w*9.))*4.*t*(1.-t);P.x+=.2*sin(uTime*1.1+R.w*20.)*4.*t*(1.-t);P.z+=s;q=wire(P,vec3(0.,-1.4*4.*(1.-2.*t)/${step.toFixed(2)},1.),position.x,.05);q.z=s-q.z;A.xy=vec2(0.);`, paint: `
    float run=exp(-fract(vU.y-uBar*2.+vR.w)*12.);col=mix(uP[4],uP[1],.2)*strand(vU.x,.9)*(.35+1.2*run*(.3+.7*uLife))*mix(.35,1.,passing(vS))*smoothstep(240.,120.,vS);` });

  // Two banks of towers in three rows. They lean over the road when the crowd goes wild.
  const towers = [[], [], []], place = (n, x, spread, low, high, size, row) => { for (let i = 0; i < n; i++) for (const s of both) { const k = size * (.85 + r() * .4); towers[(i + (s > 0 ? 1 : 0) + row) % 3].push({ at: [s * (x + r() * spread), low + (high - low) * r(), (i + .5) * 300 / n + (r() - .5) * 5 + (s > 0 ? 9 : 0), (r() - .5) * .5], size: [k, k, k, 0], r: [r(), s, row, r()] }); } };
  place(5, 27, 4, 8, 24, 1.0, 0); place(4, 50, 14, 20, 48, 1.15, 1); place(4, 88, 26, 34, 84, 1.6, 2);
  const TOWER = LEAN + `q.x+=.05*sin(uTime*.5+R.x*20.)*max(0.,q.y+A.y)*.04;`, WALLS = along => `
    vec3 F=facet(vW,V);float high=vQ.y,al=${along};vec3 c=uP[6]*(.55+.20*hash(floor(al*.6)+vR.x*9.));col=slate(c,F,V,vR.y);
    if(is(vPart,0.)){vec2 w0=panes(vec2(al,high),vR.x);col+=mix(uP[3],mix(uP[4],uP[2]*1.6,w0.y),.25+.5*w0.y)*w0.x*(.55+.45*uLife)*mix(.55,1.,passing(vS));}if(is(vPart,1.))col=slate(uP[6]*.8,F,V,vR.y);if(is(vPart,3.))col=slate(uP[6]*.6,F,V,vR.y)+uP[3]*(.16*exp(-max(vU.y,0.)*.5)+.30*smoothstep(1.4,.0,abs(vU.y-3.-11.*uMusic.y*(.5+.5*sin(vU.x*1.9+uTime*2.))))*step(abs(vU.x),9.));if(is(vPart,4.))col=copper(N,V,vR.y);if(is(vPart,5.))col=uP[4]*(.8+.6*uPulse.z);
    if(is(vPart,2.)){float a2=atan(vU.x,vU.z),l=vU.y*5.2+a2/TAU*2.,px=fwidth(vU.y*5.2);float th=mix(smoothstep(.5,.1,abs(fract(l)-.5)),.5,smoothstep(.4,1.,px));float sheen=pow(.5+.5*sin(a2*2.-uTime*1.4),6.);col=mix(uP[3],uP[4],.35)*th*(.10+.75*sheen+.14*uLife)+slate(uP[6],F,V,vR.y)*.6;}col=mix(col,haze(normalize(uSky*-V)),max(vR.z*.34,smoothstep(2.,-62.,vQ.y+vR.w*4.)));col+=${HIT('.05')};`;
  [[bobbin(), 'atan(vU.x,vU.z)*2.9*1.06'], [reed(), '(abs(F.x)>abs(F.z)?vQ.z:vQ.x)+.41'], [leaf(), 'vQ.x*1.08']].forEach(([shape, along], i) => prop(w, { shape, items: towers[i], double: i === 2, vertex: TOWER, paint: WALLS(along) }));

  // Weavers stand below the arches. With four hands they pull the threads, up and down on the beat, and their heads follow the courier.
  const weavers = needles.map(a => ({ at: [a.r[1] * 12.5, .35, a.at[2], -a.r[1] * .62], size: [1, 1, 1, 0], r: a.r })), strings = weavers.flatMap(a => Array.from({ length: 8 }, (_, k) => ({ ...a, r: [k, a.r[1], a.r[2], r()] })));
  prop(w, { shape: weaver(), items: weavers, double: true, vertex: ON(arches) + `
    float S=shed(R.z),low=1.-sat(position.y/2.6);if(part>9.5){float j=floor((part-10.)*.5+.01),sd=mod(j,2.)<.5?-1.:1.;vec3 a=j<1.5?vec3(sd*.64,3.40,0.):vec3(sd*.50,2.98,.08),b=grip(j,S),m=knee(a,b,j<1.5?1.02:.92,vec3(sd,-.6,-.4));q=mod(part-9.99,2.)<1.?bone(position,a,m,n):bone(position,m,b,n);}else q.x+=.14*S*smoothstep(1.,4.5,position.y);
    if(is(part,1.)){float a1=atan(position.x,position.z);q.xz*=1.+low*(.07*sin(a1*9.+uTime*2.2+R.x*9.)+.05*sin(a1*4.-uTime*3.1));q.x+=low*(.10*sin(uTime*1.7+R.x*20.)-.16*S);}
    if(is(part,3.)||is(part,4.)){vec2 to=aim(vec3(A.x,4.5,s));float tn=clamp(to.x-yaw,-1.3,1.3);q.yz=joint(q.yz,vec2(3.95,0.),-clamp(to.y,-.2,.5));q.xz=rot(tn)*q.xz;n.xz=rot(tn)*n.xz;if(is(part,4.))q.y+=.05*sin(uTime*5.+position.x*9.)*uPulse.y;}
    q.y+=.10*sin(uTime*1.3+R.x*20.);`, paint: `
    vec3 F=dot(N,V)<0.?-N:N;float seam=smoothstep(.03,.0,abs(vU.x));col=steel(F,V,vR.y)*.9;if(is(vPart,0.))col+=uP[4]*(seam*.7*step(0.,vU.z)+.5*smoothstep(.02,.0,abs(vU.y-3.2)));if(is(vPart,1.)){float a1=atan(vU.x,vU.z),fold=.62+.38*sin(a1*9.+uTime*2.2+vR.x*9.);col=lit(mix(uP[3],uP[5],.35)*(.55+.45*fold),F,vR.y)*1.5+uP[3]*.16*fold;float hem=smoothstep(.30,.24,vU.y)*step(.12,vU.y),dia=abs(fract(a1*4.5)-.5)+abs(fract(vU.y*2.2)-.5);col=mix(col,uP[7]*1.6,smoothstep(.34,.30,dia)*.55*smoothstep(1.5,.9,vU.y));col+=uP[4]*hem*.5;}
    if(is(vPart,2.)||is(vPart,4.)||fract(vPart)>.05&&vPart>9.)col=copper(F,V,vR.y);if(fract(vPart)>.05&&vPart<9.)col=mix(uP[4],uP[1],.3)*(.9+1.1*uPulse.y*uLife);if(is(vPart,5.))col=mix(copper(F,V,vR.y),uP[4]*(.7+.3*sin(vU.x*60.)),step(abs(vU.x),.23));
    if(is(vPart,3.)){col=lit(mix(uP[1],uP[5],.35)*.62,F,vR.y)*1.5+uP[4]*.5*pow(sat(dot(reflect(-V,F),normalize(vec3(-vR.y*.6,.5,.6)))),9.);vec2 f=vec2(abs(vU.x)-.105,vU.y-4.30);float shut=step(.06,abs(fract(uTime*.23+vR.x*7.)-.5)*.5+.03);if(vU.z>.05)col=mix(col,uP[7],smoothstep(.02,.0,abs(f.y+.02*cos(vU.x*20.))-.055*shut)*smoothstep(.09,.07,abs(f.x)));if(vU.z>.05)col+=uP[3]*(1.2+.8*uLife)*smoothstep(.035,.02,length(f))*shut;}col+=${HIT('.16')};` });
  prop(w, { shape: ribbon(3), items: strings, glow: true, order: 4, vertex: ON(arches) + `
    float t=position.y,S=shed(R.z),j=floor(R.x/2.),k=mod(R.x,2.);vec3 a=grip(j,S),b;a.y+=.1;a.xz=rot(A.w)*a.xz;b.x=R.y*(13.6-j*1.5-k*4.2);b.y=bow(b.x);b.z=0.;a=vec3(A.x+a.x,A.y+a.y,-a.z);vec3 P=mix(a,b,t);P.x+=sin(t*3.1416)*sin(uTime*44.+R.x*9.)*.10*exp(-fract(uBar*4.-R.z*.5)*5.);P.z+=s;q=wire(P,normalize(b-a),position.x,.035);q.z=s-q.z;A.xy=vec2(0.);yaw=0.;`, paint: `col=mix(uP[4],uP[1],.25)*strand(vU.x,.9)*(.45+.9*exp(-abs(vU.y-fract(uBar*4.-vR.z*.5)*1.8)*6.)*(.3+.7*uLife))*mix(.35,1.,passing(vS))*smoothstep(105.,55.,vS);` });

  // Balconies with plants and lamps: one around every needle, for its weaver, and three on every tower close to the road. People live there. Some wave when
  // the player comes by, some water their plants, and some play the violin.
  const close = towers.flatMap((list, kind) => list.filter(a => a.r[2] === 0).map(a => ({ ...a, kind, out: [2.75, 2.75, 3.0][kind] * a.size[0] }))), porches = [], folk = [], sails = [], eyes = [], lifts = [], dishes = [];
  close.forEach((a, i) => { const s = a.r[1], x = a.at[0] - s * a.out, d = a.at[2]; for (let k = 0; k < 3; k++) { const y = -1.5 + k * 5.2 + r() * 1.5, turn = -s * (1.1 + r() * .35), at = [x, y, d, turn]; if (y > a.at[1] - 2) continue; porches.push({ at, size: [1.25, 1.25, 1.25, 0], r: [r(), s, 1, r()] }); folk.push({ at: [x - s * 1.3, y, d + .6, turn + (r() - .5) * .5], size: [1.25, 1.2 + r() * .2, 1.25, 0], r: [r(), s, (k + i) % 3, r()] }); if (k !== 1) sails.push({ at: [x - s * 1.5, y, d - 1.9 + 3.8 * (k / 2), 0], size: [-s * 1.05, 1.05, 1.05, 0], r: [r(), s, k, r()] }); }
    for (let k = 0; k < 3; k++) eyes.push({ at: [a.at[0] + (r() - .5) * 1.8, 2 + k * 5 + r() * 2.5, d + [2.72, 1.36, 2.2][a.kind] * a.size[0] + .1, 0], size: [.95, .95, .95, 0], r: [r(), s, 0, r()] }); for (const z of [-1, 1]) lifts.push({ at: [x + s * .7, 2, d + z * 2.3, 0], size: [1.15, 1.15, 1.15, 0], r: [r(), s, z, r()] }); });
  towers.flat().filter(a => a.r[2] === 1).forEach(a => dishes.push({ at: [a.at[0] - a.r[1] * 4, a.at[1] + 3, a.at[2] + 2, 0], size: [1.5, 1.5, 1.5, 0], r: a.r })); needles.forEach((a, i) => { if (i % 4 === 1 || i % 4 === 2) dishes.push({ at: [a.r[1] * 26, 12 + r() * 6, a.at[2] + 9, 0], size: [1.2, 1.2, 1.2, 0], r: a.r }); });
  const PORCH = `if(is(part,3.)){float k=sat(position.y-.3);q.x+=k*(.14*sin(uTime*1.7+position.x*3.+R.x*20.)+.20*uPulse.x*uLife);q.z+=k*.10*sin(uTime*2.3+position.z*4.);}if(is(part,4.)){float an=.22*sin(uTime*1.9+R.x*20.)+.10*sin(uTime*3.7);q.xy=joint(q.xy,vec2(.5,2.95)*B.x,an);}if(is(part,5.)&&R.z<.5)q*=0.;`, PORCHES = `
    vec3 F=dot(N,V)<0.?-N:N;col=lit(uP[6]*(.9+.2*step(.5,fract(length(vU.xz)*2.4))),F,vR.y);if(is(vPart,1.))col=copper(F,V,vR.y);if(is(vPart,2.))col=lit(mix(uP[5],uP[3],.5)*.5,F,vR.y);if(is(vPart,3.))col=lit(mix(uP[2],vec3(.16,.34,.16),.5)*(.7+.6*vU.y),F,vR.y)*1.5+uP[3]*.05;if(is(vPart,4.)&&fract(vPart)>.05)col=mix(uP[3],uP[4],.6)*(1.1+.3*sin(uTime*3.+vR.x*40.));if(is(vPart,5.)){vec2 p=vU.xy;col=mix(uP[3],uP[4],.5)*(.34+.30*p.y)*(1.-.7*step(.035,-abs(abs(p.x)-.36)+.07))*(.8+.2*sin(uTime*.7+vR.x*30.));}col+=${HIT('.12')};`;
  prop(w, { shape: balcony(), items: porches, double: true, vertex: LEAN + PORCH, paint: PORCHES }); prop(w, { shape: balcony(), items: needles.map(a => ({ at: [a.r[1] * 12.9, .25, a.at[2], 0], size: [1.15, 1, 1.15, 0], r: [a.r[0], a.r[1], 0, 0] })), double: true, vertex: ON(arches) + PORCH, paint: PORCHES });
  prop(w, { shape: person(holding()), items: folk, double: true, vertex: LEAN + `
    float kd=R.z,b4=uBar*12.566+R.x*40.,near1=smoothstep(95.,60.,s),cheer=max(smoothstep(.55,.85,uLife),near1*(kd<.5?1.:0.)),sw=sin(b4*.5);vec3 hl=vec3(-.36,.88,.08),hr=vec3(.36,.88,.08),fl=vec3(-.14,0.,.0),fr=vec3(.15,0.,.04);
    if(kd<.5){hl=mix(hl,vec3(-.42+.14*sin(b4),2.02,.1),cheer);hr=mix(hr,vec3(.42+.14*sin(b4+.6),2.05,.1),cheer);}
    else if(kd<1.5){hr=vec3(.30,1.18+.05*sin(uTime*2.),.46);hl=mix(vec3(-.30,1.0,.1),vec3(-.45+.1*sin(b4),2.0,.1),smoothstep(.7,.95,uLife));}
    else{hl=vec3(-.30,1.50,.52);hr=vec3(.10+.20*sin(b4*.5),1.42-.10*sin(b4*.5),.34);}
    if(part>9.5&&part<17.5)q=limb(position,part,hl,hr,fl,fr,n)*B.xyz;
    if(part>19.5){vec3 p=position;bool on=kd<.5?false:kd<1.5?is(part,20.)||part>20.15&&part<20.5:part>20.6;if(part>20.15&&part<20.5){float f=fract(uTime*1.6+(part-20.2)*4.);p=vec3(position.x,-.02-1.0*f*f,.50+.22*f)*step(.3,.5+.5*sin(uTime*2.));}if(part<20.5){p.yz=rot(.35+.3*sin(uTime*2.))*p.yz;p+=hr;}if(is(part,21.)){p.xy=rot(-.35)*p.xy;p+=vec3(-.17,1.50,.10);}if(is(part,22.)){p.xy=rot(.5)*p.xy;p+=hr+vec3(-.18,.06,.02);}q=p*B.xyz*(on?1.:0.);}
    if(is(part,1.))q.x+=.05*sin(b4*.5+position.z*3.)*(1.-position.y);if(is(part,2.)||is(part,3.)){vec2 to=vec2(atan(-A.x,-s+2.)*near1,0.);float tn=clamp(mix(.3*sin(uTime*.7+R.x*30.),atan(-A.x,s+8.)-yaw,near1),-1.2,1.2);if(kd>1.5)tn=-.5;q.xz=rot(tn)*q.xz;n.xz=rot(tn)*n.xz;}
    q.x+=sw*.05*q.y*(kd>1.5?1.5:.6);q.y+=abs(sin(b4*.5))*.16*smoothstep(.6,.9,uLife)*step(.3,R.w);`, paint: `
    vec3 F=dot(N,V)<0.?-N:N,skin=mix(vec3(.90,.64,.46),vec3(.34,.19,.12),hash(vR.x*13.)),c1=hash(vR.x*71.)<.4?uP[3]:hash(vR.x*71.)<.7?mix(uP[1],uP[5],.4)*.8:uP[2]*1.6,c=c1*.8;if(is(vPart,2.)||fract(vPart)>.05&&vPart>10.5&&vPart<14.)c=skin;if(is(vPart,2.)&&vU.z>.1){float ex=length(vec2(abs(vU.x)-.062,(vU.y-1.735)*(1.+3.*step(.95,fract(uTime*.31+vR.x*9.)))));c=mix(c,vec3(.03),smoothstep(.026,.018,ex));c=mix(c,vec3(.45,.10,.08),smoothstep(.014,.006,abs(vU.y-1.655-3.*vU.x*vU.x))*step(abs(vU.x),.055));}if(is(vPart,3.))c=mix(vec3(.06,.04,.04),uP[5]*.6,hash(vR.x*31.));if(vPart>13.5&&vPart<18.)c=uP[6]*1.3;if(is(vPart,1.))c=c1*(.6+.3*sin(atan(vU.x,vU.z)*8.));if(is(vPart,20.))c=uP[5];if(vPart>20.15&&vPart<20.5)c=uP[2]*4.;if(is(vPart,21.))c=vec3(.55,.20,.06);if(is(vPart,22.))c=vec3(.5,.35,.2);col=lit(c,F,vR.y)*1.7+c*.06+uP[4]*.25*pow(1.-sat(dot(F,V)),3.)+${HIT('.18')};` });
  // Sails of silk: solar cloth that catches the light of the threads.
  prop(w, { shape: sail(), items: sails, double: true, vertex: LEAN + `
    n.x*=sign(B.x);float far1=position.x/4.8,gust=.5+.5*sin(uTime*.6+A.z*.05),an=.45+.30*sin(uTime*.8+R.x*20.)+.25*uMusic.x*uLife;if(is(part,0.)){float belly=sin(3.1416*sat(far1))*sin(3.1416*sat((position.y-1.)/6.)*.9+.2);q.z+=belly*(.9+.6*gust)+(.05+.28*uMusic.z)*sin(far1*13.-uTime*9.+position.y*1.3+R.x*9.)*far1+.10*sin(position.y*3.-uTime*5.)*far1;n.x-=.5*cos(far1*13.-uTime*9.+position.y*1.3+R.x*9.)*far1*(.3+uMusic.z);}if(position.x>.01){q.xz=rot(an*sign(B.x))*q.xz;n.xz=rot(an*sign(B.x))*n.xz;}`, paint: `
    vec3 F=dot(N,V)<0.?-N:N;if(is(vPart,0.)){vec2 p=vU.xy;float seam=smoothstep(.06,.02,abs(fract(p.y*.62+p.x*.05)-.5)*1.6),edge=smoothstep(.16,.05,min(p.x,abs(p.y-(1.0+.5*p.x/4.8))));vec3 silk=mix(uP[3],uP[4],.25+.35*vR.w);col=lit(silk*.8,F,vR.y)*1.2+silk*(.16+.22*pow(sat(.5+.5*F.x*vR.y),2.)+.16*uMusic.z*uLife);vec2 m=fract(p*vec2(1.,.8))-.5;col*=1.-.35*smoothstep(.20,.16,abs(m.x)+abs(m.y))*smoothstep(70.,30.,vS);col=mix(col,uP[5]*.9,.5*seam);col=mix(col,uP[1]*.5,edge*.6);}else col=copper(F,V,vR.y);col+=${HIT('.14')};col*=mix(.6,1.,passing(vS));` });
  // Windows like eyes. They open and close, a few of them on every bar.
  const LIDS = shut => `float wide=sqrt(1.-position.x*position.x),sh=${shut};if(is(part,2.)||is(part,3.)){float k=is(part,2.)?1.:-1.,lid=mix(wide*.93,0.,sh);q.y=k*mix(wide*1.02,lid,position.y)*B.y;}`, EYES = `
    vec3 F=dot(N,V)<0.?-N:N;col=copper(F,V,vR.y);if(is(vPart,1.)){vec2 p=vU.xy;float l=length(p);col=mix(mix(uP[3],uP[4],.45)*(.95-.35*l),uP[1]*.9,.5*smoothstep(.5,.0,l));float who=step(length((p-vec2(.35*sin(uTime*.5+vR.x*30.),-.18))*vec2(1.5,1.)),.28)+step(length((p-vec2(.35*sin(uTime*.5+vR.x*30.),-.85))*vec2(1.,1.)),.55);col*=1.-.80*sat(who);col*=.75+.35*uLife;}if(is(vPart,2.)||is(vPart,3.))col=lit(mix(uP[6],uP[5],.35)*(.8+.25*sin(vQ.y*14.)),F,vR.y)*1.2;if(is(vPart,4.))col=copper(F,V,vR.y)*.8;`;
  prop(w, { shape: eye(), items: eyes, double: true, vertex: LEAN + `float e=uBar+R.x*7.,i=floor(e),f=fract(e);` + LIDS('mix(step(.5,hash(i-1.+R.w*50.)),step(.5,hash(i+R.w*50.)),smoothstep(.0,.16,f))*(1.-.75*smoothstep(.7,1.,uLife))'), paint: EYES });
  // Lifts that run up and down outside, and dishes that follow the courier.
  prop(w, { shape: lift(), items: lifts, vertex: LEAN + `if(part<2.5){float e=uTime*(.11+.06*R.x)+R.w*9.,f=fract(e)*2.;f=f>1.?2.-f:f;q.y+=mix(-12.,11.,smoothstep(.08,.92,f));}`, paint: `col=is(vPart,1.)?copper(N,V,vR.y):is(vPart,3.)?lit(uP[6],N,vR.y):is(vPart,2.)?uP[3]*(1.+.8*sin(uTime*6.+vR.x*40.)):mix(uP[3],uP[4],.5)*(.45+.5*sat(vU.y+.5))*(1.-.7*step(length((vU.xy-vec2(.05,-.2))*vec2(1.6,1.)),.34));` });
  prop(w, { shape: dish(), items: dishes, double: true, vertex: LEAN + `if(part<2.5){vec2 to=aim(vec3(A.x,A.y,s));q.yz=rot(to.y)*q.yz;n.yz=rot(to.y)*n.yz;q.xz=rot(to.x)*q.xz;n.xz=rot(to.x)*n.xz;}`, paint: `vec3 F=dot(N,V)<0.?-N:N;col=lit(mix(uP[6],uP[1],.22)*(.8+.2*smoothstep(.4,.5,abs(fract(atan(vU.x,vU.y)*1.91)-.5))),F,vR.y)*1.4;if(is(vPart,1.))col=copper(F,V,vR.y);if(is(vPart,2.))col=uP[4]*(.5+1.3*step(.5,fract(uBar*2.+vR.x)));if(is(vPart,3.))col=steel(F,V,vR.y);col+=${HIT('.12')};` });

  // A bridge every two bars, and a short train that shoots across it just before the player passes below.
  const spans = [], trains = [], bridges = Math.max(2, Math.ceil(300 / (bar * 2))); for (let i = 0; i < bridges; i++) { const at = [0, 15, i * bar * 2 + bar * .25 + 26, 0]; spans.push({ at, size: [1, 1, 1, 0], r: [r(), i, 0, 0] }); for (let k = 0; k < 4; k++) trains.push({ at, size: [1, 1, 1, 0], r: [k, i, i % 2 ? 1 : -1, r()] }); }
  prop(w, { shape: bridge(), items: spans, vertex: ON(bridges, 8) + `q.y-=.5*exp(-position.x*position.x*.006)*smoothstep(60.,40.,s)*smoothstep(0.,30.,s);`, paint: `col=lit(uP[6]*.9,N,-sign(vU.x));if(is(vPart,1.))col=copper(N,V,-sign(vU.x));if(is(vPart,2.))col=uP[4]*(.8+.5*uLife);col+=${HIT('.12')};` });
  prop(w, { shape: carriage(), items: trains, vertex: ON(bridges, 8) + `q.y+=1.30+.05*sin(uTime*30.+R.x);q.x+=R.z*(mix(-52.,60.,smoothstep(170.,4.,s))-R.x*4.15);`, paint: `vec3 R0=reflect(-V,N);col=lit(uP[6]*1.5,N,0.)+uP[2]*.5*exp(-abs(R0.y)*6.);if(is(vPart,0.)){float w0=smoothstep(.42,.36,abs(fract(vU.x*1.35)-.5))*smoothstep(.30,.24,abs(vU.y-.22));col=mix(col,mix(uP[3],uP[4],.5)*1.5,w0);col+=uP[5]*smoothstep(.06,.02,abs(vU.y+.22))*.6;}if(is(vPart,2.))col=uP[4]*2.;` });

  // The far sight: a flower of towers around the road. It is an antenna, and it opens as the streak grows.
  const ends = [0, 1, 2].map(i => (stays[i] || stays[stays.length - 1]).to + 13), at = `s=(uVisit<.5?R.x:uVisit<1.5?R.y:R.z)-uCam;s=s<-40.?-99.:min(s,${FAR}.);`, OPEN = `float open=smoothstep(.10,.95,uLife)+.06*sin(uBar*TAU*.5-i)*uLife-.35*uTension;`;
  const petals = (n, turn) => Array.from({ length: n }, (_, i) => ({ at: [0, MIDDLE, 0, 0], size: [1, 1, 1, (i + turn) / n], r: [...ends, i] }));
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), loop: 0, glow: true, order: 1, fog: [700, 900], items: [{ at: [0, MIDDLE, 0, 0], size: [210, 190, 1, 0], r: ends.concat(0) }], vertex: at + 's+=16.;', paint: `
    vec2 p=vU.xy*vec2(210.,190.);float l=length(p),an=atan(p.y,p.x),ray=.6+.4*noise(vec2(an*9.-uTime*.08,uTime*.2));col=(mix(uP[2]*1.7,uP[1],.10)*(exp(-l*l*.00055)*.62+exp(-l*.030)*.30*ray)+uP[3]*exp(-l*l*.0035)*.30)*(.55+.45*uLife+.25*uPulse.z*uLife+.7*uTension);col*=smoothstep(1.,.6,max(abs(vU.x),abs(vU.y))*2.);` });
  const BLOOM = (out, shut, spin) => at + `float i=R.w;${OPEN}float an=B.w*TAU+uTime*${spin},th=mix(${shut},.06,sat(open));q.yz=rot(th)*q.yz;n.yz=rot(th)*n.yz;q.y+=${out};q.xy=rot(an)*q.xy;n.xy=rot(an)*n.xy;`, FLOWER = (long, wide, silk) => `
    vec3 F=dot(N,V)<0.?-N:N;float v=sat(vU.y/${long}.),e=abs(vU.x)/(${wide}*${LEAFY}+.01),wave=exp(-abs(v-fract(uBar*.5)*1.4+.1)*10.)*uLife,warm=exp(-v*${long}./9.);vec3 c=${silk ? 'mix(uP[3],uP[4],.30)*(.50+.35*uLife)*(1.-.70*v)*(.75+.25*sin(vU.y*5.))+uP[4]*warm*.45' : 'uP[6]*(uP[0]*1.2+uP[2]*.45)*(.7+.5*F.x)+mix(uP[3],uP[4],.3)*warm*.55'};
    col=c;if(is(vPart,0.)){${silk ? '' : `vec2 w0=panes(vU.xy*vec2(.50,.8)+vec2(.2,0.),vR.w*.07);col+=mix(uP[3],uP[4],.3)*w0.x*.30;`}col+=mix(uP[3],uP[4],.5)*(smoothstep(.84,.97,e)*(.75+.5*uLife)+wave*.5);}if(is(vPart,1.))col=uP[4]*(.45+.4*uLife+wave)*(1.-.5*v);if(is(vPart,2.))col=mix(uP[4],uP[1],.3)*(1.2+.8*uPulse.y);col=mix(col,haze(normalize(uSky*-V)),.10);`;
  prop(w, { shape: petal(44, 3.9), loop: 0, double: true, fog: [560, 900], items: petals(18, 0), vertex: BLOOM(`${RING}.`, '1.28', '.03'), paint: FLOWER(44, '3.9', false) });
  prop(w, { shape: petal(22, 3.1), loop: 0, double: true, fog: [560, 900], items: petals(18, .5), vertex: BLOOM(`${RING - 1}.`, '1.05', '.03') + 'q.z+=2.5;', paint: FLOWER(22, '3.1', true) });
  prop(w, { shape: kit([[hoop(RING, 1.0, 0, 0, 0, 64, 8), 0], [hoop(RING - 1.3, .22, 0, 0, 1, 64, 5), 1], [hoop(RING + 1.5, .2, 0, 0, .8, 64, 5), 1]]), loop: 0, fog: [560, 900], items: petals(1, 0), vertex: at, paint: `col=is(vPart,1.)?uP[4]*(1.+.7*uPulse.y):copper(N,V,0.)*.8+uP[3]*.2;` });

  courier(w, { shows: 'uStay+step(.5,uVisit)*9.' });

  // The night of the city: a glow of petrol at the far end, a river of stars that stands upright in it, and the far towers of all three banks.
  sky(w, `float h=d.y/max(.05,length(d.xz)),an=atan(d.x,-d.z);col=mix(uP[2]*.92,uP[7]*1.1,smoothstep(.0,.30,abs(h-.03)));float river=exp(-an*an*16.),n=noise(vec2(an*7.,h*9.-uTime*.05))*.6+noise(vec2(an*17.,h*21.-uTime*.08))*.4;col+=uP[2]*river*smoothstep(.3,.8,n)*.7+uP[3]*river*smoothstep(.62,.9,n)*.16;
    float deep=smoothstep(-.08,-.40,h),n2=noise(vec2(an*5.+uTime*.05,h*13.))*.6+noise(vec2(an*13.,h*31.+uTime*.07))*.4;col+=(uP[2]*.55*smoothstep(.38,.78,n2)+uP[3]*.10*smoothstep(.60,.85,n2))*deep;vec2 g=vec2(an*90.,h*90.),i=floor(g),f=fract(g)-.5;float st=hash2(i);col+=mix(uP[4],uP[1],hash2(i+4.))*smoothstep(.20,.0,length(f-.6*(vec2(hash2(i+7.),hash2(i+11.))-.5)))*step(.93-.10*river-.07*deep,st)*(.6+.4*sin(uTime*2.+st*200.));
    for(int l=0;l<3;l++){float fl=float(l),x=an*(30.-fl*7.)+fl*7.3,id=floor(x)+fl*50.,away=smoothstep(.08,.5,abs(an));vec2 up=bank(x,h,id,.012+.10*hash(id*1.7)*away+.02*fl*away),dn=bank(x+.37,.262-h,id+17.,.03+.12*hash(id*3.3)*(.25+.75*away));float on=max(up.x,dn.x),w0=up.x*up.y+dn.x*dn.y*(1.-up.x);on*=up.x>.5?smoothstep(-.30,.0,h):1.;col=mix(col,mix(uP[2]*.66,uP[7]*1.3,.14+.24*fl)+uP[3]*w0*(.12+.10*fl),on);}` );
  return w;
}
