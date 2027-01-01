// A crystal cave over a mirror lake. It is pitch dark until the player's notes light it up. Crystals bigger than houses lean
// over the road, a mine cart full of treasure races along, and at the far end beats the heart of the mountain.
import * as THREE from 'three';
import { world, prop, strip, sky, rand, beatPlaces, SPEED } from '../shaders.js';
import { kit, box, tube, ball, hoop, taper, spin, sheet, stalk, pearl, bead, turned } from '../kit.js';
import { moves, clear, slams } from '../rides.js';

const PALETTES = [
  // black, dim light, haze, crystal A, crystal B, glowing life, rock, water
  ['#02040c', '#16336e', '#0a1a40', '#2fd8ff', '#a04dff', '#7dffc0', '#26324e', '#0a3a5c'],
  ['#0b0206', '#6e1638', '#3a0a1e', '#ff8a2e', '#ff3d86', '#ffe05a', '#4a2630', '#5c1430'],
];
const TAU = Math.PI * 2, LAKE = -1.3;

const LIGHT = /* glsl */`
// Little light of its own: a glow from the lake, one color of crystal from each side, and whatever the player lights up.
vec3 dim(vec3 c,vec3 N){return c*(uP[1]*(.16+.22*sat(.5-.5*N.y))+(uP[3]*sat(-N.x)+uP[4]*sat(N.x))*(.10+.45*uLife)+uP[5]*.05*sat(-N.y));}
vec3 facet(vec3 p,vec3 V){vec3 N=normalize(cross(dFdx(p),dFdy(p)));return dot(N,V)<0.?-N:N;}
// Crystal: dark inside, bright where it is thin, with flaws and a flash of sparkle on every face.
vec3 gem(vec3 tint,vec3 N,vec3 V,vec3 at,float charge){float rim=pow(1.-sat(dot(N,V)),2.2),flaw=noise3(at*vec3(.55,.28,.55)+3.)*.6+noise3(at*2.1)*.4,vein=smoothstep(.05,.0,abs(flaw-.5)),spark=pow(sat(dot(reflect(-V,N),normalize(vec3(.35,.75,.45)))),26.);
 return tint*(.05+.16*flaw+.55*rim+.5*vein*charge)*(.35+1.5*charge)+mix(tint,vec3(1.),.45)*spark*(.25+.9*charge)+uP[1]*.10*(.5+.5*N.y);}
`;

