// A canyon of basalt with a river of lava on each side, and the devils treat it as their beach. They surf on slabs of crust and lie under
// parasols, while the columns of the canyon jump like an equalizer. At the far end waits a colossal horned skull. It weeps lava, its
// tears are the two rivers, and the road runs into its mouth. When the crowd goes wild, two molten serpents rise and swim along.
import * as THREE from 'three';
import { world, prop, strip, sky, rand, visits, beatPlaces, SPEED } from '../shaders.js';
import { kit, box, tube, ball, hoop, taper, sheet, stalk, pearl, bead, turned, loft, curve, ramp } from '../kit.js';
import { moves } from '../rides.js';
import { LIGHT, IMP, DEVIL, riders, imp } from './ash-circuit-parts.js';

const PALETTES = [
  // shade, lamp, haze, fire, bright fire, metal, rock, second light, first rider, second rider
  ['#1e1a3c', '#d0b4ff', '#46305f', '#ff4406', '#ffa62a', '#b98a58', '#332f3f', '#7440c4', '#ff3016', '#14b4ff'],     // tangerine lava and purple smoke
  ['#1a2c48', '#d4e8ff', '#3c5c7e', '#e60c2c', '#ff5c44', '#9db2c6', '#3a4a60', '#2e6cd0', '#ff4618', '#20d8ff'],     // cherry red and blue steel
];
const TAU = Math.PI * 2, both = [-1, 1], SHELF = 10.6, BANKS = 27, LAVA = -3.6, FAR = 236, pane = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0);      // the shelf ends here, and there the walls begin

const SWELL = `.55*sin(d*.105+uTime*1.5+x*.2)+.35*sin(d*.23-uTime*2.1+x*.5)+.9*uMusic.x*(.4+.6*uLife)`;      // how far the lava stands above its bed; the bass lifts it
const MOVE = /* glsl */`
// In the quiet middle of the song everything loses its weight and drifts up. Back comes how far, from 0 to 1.
float loose(){return step(.5,uVisit)*step(uVisit,1.5)*smoothstep(.4,3.4,uStay);}
float swell(float x,float d){return ${SWELL};}
`;
const PAINT = /* glsl */`
vec4 hexes(vec2 p){const vec2 k=vec2(1.,1.7320508);vec2 a=mod(p,k)-k*.5,b=mod(p-k*.5,k)-k*.5,g=dot(a,a)<dot(b,b)?a:b;return vec4(g,p-g);}
float rim6(vec2 p){p=abs(p);return .5-max(dot(p,vec2(.5,.8660254)),p.x);}
// How far to the nearest crack between two plates, and a number for the plate.
vec2 plates(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=i+g,o=vec2(hash2(c+.5),hash2(c+57.5));o=.5+.36*sin(uTime*(.25+.3*o)+o*TAU);vec2 k=g+o-f;float l=dot(k,k);if(l<a){b=a;a=l;id=hash2(c+7.3);}else b=min(b,l);}return vec2(sqrt(b)-sqrt(a),id);}
// Flowing lava: dark plates drift along, tip, crack and melt, and fire shows between them.
vec3 lava(vec2 p,float hot,vec3 V){vec2 w=p+vec2(1.3*noise(p*.16+uTime*.15),uTime*7.);vec2 k=plates(w*vec2(.155,.115));float n=noise(w*.55+uTime*.3)*.6+noise(w*1.7)*.4,melt=smoothstep(.60,1.,fract(k.y*7.+uTime*.06))*hot,gap=.05+.10*hot+.10*melt,seam=smoothstep(gap+.07,gap*.35,k.x+.05*(n-.5));
 vec3 crust=uP[6]*(.13+.26*n)*(.7+.6*k.y)+uP[3]*.20*melt*n+uP[1]*.06*smoothstep(.6,.9,noise(w*vec2(.9,.3)))*n;return mix(crust,heat((.42+.42*n+.22*hot+.25*uTension)),seam)+uP[3]*.10*hot*exp(-k.x*7.);}
// Steel plates with rivets, for the second visit.
vec3 steel(vec2 p,vec3 N,vec3 V){vec2 g=vec2(p.x+.5*mod(floor(p.y*.5),2.),p.y*.5),f=fract(g);float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y)*2.),n=noise(p*vec2(6.,.7))*.6+noise(p*2.)*.4,riv=smoothstep(.055,.035,length(vec2(min(f.x,1.-f.x)-.10,(min(f.y,1.-f.y)-.06)*2.)));return metal(uP[6]*(.9+.5*n)*(1.-.6*smoothstep(.03,.01,e))+.12*riv,N,V,.6)*(.8+.3*n);}
`;

