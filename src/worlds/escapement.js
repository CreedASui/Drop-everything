// Inside a clock as big as a city, at night. Pendulums with blades like axes swing over the road on every beat, and imps ride on
// them. Glowing glass dials as big as houses lean over from both sides, on springs, with the shadows of the works moving behind
// them. At the far end hangs the last dial. Something lives behind it: first an eye, then a hand, then all of him.
import * as THREE from 'three';
import { world, prop, strip, sky, rand, visits, SPEED } from '../shaders.js';
import { moves } from '../rides.js';
import { kit, box, tube, ball, hoop, taper, sheet, stalk, pearl, turned, loft, ramp } from '../kit.js';
import { TAU, both, LIGHT, MOVE, DEVIL, devil, claw, spade, imp, IMP_MOVE, IMP, bat, FLUTTER, BAT, SKIN } from './the-ninth-toll-parts.js';

const PALETTES = [
  // shadow, moonlight, haze, garnet, gaslight, metal, dark iron, the deep
  ['#1c2650', '#bccbff', '#16404a', '#c8142c', '#a6dab2', '#94683c', '#262e3c', '#050816'],     // verdigris, old brass and indigo
  ['#2b2036', '#cfdcff', '#340d1a', '#ff2a1c', '#bd3a24', '#a3abc2', '#28242e', '#080308'],     // soot red and tarnished silver
];
const BLADE = 11, DEEP = -36, FAR = 236, EYE = 13.8, ROD = 40, LOW = 11.7, R0 = 10;      // how deep it goes, where the last dial waits and how high its middle is, the pendulums, and the size of a dial

// The clock itself. tick(1.) makes one quick step on every beat, and swing(i) is how far pendulum number i is from the middle.
const WORKS = /* glsl */`float tick(float k){float b=uBar*4.*k;return floor(b)+smoothstep(.0,min(.28*k+.06,.9),fract(b));}
float awake(){return uVisit<.5?smoothstep(.6,5.,uStay):1.;}
// Far ahead they wait at the sides, and one after the other is let go as the player comes closer. They also make room when the board flies.
float swingOf(float i,float back,float s){float free=smoothstep(140.,108.,s)*awake()*(1.-smoothstep(.1,.8,uTension))*(1.-smoothstep(.6,2.5,boardAt(s).y));return mix((mod(i,2.)<.5?1.:-1.)*1.18,(.58+.08*uLife)*cos(3.14159*(uBar*4.-back+i)),free);}
`;

// Milk glass with a gas flame behind it: bright in the middle, deep at the edge.
const GLASS = `vec3 glassy(float r){float cool=step(uP[4].r,uP[4].g);return mix(mix(uP[4],vec3(.80,.80,.62),.22*cool),uP[3]*.20,(1.-cool)*smoothstep(.05,.95,r))*mix(.86,1.,cool);}
`;

// A blade like a half moon, on a rod. The pivot is at 0. Parts: 0 blade, 1 rod, 2 jewel, 3 gold.
function pendulum() {
  const B = BLADE, top = -ROD + B, P = [], edge = a => [B * Math.sin(a), top - B * Math.cos(a)];
  for (const s of both) P.push([sheet((u, v) => { const k = u * 2 - 1, a = k * 1.02, [x, y] = edge(a), deep = 7.4 * (1 - Math.abs(k) ** 1.7) * v, thick = .04 + .42 * Math.min(1, v * 3.2) * (1 - .6 * Math.abs(k) ** 3); return [x * (1 - .16 * v), y + deep, s * thick]; }, 34, 7), 0]);
  P.push([turned([[.34, -ROD + 7.2], [1.5, -ROD + 7.6], [1.7, -ROD + 8.5], [1.0, -ROD + 9.4], [.72, -ROD + 10.4], [.66, -ROD + 14], [1.35, -ROD + 14.5], [1.35, -ROD + 15.3], [.66, -ROD + 15.8], [.60, -ROD + 23], [1.1, -ROD + 23.5], [1.1, -ROD + 24.1], [.60, -ROD + 24.6], [.55, 0]], 10), 1]);
  P.push([ball(1, 0, 0, 0, 12).scale(1.25, 1.25, .75).translate(0, -ROD + 4.6, 0), 2], [hoop(1.5, .24, 0, -ROD + 4.6, 0, 22, 6), 3], ...both.map(s => [loft([[s * .9, -ROD + 8.4, 0], [s * 2.6, -ROD + 9.8, 0], [s * 3.6, -ROD + 12.0, 0], [s * 2.9, -ROD + 13.6, 0], [s * 2.1, -ROD + 12.9, 0]], ramp([.42, .40, .30, .18, .12]), { sides: 6, steps: 14, cap: true }), 3]));
  return kit(P);
}
// A dial as big as a house, held by claws and standing on a spring. Parts: 0 glass, 1 rim, 2 case, 3 claws, 4 the spring, 5 horns on top, 20-31 the shadow of an imp with a hammer, 40-51 one who runs.
function dial() {
  const P = [[turned([[R0, 0], [R0 * .72, .5], [R0 * .36, .78], [0, .86]], 44).rotateX(Math.PI / 2), 0], [hoop(R0 + .25, .72, 0, 0, .1, 52, 8), 1], [hoop(R0 - .75, .16, 0, 0, .42, 48, 5), 1.3], [turned([[R0 + .5, -3.4], [R0 + .9, -2.8], [R0 + .7, 0]], 40).rotateX(Math.PI / 2), 2], [tube(R0 + .5, R0 + .5, .1, 0, 0, 0, 40).rotateX(Math.PI / 2).translate(0, 0, -3.4), 2]];
  for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * .52, c = Math.cos(a), d = Math.sin(a), o = (r, z) => [c * r, d * r, z]; P.push([loft([o(R0 + 3.2, -3), o(R0 + 2.6, -.6), o(R0 + 1.5, 1.1), o(R0 - .4, 1.2), o(R0 - 1.7, .75)], t => .62 * (1 - t) ** .6 + .03, { sides: 7, steps: 12 }), 3]); }
  P.push([taper(7, 2.2, 4.4, 9, 5, 0, -R0 - 3.2, -2), 2]); for (const s of both) P.push([loft([[s * 1.2, R0 + .6, 0], [s * 3.2, R0 + 1.9, 0], [s * 4.0, R0 + 4.2, 0], [s * 2.9, R0 + 5.9, 0]], t => .55 * (1 - t) ** .7 + .03, { sides: 7, steps: 12 }), 5]); P.push([pearl(.6, 0, R0 + 1.5, 0), 5]);
  const turns = 8, coil = []; for (let i = 0; i <= turns * 9; i++) { const a = i / 9 * TAU; coil.push([Math.cos(a) * 3.0, -R0 - 4.4 - i / (turns * 9) * 25, Math.sin(a) * 3.0 - 2]); } P.push([loft(coil, () => .50, { sides: 6, steps: turns * 15, side: [0, 1, 0] }), 4]);
  const flat = (g, x, y, k, from) => { const p = g.attributes.part; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + from); return [g.scale(k, k, k).translate(x, y, 0), null]; };
  const g = kit(P), a = flat(imp('hammer'), 0, 0, 1, 20)[0], b = flat(imp(), 0, 0, 1, 40)[0]; return merge([g, a, b]);
}
// Joins kits that already have part numbers.
export function merge(list) {
  const pos = [], nor = [], num = [], idx = []; let base = 0; for (const g of list) { pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); num.push(...g.attributes.part.array); for (const i of g.index.array) idx.push(i + base); base += g.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(num, 1)); g.setIndex(idx); return g;
}
// A gas lamp on a claw, for the edge of the road. Parts: 0 iron, 1 glass.
const lamp = () => kit([[loft([[0, -.9, 0], [.35, -.2, 0], [.30, .55, 0], [-.05, .95, 0]], ramp([.20, .14, .10, .07]), { sides: 6, steps: 9, cap: true }), 0], [ball(.40, -.08, 1.34, 0, 10), 1], [turned([[.17, .92], [.30, 1.02], [.20, 1.08]], 8).translate(-.08, 0, 0), 0], [turned([[.24, 1.68], [.12, 1.78], [.05, 2.0], [0, 2.15]], 7).translate(-.08, 0, 0), 0]]);
// A balcony with a house for an imp and a bell for it to ring. Parts: 0 iron, 1 brass, 2 the house, 3 its roof, 4 the bell, 5 the door, 6 a lit window.
function balcony() {
  const P = [[turned([[0, -2.6], [.5, -2.2], [.7, -1.2], [2.6, -.35], [2.9, -.2], [2.9, 0], [0, 0]], 14), 0], [hoop(2.85, .10, 0, 0, 0, 30, 5).rotateX(Math.PI / 2), 1], [hoop(2.75, .07, 0, 0, 0, 30, 5).rotateX(Math.PI / 2).translate(0, .95, 0), 1]];
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; if (Math.sin(a) < .9) P.push([stalk([Math.cos(a) * 2.75, 0, Math.sin(a) * 2.75], [Math.cos(a) * 2.75, .95, Math.sin(a) * 2.75], .045, .045, 4), 1]); }
  P.push([box(2.5, 3.5, 1.9, 0, 1.75, -1.7), 2], [taper(3.3, 1.5, 2.7, .5, 2.7, 0, 4.25, -1.7), 3], [box(1.3, 2.5, .12, 0, 1.25, -.72), 5], [ball(1, 0, 0, 0, 8).scale(.36, .36, .12).translate(0, 3.05, -.72), 6], [pearl(.22, 0, 5.15, -.6), 1]);
  for (const s of both) P.push([loft([[s * .35, 4.9, -1.7], [s * .95, 5.3, -1.7], [s * 1.05, 6.0, -1.7]], t => .16 * (1 - t) + .02, { sides: 5, steps: 6 }), 1]);
  P.push([loft([[1.9, 0, .6], [1.9, 3.2, .6], [1.6, 3.9, .7], [1.0, 3.9, .8]], () => .09, { sides: 5, steps: 12, cap: true }), 0], [turned([[.62, -.02], [.56, .10], [.42, .34], [.34, .66], [.16, .86], [0, .90]], 14).translate(1.0, 2.85, .8), 4]);
  return kit(P);
}
// The last dial: six rings and its rim. The number of a ring is its part, 6 is the rim, 7 the claws that hold it, 8 the disc in the middle with the eye.
const RINGS = [31, 34.6, 38.2, 41.8, 45.4, 48.8, 52];
function lastDial() {
  const P = RINGS.slice(0, 6).map((a, i) => [sheet((u, v) => { const t = -u * TAU, r = a + v * (RINGS[i + 1] - a + .1); return [Math.cos(t) * r, Math.sin(t) * r, 0]; }, 84, 1), i]);
  P.push([hoop(53, 1.9, 0, 0, 0, 84, 8), 6], [hoop(56, .7, 0, 0, -1, 84, 6), 6]); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + .26, c = Math.cos(a), d = Math.sin(a), o = (r, z, k = 0) => [c * r - d * k, d * r + c * k, z]; P.push([loft([o(63, -3), o(59, 2.5, 1.5), o(54.5, 4.2, 1), o(50, 2.4)], t => 1.7 * (1 - t) ** .6 + .08, { sides: 7, steps: 10 }), 7]); }
  P.push([new THREE.CircleGeometry(31.2, 72).translate(0, 0, -2), 8]); return kit(P);
}
// A key as long as a street, in the keyhole of the last dial. Its handle is a pair of horns that meet.
function key() {
  const P = [[turned([[0, -2], [1.5, -2], [1.5, 96], [2.3, 96.6], [2.3, 98.4], [1.5, 99]], 12), 0]]; for (const y of [20, 70, 92]) P.push([turned([[1.5, y - 1.4], [2.6, y - .8], [2.6, y + .8], [1.5, y + 1.4]], 12), 1]);
  for (const s of both) P.push([loft([[s * .6, 98, 0], [s * 4.6, 100, 0], [s * 8.8, 105, 0], [s * 8.2, 111, 0], [s * 4.0, 113, 0], [s * 1.6, 110, 0], [s * 2.8, 106.5, 0]], ramp([1.4, 1.5, 1.3, 1.1, .9, .6, .35]), { sides: 9, steps: 34, cap: true }), 1]); P.push([ball(2.1, 0, 103, 0, 12), 2], [box(7, 9, 1.3, 3.5, 4, 0), 0], [box(4, 3, 1.4, 5.6, 4.2, 0), 1]);
  return kit(P).rotateX(Math.PI / 2);
}
// A coin with a picture on it, where the last dial had a mark.
const coin = () => kit([[turned([[0, -.22], [.92, -.22], [1, -.12], [1, .12], [.92, .22], [0, .22]], 26).rotateX(Math.PI / 2), 0], [hoop(.86, .05, 0, 0, .22, 26, 5), 1], [hoop(.86, .05, 0, 0, -.22, 26, 5), 1]]);
// A hand of the last dial, 1 long.
const needle = () => { const s = new THREE.Shape(), line = [[-.030, -.22], [-.024, .0], [-.020, .58], [-.075, .70], [-.018, .80], [-.012, .84], [0, 1], [.012, .84], [.018, .80], [.075, .70], [.020, .58], [.024, 0], [.030, -.22], [0, -.26]]; line.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); const h = new THREE.Path(); [[0, .745], [.04, .70], [0, .65], [-.04, .70]].forEach(([x, y], i) => h[i ? 'lineTo' : 'moveTo'](x, y)); s.holes.push(h); return new THREE.ExtrudeGeometry(s, { depth: .02, bevelEnabled: false }).translate(0, 0, -.01); };