// A six-sided crystal standing at (x, 0, z), leaning by `lean` towards `turn`.
const prism = (x, z, tall, wide, lean, turn, part) => [turned([[wide * .92, -1.5], [wide, tall * .74], [wide * .55, tall * .91], [0, tall]], 6).rotateY(turn * 3.1).rotateZ(-lean).rotateY(-turn).translate(x, 0, z), part];
function cluster(r) { const parts = []; for (let i = 0; i < 9; i++) { const a = i * 2.4 + r() * .5, R = i ? .8 + .34 * i : 0; parts.push(prism(Math.cos(a) * R, Math.sin(a) * R, (i ? .30 + r() * .5 : 1) * 10 * (1 - i * .03), (i ? .42 + r() * .4 : 1.05), i ? .12 + .07 * i + r() * .12 : .08, a, i % 3)); } return kit(parts); }
// Two crystals that grew towards each other and meet high above the road.
function crossing(r) { const parts = []; for (const s of [-1, 1]) { parts.push(prism(s * 15, s * .8, 23, 1.5, .78, s < 0 ? 0 : Math.PI, s < 0 ? 0 : 1)); for (let i = 0; i < 5; i++) { const a = r() * TAU; parts.push(prism(s * (14.5 + r() * 2.5), (r() - .5) * 4, 4 + r() * 8, .5 + r() * .5, .15 + r() * .5, a, 2)); } } return kit(parts); }
function spike(r, down) { const pts = []; for (let i = 0; i <= 7; i++) { const k = i / 7; pts.push([(1 - k) ** 1.25 * (1 + .16 * Math.sin(i * 2.6 + r() * 2)), k * 6]); } const g = turned(pts, 7); return down ? g.rotateX(Math.PI) : g; }
function mushrooms(r) {
  const parts = [[ball(1, 0, -.35, 0, 8).scale(1.2, .5, 1), 3]]; for (let i = 0; i < 6; i++) { const a = i * 2.1 + r(), R = .15 + .13 * i, h = .7 + r() * 1.1 - i * .05, w = .28 + r() * .26, x = Math.cos(a) * R, z = Math.sin(a) * R, tx = x + Math.cos(a) * .22, tz = z + Math.sin(a) * .22; parts.push([stalk([x, 0, z], [tx, h, tz], .075, .055, 5), 0], [turned([[w * .3, -.03], [w, -.06], [w * .96, .06], [w * .6, .22], [0, .29]], 10).translate(tx, h, tz), 1], [turned([[0, -.02], [w * .95, -.065]], 10).translate(tx, h, tz), 2]); } return kit(parts);
}
function cart() {
  const wheel = (x, z) => [spin(tube(.42, .42, .16, 0, 0, 0, 12), 'z', Math.PI / 2).translate(x, .42, z), 1], miner = (x, z, up) => [[turned([[.34, 1.0], [.38, 1.5], [.3, 1.95], [.1, 2.05]], 9).translate(x, 0, z), 4], [ball(.21, x, 2.22, z, 9), 5], [turned([[.3, 2.26], [.25, 2.34], [.2, 2.5], [0, 2.56]], 10).translate(x, 0, z), 6], [pearl(.075, x, 2.4, z + .24), 7], [pearl(.075, x, 2.4, z - .24), 7], [stalk([x + .3, 1.85, z], [x + .55, up, z + .1], .09, .07, 5), 4], [stalk([x - .3, 1.85, z], [x - .55, up + .1, z - .05], .09, .07, 5), 4], [ball(.17, x, 2.06, z - .17, 7), 8]];
  const heap = []; for (let i = 0; i < 9; i++) { const a = i * 2.4, R = .2 * Math.sqrt(i); heap.push([turned([[.16, 1.2], [.18, 1.75], [0, 2.1]], 6).rotateZ(-.25 * R * 4).rotateY(-a).translate(Math.cos(a) * R * .8, 0, Math.sin(a) * R + .2), 3]); }
  return kit([[taper(1.5, 1.1, 2.6, 1.9, 3.1, 0, 1.2, 0), 0], [box(1.98, .12, 3.2, 0, 1.76, 0), 1], [box(1.6, .2, 2.9, 0, .62, 0), 1], ...[-.95, 0, .95].map(z => [box(1.86, 1.15, .1, 0, 1.2, z), 1]), wheel(-.72, -.95), wheel(.72, -.95), wheel(-.72, .95), wheel(.72, .95), ...heap, ...miner(-.25, -.95, 2.75), ...miner(.3, 1.0, 2.6), [box(.36, .46, .36, .78, 2.05, 1.5), 2], [stalk([.78, 1.7, 1.5], [.78, 2.45, 1.5], .04, .04, 4), 1]]);
}
const rails = () => kit([...[-.72, .72].map(x => [box(.12, .16, 12.5, x, .08, 0), 1]), ...Array.from({ length: 9 }, (_, i) => [box(2.3, .14, .5, 0, -.06, -5.55 + i * 1.39), 0]), ...[-4.2, 2].flatMap(z => [[box(.3, 4, .3, -.95, -2.1, z), 0], [box(.3, 4, .3, .95, -2.1, z), 0], [box(2.5, .26, .3, 0, -.3, z), 0], [spin(box(.16, 3.1, .16), 'z', .62).translate(0, -1.5, z), 0]]), [box(.14, 2.5, .14, 1.5, 1, 5), 0], [box(.7, .1, .1, 1.2, 2.2, 5), 0], [box(.3, .4, .3, .95, 1.9, 5), 2]]);
function boat() { const hull = sheet((u, v) => { const k = Math.sin(Math.PI * Math.min(1, v * .96 + .02)) ** .7, a = (u - .5) * Math.PI; return [Math.sin(a) * .85 * k, -.45 * Math.cos(a) * k + .55 * (2 * v - 1) ** 2, (v - .5) * 5]; }, 8, 12); return kit([[hull, 0], [box(1.4, .08, .4, 0, .05, .6), 1], [box(1.4, .08, .4, 0, .05, -.9), 1], [turned([[.34, 0], [.38, .5], [.28, 1], [.1, 1.12]], 9).translate(0, .05, .6), 2], [ball(.2, 0, 1.32, .6, 9), 3], [turned([[.42, 1.4], [.2, 1.55], [0, 1.78]], 10).translate(0, 0, .6), 1], [stalk([.35, .85, .6], [1.5, -.35, 1.5], .05, .05, 4), 1], [stalk([0, .2, -2.1], [0, 2.1, -2.3], .05, .04, 4), 1], [pearl(.24, 0, 1.95, -2.55), 4]]); }
const bat = () => kit([[ball(.14, 0, 0, 0, 7).scale(1, .9, 1.7), 0], [ball(.11, 0, .05, .24, 7), 0], [taper(.06, .12, .04, .01, .01, .07, .17, .24), 0], [taper(.06, .12, .04, .01, .01, -.07, .17, .24), 0], [bead(.024, .045, .07, .335), 2], [bead(.024, -.045, .07, .335), 2], ...[-1, 1].map(s => [sheet((u, v) => [s * (.08 + v * .95), .10 * Math.sin(v * 3.1), -.22 + .10 * v + u * (.44 - .30 * v) - .12 * Math.abs(Math.sin(v * 7.8)) * (1 - u)], 2, 6), 1])]);