// A slab of crust with an uneven outline.
const slab = (R, h, seed, sides = 9) => { const g = new THREE.CylinderGeometry(R, R * .80, h, sides, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + .16 * Math.sin(a * 3 + seed) + .10 * Math.sin(a * 5 + seed * 2); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); return g; };
// A surfer on his slab, which is part 18. And a devil on holiday: his island 18, poles 19, parasol 20, deck chair 21, and a cup in his hand.
const surfer = () => imp({ fine: .62, held: [[slab(1, .22, 1).scale(1.75, 1, .62).translate(0, -.10, 0), 18]] });
function bather() {
  const P = []; for (const [x, z, k, h] of [[0, 0, 2.1, 0], [3.0, .9, 1.5, -.5], [-2.9, 1.0, 1.6, -.35], [1.4, -2.9, 1.5, -.3], [-1.6, -2.8, 1.3, -.8], [3.2, -2.0, 1.1, -1.0], [-.2, 3.2, 1.4, -.6]]) P.push([new THREE.CylinderGeometry(k, k, 7, 6, 1).translate(x, h - 3.5, z), 18]);
  P.push([stalk([-1.9, 0, -.9], [-1.6, 5.4, -.7], .09, .07, 6), 19], [sheet((u, v) => { const a = u * TAU, R = 3.2 * v; return [-1.6 + Math.cos(a) * R, 5.6 - 1.25 * v * v - .18 * v * Math.abs(Math.sin(a * 4)), -.7 + Math.sin(a) * R]; }, 24, 4), 20], [pearl(.17, -1.6, 5.75, -.7), 19], [box(1.1, .10, 1.7, 0, .42, .45), 21], [box(1.1, .10, 1.5, 0, 0, 0).rotateX(.95).translate(0, .95, -.78), 21]); for (const x of both) P.push([stalk([x * .5, 0, 1.2], [x * .5, .5, -.2], .05, .05, 4), 19], [stalk([x * .5, 0, -.9], [x * .5, .6, .2], .05, .05, 4), 19]);
  P.push([turned([[.05, 0], [.13, .02], [.16, .34], [.13, .34], [0, .28]], 9).translate(.66, .70, .28), 14], [stalk([.66, .95, .28], [.74, 1.22, .30], .018, .018, 4), 14.2]); return imp({ fine: .7, held: P });
}
// A crab with a shell of rock. Parts: 0 shell, 1 to 3 legs on the right, 4 to 6 on the left, 7 and 8 claws, 9 eyes.
const crab = () => kit([[ball(1, 0, 0, 0, 12).scale(1.0, .48, .72).translate(0, .85, 0), 0], ...[-.4, 0, .4].map(x => [taper(.3, .32, .3, .05, .05, x, 1.35 - Math.abs(x) * .3, -.1), 0]), ...both.flatMap(s => [...[0, 1, 2].map(i => [loft([[s * .75, .85, -.45 + i * .40], [s * 1.5, 1.35, -.6 + i * .55], [s * 2.0, .0, -.75 + i * .70]], ramp([.13, .11, .03]), { sides: 5, steps: 6 }), (s > 0 ? 1 : 4) + i]), [loft([[s * .8, .9, .45], [s * 1.35, 1.0, 1.0], [s * 1.2, 1.15, 1.5]], ramp([.16, .17, .20]), { sides: 6, steps: 5 }), s > 0 ? 7 : 8], [ball(1, 0, 0, 0, 8).scale(.30, .36, .48).translate(s * 1.1, 1.25, 1.85), s > 0 ? 7 : 8], [stalk([s * 1.0, 1.35, 2.2], [s * .85, 1.55, 2.75], .14, .02, 5), s > 0 ? 7 : 8], [stalk([s * 1.2, 1.15, 2.2], [s * 1.05, 1.05, 2.75], .12, .02, 5), s > 0 ? 7 : 8], [stalk([s * .28, 1.15, .55], [s * .32, 1.62, .72], .05, .05, 4), 0], [pearl(.16, s * .32, 1.72, .74), 9]])]);
// A bath duck as big as a church, with the horns of a devil and dark glasses. Parts: 0 body, 1 beak, 2 glasses, 3 horns, 4 wings.
const duck = () => kit([[sheet((u, v) => { const a = u * TAU, t = v * Math.PI, w = Math.sin(t) ** .8, z = -Math.cos(t); return [Math.sin(a) * w * 5.6, 4.2 + Math.cos(a) * w * (3.9 - .5 * z) + Math.max(0, -z - .45) * 5.5 * Math.max(0, Math.cos(a) * .7 + .4), -z * -7.2]; }, 32, 22), 0], [ball(3.7, 0, 11.0, 3.2, 22), 0], [sheet((u, v) => { const a = (u - .5) * 2.6; return [Math.sin(a) * (1.9 - .3 * v), 10.1 + .22 * Math.cos(a * 2) + .35 * v * v, 5.8 + Math.cos(a) * 1.0 * v * 1.6 + v * .9]; }, 12, 5), 1], [sheet((u, v) => { const a = (u - .5) * 2.4; return [Math.sin(a) * (1.7 - .3 * v), 9.7 - .30 * v, 5.8 + Math.cos(a) * .9 * v * 1.4 + v * .5]; }, 12, 5), 1],
  ...both.flatMap(s => [[ball(1, 0, 0, 0, 12).scale(1.35, 1.05, .45).translate(s * 1.5, 12.0, 6.25), 2], [loft([[s * 1.5, 14.0, 2.9], [s * 2.6, 15.5, 2.7], [s * 2.9, 17.2, 3.2], [s * 2.2, 18.5, 3.9]], ramp([.72, .58, .34, .05]), { sides: 9, steps: 10, cap: true }), 3], [sheet((u, v) => { const a = u * Math.PI; return [s * (5.3 + .9 * Math.sin(v * 3.1)), 5.8 - Math.cos(a) * 1.7 * Math.sin(Math.min(1, v * 1.15) * 3) + v * 1.0, 1.9 - v * 7.0]; }, 8, 10), 4]]), [box(3.2, .28, .3, 0, 12.3, 6.45), 2]]);