export function escapement(song) {
  const ride = moves(song, 'escapement', [
    { bar: 0, from: 12, visit: 0 },                                 // down into the clock
    { bar: 2, beats: 14, up: 12.5, spin: 1, visit: 0 },             // the devil's tail winds around the flying board
    { bar: 1, beats: 5, side: 7.5, visit: 1 },                      // around the great pendulum
    { bar: 4, beats: 5, up: 8.5, visit: 1 },                        // over the hub of the balance wheel, between its spokes
    { bar: 6, shake: .8, visit: 1 },                                // an axe comes down
    { bar: 1, beats: 6, up: 8, visit: 2 },                          // over the big hand of the last dial, which lies on the road
    { bar: 3, shake: .5, visit: 2 }, { bar: 4, shake: .9, visit: 2 },      // coins as big as cars
    { bar: 5, beats: 14, up: 13, spin: -1, visit: 2 },              // and through a spring that is as long as a street
  ]), moment = (i, n) => ride.list.find(m => m.i === i && m.n === n);
  const stays = visits(song, 'escapement'), r = rand(1847), w = world({
    palettes: PALETTES, fog: [92, 288], ride, passes: [moment(3, 1)?.mid, moment(2, 1)?.mid].filter(Boolean), board: 'mix(uP[4],uP[5],.25)',
    haze: `float h=d.y;return mix(mix(uP[2]*.62,uP[7]*1.3+uP[0]*.30,smoothstep(.0,.34,h)),uP[7]*.8+uP[2]*.18,smoothstep(.0,-.28,h));`,
    turn: d => .15 * Math.sin(d * .0053 + 1) + .05 * Math.sin(d * .0151), climb: d => .06 * Math.sin(d * .0071) + .02 * Math.sin(d * .0203), bank: d => .13 * Math.sin(d * .0061 + 2) + .05 * Math.sin(d * .0137),
  });
  w.glsl += LIGHT + WORKS + GLASS; w.move = WORKS + MOVE + IMP_MOVE; const HIT = k => `hitLight(0.,vS,1.)*${k}`, BEAT = (song.beats.at(-1) - song.beats[0]) / (song.beats.length - 1), FIRST = song.beats[0] * SPEED;
  // The beats of this song are as even as a clock, so what hangs on them can repeat.
  const every = Math.max(2, 2 * Math.ceil(44 / (BEAT * SPEED) / 2)), GAP = every * BEAT * SPEED, COUNT = 2 * Math.ceil(300 / GAP / 2), LOOP = GAP * COUNT;

  // Far below: mist, and hairsprings as big as a stadium that coil and uncoil with every bar.
  strip(w, { left: -165, right: 165, y: DEEP, across: 12, paint: `
    float n=fbm(vec2(x,d)*.017+vec2(uTime*.03,0.)),n2=noise(vec2(x*.045-uTime*.06,d*.04+3.));col=mix(uP[7]*.9,uP[2]*.62,n*n*1.7);
    vec2 c=vec2(x,mod(d,150.)-75.);float l=length(c),an=atan(c.y,c.x)/TAU,id=floor(d/150.),way=mod(id,2.)<.5?1.:-1.,breathe=.90+.11*sin(uBar*TAU*.5+id*2.)+.03*uPulse.x,sp=l/(6.6*breathe)-an*way-tick(.5)*.25*way+uMusic.z*.16*sin(an*TAU*14.+uTime*29.)*smoothstep(0.,60.,l),w2=fwidth(l)/6.6+.01,k=abs(fract(sp)-.5);
    float line=smoothstep(.15+w2,.07,k)*smoothstep(72.,62.,l)*smoothstep(6.,9.,l)*min(1.,.30/w2),glint=.22+1.1*pow(.5+.5*cos(an*TAU*2.+.9),6.);col=mix(col,uP[5]*(uP[0]*.6+uP[1]*.55)*glint+uP[4]*uP[5]*.22*(.4+uLife),line*.85);col=mix(col,uP[5]*.5,smoothstep(7.,6.,l)*.8);
    col=mix(col,uP[2]*.75+uP[4]*.05,smoothstep(.44,.86,n2)*.75);col+=uP[4]*.16*exp(-pow((abs(x)-27.)*.055,2.))*(.7+.3*n);col+=hitLight(0.,s,1.)*exp(-abs(x)*.02)*.10;` });
  // The road: a track of blackened brass with a groove full of oil on both sides. The shadows of the blades slide over it.
  const wheelAt = moment(3, 1), SLOT = wheelAt ? `if(abs(d-${wheelAt.mid.toFixed(1)})<5.+1.6*noise(vec2(x*.9,3.))+.8*noise(vec2(x*3.,7.)))discard;` : '';      // the balance wheel runs through a slot in the road
  strip(w, { left: -7.9, right: 7.9, y: -.14, across: 4, paint: SLOT + `
    float e=abs(x);if(e<4.5)col=uP[7]*.2;else{vec3 N=vec3(0.,1.,0.);float br=noise(vec2(x*34.,d*.22));vec3 c=mix(uP[6]*.8,uP[5],.22)*(.50+.30*br);col=metal(c,N,V);
     float g=abs(e-5.75),oil=smoothstep(.46,.40,g),wob=noise(vec2(d*.35-uTime*.4,x*2.));col=mix(col,uP[7]*.5+uP[4]*.30*smoothstep(.60,.85,wob)*smoothstep(.40,.1,g)+uP[1]*.10*smoothstep(.70,.82,noise(vec2(d*.12,x*3.+7.))),oil);col=mix(col,metal(uP[5],normalize(vec3(-sign(x)*.4,.9,0.)),V),smoothstep(.10,.05,abs(g-.50)));
     vec2 f=vec2(mod(d,2.5)-1.25,(e-6.95)*(mod(floor(d/2.5),2.)*2.-1.))/.72;col=mix(col,metal(uP[5],N,V)*.8,curl(f)*.55*smoothstep(95.,30.,s));col=mix(col,metal(uP[5],normalize(vec3(sign(x)*.5,.8,0.)),V)*1.1,smoothstep(.14,.06,abs(e-7.74)));
     float b=(d-${FIRST.toFixed(2)})/${GAP.toFixed(3)},i=floor(b+.5),xs=sin(swingOf(i,0.,s))*${(ROD * .9).toFixed(1)};col*=1.-.66*smoothstep(3.6,1.2,abs(b-i)*${GAP.toFixed(2)})*smoothstep(10.,6.,abs(x-xs))*step(s,150.);}
    col+=hitLight(0.,s,1.)*.045*step(4.5,e);` });
  strip(w, { left: -4.7, right: 4.7, y: 0, clear: true, order: 3, paint: SLOT + `
    float e=abs(x),ln=fwidth(x),n=noise(vec2(x*18.,d*.35));col=mix(uP[7]*1.2,uP[6]*.5,.4)*(.55+.45*n);a=.90;col+=uP[5]*.42*laneLines(x,ln);float l2=length(vec2(x,mod(d,30.)-15.)),arc=abs(fract(l2*.5)-.5);col+=uP[5]*.07*smoothstep(.10,.03,arc)*smoothstep(100.,20.,s)*step(l2,14.5);
    float on=step(s,uMeter*150.);col+=mix(uP[4],uP[5],on*.6)*smoothstep(.2+ln,.05,abs(e-4.5))*(.95+1.8*on);col+=hitLight(x,s,0.);` });

  // The walls of the clock, far away on both sides: storey upon storey of arches, each with its own lit dials, like a city at night.
  w.glsl += `vec4 tiny(vec2 f,float R,float id){float l=length(f)/R;if(l>1.16)return vec4(0.);float t=(tick(1.)*.5236+uTime*uLife*uLife*4.*(id-.3))*(id<.5?1.:.5)+id*40.,an=atan(f.x,f.y),dots=smoothstep(.20,.10,abs(fract(an/TAU*12.)-.5)*l*1.6)*smoothstep(.09,.04,abs(l-.80));vec2 q=f/R,h1=vec2(sin(t),cos(t)),h2=vec2(sin(t/12.),cos(t/12.));float hand=min(abs(dot(q,vec2(h1.y,-h1.x)))+step(dot(q,h1),-.1)+step(.78,l),abs(dot(q,vec2(h2.y,-h2.x)))*.8+step(dot(q,h2),-.1)+step(.5,l));
   vec3 c=mix(mix(uP[1]*.34,glassy(l*.8),step(uP[4].r,uP[4].g)),uP[3]*.8,step(.84,id))*(.34+.50*id*id)*(1.-.35*l)*(.88+.12*sin(uTime*(1.+id*3.)+id*50.))*(1.-.9*max(dots,smoothstep(.08,.035,hand)));return vec4(l<1.?c:uP[5]*.22,smoothstep(1.16,1.10,l));}`;
  const WIDE = 50, walls = []; for (let i = 0; i < 6; i++) for (const s of both) walls.push({ at: [s * 104, DEEP - 4, (i + .5) * WIDE, -s * Math.PI / 2], size: [WIDE + .1, 124, 1, 0], r: [r() * 40, s, i, 0] });
  prop(w, { shape: new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), items: walls, paint: `
    vec2 p=vec2(vQ.x+(vR.z+.5)*${WIDE}.,vQ.y);float bay=floor(p.x/25.),seed=vR.y*31.,lift=12.*hash2(vec2(bay,seed)),fl=floor((p.y+lift)/31.),id=hash2(vec2(bay+seed,fl));vec2 f=vec2(p.x-(bay+.5)*25.,p.y+lift-fl*31.);
    float arch=f.y<16.?abs(f.x)-9.6:length(vec2(f.x,f.y-16.))-9.6,sill=f.y-2.6,o=max(arch,-sill),n=noise(p*.13+seed);vec3 stone=mix(uP[6],uP[7],.45)*(.34+.32*n)*(.8+.2*step(.5,fract(p.y/2.1)));col=stone*(uP[0]+uP[1]*.30);col=mix(col,uP[5]*.15*(uP[0]+uP[1]*.6),smoothstep(.55,.35,abs(o-.55))+smoothstep(.5,.3,abs(f.y-.8))*.7);col+=uP[1]*.030*smoothstep(1.5,.3,abs(abs(f.x)-12.1))*step(f.x,0.);
    if(o<0.){col=uP[7]*(.5+.5*n)+uP[2]*.10*smoothstep(16.,.0,f.y);vec4 c=vec4(0.);if(id<.40)c=tiny(f-vec2(0.,15.),7.4,fract(id*7.3));else if(id<.72){vec2 g=vec2(abs(f.x)-4.5,mod(f.y-4.,9.)-4.5);c=tiny(vec2(f.x-sign(f.x)*4.5,g.y),3.5,fract(id*9.1+floor((f.y-4.)/9.)*.37+step(0.,f.x)*.41));if(f.y<4.||f.y>22.)c.a=0.;if(c.a<.01)c=tiny(f-vec2(0.,23.),2.0,fract(id*5.));}
     else{vec2 g=vec2(mod(f.x+9.,6.)-3.,mod(f.y-3.,6.)-3.),k=floor(vec2((f.x+9.)/6.,(f.y-3.)/6.));float h=hash2(k+id*40.);if(f.y<21.&&abs(f.x)<9.&&h>.35)c=tiny(g,1.3+1.1*h,fract(h*13.));}col=mix(col,c.rgb,c.a);}
    col+=uP[2]*.16*smoothstep(46.,.0,p.y)+${HIT('.05')};` });

  // Chains with weights. Every beat lets them down by one link.
  const chains = []; for (let i = 0; i < 20; i++) { const s = i % 2 ? 1 : -1; chains.push({ at: [s * (36 + r() * 34), 10 + r() * 18, i * 15 + r() * 8, r() * 6], size: [1, 1, 1, 0], r: [r(), r() < .5 ? -1 : 1, r(), r()] }); }
  prop(w, { shape: kit([[box(.9, 70, .22, 0, 38, 0), 0], [turned([[0, -4.6], [.5, -4.3], [.9, -3.4], [1.9, -2.6], [2.1, -1], [2.1, 1.6], [1.5, 2.3], [.6, 2.7], [.3, 3.2]], 12), 1], [hoop(2.14, .16, 0, 0, 0, 18, 5).rotateX(Math.PI / 2).translate(0, 1.3, 0), 2]]), items: chains, double: true, vertex: `float go=mod(tick(1.)*.9*(1.+2.*uLife*uLife)+R.x*60.,46.),sw=.05*sin(uTime*(.8+R.z*.5)+R.x*20.);A.y+=(R.y<0.?-go:go)+(R.y<0.?20.:-26.);q.x+=sw*(q.y-60.)*.35;`, paint: `
    vec3 F=dot(N,V)<0.?-N:N;if(is(vPart,0.)){float y=vU.y*.56,o=fract(y)-.5,turn_=mod(floor(y),2.);vec2 l=vec2(vU.x*(turn_<.5?1.:2.6),o*1.5);float d2=abs(length(l*vec2(1.25,1.))-.44)-.13;if(d2>0.)discard;F=normalize(vec3(l.x*1.6,.2,1.));col=metal(uP[5]*.8,F,V);}else if(is(vPart,1.))col=metal(mix(uP[6],uP[5],.35)*(.8+.3*step(.5,fract(atan(vU.x,vU.z)*1.9+vU.y*.5))),F,V);else col=gild(F,V,2.);col+=${HIT('.08')};` });

  // The dials on both sides.
  const faces = []; for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, k = .86 + r() * .40; faces.push({ at: [s * (17.5 + R0 * k * .95 + r() * 5), 5.0 + k * 3.5 + r() * 3.5, i * 25 + r() * 6, -s * (.60 + r() * .22)], size: [k, k, k, 0], r: [r(), s, i, r()] }); }
  const LEAN = `float up_=smoothstep(172.,104.,s),pop=exp(-7.*up_)*cos(9.5*up_);float bob=-${52}.*pop/B.y+sin(uBar*TAU+R.x*40.)*.35+uPulse.x*.45*(.4+uLife)*step(.5,fract(uBar*2.+R.z*.5));yaw+=-R.y*.30*smoothstep(70.,0.,s);float rock=.045*sin(uBar*TAU*.5+R.x*30.)*(1.+1.4*uLife)+.02*uMusic.z*sin(uTime*23.+R.x*9.);`;
  const TILT = `if(!is(part,4.)){q.y+=bob*B.y;float piv=-${(R0 + 4).toFixed(1)}*B.y;q.y-=piv;q.xy=rot(-R.y*.17+rock)*q.xy;n.xy=rot(-R.y*.17+rock)*n.xy;q.y+=piv;}else{float t=sat(-(position.y+${(R0 + 4.4).toFixed(1)})/25.);q.y+=bob*B.y*(1.-t);q.x+=sin(t*3.14159)*rock*18.;q.xz+=vec2(.10,.0)*sin(uTime*31.+position.y*2.)*uMusic.z;}`;
  const HANDS = `float fast=uTime*uLife*uLife*uLife*(1.5+4.*vR.w)*(vR.w<.5?1.:-1.),c1=tick(1.)*.5236+vR.x*20.+fast,c2=tick(.25)*.5236+vR.w*20.+fast*.3;`;
  prop(w, { shape: dial(), items: faces, double: true, vertex: LEAN + `
    if(part>39.5){float a2=tick(1.)*.5236*.5+R.w*6.,hopp=abs(sin(uBar*TAU*2.+R.x*7.));reach=vec2(.9*sin(uBar*TAU*2.),-.9*sin(uBar*TAU*2.));stepping=vec2(.9*sin(uBar*TAU*4.),-.9*sin(uBar*TAU*4.));wag=sin(uTime*5.);look_=.9;vec3 q1=position;imp(part-40.,position,q1,n);q1.xz=vec2(q1.z*.9+q1.x*.35,q1.x*.1);q1.y+=hopp*.25;q=vec3(q1.xy*1.75+vec2(3.6*sin(uBar*TAU*.25+R.x*9.),-7.6),.95+q1.z)*B.x;n=vec3(0.,0.,1.);}
    else if(part>19.5){float hitt=fract(uBar*2.+R.x),up=hitt<.5?smoothstep(.0,.5,hitt):1.-smoothstep(.5,.62,hitt);reach=vec2(.5+2.2*up,.7);stepping=vec2(.25,-.25);wag=sin(uTime*3.);look_=.8;vec3 q1=position;imp(part-20.,position,q1,n);q1.xz=vec2(q1.z+q1.x*.3,q1.x*.1);q=vec3(q1.xy*2.1*vec2(R.w<.5?-1.:1.,1.)+vec2(R.w<.5?4.6:-4.6,-5.6),.95+q1.z)*B.x;n=vec3(0.,0.,1.);}` + TILT, paint: `
    vec3 F=dot(N,V)<0.?-N:N;${HANDS}if(vPart>19.5){col=uP[7]*.6+uP[3]*.03;if(is(vPart,23.)||is(vPart,43.))col=mix(uP[3],uP[4],.5)*1.2;}
    else if(is(vPart,0.)){vec2 p=vU.xy/${R0.toFixed(1)};float l=length(p),gas=.90+.10*noise(vec2(uTime*2.5,vR.x*50.));vec3 g=glassy(l)*(.30+.55*exp(-dot(p,p)*1.1))*(.82+.28*noise(p*3.+vR.x*9.))*gas;float turnn=tick(1.)*.1745+fast*.4,sh=.50*cog(p-vec2(.26,-.20),.56,18.,turnn+vR.x*5.);sh=max(sh,.42*cog(p-vec2(-.36,.28),.42,14.,-turnn*1.2857+.12));sh=max(sh,.36*cog(p-vec2(-.44,-.46),.28,9.,turnn*2.+vR.w*3.));sh=max(sh,.46*cog(p-vec2(.50,.46),.30,10.,-turnn*1.8));g*=1.-sh;
      float ink=marks(p),hs=smoothstep(.030,-.012,min(pointer(rot(c1)*p,.030,.84),pointer(rot(c2)*p,.040,.56)));g*=1.-.45*smoothstep(.05,-.02,min(pointer(rot(c1)*(p-vec2(.03,-.04)),.030,.84),pointer(rot(c2)*(p-vec2(.03,-.04)),.040,.56)));g*=1.-.93*max(ink*.92,hs);g*=1.-.55*smoothstep(.80,1.,l);col=g*(1.+.22*uPulse.y*uLife)*mix(.50,1.,passing(vS))+uP[1]*.35*pow(sat(dot(reflect(-V,F),normalize(vec3(-.5,.55,.65)))),22.);}
    else if(vPart<1.5){float a2=atan(vU.y,vU.x);col=metal(uP[5]*(.85+.25*step(.5,fract(a2*9.55)))*(.8+.3*noise(vec2(a2*30.,3.))),F,V)+uP[4]*.16*sat(F.z);}else if(is(vPart,2.))col=metal(mix(uP[6],uP[5],.2)*.8,F,V);else if(is(vPart,3.))col=lit(mix(uP[6],uP[5],.5)*.55,F,3.)+uP[1]*.25*pow(sat(dot(reflect(-V,F),normalize(vec3(-.5,.6,.6)))),10.)+uP[4]*.14*sat(F.z);else if(is(vPart,4.))col=metal(mix(uP[5],uP[6],.35),F,V)*mix(1.,.35,sat((-vU.y-16.)/22.))+uP[4]*.10*sat(F.y);else col=gild(F,V,3.);col+=${HIT('.12')};` });
  // The light of the dials in the mist around them.
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), glow: true, order: 5, items: faces.map(f => ({ ...f, size: [f.size[0] * 44, f.size[0] * 44, 1, 0] })), vertex: `yaw*=.4;q.z+=4.;`, paint: `float l=length(vU.xy)*2.;col=uP[4]*(exp(-l*3.6)*.34+exp(-abs(l-.52)*7.)*.05)*smoothstep(1.,.5,l)*(.75+.4*uLife)*(.9+.1*noise(vec2(uTime*2.,vR.x*50.)))*mix(.3,1.,passing(vS));` });

  // The pendulums: every second beat one passes, and they swing left and right in turn.
  const blades = Array.from({ length: COUNT }, (_, i) => ({ at: [0, LOW + ROD, FIRST + i * GAP, 0], size: [1, 1, 1, 0], r: [r(), i, i % 2, r()] }));
  const HANG = `float th=swingOf(R.y,0.,s);q.xy=rot(-th)*q.xy;n.xy=rot(-th)*n.xy;`;
  const STEEL = `vec3 F=dot(N,V)<0.?-N:N;if(is(vPart,0.)){vec2 p=vU.xy-vec2(0.,${(-ROD + BLADE).toFixed(1)});float e=${BLADE.toFixed(1)}-length(p),an=atan(p.x,-p.y);vec3 c=mix(vec3(.34,.36,.40),uP[1]*.5,.35)*(.72+.35*noise(vec2(an*70.,e*.7)));c=mix(c,mix(uP[2],uP[5],.5)*.7,.55*smoothstep(.50,.75,noise(vU.xy*.55+vR.x*30.)));col=metal(c,F,V)*1.1;vec2 o=vU.xy-vec2(0.,${(-ROD + 4.6).toFixed(1)});
     float ho=curl((vec2(abs(o.x)-4.6,o.y-1.5))/2.3),arc=smoothstep(.16,.06,abs(e-2.1))+smoothstep(.12,.04,abs(e-2.7));col=mix(col,metal(uP[5],F,V)*.9,sat(ho+arc)*.9);col+=mix(uP[1],uP[4],.15)*smoothstep(1.3,.2,e)*(.55+.8*pow(.5+.5*sin(an*5.+uTime*1.4+vR.x*9.),6.));}
    else if(is(vPart,2.))col=uP[3]*(.5+.9*uPulse.y)*(.6+.8*pow(1.-abs(dot(F,V)),2.))+uP[1]*.6*pow(sat(dot(reflect(-V,F),normalize(vec3(-.4,.6,.6)))),18.);else col=metal(uP[5]*(.9+.2*sin(vU.y*3.)),F,V)*1.1;`;
  prop(w, { shape: pendulum(), loop: LOOP, double: true, items: blades, vertex: HANG, paint: STEEL + `col+=${HIT('.16')};` });
  // The air behind a blade glows for a moment.
  prop(w, { shape: sheet((u, v) => [u, v, 0], 18, 3), loop: LOOP, glow: true, order: 5, items: blades, vertex: `float th=swingOf(R.y,position.x*.34,s),rr=${(ROD - .3).toFixed(1)}-position.y*6.5;q=vec3(sin(th)*rr,-cos(th)*rr,-.3);`, paint: `col=mix(uP[1],uP[4],.5)*pow(1.-vU.x,2.)*(.20+.8*smoothstep(.25,.0,vU.y))*smoothstep(1.,.6,vU.y)*.34*(.5+.8*uLife)*(1.-uTension);` });
  // An imp rides on every second one, and waves its lantern.
  prop(w, { shape: imp('lantern'), loop: LOOP, double: true, items: blades.filter((b, k) => k % 2).map(b => ({ ...b, size: [2.3, 2.3, 2.3, 0] })), vertex: `
    float lg=swingOf(R.y,.0,s)-swingOf(R.y,.30,s);reach=vec2(2.0+.7*sin(uTime*3.+R.x*9.),2.6);stepping=vec2(-1.2+lg*2.2,-1.35+lg*1.6);wag=lg*-6.;look_=.5*sin(uBar*TAU*.5+R.x*9.);imp(part,position,q,n);q*=B.x;q+=vec3(.0,${(-ROD + 10.6).toFixed(1)}-1.3*B.x*.5,.9);` + HANG, paint: IMP + `col+=${HIT('.16')};` });

  const COIN = `
    vec3 F=dot(N,V)<0.?-N:N;col=gild(F,V,2.)*1.1;if(is(vPart,0.)&&abs(vU.z)>.2){vec2 p=vU.xy/.8;float k=vR.y,l=length(p),pic=k<.5?max(l-.62,-(length(p-vec2(.26,.10))-.52)):k<1.5?min(abs(l-.5)-.06,abs(p.x)-.13*sqrt(1.-p.y*p.y/.25)):k<2.5?min(length(p-vec2(0.,.3))-.2,max(abs(p.x)-.07-.1*sat(-p.y-.3),max(p.y-.2,-p.y-.6))):k<3.5?max(abs(p.x)-.15-.42*pow(sat(.5-p.y),2.),abs(p.y)-.5):k<4.5?max(l-.6,-min(length(p-vec2(0.,.55))-.42,1.)):k<5.5?abs(abs(p.x)+abs(p.y)-.5)-.09:k<6.5?max(abs(p.x)-abs(p.y)*.75-.05,abs(p.y)-.55):k<7.5?l-.62*(.6+.4*cos(atan(p.x,p.y)*5.)):l-.6*(.72+.28*cos(atan(p.x,p.y)*8.));col=mix(col,uP[7]*.8+uP[3]*.12,smoothstep(.03,-.03,pic));}col+=${HIT('.16')};`;
  // ---- Where the board meets the works ----
  const one = (at, size = [1, 1, 1], q = [0, 0, 0, 0]) => [{ at, size: [...size, 0], r: q }], when = m => (m.mid / SPEED).toFixed(3);
  // Second visit: a pendulum as tall as a tower swings across the road. The board slips past on the side it has just left.
  const great = moment(2, 1); if (great) {
    const G = 52, lens = turned([[0, -1.9], [3.2, -1.7], [5.6, -1.0], [6.8, -.25], [6.8, .25], [5.6, 1.0], [3.2, 1.7], [0, 1.9]], 40).rotateX(Math.PI / 2).translate(0, -G, 0), K = 1.36;
    prop(w, { shape: kit([[lens, 0], [hoop(7.0, .55, 0, -G, 0, 48, 8), 1], [hoop(4.6, .18, 0, -G, 1.35, 40, 5), 1], [turned([[.9, -G + 6.6], [1.9, -G + 7.2], [1.9, -G + 8.6], [.8, -G + 9.4], [.7, -G + 14], [1.5, -G + 14.6], [1.5, -G + 16.4], [.7, -G + 17], [.6, 0]], 12), 1], ...Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU; return [loft([[Math.cos(a) * 6.6, -G + Math.sin(a) * 6.6, 0], [Math.cos(a + .10) * 8.3, -G + Math.sin(a + .10) * 8.3, 0], [Math.cos(a + .30) * 9.4, -G + Math.sin(a + .30) * 9.4, 0]], t => .75 * (1 - t) ** .7 + .04, { sides: 6, steps: 7 }), 1]; })]), loop: 0, double: true, items: one([0, G * K + 10.9, great.mid, 0], [K, K, K]), vertex: `
      float T=uCam/uSpeed-${when(great)},a=.235*cos(T*TAU/${(BEAT * 4).toFixed(4)})*smoothstep(-5.5,-3.,T);if(T<-6.||T>3.||uVisit<.5||uVisit>1.5)s=-99.;q.xy=rot(a)*q.xy;n.xy=rot(a)*n.xy;`, paint: `
      vec3 F=dot(N,V)<0.?-N:N;if(is(vPart,0.)){vec2 p=(vU.xy-vec2(0.,${(-G).toFixed(1)}))/6.8;float l=length(p),an=atan(p.x,p.y);vec3 c=uP[5]*(.72+.35*noise(vec2(an*26.,l*9.)));
       // a face in the brass: brows, eyes that look down at the player, and a grin that opens on the beat
       float e=abs(p.x),eye=length((vec2(e-.27,p.y-.10))*vec2(1.,1.5+1.2*(1.-smoothstep(.0,.3,fract(uBar*2.)))))-.135,pu=length(vec2(e-.27-.03*sin(uTime),p.y-.07))-.055,brow=abs(p.y-.32-.45*(e-.20))-.040+step(.46,e)+step(e,.09),gr=abs(p.y+.30-.55*p.x*p.x)-.035-.06*uPulse.y*(1.-e*2.)+step(.40,e),nose=max(abs(p.x)-.045-.10*sat(.12-p.y),abs(p.y+.02)-.14);
       col=metal(c,normalize(F+vec3(p*.5,0.)),V)*1.15;col*=1.-.75*smoothstep(.02,.0,min(brow,gr));col*=1.-.35*smoothstep(.02,-.01,nose);col=mix(col,mix(uP[4],uP[3],.3)*1.4,smoothstep(.02,-.02,eye));col=mix(col,uP[7],smoothstep(.015,-.01,pu));float ray=smoothstep(.06,.02,abs(fract(an/TAU*24.)-.5)*l)*step(.70,l);col=mix(col,uP[7]*.8,ray*.6);}
      else col=metal(uP[5]*(.9+.2*sin(vU.y*2.)),F,V)*1.1;col+=${HIT('.14')};` });
  }
  // The balance wheel: it turns to and fro with its hairspring, and the board jumps through between two spokes.
  if (wheelAt) {
    const R1 = 25, spring = []; for (let i = 0; i <= 200; i++) { const t = i / 200, a = t * TAU * 5.5, q = 4 + t * 9.5; spring.push([Math.cos(a) * q, Math.sin(a) * q, 1.9]); }
    prop(w, { shape: kit([[hoop(R1, 1.5, 0, 0, 0, 84, 10), 0], [hoop(R1 - 2.2, .35, 0, 0, .9, 72, 6), 1], [turned([[0, -2.6], [2.9, -2.2], [3.1, 2.2], [2.0, 3.0], [0, 3.2]], 20).rotateX(Math.PI / 2), 1], ...[0, 1, 2].map(i => [loft([[0, 0, 0], [0, -8, 0], [0, -16, 0], [0, -R1, 0]], ramp([1.9, 1.1, .9, 1.7]), { sides: 8, steps: 12 }).rotateZ(i * TAU / 3), 0]), ...Array.from({ length: 18 }, (_, i) => [tube(.55, .55, 1.6, 0, R1 + 1.7, 0, 8).rotateZ(i / 18 * TAU), 1]), [loft(spring, () => [.16, .42], { sides: 4, steps: 260, side: [0, 0, 1] }), 2]]), loop: 0, double: true, items: one([0, 1.4, wheelAt.mid, 0]), vertex: `
      float T=uCam/uSpeed-${when(wheelAt)},a=1.25*(1.-cos(T*TAU/${(BEAT * 4).toFixed(4)}));if(T<-7.||T>2.||uVisit<.5||uVisit>1.5)s=-99.;if(is(part,2.)){float l=length(position.xy);a*=1.-smoothstep(4.,13.,l);q.xy*=1.+.10*sin(a*1.6)*smoothstep(4.,13.,l);q.xy+=uMusic.z*.25*sin(uTime*37.+l*3.);}q.xy=rot(a)*q.xy;n.xy=rot(a)*n.xy;`, paint: `
      vec3 F=dot(N,V)<0.?-N:N;float l=length(vU.xy),an=atan(vU.y,vU.x);col=is(vPart,2.)?metal(mix(uP[5],uP[1],.4),F,V)*1.3+uP[1]*.12:is(vPart,1.)?gild(F,V,2.):metal(mix(uP[6],uP[5],.55)*(.8+.3*noise(vec2(an*40.,l))),F,V)*1.1;col+=uP[4]*.20*pow(1.-sat(dot(F,V)),2.)+${HIT('.14')};` });
  }
  // An axe comes off its rod and hits the road.
  const axe = moment(4, 1); if (axe) prop(w, { shape: pendulum(), loop: 0, double: true, items: one([-8.3, ROD - 2.6, axe.mid, 1.45], [1, 1, 1], [.3, 0, 0, 0]), vertex: `float T=(uCam-${axe.from.toFixed(1)})/uSpeed;if(T<-.7||T>3.||uVisit<.5||uVisit>1.5)s=-99.;A.y+=T<0.?70.*pow(-T,1.3):0.;float a=.05*sin(max(T,0.)*38.)*exp(-max(T,0.)*2.6)+.09;q.xy=rot(a)*(q.xy+vec2(0.,${ROD}.))-vec2(0.,${ROD}.);`, paint: STEEL + `col+=${HIT('.16')};` });
  // Last visit: the big hand of the last dial falls across the road, and the board jumps over it.
  const fallen = moment(5, 2); if (fallen) prop(w, { shape: needle(), loop: 0, double: true, items: one([-27, 1.2, fallen.mid, 0], [70, 70, 70], [0, 0, 0, 0]), vertex: `float T=uStay-${(BEAT * 4).toFixed(3)},a=mix(.25,1.54,T<0.?smoothstep(-.85,.0,T)*smoothstep(-.85,.0,T):1.-.10*abs(sin(T*7.))*exp(-T*3.5));if(uVisit<1.5||T<-1.4)s=-99.;q.xy=rot(a)*q.xy;n.xy=rot(a)*n.xy;q.y+=.15*sin(uTime*30.)*exp(-max(T,0.)*3.);`, paint: `vec3 F=dot(N,V)<0.?-N:N;col=metal(mix(uP[6],uP[5],.75)*(.85+.25*noise(vU.xy*vec2(90.,14.))),F,V)*1.15+uP[4]*.25*smoothstep(.006,.0,abs(vU.x)-.012)*step(.3,abs(N.z))*step(vU.y,.55);col+=${HIT('.14')};` });
  // Coins as big as cars hit the road and spin until they fall over.
  const slams = [6, 7].map(i => moment(i, 2)).filter(Boolean); if (slams.length) prop(w, { shape: coin(), loop: 0, double: true, items: slams.map((m, i) => ({ at: [i ? -11.5 : 11.5, 0, m.mid, 0], size: [5.6, 5.6, 5.6, 0], r: [m.from, i + 2, 0, 0] })), vertex: `float T=(uCam-R.x)/uSpeed,t2=max(T,0.),fall=1.-exp(-t2*.55);s=uVisit<1.5||T<-.8?-99.:s;float lean=1.35*fall*fall,tw=t2*(7.+5.*fall);q.yz=rot(lean)*q.yz;n.yz=rot(lean)*n.yz;q.xz=rot(tw)*q.xz;n.xz=rot(tw)*n.xz;A.y+=mix(5.4,1.4,sin(lean)*sin(lean))+(T<0.?80.*T*T:5.*abs(sin(t2*5.))*exp(-t2*2.4));`, paint: COIN });
  // And then the board flies through a spring as long as a street, which breathes with the kick drum.
  const coil = moment(8, 2); if (coil) { const from = coil.from + (coil.to - coil.from) * .20, long = (coil.to - coil.from) * .60, turns = Math.round(long / 11); prop(w, { shape: sheet((u, v) => [u, v, 0], 7, turns * 22), loop: 0, double: true, fog: [180, 300], items: one([0, 3.4, from, 0], [1, 1, 1], [long, turns, 0, 0]), vertex: `
    float t=position.y,ss=A.z-uCam+t*R.x+2.6*sin(t*R.y*.8-uBar*TAU*2.),ph=t*R.y*TAU+uBar*1.6,thick=.72*smoothstep(.0,.01,t)*smoothstep(1.,.99,t)+.05,RR=14.2+.9*sin(t*R.y*1.3+uBar*TAU)+1.1*uPulse.x,a3=position.x*TAU;vec3 out_=vec3(cos(ph),sin(ph),0.),al=normalize(vec3(-sin(ph)*RR*R.y*TAU/R.x,cos(ph)*RR*R.y*TAU/R.x,-1.)),si=cross(al,out_),m=out_*(RR+cos(a3)*thick)+si*sin(a3)*thick;n=normalize(out_*cos(a3)+si*sin(a3));q=vec3(m.xy+boardAt(ss),0.);s=uVisit<1.5?-99.:ss-m.z;`, paint: `
    vec3 F=dot(N,V)<0.?-N:N;col=metal(mix(uP[5],uP[6],.25),F,V)*1.25+uP[4]*uP[5]*.5+mix(uP[4],uP[3],.5)*.9*pow(sat(sin(vU.y*vR.y*TAU*.5-uBar*TAU*2.)),12.)*(.3+.7*uLife);col+=${HIT('.14')};` }); }

  // Gas lamps along the road, and balconies where imps come out of their houses and ring the hour.
  const posts = []; for (let i = 0; i < 12; i++) for (const s of both) posts.push({ at: [s * 7.7, 0, i * 25 + 12.5, s > 0 ? 0 : Math.PI], size: [1, 1, 1, 0], r: [r(), s, i, 0] });
  const GAS = `(.86+.14*noise(vec2(uTime*5.+vR.x*90.,vR.x*9.)))`; prop(w, { shape: lamp(), items: posts, vertex: `q.x+=.05*sin(uTime*2.+R.x*30.)*max(0.,q.y);`, paint: `col=is(vPart,1.)?mix(uP[4],vec3(.9,.88,.66),.3)*(.95+.35*uPulse.y*uLife)*${GAS}*(.65+.35*abs(dot(N,V))):metal(uP[5]*.8,N,V)+uP[4]*.35*smoothstep(.2,1.1,vU.y)*sat(.5+N.y);col*=mix(.55,1.,passing(vS));` });
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), glow: true, order: 6, items: posts.map(p => ({ ...p, at: [p.at[0] - .08 * p.r[1], 1.34, p.at[2], 0], size: [6, 6, 1, 0] })), paint: `float l=length(vU.xy)*2.;col=uP[4]*exp(-l*5.)*smoothstep(1.,.4,l)*.55*${GAS}*mix(.25,1.,passing(vS));` });
  const stands = []; for (let i = 0; i < 8; i++) { const s = i % 2 ? 1 : -1; stands.push({ at: [s * 11.2, .2, i * 37.5 + 20, -s * .62], size: [1.05 * 1, 1.05, 1.05, 0], r: [r(), s, i, r()] }); }
  // Two bars make one round: the door opens, the imp runs out, hits the bell three times, and is gone again.
  const ROUND = `float ph=fract(uBar*.5+R.z*.375),out_=smoothstep(.06,.18,ph)*smoothstep(.96,.84,ph),bt=uBar*4.+R.z*3.,hb=fract(bt),ring=step(.24,ph)*step(ph,.80),up=ring*(hb<.72?smoothstep(.05,.72,hb):1.-smoothstep(.72,1.,hb)),after=ring*exp(-hb*4.);`;
  prop(w, { shape: balcony(), items: stands, double: true, vertex: ROUND + `q.y+=.10*sin(uBar*TAU+R.x*20.);if(is(part,5.)){vec3 o=vec3(-.65,0.,-.72)*B.x,m=q-o;float a=-1.9*smoothstep(.0,.08,ph)*smoothstep(1.,.92,ph);m.xz=rot(a)*m.xz;n.xz=rot(a)*n.xz;q=o+m;}if(is(part,4.)){vec3 o=vec3(1.,3.85,.8)*B.x,m=q-o;float a=after*.8*sin(hb*16.)+.03*sin(uTime*2.);m.xy=rot(a)*m.xy;n.xy=rot(a)*n.xy;q=o+m;}`, paint: `
    vec3 F=dot(N,V)<0.?-N:N;if(is(vPart,0.))col=metal(mix(uP[6],uP[5],.18)*(.8+.3*noise(vU.xz*2.)),F,V);if(is(vPart,1.))col=gild(F,V,1.);if(is(vPart,2.)){float pl=smoothstep(.04,.01,abs(fract(vU.x*2.4)-.5)*.4);col=lit(mix(vec3(.16,.10,.07),uP[6],.4)*(.7+.5*noise(vec2(vU.x*9.,vU.y*1.4)))*(1.-.5*pl),F,2.);vec2 dp=vec2(abs(vU.x),vU.y-1.25);if(F.z>.5&&dp.x<.66&&abs(dp.y)<1.28)col=mix(uP[4],vec3(1.,.7,.35),.4)*.55*(1.-.5*dp.x);}if(is(vPart,3.))col=lit(mix(uP[3],uP[6],.45)*(.5+.35*step(.5,fract(vU.y*2.6+.5*step(.5,fract(vU.z*1.4))))),F,2.)*1.1;if(is(vPart,4.))col=gild(F,V,1.)*1.1;
    if(is(vPart,5.))col=lit(mix(uP[3],uP[6],.3)*.7*(.8+.3*noise(vec2(vU.x*12.,vU.y*2.))),F,1.);if(is(vPart,6.)){vec2 p=vec2(vU.x,vU.y-3.05)/.36;col=mix(uP[4],vec3(.9,.85,.6),.3)*.9*(1.-.9*smoothstep(.12,.05,min(abs(p.x)+step(p.y,-.1),abs(p.y)+step(p.x,-.1))));}col+=${HIT('.18')};col*=mix(.6,1.,smoothstep(-4.,26.,vS));` });
  prop(w, { shape: imp('hammer'), items: stands, double: true, vertex: ROUND + `reach=vec2(.3+2.5*up,.5*sin(bt*1.57));float run=(1.-step(.18,ph)*step(ph,.84))*sin(uTime*18.);stepping=vec2(run,-run)*.8;wag=sin(uTime*4.+R.x*9.);look_=.4*sin(uBar*TAU*.5+R.x*20.);imp(part,position,q,n);float fa=.25;q.xz=rot(fa)*q.xz;n.xz=rot(fa)*n.xz;q.y+=abs(run)*.08+after*.10;q=q*B.x*1.15+vec3(mix(.0,.55,out_),.02,mix(-1.9,-.15,out_))*B.x;q.y+=.10*sin(uBar*TAU+R.x*20.);`, paint: IMP + `col+=${HIT('.18')};col*=mix(.6,1.,smoothstep(-4.,26.,vS));` });
  // A ring of sound for every stroke.
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), glow: true, order: 6, items: stands.map(t => ({ ...t, size: [9, 9, 1, 0] })), vertex: ROUND + `vec3 c0=vec3(1.05,3.4,.9);c0.xz=rot(yaw)*c0.xz;A.xy+=c0.xy;s-=c0.z;yaw=0.;q*=ring;`, paint: `float hb=fract(uBar*4.+vR.z*3.),l=length(vU.xy)*2.;col=uP[4]*smoothstep(.10,.0,abs(l-.15-hb*.85))*(1.-hb)*(1.-hb)*.8*mix(.3,1.,passing(vS));` });

  // ---- The last dial. It waits at the far end, and the player flies into its eye on the drop. ----
  const ends = [0, 1, 2].map(i => (stays[i] || stays[stays.length - 1]).to + 14), at = `s=(uVisit<.5?R.x:uVisit<1.5?R.y:R.z)-uCam;s=s<-40.?-99.:min(s,${FAR}.);`, here = (size = [1, 1, 1], more = 0, y = EYE) => ({ at: [0, y, 0, 0], size: [...size, 0], r: [...ends, more] });
  const WILD = `smoothstep(.62,.95,uLife)*(1.-uTension)`;
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), loop: 0, glow: true, order: 1, fog: [700, 900], items: [here([250, 190, 1])], vertex: at + 's+=10.;', paint: `vec2 p=vU.xy*vec2(250.,190.);float l=length(p),an=atan(p.y,p.x),f=max(0.,l-50.),ray=.6+.4*noise(vec2(an*6.+uTime*.06,uTime*.2));col=mix(uP[4],uP[2],.35)*(exp(-f*.075)*.42+exp(-f*.024)*.20*ray)*(.75+.25*uPulse.z+.3*uLife+.9*uTension)*smoothstep(1.,.6,max(abs(vU.x),abs(vU.y))*2.);` });
  prop(w, { shape: lastDial(), loop: 0, double: true, fog: [600, 900], items: [here()], vertex: at + `float wild=${WILD};if(part<5.5){float k=part,dir=mod(k,2.)<.5?1.:-1.,an=wild*(uTime*(.25+.13*k)*dir+.3*tick(1.)*dir);q.xy=rot(an)*q.xy;q.z+=wild*((k-1.)*6.5+2.5*sin(uBar*TAU*.5+k));q.xy*=1.+.015*uPulse.x;}`, paint: `
    vec3 F=dot(N,V)<0.?-N:N;vec2 p=vU.xy/52.;float l=length(p)*52.;if(vPart<5.5){float gas=.92+.08*noise(vec2(uTime*2.,3.));vec3 g=glassy(.35+.5*l/52.)*(.48+.24*noise(p*5.))*gas;if(mod(vPart,2.)>.5)g*=.88;float an=atan(p.x,p.y)/TAU,k=an*12.,i=floor(k+.5),f=(k-i)/12.*TAU*l,big=step(abs(mod(i,3.)),.5);
      float y=l-43.5,d2=abs(f)/2.1+abs(y)/5.4-1.,mo=max(length(vec2(f,y))-4.6,-(length(vec2(f,y-2.4))-3.7))*.35,ink=smoothstep(.06,-.06,mix(d2,mo,big)),gone=step(1.5,uVisit)*step(.5,mod(i+12.,12.))*step(mod(i+12.,12.),9.5)*step(10.+mod(i+12.,12.)*.28,uStay);ink*=1.-gone*.72;float f5=(fract(an*60.+.5)-.5)/60.*TAU*l;ink=max(ink,smoothstep(.85,.55,length(vec2(f5,l-50.3))));ink=max(ink,smoothstep(.34,.20,min(abs(l-36.2),min(abs(l-33.4),abs(l-48.9)))));float pet=abs(fract(an*36.)-.5)*2.;ink=max(ink,smoothstep(.10,.02,abs((l-34.8)/1.2-(pet*2.-1.)))*.8);col=g*(1.-.94*ink)*(1.+.25*uPulse.z)*(1.+1.0*uTension);
      // on the second visit the glass is broken at twelve, and a nail has drawn a glowing line across it
      if(uVisit>.5&&uVisit<1.5){vec2 h=vQ.xy-vec2(0.,45.);float r1=length(h),a3=atan(h.y,h.x),jag=5.6+2.6*noise(vec2(a3*2.3,1.))+1.6*noise(vec2(a3*7.,4.)),grow=smoothstep(.0,.25,uStay),cr=smoothstep(.10,.03,abs(fract(a3*1.75+.35*noise(vec2(r1*.4,a3*3.)))-.5)*r1*.35)*step(jag,r1)*smoothstep(26.*grow,18.*grow,r1);col=mix(col,uP[7]*.6,cr*.8);if(r1<jag*grow)col=uP[7]*.4;else col+=uP[3]*.5*smoothstep(1.6,.0,r1-jag*grow)*grow;}}
    else if(vPart<6.5)col=metal(uP[5]*(.85+.25*step(.5,fract(atan(vU.y,vU.x)*11.46))),F,V)*1.1+uP[4]*.14;else if(vPart<7.5)col=lit(mix(uP[6],uP[5],.4)*.6,F,3.)+uP[4]*.20*sat(-F.y)+uP[1]*.3*pow(sat(dot(reflect(-V,F),normalize(vec3(-.5,.6,.6)))),9.);
    else if(uVisit>1.5){vec2 q=vU.xy/31.;float rr=length(q),turnn=-uTime*.9,sh=.30*cog(q-vec2(.34,-.30),.62,18.,turnn);sh=max(sh,.24*cog(q-vec2(-.46,.34),.48,14.,-turnn*1.28));col=glassy(rr*.5)*(.55+.45*exp(-rr*rr*1.3))*(.9+.12*noise(q*4.))*(1.-sh)*(1.+.25*uPulse.y+.9*uTension);}
    else{vec2 q=vU.xy/30.4;float b=floor(uBar+.02),since=uBar-b,ke=smoothstep(.0,.10,since);vec2 l0=vec2(hash(b*1.7-1.7)*2.-1.,hash(b*3.1-3.1)-.5),l1=vec2(hash(b*1.7)*2.-1.,hash(b*3.1)-.5),look=mix(l0,l1,ke)*(1.-uTension)+vec2(0.,-.5*uTension);float bl=step(.55,hash(b*5.3))*smoothstep(.0,.05,since-.48)*smoothstep(.16,.09,since-.48),open=(uVisit<.5?smoothstep(4.4,6.6,uStay):1.)*(1.-.96*bl)*(.74+.26*uLife+.06*uPulse.y);open=mix(open,1.12,uTension);
      vec4 e=eyeball(q*1.06,look,open,sat(.16+.42*uMusic.x+.30*${WILD}+.5*uTension));float k=sat(1.-q.x*q.x*1.12),top=.57*pow(k,.75)*open,low=-.40*pow(k,.95)*open,d3=q.y>0.?q.y-top:low-q.y,fold=abs(fract(d3*5.5)-.5);vec3 lid=metal(mix(uP[6],uP[5],.22)*(.75+.5*smoothstep(.5,.0,fold)),normalize(vec3(q.x*.5,q.y*.9+(fold-.25)*.9,.8)),V)*1.1;lid=mix(lid,gild(normalize(vec3(0.,.5,.8)),V,2.),smoothstep(.030,.012,abs(d3-.035)));float an2=atan(q.x,q.y)/TAU*24.,ra=length(q);lid=mix(lid,uP[5]*.5*(uP[0]+uP[1]*.6),smoothstep(.10,.04,abs(fract(an2)-.5)*ra)*step(.30,d3)*step(ra,.97));
      col=mix(lid,e.rgb*(1.05+.20*uPulse.x+.9*uTension),e.a);float kh=min(length(q-vec2(0.,.05))-.055,max(abs(q.x)-.020-.05*sat(-q.y+.02),max(q.y-.03,-q.y-.17))),shut=uVisit<.5?smoothstep(4.2,3.4,uStay):0.;col=mix(col,vec3(.0),smoothstep(.006,-.004,kh)*shut);col=mix(col,gild(vec3(0.,.3,.95),V,1.),smoothstep(.012,.004,abs(kh-.022))*shut);}
    ` });
  // The hands of the last dial. On the last visit they spin backwards, break off, and fly past the player.
  prop(w, { shape: needle(), loop: 0, double: true, fog: [600, 900], items: [0, 1].map(i => here([i ? 33 : 47, i ? 33 : 47, 60], i)), vertex: at + `float k=R.w,T=uStay-2.3-k*1.25,wild=${WILD},an=k<.5?tick(1.)*.5236:tick(.25)*.5236+2.;if(uVisit>1.5){an=(k<.5?-1.:-.55)*(uStay*6.+uStay*uStay*1.6)+k;if(T>0.){an=(k<.5?-1.:1.)*(2.+T*(5.-k));}}an+=wild*uTime*(k<.5?1.7:-1.1)*step(uVisit,1.5);q.xy=rot(an)*q.xy;n.xy=rot(an)*n.xy;q.z+=3.+k*2.+wild*26.;if(uVisit>1.5&&T>0.){q.yz=rot(T*2.1)*q.yz;n.yz=rot(T*2.1)*n.yz;s-=T*T*34.+T*26.;A.x+=(k<.5?1.:-1.)*T*17.;A.y+=14.*T-7.*T*T;if(s<-25.)s=-99.;}if(uVisit>.5&&uVisit<1.5)q.z-=1.5;`, paint: `vec3 F=dot(N,V)<0.?-N:N;col=metal(mix(uP[6],uP[5],.35)*.8,F,V)+uP[4]*.10*pow(1.-abs(F.z),2.);col=mix(col,uP[7]*.5,.55*step(.9,abs(N.z)));` });

  // First visit. A key as long as a street turns once, and the clock begins to live.
  prop(w, { shape: key(), loop: 0, double: true, fog: [600, 900], items: [here()], vertex: at + `float T=uStay,an=3.14159*2.*smoothstep(.35,2.5,T)*(1.-.0)+.05*sin(uTime*40.)*step(.35,T)*step(T,2.5),off=smoothstep(2.9,4.6,T);s=uVisit>.5||T>4.8?-99.:s;q.xy=rot(an)*q.xy;n.xy=rot(an)*n.xy;q.z+=off*off*120.;q.y+=off*off*46.;`, paint: `vec3 F=dot(N,V)<0.?-N:N;col=is(vPart,2.)?uP[3]*(.7+.8*pow(1.-abs(dot(F,V)),2.))+uP[1]*.5*pow(sat(dot(reflect(-V,F),normalize(vec3(-.4,.6,.6)))),16.):metal(uP[5]*(is(vPart,1.)?1.15:.8)*(.85+.2*noise(vec2(atan(vU.y,vU.x)*6.,vU.z*.6))),F,V)*1.15;` });
  // Then his tail comes out of the dark and winds around the road, as if the road were an axle. The player flies through its coils.
  const TAIL = `float T=uStay-7.3,tip=mix(${FAR}.,-22.,smoothstep(.0,1.3,T)),back=smoothstep(6.6,8.6,T);tip=mix(tip,${FAR}.,back);float t=position.y,len=230.,ss=tip+t*len,ph=(ss+uCam)*.1495+uTime*.7,thick=(.16+2.5*pow(t,.55))*smoothstep(.0,.03,t+.012),RR=13.6+thick+1.1*sin(uTime*1.3+t*16.)+uPulse.x*.5;vec2 cc=vec2(cos(ph),sin(ph));vec3 out_=vec3(cc,0.),al=normalize(vec3(-cc.y*RR*.1495,cc.x*RR*.1495,-1.)),si=cross(al,out_);float a3=position.x*TAU;`;
  prop(w, { shape: sheet((u, v) => [u, v, 0], 12, 300), loop: 0, double: true, fog: [300, 520], items: [{ at: [0, 1.5, 0, 0], size: [1, 1, 1, 0], r: [r(), 0, 0, 0] }], vertex: TAIL + `vec3 m=out_*(RR+cos(a3)*thick)+si*sin(a3)*thick;n=normalize(out_*cos(a3)+si*sin(a3));q=vec3(m.xy+boardAt(ss),0.);s=uVisit>.5||T<0.||T>8.6?-99.:ss-m.z;if(ss>${FAR}.||ss<-28.)s=-99.;`, paint: `
    vec3 F=dot(N,V)<0.?-N:N;float y=vU.y*230.,a3=vU.x;vec2 g=vec2(a3*10.,y*.9);g.x+=.5*mod(floor(g.y),2.);vec2 f=fract(g)-.5;float sc=smoothstep(.55,.15,length(f*vec2(1.,.8)+vec2(0.,.2))),belly=smoothstep(.30,.36,abs(a3-.5)),ridge=smoothstep(.04,.0,abs(a3-.0))+smoothstep(.04,.0,abs(a3-1.));vec3 c=mix(uP[3]*.55,mix(uP[3],uP[5],.5)*.8,belly)*(.45+.75*sc);col=lit(c,F,3.)*1.25+uP[1]*.55*pow(sat(dot(reflect(-V,F),normalize(vec3(-.5,.6,.6)))),9.)*sc+uP[4]*.28*pow(1.-sat(dot(F,V)),2.5);col+=${HIT('.16')};` });
  prop(w, { shape: spade(3.4), loop: 0, double: true, fog: [300, 520], items: [{ at: [0, 1.5, 0, 0], size: [1, 1, 1, 0], r: [r(), 0, 0, 0] }], vertex: TAIL.replace('position.y', '.0') + `float fl=.5*sin(uTime*7.)*smoothstep(.0,6.,position.y);vec3 m=cross(out_,al)*position.x+al*(position.y+1.)*1.+out_*(13.9+fl*3.+position.z*2.);q=vec3(m.xy+boardAt(tip),0.);n=out_;s=uVisit>.5||T<0.||T>8.6?-99.:tip+m.z*1.;`, paint: `vec3 F=dot(N,V)<0.?-N:N;col=lit(mix(uP[3],uP[5],.15)*.8*(.7+.4*smoothstep(.0,.25,abs(vU.x))),F,3.)*1.2+uP[4]*.25*pow(1.-sat(dot(F,V)),2.);` });

  // Second visit. His hand breaks through the glass at twelve. It drums its fingers, scratches a line, and then wags like a pendulum.
  const PAW = 14.5, hand = [...claw(1, 20, 2), [loft([[0, 1.9, -1.2], [0, 1.0, -.15], [0, .25, .0], [0, -.05, 0]], ramp([.34, .30, .22, .17]), { sides: 16, steps: 12 }), 21], [sheet((u, v) => { const a = u * TAU, q = .24 + .34 * v ** .8; return [Math.cos(a) * q, .36 - .30 * v - .07 * Math.sin(a * 13) * v, Math.sin(a) * q * .9]; }, 78, 4), 22.6], [hoop(.30, .055, 0, 0, 0, 24, 6).rotateX(Math.PI / 2).translate(0, .42, -.02), 22.3]];
  prop(w, { shape: kit(hand), loop: 0, double: true, fog: [600, 900], items: [here([PAW, PAW, PAW], 0, EYE + 47)], vertex: at + `
    float T=uStay,k=part-20.,i=floor(k-3.5),sc=smoothstep(7.5,7.9,T),run=smoothstep(7.9,10.4,T),wagg=smoothstep(10.6,11.4,T),hitt=smoothstep(.0,.35,T);s=uVisit<.5||uVisit>1.5?-99.:s;vec3 p=position;float e=uBar*8.,i2=mod(floor(e)+i,4.),tap=(1.-sc)*(i>.5?1.:0.)*(1.-smoothstep(.0,.35,abs(i2-1.)+fract(e)*.5))*.9,fold=i>1.5||i<.5?1.05:.02;float cu=mix(.30-tap*.5,fold,sc)*(1.-uTension)+uTension*.75;
    if(k>3.5&&k<8.8)bendIn(p,n,i<.5?.30:.74,(i<.5?.5:1.)*max(.01,cu));float an=mix(mix(.0,-.95,sc),.95,run)*(1.-wagg)+wagg*.55*cos(3.14159*uBar*4.)*(1.-uTension);float lift=mix(-1.5,.20,hitt)+.06*sin(uTime*2.);p=swing(p,an,mix(1.5,.22,smoothstep(.05,.6,T))+.3*uTension);n=swing(n,an,.22);q=p*B.x;q.z+=6.+lift*6.;q.y+=uPulse.x*.6;`, paint: `
    vec3 F=dot(N,V)<0.?-N:N;float k=vPart-20.,fres=pow(1.-sat(dot(F,V)),2.5);vec3 br=vec3(.17,.075,.045)*(.75+.5*noise3(vU*5.));float kn=smoothstep(.10,.02,abs(fract(vU.y*2.1)-.5)*.5);if(k>3.5&&fract(k)>.2)col=lit(uP[3]*.35,F,3.)+uP[1]*.6*pow(sat(dot(reflect(-V,F),normalize(vec3(-.4,.6,.6)))),12.);else if(is(k,1.))col=lit(uP[7]*2.+uP[3]*.1,F,2.)+uP[3]*.2*fres;else if(k>2.5&&k<3.)col=lit(vec3(.66,.63,.60)*(.75+.25*sin(atan(vU.x,vU.z)*26.)),F,3.);else if(k>2.2&&k<2.5)col=gild(F,V,3.);else col=metal(br*(1.-.3*kn),F,V)*.9+lit(br,F,3.)*.6+uP[3]*.55*fres+uP[4]*.10*sat(-F.y);` });
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), loop: 0, glow: true, order: 4, fog: [600, 900], items: [here([90, 56, 1], 0, EYE + 27)], vertex: at + `s=uVisit<.5||uVisit>1.5||uStay<7.7?-99.:s-7.;`, paint: `vec2 p=vU.xy*vec2(90.,56.)-vec2(0.,20.);float l=length(p),an=atan(p.x,-p.y),run=mix(-.95,.95,smoothstep(7.9,10.4,uStay))+.10,on=step(-1.10,an)*smoothstep(run+.02,run-.02,an),age=sat((run-an)*.9),d2=abs(l-31.5-.5*noise(vec2(an*40.,2.)));col=mix(vec3(1.,.85,.5),uP[3],age*.8)*on*(smoothstep(.55,.1,d2)*1.3+exp(-d2*.9)*.35)*(1.-.45*smoothstep(11.,17.,uStay));float sp=smoothstep(.0,.1,uStay-7.9)*smoothstep(.1,.0,uStay-10.4);vec2 h=p-vec2(sin(run),-cos(run))*31.5;col+=vec3(1.,.75,.4)*exp(-length(h)*.5)*sp*(1.+.5*sin(uTime*40.));` });
  const glass = []; for (let i = 0; i < 90; i++) { const a = r() * TAU, v = r(); glass.push({ at: [Math.cos(a), Math.sin(a), 0, 0], size: [1.2 + r() * 2.6, 1.4 + r() * 3.2, 1, v], r: [...ends, r()] }); }
  prop(w, { shape: sheet((u, v) => [(u - .5) * (1 - v), v - .4, 0], 1, 1), loop: 0, double: true, fog: [600, 900], items: glass, vertex: at + `float T=uStay-.12,v=B.w;s=uVisit<.5||uVisit>1.5||T<0.||T>4.5?-99.:s-4.-T*(26.+60.*v*v)-T*T*12.*v;q.xy=rot(R.w*6.+T*3.)*q.xy;q.yz=rot(T*(2.+5.*R.w))*q.yz;n.yz=rot(T*(2.+5.*R.w))*n.yz;vec2 dir=A.xy;A.x=dir.x*(3.+T*(9.+16.*R.w));if(s<90.&&abs(A.x)<9.)A.x=sign(dir.x)*9.;A.y=${(EYE + 45).toFixed(1)}+dir.y*(3.+T*8.)-6.*T*T;if(s<-25.)s=-99.;`, paint: `vec3 F=dot(N,V)<0.?-N:N;col=uP[4]*(.35+.4*abs(F.z))+vec3(1.,.9,.8)*pow(abs(dot(F,normalize(vec3(.3,.5,.8)))),14.)*.9;` });

  // Last visit. All of him stands behind the dial and turns the clock back. Here he is only a shadow on the glass, with two lit eyes.
  prop(w, { shape: devil({ wand: false }), loop: 0, double: true, fog: [600, 900], items: [here([4.9, 4.9, 4.9], 0, EYE - 39)], vertex: at + `s=uVisit<1.5?-99.:s;float an=-uTime*1.5;vec3 c0=vec3(0.,9.0,0.);float rr=3.0+.3*sin(uTime);reachFor(1.,c0+vec3(cos(an)*rr+.3,sin(an)*rr,0.));reachFor(-1.,c0-vec3(cos(an)*rr+.3,sin(an)*rr,0.));armR.z=armR.y;armL.z=armL.y;curlR=curlL=.5;nod=.10*sin(uBar*TAU*2.)+.25*uTension;tilt=.10*sin(uTime*1.5);brow=.5;jaw=.3*uMusic.y;sway=.12*sin(uTime*1.5);lag=-.12*cos(uTime*1.5);devil(part,position,q,n);q*=B.x;q.z=-1.0+q.z*.02;n=vec3(0.,0.,1.);`, paint: `col=uP[7]*.55;if(is(vPart,5.)){vec2 e2=vec2(abs(vU.x)-.44,vU.y-9.90);e2=vec2(e2.x*.94-e2.y*.34,e2.x*.34+e2.y*.94)/vec2(.33,.20);col=mix(col,mix(uP[3],uP[4],.25)*1.5,smoothstep(.05,-.05,length(e2)-.95))*(1.-.95*smoothstep(.16,.10,abs(e2.x)));}if(is(vPart,7.)){float l=length(vU.xy-vec2(0.,6.25))/.45;col=mix(uP[3],uP[4],.4)*(.5+.8*uPulse.y)*smoothstep(1.,.6,l);}` });
  // And nine marks fall from the dial like coins.
  prop(w, { shape: coin(), loop: 0, double: true, items: Array.from({ length: 9 }, (_, i) => ({ at: [0, 0, 0, 0], size: [3.3, 3.3, 3.3, 0], r: [ends[2], i, r(), r()] })), vertex: `
    float i=R.y,T=uStay-10.-i*.28,a=(i+1.)/12.*TAU,sd=mod(i,2.)<.5?-1.:1.;s=min(R.x-uCam,${FAR}.);vec2 from=vec2(sin(a),cos(a))*43.5;s=uVisit<1.5||T<0.?-99.:mix(s,-30.,smoothstep(.0,3.6,T));float k=smoothstep(.0,1.7,T),h=abs(cos(min(T*2.6,14.)))*exp(-T*.7);A.x=mix(from.x,sd*(10.5+2.5*R.z),k);A.y=${EYE}+mix(from.y,-${EYE}+3.4+15.*h,k);float sp=T*(5.+R.w*3.);q.xz=rot(sp)*q.xz;n.xz=rot(sp)*n.xz;q.xy=rot(R.z*6.+T*1.5)*q.xy;n.xy=rot(R.z*6.+T*1.5)*n.xy;`, paint: COIN });

  // Bats, and dust in the gaslight.
  const swarm = []; for (let i = 0; i < 26; i++) swarm.push({ at: [(r() - .5) * 64, 9 + r() * 20, r() * 300, 0], size: [1.7, 1.7, 1.7, 0], r: [r(), r() < .6 ? -22 - r() * 20 : 14 + r() * 18, r(), r()] });
  prop(w, { shape: bat(), items: swarm, double: true, vertex: `s=mod(A.z-uCam+uTime*R.y,uLoop)-26.;q*=step(R.w,.35+.65*smoothstep(.35,.8,uLife));if(abs(A.x)<9.)A.y=max(A.y,13.5);` + FLUTTER + `yaw=R.y<0.?0.:3.14159;`, paint: BAT });
  const dust = []; for (let i = 0; i < 300; i++) dust.push({ at: [(r() - .5) * 60, -8 + r() * 30, r() * 150, 0], size: [.05 + r() * .09, 0, 0, 0], r: [r(), r(), r(), r()] });
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), items: dust, loop: 150, glow: true, order: 7, fog: [60, 130], vertex: `q=vec3(position.xy*B.x*2.,0.);A.x+=sin(uTime*.4+R.x*40.)*1.6+(abs(A.x)<6.&&A.y<10.&&A.y>-1.?sign(A.x+.01)*7.:0.);A.y+=sin(uTime*.3+R.y*40.)*1.4;`, paint: `col=mix(uP[4],uP[1],vR.z)*smoothstep(1.,.0,length(vU.xy)*2.)*(.35+.8*uLife)*(.55+.45*sin(uTime*(1.+2.*vR.y)+vR.w*60.));` });
  // Moonlight falls through a crack far above, in long soft rays.
  sky(w, `float h=d.y/max(.05,length(d.xz)),an=atan(d.x,-d.z);float n=fbm(vec2(an*3.+uTime*.01,h*7.-uTime*.02));col=mix(col,uP[2]*.8+uP[4]*.05,.55*smoothstep(.45,.75,n)*exp(-abs(h-.03)*7.));float ry=(an+.55)*.92+(h-.45)*.75,ray=smoothstep(.20,.0,abs(ry))*(.55+.45*noise(vec2(ry*46.,uTime*.12)));col+=uP[1]*.16*ray*smoothstep(-.1,.16,h)*(1.+.2*uPulse.z);` );
  return w;
}