export function cave(song) {
  // The board jumps over the lake, and stalactites break off and crash into the water.
  const fly = moves(song, 'cave', [{ bar: 1, beats: 5, up: 8, visit: 0 }, { bar: 4, shake: 1, visit: 0 }, { bar: 0, from: 10, visit: 1 }, { bar: 2, shake: 1, visit: 1 }, { bar: 4, beats: 5, up: 8, visit: 1 }, { bar: 2, shake: 1, visit: 2 }, { bar: 5, beats: 5, up: 8, visit: 2 }]);
  const r = rand(2207), w = world({
    palettes: PALETTES, fog: [70, 255], ride: fly, board: 'mix(uP[3],uP[4],step(0.,x))',
    haze: `return mix(uP[0],uP[2],.35+.65*smoothstep(.55,-.15,abs(d.y)))*(.55+.6*uLife);`,
    turn: d => .40 * Math.sin(d * .0061 + 1) + .12 * Math.sin(d * .017), climb: d => .09 * Math.sin(d * .0083) + .03 * Math.sin(d * .023), bank: d => .16 * Math.sin(d * .0087) + .05 * Math.sin(d * .021),
  });
  w.glsl += LIGHT;
  const visits = song.stops.flatMap((s, i) => s.world === 'cave' ? [[s.t * SPEED - 60, (song.stops[i + 1]?.t ?? song.seconds) * SPEED]] : []), TINT = `vec3 tint=vR.x<.5?uP[3]:uP[4];tint=mix(tint,vR.x<.5?uP[4]:uP[3],is(vPart,1.)?.55:is(vPart,2.)?.18:0.);`, CHARGE = `float charge=(.10+.75*uLife*(.55+.45*uPulse.x))*mix(.5,1.,passing(vS));`;

  // The walls, made of rough stone that sparkles, and the same walls upside down in the lake.
  const slab = sheet((u, v) => { const a = -.16 + u * (Math.PI + .32); return [-Math.cos(a) * 47, Math.sin(a) * 35, (.5 - v) * 30]; }, 30, 8), shells = visits.flatMap(([a, b]) => Array.from({ length: Math.ceil((b - a + 340) / 30) }, (_, i) => ({ at: [0, LAKE, a + i * 30, 0], size: [1, 1, 1, 0], r: [0, 0, 0, 0] })));
  const rough = `float dd=A.z-position.z;vec3 pp=vec3(position.xy*.06,dd*.06);float b=noise3(pp)*.62+noise3(pp*2.3+7.)*.28+noise3(pp*5.1)*.12;q.xy*=.62+.62*b;`, WALL = `
    N=facet(vW,V);vec3 at=vec3(vQ.x,abs(vQ.y),vS+uCam);float up=sat(-N.y),grain=noise3(at*.7);vec3 rk=uP[6]*(.55+.7*grain)*(.8+.25*sin(at.y*1.3+noise3(at*.2)*9.));col=dim(rk,N)*1.5+rk*hitLight(0.,vS,1.)*1.9;
    vec3 c=floor(at*.95),f=fract(at*.95)-.5;float h=hash3(c),tw=.5+.5*sin(uTime*(1.+h*3.)+h*90.);col+=mix(uP[5],uP[3],step(.992,h))*step(.968,h)*smoothstep(.24,.0,length(f-.5*(vec3(hash(h*91.),hash(h*37.),hash(h*53.))-.5)))*tw*(.8+1.6*uLife)*smoothstep(4.,18.,abs(vQ.y));`;
  prop(w, { shape: slab, loop: 0, items: shells, double: true, vertex: rough, paint: WALL }); prop(w, { shape: slab, loop: 0, items: shells, double: true, vertex: rough + `q.y=-q.y;q.x+=sin(q.y*.9+uTime*1.8)*.25;`, paint: WALL + 'col*=.55;' });

  // Giant crystals on both shores, and their reflections.
  const big = [[], [], []]; for (let i = 0; i < 40; i++) { const s = i % 2 ? 1 : -1, k = .7 + r() ** 1.6 * 2.3; big[i % 3].push({ at: [s * (11 + k * 2.2 + r() * 18), LAKE, i * 7.5 + r() * 4, r() * 6], size: [k, k * (.85 + r() * .4), k, 0], r: [r(), r(), r(), r()] }); }
  const GEM = TINT + CHARGE + `N=facet(vW,V);vec3 at=vec3(vQ.x,abs(vQ.y),vQ.z)+vR.y*40.;col=gem(tint,N,V,at*.6,charge)*(.55+.6*smoothstep(0.,14.,abs(vQ.y)))+tint*hitLight(0.,vS,1.)*.20+hitLight(0.,vS,1.)*.045;`;
  for (let i = 0; i < 3; i++) { const shape = cluster(r); prop(w, { shape, items: big[i], double: true, paint: GEM }); prop(w, { shape, items: big[i], double: true, vertex: `q.y=-q.y;q.x+=sin(q.y*1.6+uTime*2.2)*.12;`, paint: GEM + 'col*=.5;' }); }
  const arches = clear(fly, beatPlaces(song, 'cave', 4).map((d, i) => ({ at: [0, LAKE, d, 0], size: [i % 2 ? -1 : 1, 1, 1, 0], r: [i % 2 ? .2 : .8, r(), 0, 0] })), 4), arch = crossing(r); w.passes = arches.map(a => a.at[2]);
  prop(w, { shape: arch, loop: 0, items: arches, double: true, paint: GEM }); prop(w, { shape: arch, loop: 0, items: arches, double: true, vertex: `q.y=-q.y;q.x+=sin(q.y*1.6+uTime*2.2)*.12;`, paint: GEM + 'col*=.45;' });

  // The lake: dark glass with ripples, and rings that spread from the road on every beat.
  strip(w, { left: -60, right: 60, y: LAKE, across: 10, clear: true, order: 1, paint: `
    float e=abs(x),rip=noise(vec2(x*.5,d*.9+uTime*.7))*.6+noise(vec2(x*1.4+uTime*.4,d*2.1))*.4,far=smoothstep(0.,120.,s);vec3 T=normalize(vec3((rip-.5)*.35,1.,.12));col=uP[7]*.16+uP[1]*.06;a=mix(.58,.40,far);
    float ring=e-5.-(1.-uPulse.y)*16.;col+=mix(uP[3],uP[4],step(0.,x))*exp(-ring*ring*1.6)*uPulse.y*.35*uLife;col+=mix(uP[3],uP[4],step(0.,x))*smoothstep(.62,.9,rip)*(.05+.22*uLife)*smoothstep(150.,20.,s);
    vec2 fp=vec2(x*.16,d*.05-uTime*.5),fi=floor(fp),ff=fract(fp)-.5;float fh=hash2(fi);if(fh>.55&&e>6.){vec2 fo=ff-vec2(.3*sin(uTime*.8+fh*40.),.25*cos(uTime*.6+fh*30.));fo*=vec2(6.,20.);col+=uP[5]*exp(-dot(fo*vec2(1.6,.55),fo*vec2(1.6,.55))*1.4)*.8;}
    col+=hitLight(0.,s,1.)*exp(-max(0.,e-5.)*.12)*(.14+.26*rip);` });
  strip(w, { left: -4.7, right: 4.7, y: 0, clear: true, order: 3, paint: `
    float e=abs(x),ln=fwidth(x);vec2 q=vec2(x*.42,d*.30),i=floor(q),f=fract(q);float h=hash2(i+step(1.,f.x+f.y)*31.);col=mix(uP[0],uP[7],.25+.35*h)*.5;a=.80;col+=uP[3]*.05*smoothstep(.03,.0,abs(f.x+f.y-1.))+mix(uP[3],uP[4],.5)*.45*laneLines(x,ln);
    float on=step(s,uMeter*150.);col+=mix(uP[3],uP[4],on)*smoothstep(.2+ln,.05,abs(e-4.5))*(1.+1.6*on);col+=hitLight(x,s,0.);` });

  const fangs = [], teeth = []; for (let i = 0; i < 90; i++) { const x = (r() - .5) * 64, k = .7 + r() ** 2 * 2.4; fangs.push({ at: [x, 27 * Math.sqrt(Math.max(.1, 1 - (x / 46) ** 2)) - 2 + r() * 5, i * 3.33, 0], size: [k * .75, k * (.7 + r()), k * .75, 0], r: [r(), r(), r(), r()] }); }
  for (let i = 0; i < 46; i++) { const s = i % 2 ? 1 : -1, k = .5 + r() * 1.1; teeth.push({ at: [s * (6.6 + r() ** 1.5 * 24), LAKE - .4, i * 6.5 + r() * 3, 0], size: [k, k * (.6 + r() * .7), k, 0], r: [r(), r(), r(), r()] }); }
  const STONE = `N=facet(vW,V);vec3 rk=uP[6]*(.6+.6*noise3(vQ*1.4+vR.x*9.))*(.85+.25*sin(vQ.y*5.));col=dim(rk,N)*1.6+rk*hitLight(0.,vS,1.)*1.6;`;
  prop(w, { shape: spike(r, true), items: fangs, double: true, paint: STONE + `col+=uP[5]*smoothstep(-5.2,-6.,vU.y)*(.4+.8*uLife);` }); prop(w, { shape: spike(r, false), items: teeth, double: true, paint: STONE });
  // Stalactites as tall as a house. They tremble, fall, and stay in the lake, in a ring of spray.
  const fallen = slams(fly, 11.5, 1).map(i => ({ ...i, at: [i.at[0], LAKE - 1.5, i.at[2], 0], size: [3.1, 3.0, 3.1, 0] })), spray = fallen.flatMap(a => Array.from({ length: 46 }, () => ({ ...a, at: [a.at[0], LAKE, a.at[2], 0], size: [r(), r(), r(), r()] })));
  prop(w, { shape: spike(r, true).translate(0, 6, 0), loop: 0, items: fallen, double: true, vertex: `float T=uCam/uSpeed-R.x,f=clamp(1.+T/.75,0.,1.);A.y+=25.*(1.-f*f)+(T>0.?exp(-T*6.)*abs(sin(T*15.))*.8:0.);A.x+=sin(T*60.)*.12*smoothstep(-1.5,-.75,T)*step(T,-.75);q.xy=rot(-.13*smoothstep(0.,.5,T)*R.y)*q.xy;`, paint: `vec3 tint=mix(uP[3],uP[4],step(0.,vR.y));N=facet(vW,V);float h=sat(vU.y/6.);col=gem(mix(tint,uP[5],.25*(1.-h)),N,V,vU*vec3(1.4,.9,1.4)+vR.z*30.,.75+.5*uPulse.z)*(.8+.5*(1.-h))+tint*hitLight(0.,vS,1.)*.3;` });
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), loop: 0, items: spray, glow: true, order: 6, vertex: `float T=uCam/uSpeed-R.x,a1=B.x*TAU,out1=(3.+6.*B.y)*T,up=(7.+13.*B.z)*T-15.*T*T;A.x+=cos(a1)*(2.+out1);A.y+=up;s+=sin(a1)*(2.+out1);q=vec3(position.xy*(.22+.5*B.w)*(1.+T),0.);R.w=T;if(T<0.||up<-.3)s=-99.;`, paint: `col=mix(uP[3],uP[1]*3.,.35)*smoothstep(.5,.1,length(vU.xy))*.9*exp(-vR.w*.8);` });
  prop(w, { shape: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), loop: 0, items: fallen.map(a => ({ ...a, at: [a.at[0], LAKE + .12, a.at[2], 0], size: [1, 1, 1, 0] })), glow: true, order: 5, double: true, vertex: `float T=uCam/uSpeed-R.x;q*=6.+T*26.;R.w=T;if(T<0.||T>2.2)s=-99.;`, paint: `float l=length(vU.xz)*2.,w1=vR.w;col=mix(uP[3],uP[4],step(0.,vR.y))*(smoothstep(.09,.0,abs(l-.92))+.6*smoothstep(.07,.0,abs(l-.66))+.35*smoothstep(.06,.0,abs(l-.42)))*exp(-w1*1.7)*1.3;` });
  const caps = []; for (let i = 0; i < 64; i++) { const s = i % 2 ? 1 : -1, k = .7 + r() * .8; caps.push({ at: [s * (5.9 + r() ** 1.6 * 9), LAKE + .15, i * 4.7 + r() * 3, r() * 6], size: [k, k, k, 0], r: [r(), r(), r(), r()] }); }
  prop(w, { shape: mushrooms(r), items: caps, double: true, vertex: `q.y*=1.+.10*uPulse.y*uLife*step(.1,position.y);`, paint: `vec3 c=vR.x<.6?uP[5]:mix(uP[3],uP[5],.35);float on=.30+.9*uLife*(.5+.5*uPulse.y);if(is(vPart,3.))col=dim(uP[6]*.8,N)*1.6+hitLight(0.,vS,1.)*.15;else if(is(vPart,1.)){float dots=step(length(fract(vec2(atan(vU.x,vU.z)*2.2,vU.y*5.))-.5),.22);col=c*(.16+.42*sat(N.y)+.8*dots)*on;}else col=c*(is(vPart,2.)?1.5:.35)*on;col*=mix(.55,1.,passing(vS));` });

  // The mine railway on the right. Once in every visit a cart with two cheering miners overtakes the player.
  const line = []; for (let i = 0; i < 24; i++) line.push({ at: [9.3, .1, i * 12.5, 0], size: [1, 1, 1, 0], r: [r(), i % 2, 0, 0] });
  const LAMP = `vec3(1.,.68,.28)*(1.7+.3*sin(uTime*9.+vR.x*50.))*mix(.5,1.,passing(vS))`, WOOD = `vec3(.34,.21,.12)*(.7+.5*noise(vec2(vU.z*3.+vU.y*3.,vU.x*9.)))`;
  prop(w, { shape: rails(), items: line, paint: `vec3 warm=vec3(1.,.6,.22)*exp(-length(vU-vec3(.95,1.9,5.))*.42)*.9;col=is(vPart,2.)?${LAMP}:dim(is(vPart,1.)?vec3(.5,.52,.6):${WOOD},N)*2.2+(is(vPart,1.)?vec3(.5):${WOOD})*warm*1.6+hitLight(0.,vS,1.)*.18;` });
  const ride = `float T=uStay-3.4,go=T/7.5;s=T<0.||go>1.?-99.:mix(-26.,290.,go*go*.45+go*.55);A.y+=abs(sin(uTime*21.))*.05;yaw=3.14159;q.xy=rot(.03*sin(uTime*17.))*q.xy;`, once = [{ at: [9.3, .26, 0, 0], size: [1, 1, 1, 0], r: [0, 0, 0, 0] }];
  prop(w, { shape: cart(), loop: 0, items: once, vertex: ride + `if(is(part,4.)&&abs(position.x)>.52&&position.y>1.9||is(part,6.)){q.y+=.10*sin(uTime*12.+position.z*3.);}`, paint: `vec3 c=is(vPart,0.)?${WOOD}*1.3:is(vPart,1.)?vec3(.42,.44,.52):is(vPart,4.)?vec3(.20,.34,.62):is(vPart,5.)?vec3(.9,.66,.48):is(vPart,6.)?vec3(1.,.76,.16):vec3(.45,.22,.10);col=dim(c,N)*2.4+c*(.22+.35*sat(N.y));
    if(is(vPart,2.)||is(vPart,7.))col=${LAMP}*1.1;if(is(vPart,3.))col=gem(hash(floor(vU.x*5.)+floor(vU.z*4.))<.5?uP[3]:uP[4],N,V,vU*4.,1.)+uP[3]*.3;` });
  const sparks = []; for (let i = 0; i < 60; i++) sparks.push({ at: [0, 0, 0, 0], size: [1, 1, 1, 0], r: [r(), r(), r(), r()] });
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), loop: 0, glow: true, order: 6, items: sparks, vertex: `float T=uStay-3.4,go=T/7.5,f=fract(uTime*(1.6+R.x)+R.y);s=T<0.||go>1.?-99.:mix(-26.,290.,go*go*.45+go*.55)-1.-f*9.;A.x=9.3+(R.z<.5?-.72:.72)+(R.w-.5)*f*3.;A.y=.3+f*(1.6*R.x+.3)-f*f*2.4;q=vec3(position.xy*vec2(.09,.16)*(1.2-f),0.);`, paint: `col=mix(vec3(1.,.9,.55),vec3(1.,.4,.1),vR.x)*2.*smoothstep(.5,.0,length(vU.xy));` });

  const boats = []; for (let i = 0; i < 6; i++) boats.push({ at: [-(13 + r() * 12), LAKE + .28, i * 50 + 20, r() * .8 - .4 + (i % 2) * 2.6], size: [1.25, 1.25, 1.25, 0], r: [r(), 0, 0, 0] });
  prop(w, { shape: boat(), items: boats, double: true, vertex: `A.y+=sin(uTime*1.1+R.x*20.)*.10;q.xy=rot(.06*sin(uTime*.9+R.x*9.))*q.xy;`, paint: `N=dot(N,V)<0.?-N:N;vec3 lampAt=vec3(0.,1.95,-2.55),c=is(vPart,2.)?vec3(.55,.18,.14):is(vPart,3.)?vec3(.85,.62,.46):${WOOD}*1.3;col=dim(c,N)*1.8+c*vec3(1.,.62,.25)*(1.5*exp(-length(vU-lampAt)*.55)+.06);if(is(vPart,4.))col=${LAMP}*1.2;` });
  const swarm = []; for (let i = 0; i < 44; i++) swarm.push({ at: [(r() - .5) * 30, 6 + r() * 15, r() * 300, 0], size: [1.3, 1.3, 1.3, 0], r: [r(), r() < .6 ? -26 - r() * 20 : 16 + r() * 20, r(), r()] });
  prop(w, { shape: bat(), items: swarm, double: true, vertex: `s=mod(A.z-uCam+uTime*R.y,uLoop)-26.;float ph=uTime*(15.+R.z*6.)+R.x*40.;if(is(part,1.)){q.y+=sin(ph)*abs(position.x)*.9*B.x;}A.y+=sin(ph+2.)*.13+sin(uTime*1.3+R.x*20.)*1.4;A.x+=sin(uTime*.9+R.z*20.)*3.;yaw=R.y<0.?0.:3.14159;`, paint: `N=dot(N,V)<0.?-N:N;col=is(vPart,2.)?uP[5]*1.6:dim(mix(vec3(.16,.13,.2),uP[1],.3),N)*2.+uP[4]*pow(1.-abs(dot(N,V)),2.)*.22+hitLight(0.,vS,1.)*.2;` });
  // Mist over the water, and motes of light.
  strip(w, { left: -40, right: 40, y: LAKE + 1, glow: true, order: 5, across: 6, paint: `float n=noise(vec2(x*.10+uTime*.1,d*.05))*noise(vec2(x*.23-uTime*.13,d*.11+4.));col=mix(uP[3],uP[4],.5+.5*sin(d*.02))*n*n*smoothstep(4.5,11.,abs(x))*smoothstep(40.,20.,abs(x))*(.08+.30*uLife)*smoothstep(6.,40.,s);` });
  const motes = []; for (let i = 0; i < 300; i++) motes.push({ at: [(r() - .5) * 46, LAKE + r() * 22, r() * 150, 0], size: [.045 + r() * .06, 0, 0, 0], r: [r(), r(), r(), r()] });
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), items: motes, loop: 150, glow: true, order: 7, fog: [60, 120], vertex: `q=vec3(position.xy*B.x*2.,0.);A.x+=sin(uTime*.6+R.x*40.)*1.4;A.y+=sin(uTime*.5+R.y*40.)*1.1;`, paint: `col=mix(uP[5],mix(uP[3],uP[4],step(.5,vR.w)),step(.5,vR.z))*smoothstep(1.,.0,length(vU.xy)*2.)*(.35+.9*uLife)*(.6+.4*sin(uTime*3.+vR.x*50.));` });
  // The heart of the mountain. It waits at the far end, beats with the kick drum, and the player flies into it on the drop.
  const hearts = visits.map(([a, b]) => ({ at: [0, LAKE + 1, b + 13, 0], size: [1, 1, 1, 0], r: [a, b + 40, 0, 0] })), come = `s=uCam<R.x||uCam>R.y?-99.:min(s,236.);`, core = []; for (let i = 0; i < 26; i++) { const a = i * 2.4, up = 1 - i / 26 * .95, out = Math.acos(up); core.push(prism(0, 0, 13 + r() * 8 - i * .14, 1.5 + r() * 1.1, out * (.9 + r() * .2), a, i % 3)); }
  prop(w, { shape: kit(core), loop: 0, items: hearts, double: true, fog: [420, 620], vertex: come + `q*=1.+.06*uPulse.x;`, paint: `vec3 tint=is(vPart,0.)?uP[3]:is(vPart,1.)?uP[4]:mix(uP[3],uP[4],.5);N=facet(vW,V);float h=length(vU)/20.;col=gem(tint,N,V,vU*.4,.55+.6*uLife+.9*uTension)+tint*(1.-h)*(.35+.5*uPulse.x+.8*uTension)+mix(tint,vec3(1.),.4)*pow(sat(1.-h*1.7),2.)*.7;` });
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), loop: 0, glow: true, order: 2, fog: [420, 620], items: hearts.map(h => ({ ...h, size: [90, 70, 1, 0] })), vertex: come + `s+=6.;A.y+=7.;`, paint: `vec2 q=vU.xy*vec2(90.,70.);float l=length(q),an=atan(q.y,q.x),ray=.5+.5*noise(vec2(an*5.+uTime*.2,uTime*.15));col=mix(uP[3],uP[4],.5+.5*sin(an*2.+uTime*.4))*(exp(-l*.10)*.9*ray+exp(-l*.24)*.5)*(.35+.45*uLife+.35*uPulse.x+.9*uTension)*smoothstep(1.,.6,max(abs(vU.x),abs(vU.y))*2.);` });
  sky(w, `col=haze(d);` );
  return w;
}