// ---------------------------------------------------------------- the skull
const near = (x, at, w) => Math.exp(-(((x - at) / w) ** 2)), flat4 = k => Math.exp(-k * k), SKULL = 23, TALL = 21.5, MID = 32;      // half its width, half its height, and where its middle is
const across = ramp([.46, .47, .50, .62, .86, .93, .97, 1.0, 1.0, .97, .88, .70, .42, 0]), depth = ramp([.96, .97, .95, .92, .93, .96, .98, 1.01, 1.0, .95, .84, .65, .40, 0]);      // from the teeth up to the crown
function bone(a, y) {
  const e = Math.abs(a), x = e, k = .13 * near(x, .42, .32) * near(y, .19, .085) + .07 * near(x, 0, .20) * near(y, .10, .16) - .50 * flat4(((x - .47) / .285) ** 2 + ((y + .055 - .10 * (x - .47)) / .185) ** 2) - .30 * flat4(((x - .03 - .10 * (-y - .24)) / .135) ** 2 + ((y + .37) / .125) ** 2) + .15 * near(x, .88, .26) * near(y, -.27, .085) - .17 * near(x, .84, .26) * near(y, -.53, .13) - .08 * near(x, 1.3, .25) * near(y, .05, .2) + .05 * near(x, 0, .5) * near(y, -.66, .10);
  const t = (y + .92) / 1.92, w = across(t), d = depth(t); return [Math.sin(a) * SKULL * (w + k * .55), MID + y * TALL, Math.cos(a) * SKULL * (d + k)];
}
// Parts: 0 upper skull, 1 upper teeth, 2 horns, 3 lava tears, 4 lower jaw, 5 lower teeth, 6 throat, 7 the glow in the eyes, 8 the end of the throat.
function skull() {
  const P = [[sheet((u, v) => bone((u - .5) * 4.4, -.92 + v * 1.92), 96, 72), 0]];
  for (let i = 0; i < 10; i++) { const a = (i - 4.5) * .235, w = .47 * SKULL, x = Math.sin(a) * w * 1.06, z = Math.cos(a) * SKULL * .95, k = Math.abs(i - 4.5) < 1 ? 1.12 : Math.abs(i - 4.5) < 3 ? 1 : .86; P.push([taper(2.7 * k, 6.4 * k, 2.3, 2.1 * k, 1.5).rotateZ(Math.PI).rotateY(a * .8).translate(x, 15.0 - 3.0 * (k - 1), z), 1]); }
  for (const s of both) {
    P.push([loft([[s * 17, 43, 2], [s * 27, 49, 3], [s * 35, 51, 7], [s * 40.5, 57, 12], [s * 39, 66, 17]], ramp([5.6, 5.0, 3.9, 2.4, .3]), { sides: 14, steps: 26, cap: true }), 2], [sheet((u, v) => { const line = ramp([[10.6, 27.5], [11.8, 24.5], [13.6, 19], [15.6, 12], [17.2, 4], [18, -4.5]].map(p => p[0])), yy = ramp([28.0, 24.5, 19, 12, 4, -4.5]), zz = ramp([16.5, 21.5, 20.5, 19.5, 19, 19]), wd = 2.6 + 1.7 * v; return [s * (line(v) + (u - .5) * 2 * wd), yy(v) + .4 * Math.cos((u - .5) * 3), zz(v) + .9 * Math.cos((u - .5) * 3.1)]; }, 8, 26), 3]);
    P.push([ball(1, 0, 0, 0, 14).scale(5.2, 4.4, 3).translate(s * 10.2, 30.8, 12.2), 7]); for (const [x, z, h] of [[12.4, 16.5, 5.4], [15.2, 11.5, 5.0], [17.0, 5.5, 4.4]]) P.push([taper(2.6, h, 2.3, 1.5, 1.3).rotateY(s * .7).translate(s * x, h / 2 - .6, z), 5]);
  }
  P.push([loft([[-21, 15, -12], [-20.5, 5, -3], [-17, -2.6, 9], [-9.5, -5.2, 18], [0, -5.8, 21], [9.5, -5.2, 18], [17, -2.6, 9], [20.5, 5, -3], [21, 15, -12]], t => [3.4 + 1.3 * Math.sin(t * Math.PI), 3.0], { sides: 12, steps: 40, side: [0, 1, 0] }), 4]);
  P.push([new THREE.CylinderGeometry(13.2, 14.5, 78, 30, 20, true).rotateX(-Math.PI / 2).translate(0, 5.5, -27), 6], [new THREE.CircleGeometry(13.4, 30).translate(0, 5.5, -65), 8]); return kit(P);
}

// ---------------------------------------------------------------- the serpents
// The head looks to +z. Parts: 0 crust, 1 glowing belly, 2 eyes, 3 teeth and horns, 4 lower jaw, 5 fins. The body is a tube along z from 0 to 1, for the shaders to bend.
const headOf = k => [[loft([[0, 0, -2.4], [0, .5, -.6], [0, .75, 1.2], [0, .35, 3.4], [0, .05, 5.0]], t => [ramp([1.5, 2.1, 2.2, 1.45, .75])(t) * k, ramp([1.4, 1.6, 1.35, .80, .45])(t) * k], { sides: 14, steps: 16, side: [1, 0, 0], cap: true }), 0], [loft([[0, -1.0, -.8], [0, -1.35, 1.2], [0, -1.2, 3.2], [0, -.95, 4.5]], t => [ramp([1.5, 1.55, 1.05, .55])(t) * k, .42 * k], { sides: 12, steps: 9, side: [1, 0, 0], cap: true }), 4],
  ...both.flatMap(s => [[ball(.40 * k, s * 1.55, 1.15, 1.75, 9), 2], [loft([[s * 1.2, 1.5, .2], [s * 2.1, 2.5, -1.2], [s * 2.3, 2.9, -3.0], [s * 1.7, 3.9, -4.4]], ramp([.52, .42, .26, .03]), { sides: 8, steps: 10, cap: true }), 3], [loft([[s * 1.9, .7, .2], [s * 3.1, 1.0, -.9], [s * 3.8, 1.0, -2.3]], ramp([.34, .22, .02]), { sides: 6, steps: 6 }), 3], ...[1.6, 2.5, 3.3, 4.2].map((z, i) => [stalk([s * (1.35 - i * .22), -.25, z], [s * (1.25 - i * .22), -1.25 + i * .1, z + .15], .18, .01, 5), 3]), ...[2.0, 3.0, 3.9].map((z, i) => [stalk([s * (1.05 - i * .2), -1.1, z], [s * (1.05 - i * .2), -.35, z + .1], .14, .01, 5), 4.3]), [sheet((u, v) => [s * (1.6 + v * 3.2), .3 + (u - .5) * (1.2 + 4.2 * v) * (1 - .35 * v) + .3 * Math.sin(u * 22) * v, -1.4 - v * 2.2], 10, 4), 5]])];
const body = (sides, steps) => { const g = sheet((u, v) => [Math.cos(u * TAU), Math.sin(u * TAU), v], sides, steps); return g; };
const SCALES = `vec3 F=dot(N,V)<0.?-N:N;float pulse=.5+.5*sin(along*.9-uTime*5.);vec2 g=vec2(ang*9.,along*1.15);g.x+=.5*mod(floor(g.y),2.);vec2 f2=fract(g)-vec2(.5,.15);float plate=smoothstep(.62,.40,length(f2*vec2(1.,.8))),belly=smoothstep(.25,.75,low);vec3 hide=uP[6]*(.20+.30*noise(g*2.))*(.55+.6*plate);col=lit(hide,F,1.)*1.3+heat(.50+.28*pulse+.2*uMusic.x)*((1.-plate)*.55+belly*.75)+(uP[1]*.25+uP[3]*.55)*pow(1.-sat(dot(F,V)),2.4);`;

export function lavaFlume(song) {
  // What the board does: dives into the canyon, leaps over a river that broke the road, goes around a duck, floats up when nothing has weight, and flies through the coils of a serpent.
  const ride = moves(song, 'lavaFlume', [{ bar: 0, from: 12, visit: 0 }, { bar: 5, beats: 4, up: 8, visit: 0 }, { bar: 8, beats: 4, side: -6, visit: 0 }, { bar: 1, beats: 10, up: 12, spin: -1, stay: .4, visit: 1 }, { bar: 4, beats: 2, shake: .8, visit: 1 }, { bar: 5, beats: 6, side: 6, visit: 1 }, { bar: 0, from: 13, visit: 2 }, { bar: 3, beats: 12, up: 13, spin: 1, visit: 2 }, { bar: 7, beats: 4, side: 6, visit: 2 }]);
  const stays = visits(song, 'lavaFlume'), low = d => Math.abs(ride(d)[1]) < .5 && Math.abs(ride(d)[0]) < 1, at = list => stays.flatMap(v => (list[v.n] || []).map(t => v.from + t * SPEED).filter(d => low(d) && d < v.to - 50)), broken = ride.list.filter(m => m.up && !m.spin && !m.dive), coils = ride.list.filter(m => m.spin && m.n === 2), ducks = ride.list.filter(m => m.side), slams = ride.list.filter(m => m.shake);
  const falls = at([[6.9, 19.2], [], [3.1]]), jumps = at([[14.7], [], []]);
  const r = rand(1669), w = world({
    palettes: PALETTES, fog: [96, 300], ride, board: 'mix(uP[4],uP[3],.5)', passes: [...falls, ...jumps, ...slams.map(m => m.mid), ...coils.flatMap(m => [.35, .5, .65].map(k => m.from + (m.to - m.from) * k))],
    haze: `return mix(uP[2]*.90+uP[3]*.05,uP[0]*.9+uP[7]*.14,smoothstep(.0,.26,d.y));`,
    turn: d => .26 * Math.sin(d * .0056 + 1) + .09 * Math.sin(d * .0149), climb: d => .05 * Math.sin(d * .0079) + .02 * Math.sin(d * .0203), bank: d => -.10 * Math.cos(d * .0056 + 1) - .04 * Math.cos(d * .0149),
  });
  // Where the road is broken away, in road distance: back comes how far it is to the nearest edge, more than 0 inside the gap.
  const GAP = `float hole(float x,float d){float k=-99.;${broken.map(m => `k=max(k,${((m.to - m.from) * .25).toFixed(1)}-abs(d-${m.mid.toFixed(1)}));`).join('')}return k+2.5*(noise(vec2(x*.45,d*.35))-.5)+1.2*(noise(vec2(x*1.4,d*1.1))-.5);}\n`;
  w.glsl += `#define KEY normalize(vec3(-.48,.72,.24))\n` + LIGHT + MOVE + PAINT + GAP; w.move = IMP + MOVE + GAP; const HIT = k => `hitLight(0.,vS,1.)*${k}`, SIDE = [1, -1], FOUNDRY = `step(.5,uVisit)*step(uVisit,1.5)`;
  riders(w, r, song, { ground: () => -.45, home: 8.3, roam: .7, ride });

  // The lava. On the first visit a split runs ahead of the player and opens it.
  strip(w, { left: -62, right: 62, y: LAVA, across: 30, height: SWELL, paint: `
    float e=abs(x),open=uVisit<.5?smoothstep(-6.,40.,uStay*125.-s):1.,mid=smoothstep(8.,0.,abs(e-18.)),hot=(.25+.55*mid+.35*uMusic.x*uLife)*open;col=lava(vec2(x,d),hot,V)*mix(.30,1.,open);col+=uP[1]*pow(sat(dot(reflect(-V,N),KEY)),20.)*.10;col+=shine(vec3(x,vP.y,s))*.12;col*=mix(.62,1.,smoothstep(2.,40.,s));` });
  // The shelf: the tops of six-sided columns. In the gap it's gone.
  strip(w, { left: -SHELF, right: SHELF, y: -.5, across: 12, paint: `
    float k=hole(x,d);if(k>0.)discard;float e=abs(x);vec4 h=hexes(vec2(x,d)/2.05);float id=hash2(h.zw*3.1+.7),rim=rim6(h.xy),n=noise(vec2(x,d)*2.1)*.6+noise(vec2(x,d)*6.)*.4;vec3 N2=normalize(vec3((id-.5)*.22,1.,(fract(id*7.)-.5)*.22)),c=uP[6]*(.34+.34*n)*(.65+.6*id);c=mix(c,uP[6]*.75,smoothstep(.10,.04,rim)*.5);c*=1.-.85*smoothstep(.045,.015,rim);
    col=lit(c,N2,.35);col+=heat(.5+.3*uMusic.x+.4*uTension)*smoothstep(.05,.0,rim)*smoothstep(.45,.75,noise(vec2(x*.13,d*.05)+3.))*smoothstep(5.,8.,e)*(.35+.65*uLife);col+=shine(vec3(x,-.5,s))*(.22+.4*n);col+=heat(.75)*smoothstep(-2.2,-.1,k)*.9+uP[3]*.20*smoothstep(7.,10.6,e);col+=hitLight(0.,s,1.)*exp(-e*.1)*.14;col*=mix(.7,1.,smoothstep(0.,36.,s));` });
  strip(w, { left: -4.7, right: 4.7, y: 0, clear: true, order: 3, paint: `
    if(hole(x,d)>-1.)discard;float e=abs(x),ln=fwidth(x),n=noise(vec2(x*2.,d*.6));col=mix(uP[6],uP[0],.5)*(.13+.12*n);a=.92;col+=uP[5]*.40*laneLines(x,ln);float on=step(s,uMeter*150.);col+=mix(uP[3],uP[5],on)*smoothstep(.2+ln,.05,abs(e-4.5))*(1.1+1.7*on);col+=hitLight(x,s,0.);` });

  // Columns. The ones along the shelf stay put. The walls of the canyon jump with the music: low ones with the bass, high ones with the strings.
  const column = new THREE.CylinderGeometry(1, 1.02, 1, 6, 1).translate(0, -.5, 0), edge = [], walls = []; for (let i = 0; i < 150; i++) for (const s of both) { edge.push({ at: [s * (SHELF + .2 + r() * .5), -.45 - r() * .5, i * 2 + r() * .5, r()], size: [1.15, 4.4, 1.15, 0], r: [r(), s, 0, 0] }); if (r() < .55) edge.push({ at: [s * (SHELF + 1.8 + r() * .7), -1.5 - r() * 1.3, i * 2 + r(), r()], size: [1.1, 4, 1.1, 0], r: [r(), s, 0, 0] }); }
  for (const s of both) for (const [x0, rows, R, low2, high2, band] of [[BANKS, 3, 1.9, 3, 15, 0], [BANKS + 9, 3, 2.7, 15, 31, 1], [BANKS + 21, 2, 4.4, 30, 48, 2]]) for (let k = 0; k < rows; k++) for (let i = 0; i < 300 / (R * 1.74); i++) walls.push({ at: [s * (x0 + k * R * 1.5 + r() * .3), low2 + (high2 - low2) * ((k + r() * 1.1) / rows) ** 1.1, (i + (k % 2) / 2) * R * 1.74, .52], size: [R, 62, R, 0], r: [r(), s, band, Math.floor(r() * 9)] });
  const BASALT = `vec3 F=facet(vW,V),P=vQ+vR.x*40.;float top=step(.5,N.y),y=vQ.y,join=smoothstep(.10,.03,abs(fract(y*.26+vR.x*7.)-.5)*3.8),n=grain(P*.9);vec3 c=uP[6]*(.42+.62*n)*(.75+.5*vR.x)*(1.-.45*join*(1.-top));`;
  prop(w, { shape: column, items: edge, paint: BASALT + `col=lit(c,mix(F,N,top),.9)+uP[3]*.22*(1.-top)*smoothstep(-.5,-4.,y);col+=${HIT('.12')};` });
  prop(w, { shape: column, items: walls, vertex: `float b=R.z<.5?uMusic.x:R.z<1.5?uMusic.y:uMusic.z,e=uBar*4.,turn=floor(e),hit=mix(hash(turn-1.+R.w*3.7),hash(turn+R.w*3.7),smoothstep(0.,.35,fract(e))),wave=.5+.5*sin(uBar*TAU-A.z*.021+R.y);A.y+=(hit*b*(.25+uLife)*(5.+2.*R.z)+wave*1.6)*(1.-.5*loose())+loose()*(2.+6.*R.x)*sin(uTime*.5+R.x*20.)*.5;`, paint: BASALT + `
    float h=vW.y-vW.y+vQ.y,st=${FOUNDRY};col=lit(c,mix(F,N,top),.8*exp(-max(0.,-vQ.y*0.)))+uP[1]*.10*pow(1.-sat(dot(F,V)),3.);if(st>.5){vec3 m=steel(vec2(atan(vU.x,vU.z)*vR.w*.25+vR.x*9.,y*.45),F,V);col=mix(col,m*(.55+.5*n),.85*(1.-top)+.5*top);}col+=mix(uP[3],uP[4],.3)*top*smoothstep(.1,.9,hash(vR.w+floor(uBar*4.)))*(.10+.35*uLife)*(.4+.6*uPulse.y);col+=${HIT('.12')};` });

  // Surfers. They keep their balance with their arms, carve across the river, and every two bars one of them jumps with a full turn.
  const waves = []; for (let i = 0; i < 22; i++) { const s = SIDE[i % 2]; waves.push({ at: [s * (17.5 + (r() - .5) * 3), LAVA, i * 300 / 22 + r() * 5, 0], size: [2.0, 2.0, 2.0, 0], r: [r(), s, r(), 15 + r() * 9] }); }
  prop(w, { shape: surfer(), items: waves, double: true, vertex: `
    s=mod(A.z-uCam+uTime*R.w,uLoop)-26.;float t=uTime*(1.1+.5*R.z)+R.x*20.,d0=s+uCam,e=uBar*.5+R.x*7.,k=fract(e),go=step(hash(floor(e)+R.x*13.),.45),air=go*sat(1.-abs(k-.18)/.18),hop=air*(2.-air),free=loose(),carve=sin(t);A.x+=3.2*carve;A.y+=swell(A.x,d0)+.35+hop*4.4+free*(5.+9.*R.z+1.2*sin(uTime*.7+R.x*9.));
    float low=.20+.16*sin(t*2.)+.25*air;if(is(part,10.)||is(part,11.))swing(q,n,vec3(.26,1.36,0.),-.62);if(is(part,12.)||is(part,13.))swing(q,n,vec3(-.26,1.36,0.),.62);if(part<17.5)q.y-=low*(part<9.5||part>13.5?1.:smoothstep(0.,1.4,q.y));
    if(part<17.5){q*=.5;imp(q,n,part,vec4(.95+.5*sin(t*2.3)+.6*air,.35+.3*sin(t*3.1),1.05-.5*sin(t*2.3+.6)+.6*air,.35),vec4(.35,.5,.35,.5),vec4(.6*R.y*-1.+.4*sin(t*.7),.1*sin(t*3.),.30+.15*sin(t*2.)-.2*air,.35+.5*air),t);q*=2.;}
    mat2 M=rot(.20*sin(t+1.)+.35*air);q.xy=M*q.xy;n.xy=M*n.xy;M=rot(.16*cos(t*1.3)+free*uTime*.35*(R.z-.5)*3.);q.yz=M*q.yz;n.yz=M*n.yz;yaw=-R.y*(1.15+.35*carve)+go*smoothstep(.0,.36,k)*TAU*step(k,.36)+free*uTime*.25*(R.x-.5)*3.;`, paint: DEVIL('vR.x', 1.1) + `if(is(vPart,18.)){vec2 p=vU.xz;float st=step(.5,fract(abs(vU.x)*1.4));col=lit(mix(uP[6]*.6,mix(uP[8],uP[9],step(.5,vR.z))*.55,st*step(.5,N.y)),F,1.)*1.2+heat(.7)*smoothstep(-.02,-.16,vU.y)*.7;}col+=${HIT('.16')};` });
  // The wake behind each of them, and drops that leap out of the lava everywhere.
  prop(w, { shape: new THREE.PlaneGeometry(1, 1, 1, 6).rotateX(-Math.PI / 2).translate(0, 0, .5), items: waves, glow: true, order: 3, vertex: `s=mod(A.z-uCam+uTime*R.w,uLoop)-26.;float t=uTime*(1.1+.5*R.z)+R.x*20.,z=position.z*9.;A.x+=3.2*sin(t-z*.07);A.y+=swell(A.x,s+uCam)+.35;q=vec3(position.x*(1.2+z*.30),0.,z);if(loose()>.1)q*=0.;`, paint: `float e=abs(vU.x)*2.;col=heat(.72)*smoothstep(.25,.0,abs(e-.80))*pow(1.-vU.z,1.5)*.9;` });
  const drops = []; for (let i = 0; i < 260; i++) { const s = SIDE[i % 2]; drops.push({ at: [s * (11.5 + r() * 15), LAVA, r() * 300, 0], size: [1, 1, 1, 0], r: [r(), s, r(), r()] }); }
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), items: drops, glow: true, order: 6, vertex: `float e=uTime*(.55+.5*R.z)+R.x*9.,turn=floor(e),k=fract(e)*1.25,free=loose();A.x+=(hash(turn+R.w*9.)-.5)*5.*k;A.y+=swell(A.x,A.z)+k*(7.+8.*R.w)*(1.-.7*free)-k*k*12.*(1.-free)+free*k*6.;float v=(7.+8.*R.w)-24.*k;q=vec3(position.x*(.26+.20*R.w),position.y*(.30+.035*abs(v)),0.)*step(k,1.1);`, paint: `col=heat(.95)*smoothstep(1.,.15,length(vU.xy)*2.)*1.5;` });
  // Blisters of glass swell up at the edge of the shelf and burst.
  const blisters = []; for (let i = 0; i < 46; i++) { const s = SIDE[i % 2]; blisters.push({ at: [s * (11.9 + r() * 4), LAVA, i * 300 / 46, 0], size: [1, 1, 1, 0], r: [r(), s, r(), .7 + r() * .9] }); }
  prop(w, { shape: ball(1, 0, 0, 0, 14), items: blisters, double: true, vertex: `float e=uTime*(.28+.16*R.z)+R.x*9.,k=fract(e),grow=pow(sat(k/.86),.6),pop=smoothstep(.86,.93,k);A.y+=swell(A.x,A.z)+loose()*k*9.;q*=R.w*grow*(1.+.5*pop)*vec3(1.,1.15+.25*sin(uTime*6.+R.x*9.)*grow,1.);q.x+=.12*sin(uTime*5.+position.y*3.+R.x*20.);if(k>.94)q*=0.;`, paint: `vec3 F=dot(N,V)<0.?-N:N;float e=uTime*(.28+.16*vR.z)+vR.x*9.,k=fract(e),f=1.-sat(dot(F,V));if(k>.86&&noise3(vU*4.+vR.x*9.)<(k-.84)*9.)discard;col=heat(.45+.5*f+.2*noise3(vU*3.+uTime))*(.5+.7*f)+vec3(1.,.9,.75)*pow(sat(dot(reflect(-V,F),KEY)),16.)*.8;` });
  // Dark plates of crust float by, tip over, break in two and sink. At 2:32 they are blocks as big as cars, and melt at the corners.
  const crust = []; for (let i = 0; i < 64; i++) { const s = SIDE[i % 2], k = 1.1 + r() * 1.7; crust.push({ at: [s * (13 + r() * 12), LAVA, i * 300 / 64 + r() * 3, r() * 6], size: [k, .75 + r() * .6, k, 0], r: [r(), s, r(), r()] }); }
  const halves = both.map(s => { const g = slab(1, .9, 2, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getX(i) * s < 0) p.setX(i, .06 * Math.sin(p.getZ(i) * 9)); g.computeVertexNormals(); return [g, s > 0 ? 0 : 1]; });
  prop(w, { shape: kit(halves), items: crust, double: true, vertex: `float e=uTime*(.13+.10*R.z)+R.x*9.,k=fract(e),sd=part<.5?1.:-1.,tear=smoothstep(.45,.85,k),melt=smoothstep(.80,1.,k),late=step(1.5,uVisit)*smoothstep(9.,10.5,uStay)*smoothstep(15.5,13.,uStay),free=loose();s+=uTime*0.;q*=smoothstep(0.,.10,k)*(1.+late*.9);q.y*=1.+late*1.3;q.x+=sd*tear*(.5+.9*R.z)*B.x;mat2 M=rot(sd*tear*.55+.14*sin(uTime*1.7+R.x*20.));q.xy=M*q.xy;n.xy=M*n.xy;M=rot(.16*sin(uTime*1.3+R.w*20.)+free*uTime*(R.z-.5));q.yz=M*q.yz;n.yz=M*n.yz;A.y+=swell(A.x,A.z)+.15-melt*1.6*(1.-free)+late*.5+free*(3.+14.*R.w+sin(uTime*.6+R.x*9.));`, paint: `
    vec3 F=facet(vW,V);float n=grain(vU*3.+vR.x*9.),k=fract(uTime*(.13+.10*vR.z)+vR.x*9.);col=lit(uP[6]*(.30+.55*n),F,1.1)*1.15;col+=heat(.55+.4*n)*smoothstep(.15,-.45,vU.y)*.9+heat(.9)*smoothstep(.07,.0,abs(noise3(vU*2.+vR.x*9.)-.5))*(.25+.75*smoothstep(.4,.9,k))*.8+heat(.8)*smoothstep(.75,1.,k)*.6;` });

  // Devils on holiday. One foot taps along, the cup goes to the mouth, and the parasol turns.
  const beach = []; for (let i = 0; i < 5; i++) for (const s of both) beach.push({ at: [s * (20.5 + r() * 2.5), LAVA + 1.3, i * 60 + (s > 0 ? 12 : 40), -s * (.5 + r() * .5)], size: [1.55, 1.55, 1.55, 0], r: [r(), s, r(), r()] });
  prop(w, { shape: bather(), items: beach, double: true, vertex: `
    float t=uBar*4.,sip=smoothstep(.55,.75,fract(uBar*.25+R.x))*smoothstep(1.,.85,fract(uBar*.25+R.x)),wavee=step(.5,hash(floor(uBar*.5)+R.x*9.))*smoothstep(80.,40.,s),free=loose();if(is(part,20.)){vec3 o=vec3(-1.6,5.6,-.7)*1.55;q-=o;mat2 M=rot(uTime*.5+R.x*9.);q.xz=M*q.xz;n.xz=M*n.xz;q.y-=.15*length(position.xz-vec2(-1.6,-.7))*sin(uTime*2.+atan(position.x+1.6,position.z+.7)*3.);q+=o;}
    if(part<17.5){q=q/1.55;imp(q,n,part,vec4(.25+1.05*sip,.3+1.55*sip,mix(2.3,1.7+.5*sin(uTime*8.),wavee),mix(1.9,.4,wavee)),vec4(1.25,.45+.25*abs(sin(t*3.14159)),1.25,.55),vec4(R.y*.5+.35*sin(uTime*.6+R.x*9.),.12*sin(t*1.5708),-.78,.35+.3*sin(uTime*2.)),t);q.y-=.18;q.z-=.35;q*=1.55;}
    A.y+=.18*sin(uTime*.9+R.x*9.)+free*(3.+5.*R.z);mat2 M=rot(.03*sin(uTime*.8+R.x*9.)+free*.3*sin(uTime*.4+R.z*9.));q.xy=M*q.xy;n.xy=M*n.xy;`, paint: DEVIL('vR.x', .8) + `
    if(is(vPart,18.)){float top=step(.5,N.y);col=lit(uP[6]*(.45+.5*grain(vU*2.)),mix(facet(vW,V),N,top),.9)+uP[3]*.3*smoothstep(-.8,-4.,vU.y);}if(is(vPart,19.)||is(vPart,21.)||is(vPart,14.)){col=lit(is(vPart,21.)?mix(mix(uP[8],uP[9],step(.5,vR.z))*.6,vec3(.5,.46,.42),step(.5,fract(vU.x*3.2))):is(vPart,14.)?uP[5]*.8:uP[5]*.6,F,.6)*1.25;}if(is(vPart,20.)){float a3=atan(vU.x+1.6,vU.z+.7)/TAU;col=lit(mix(mix(uP[8],uP[9],step(.5,vR.w))*.75,vec3(.55,.50,.46),step(.5,fract(a3*8.))),F,.7)*1.3;}col+=${HIT('.16')};` });

  // Crabs of rock on the edge of the shelf. They scuttle sideways, and raise and snap their claws when a bike comes by.
  const crabs = []; for (let i = 0; i < 18; i++) { const s = SIDE[i % 2]; crabs.push({ at: [s * (9.9 + r() * .6), -.5, i * 300 / 18 + r() * 6, -s * 1.3], size: [.78, .78, .78, 0], r: [r(), s, r(), r()] }); }
  prop(w, { shape: crab(), items: crabs, double: true, vertex: `float t=uTime*.55+R.x*20.,run=sin(t)+.35*sin(t*2.7),v=cos(t),free=loose(),b=min(abs(uBike[0].z-s)+abs(uBike[0].x-A.x),abs(uBike[4].z-s)+abs(uBike[4].x-A.x)),scared=smoothstep(22.,8.,b);s+=run*4.;float ph=uTime*15.;if(part>.5&&part<6.5){float i=mod(part-1.,3.),sd=part<3.5?1.:-1.,step1=sin(ph+i*2.1+sd)*sat(abs(v)+.15);float far=sat((abs(position.x)-.7)/1.3);q.y+=max(step1,0.)*.45*far;q.x+=cos(ph+i*2.1+sd)*.25*far*sat(abs(v)+.15);}
    if(part>6.5&&part<8.5){float sd=part<7.5?1.:-1.,snap=step(.5,fract(uBar*4.+R.x))*.18;tip(q,n,vec3(sd*.62,.7,.35),(.15+.95*scared)+.25*sin(uTime*3.+sd+R.x*9.));if(position.z>2.05)q.y+=(position.y>1.3?1.:-1.)*snap*.4;}q.y+=.06*sin(ph*2.)*sat(abs(v))+.10*scared*abs(sin(uTime*9.));A.y+=free*(2.+6.*R.z);mat2 M=rot(free*uTime*(R.x-.5)*2.);q.yz=M*q.yz;n.yz=M*n.yz;if(hole(A.x,s+uCam)>-1.5)q*=0.;`, paint: `
    vec3 F=dot(N,V)<0.?-N:N;float n=grain(vU*5.+vR.x*9.),k=smoothstep(.09,.02,abs(noise3(vU*3.+vR.x*9.)-.5));vec3 c=is(vPart,0.)?uP[6]*(.5+.6*n):mix(uP[3]*.45,uP[6],.35)*(.7+.5*n);col=lit(c,is(vPart,0.)?facet(vW,V):F,.9)*1.35+heat(.6+.3*uPulse.x)*k*step(vPart,.5)*.8+uP[1]*.25*pow(1.-sat(dot(F,V)),2.5);if(is(vPart,9.))col=mix(uP[4],uP[5],.3)*(1.3+.5*uPulse.y);col+=${HIT('.16')};` });

  // Lava pours out of the walls. On the second visit there are steel pipes along the canyon, and the slag runs out where they burst.
  const spouts = []; for (let i = 0; i < 6; i++) for (const s of both) spouts.push({ at: [s * (BANKS - 1.9), 0, i * 50 + (s > 0 ? 8 : 32), -s * Math.PI / 2], size: [1, 1, 1, 0], r: [r(), s, r(), 9 + r() * 7] });
  const POUR = `float x2=vU.x*2.,y=vU.y,n=noise(vec2(x2*3.+vR.x*9.,y*7.+uTime*3.2))*.6+noise(vec2(x2*8.,y*16.+uTime*5.5))*.4,edge=1.-smoothstep(.62,1.,abs(x2)+.30*(n-.5)*(1.3-y));`;
  prop(w, { shape: new THREE.PlaneGeometry(1, 1, 4, 10).translate(0, .5, 0), items: spouts, double: true, vertex: `float tall=R.w+3.6;q=vec3(position.x*(5.2-1.6*position.y)*(1.+.08*sin(uTime*3.+position.y*9.)),${LAVA.toFixed(1)}+position.y*tall,1.9*(1.-pow(position.y,2.2))+.4*sin(position.x*6.+position.y*5.-uTime*4.)*.3);`, paint: POUR + `if(edge<.35)discard;col=heat(.40+.45*n+.18*edge+.12*uMusic.x)*(.75+.25*edge);col=mix(col,uP[6]*.25,smoothstep(.62,.72,noise(vec2(x2*2.+5.,y*4.+uTime*2.4)))*.7);` });
  const splash = spouts.flatMap(p => [0, 1, 2].map(i => ({ ...p, r: [r(), p.r[1], i / 3, r()] })));
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), items: splash, clear: true, order: 4, vertex: `float k=fract(uTime*.55+R.z+R.x*.2);yaw=0.;A.x-=R.y*(1.5+k*3.);A.y=${LAVA.toFixed(1)}+1.+k*6.;q=vec3(rot(R.w*6.+k)*position.xy*(3.+6.*k),0.);n.x=k;`, paint: `float l=length(vU.xy)*2.,k=fract(uTime*.55+vR.z+vR.x*.2),f=noise(vU.xy*4.+vR.xw*20.+uTime*.4)*.6+noise(vU.xy*9.)*.4;col=mix(uP[2]*.8+uP[7]*.10,uP[3],.35*(1.-k));a=smoothstep(1.,.2,l+.7*(f-.5))*.34*(1.-k)*smoothstep(0.,.1,k);` });
  const lines = []; for (let i = 0; i < 24; i++) for (const s of both) lines.push({ at: [s * (BANKS - 2.6), 9.5, i * 12.5 + 6, s > 0 ? 0 : Math.PI], size: [1, 1, 1, 0], r: [r(), s, i % 3, i] });
  prop(w, { shape: kit([[new THREE.CylinderGeometry(1.7, 1.7, 12.6, 16, 1, true).rotateX(Math.PI / 2), 0], ...[-6.0, 6.0].map(z => [new THREE.CylinderGeometry(2.15, 2.15, .55, 16).rotateX(Math.PI / 2).translate(0, 0, z), 1]), ...Array.from({ length: 8 }, (_, i) => [pearl(.17, Math.cos(i / 8 * TAU) * 1.92, Math.sin(i / 8 * TAU) * 1.92, 5.66), 2]), [box(.7, 9, .9, 1.6, -4.5, 3), 1], [tube(.5, .5, 1.4, -1.0, 2.1, 0, 10), 1], [hoop(1.15, .14, 0, 0, 0, 20, 6).rotateX(Math.PI / 2).translate(-1.0, 3.0, 0), 3], ...[0, 1, 2].map(i => [box(2.2, .12, .16, 0, 0, 0).rotateY(i * Math.PI / 3).translate(-1.0, 3.0, 0), 3])]), items: lines, vertex: `if(is(part,3.)){vec3 o=vec3(-1.,0.,0.);q-=o;mat2 M=rot((uBar*TAU*.5+R.x*9.)*(R.x<.5?1.:-1.));q.xz=M*q.xz;n.xz=M*n.xz;q+=o;q.y+=.25*sin(uTime*2.+R.x*9.);}q.xy*=1.+.03*uPulse.x*step(part,.5);A.y+=.12*sin(uTime*13.+R.w)*uPulse.x-(1.-${FOUNDRY})*60.;`, paint: `
    vec3 m=steel(vec2(atan(vU.y,vU.x)*1.6,vU.z*.8+vR.w*12.5),N,V);col=m*1.05;if(is(vPart,1.))col=metal(uP[6]*1.1,N,V,.7);if(is(vPart,2.))col=metal(uP[5],N,V,.6);if(is(vPart,3.))col=lit(uP[3]*.8,N,.6)*1.3;col+=heat(.5)*.35*smoothstep(.55,.75,noise(vec2(vU.z*.5+vR.w*6.,atan(vU.y,vU.x)*2.)))*step(vPart,.5)*(.6+.6*uPulse.x);col+=${HIT('.14')};` });

  // ---- THE REST OF THE WORLD GOES HERE
  sky(w, `float h=d.y/max(.05,length(d.xz));col=mix(uP[2],uP[0],smoothstep(.0,.26,h));` );
  return w;
}
