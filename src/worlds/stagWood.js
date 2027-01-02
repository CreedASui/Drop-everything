// A deep forest at night. A pack of silver wolves runs along on both sides of the road and leaps over the roots. At the far end a stag
// as tall as a mountain walks before the moon, one step with every bar. A whole forest grows on its back, its antlers are trees, and on
// the drop the road runs between its legs. On the way the board goes through a hollow trunk while the pack runs on top of it, under a tree
// that falls, over another one, around an oak full of ribbons, and between the antlers of a giant that sleeps under the road.
import * as THREE from 'three';
import { world, prop, strip, sky, rand, visits, SPEED } from '../shaders.js';
import { kit, ball, pearl, sheet, stalk, turned, loft, ramp, curve } from '../kit.js';
import { moves } from '../rides.js';
import { wolf, hull, leaves, tuft, GALLOP, COAT, FACING } from './the-wolves-of-may-parts.js';

const PALETTES = [
  // shadow, moonlight, mist, glow, bright glow, moss, bark, ribbon, leaves
  ['#18303a', '#e9e0cc', '#4e6e6c', '#dd8430', '#ffcf8c', '#40584a', '#503c2e', '#d2142a', '#a85a22'],     // bronze fern and deep spruce
  ['#122848', '#dcecff', '#2c6c82', '#35cfc6', '#b4fff0', '#2c766e', '#3a4058', '#d8162e', '#5c9ea4'],     // moonlit teal and silver
];
const TAU = Math.PI * 2, both = [-1, 1], W = TAU / 300, FAR = 258, BAR = 1.82, LOG = 58;      // one turn of the hills in road units, where the stag waits, how long a bar is in seconds, and how long the hollow trunk is

// How high the ground is. It falls and rises like a sleeping animal, and climbs towards the trees.
const smooth = k => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
const ground = (x, d) => { const e = Math.abs(x); return -.35 + smooth((e - 7.5) / 9) * (.7 * Math.sin(d * W * 4 + x * .21) + .45 * Math.sin(d * W * 9 - x * .33 + 1)) + Math.max(0, e - 22) ** 1.35 * .055; };
const HILL = `(-.35+smoothstep(7.5,16.5,abs(x))*(.7*sin(d*${(W * 4).toFixed(8)}+x*.21)+.45*sin(d*${(W * 9).toFixed(8)}-x*.33+1.))+pow(max(abs(x)-22.,0.),1.35)*.055)`, RISE = `float hill(float x,float d){return ${HILL};}`, UNDER = `(1.-smoothstep(8.5,5.5,abs(x-boardAt(d-uCam).x))*smoothstep(.1,.6,abs(boardAt(d-uCam).x)))`;      // the ground lies flat where the board swings out over it

// Used by everything that moves with the pack. The lists say where the hollow trunk, the trunk to jump over and the sleeping giant are on
// each visit, and `aside` where something stands in the way of one side: [place, side].
const PACK = (hollow, over, giant, aside) => RISE + GALLOP + FACING + /* glsl */`
const float HOLLOW[3]=float[3](${hollow}),OVER[3]=float[3](${over}),GIANT[3]=float[3](${giant});const vec2 ASIDE[2]=vec2[2](${aside});
const float LANE[8]=float[8](9.2,13.,9.8,16.5,11.2,19.5,13.8,10.2),LEAD[8]=float[8](13.5,24.,35.,45.,57.,70.,84.,100.);
int now3(){return int(min(uVisit,2.)+.5);}
// Wolf i on one side runs in its own lane, and comes out of the woods when it's called.
float called(float i,float sd){float k=i+(sd<0.?.5:0.),t0=i<.5?(sd>0.?smoothstep(.2,1.4,uStay):smoothstep(5.0,5.9,uStay)):i<1.5?smoothstep(5.1,6.1,uStay):smoothstep(6.5+k*.5,8.+k*.5,uStay),t1=i<.5&&sd>0.?1.:max(1.-smoothstep(.5+k*.1,2.2+k*.1,uStay),smoothstep(13.4+k*.35,15.+k*.35,uStay)),t2=smoothstep(.1+k*.14,1.5+k*.14,uStay);
 return (uVisit<.5?t0:uVisit<1.5?t1:t2)*(i<.5&&sd>0.?1.:smoothstep(k*.07,k*.07+.16,uLife));}
// Some of them leap over the board to the other side. This goes from 0 to 1 while they do.
float across(float i,float sd){float t=uStay-(sd<0.?.45:0.);if(uVisit<.5)return abs(i-1.)<.5?smoothstep(11.2,12.4,t):0.;if(uVisit<1.5)return i<.5?(sd>0.?smoothstep(11.6,12.8,t):0.):abs(i-2.)<.5?smoothstep(22.6,23.8,t):0.;return abs(i-1.)<.5?smoothstep(6.3,7.5,t):abs(i-2.)<.5?smoothstep(20.,21.2,t):0.;}
// x, how far ahead, and how far it is out of the woods. In the duel of the last visit the two sides take turns to lead.
vec3 pack(float i,float sd){int n=int(i+.5);float h=hash(i*3.7+sd),h2=hash(i*9.1+sd*2.),t=uTime*(.30+.25*h)+h2*40.,on=called(i,sd),duel=step(1.5,uVisit)*sin(uBar*TAU*.25)*sd*9.,s=LEAD[n]+(sd<0.?5.5:0.)+5.*sin(t)+duel*(.4+.6*h)-(1.-on)*16.;s=max(s,11.)-max(0.,1.-on)*9.;float x=sd*(1.-2.*across(i,sd))*(LANE[n]+.9*sin(t*1.3+h*9.)+(i<.5&&sd<0.?3.4:0.));
 x+=sign(x)*max(0.,sign(x)*boardAt(s).x)*1.05;for(int k=0;k<2;k++){float m=(uCam+s-ASIDE[k].x)/22.;x+=ASIDE[k].y*step(0.,x*ASIDE[k].y)*5.5*exp(-m*m);}return vec3(mix(sd*42.,x,on),s,on);}
// Roots lie across the way of the pack twice in every bar: how far it is to the next one.
float toRoot(float s){return (fract((uBar+s/(uSpeed*${BAR}))*2.+.5)-.5)*${(BAR / 2).toFixed(3)}*uSpeed;}
// Is this place on the hollow trunk? From 0 to 1, with the way up and down.
float onTrunk(float d){float a=HOLLOW[now3()];return smoothstep(a-15.,a+1.,d)*(1.-smoothstep(a+${LOG - 1}.,a+${LOG + 15}.,d));}
// Puts a point of a wolf into the world. q becomes its place next to the wolf, and the rest is where the wolf is and where it's heading.
void wolfAt(float i,float sd,float size,float h,float part,inout vec3 q,inout vec3 n,out vec3 at,out float heading,out float on){
 vec3 w=pack(i,sd);float s=w.y,d=uCam+s,k=across(i,sd),hop=4.*k*(1.-k),top=abs(w.x)<16.?onTrunk(d):0.,dr=toRoot(s),up=max(0.,1.-dr*dr/110.)*(1.-top)*(1.-hop),far=(d-OVER[now3()])/19.,big=max(0.,1.-far*far)*step(abs(w.x),22.);on=w.z;
 float x=mix(w.x,sign(w.x)*5.4,top),climb=4.*top*(1.-top),y=mix(hill(x,d),13.1,top)+climb*2.2+up*(2.7+1.1*h)*(1.-big)+big*6.6+hop*6.2,air=max(max(up,big),max(hop,climb)),look=sd*(1.-2.*k)*1.6*smoothstep(.0,.22,sin(uBar*TAU*.5+i*2.4+sd)-.55)*step(.25,hash(floor(uBar*.5+(i*2.4+sd)/TAU)*3.+i));
 gallop(q,n,part,uBar*4.+h*.6,1.,smoothstep(.05,.55,air),look*(1.-air),0.);hinge(q,n,vec2(0.,1.5),clamp(-dr*.045,-.34,.34)*step(.001,up)*(1.-big)+clamp(-far*.5,-.5,.5)*step(.001,big)+(.5-k)*hop*.9);q*=size;at=vec3(x,y,s);heading=3.14159+sd*(1.-2.*k)*(.34+.16*cos(uTime*(.30+.25*hash(i*3.7+sd))*1.3+i))+sd*hop*.75;}
// A root, an antler or a tree sways after every step of the stag, and swings on.
float shaken(float late){float f=max(fract(uBar)-late,0.);return sin(f*17.)*exp(-f*4.2);}
// Is there something big at this place? Then small things stay away.
bool taken(float x,float s,float wide){float d=uCam+s,a=HOLLOW[now3()],g=GIANT[now3()];vec2 b=boardAt(s);return d>a-7.&&d<a+${LOG + 7}.&&abs(x)<14.+wide||abs(d-g)<34.&&abs(x)<17.+wide||abs(x-b.x)<6.6+wide&&abs(b.x)>.3&&b.y<4.;}
`;
const LIGHT = /* glsl */`
// The moon stands at the far end and behind the trees on the left. Everything has a bright edge towards it.
vec3 lit(vec3 c,vec3 N,float h){return c*(uP[0]*(1.25+.95*N.y)+uP[1]*(.05+.66*sat(dot(N,normalize(vec3(-.62,.66,.36))))+.50*sat(dot(N,normalize(vec3(.10,.55,-.82)))))+uP[2]*.30*sat(.35-N.y));}
vec3 edge(vec3 N,vec3 V){return uP[1]*pow(1.-sat(dot(N,V)),3.)*sat(.6+.6*N.y);}
// Shafts of moonlight fall between the trunks. Whatever runs through one lights up.
float shaft(float x,float d){float k=.5+.5*cos(TAU*(d-x*.25)/50.+sin(d*${(W * 2).toFixed(6)})*1.2);return pow(k,5.);}
vec3 rough(vec3 N,vec3 p,float k){return normalize(N+k*(vec3(noise3(p),noise3(p+17.),noise3(p+31.))-.5)+k*.6*(vec3(noise3(p*3.3),noise3(p*3.3+9.),noise3(p*3.3+21.))-.5));}
vec3 bark(vec3 p,float a,float y){float n=noise(vec2(a*7.+.3*sin(y*.5),y*.32))*.55+noise(vec2(a*19.,y*.9+3.))*.45;return uP[6]*(.30+1.1*n)*(1.-.55*smoothstep(.42,.30,n));}
vec3 mossy(vec3 c,vec3 N,vec3 V,vec3 p,float much){float n=noise3(p*.8)*.55+noise3(p*2.7+5.)*.45,f=noise3(p*9.),k=smoothstep(.44,.60,n*.7+much);return mix(c*(1.-.35*smoothstep(.30,.44,n*.7+much)),uP[5]*(.20+.85*n+.45*f)+uP[5]*uP[1]*pow(1.-sat(dot(N,V)),2.)*.7,k);}
vec3 leafy(vec3 p,vec3 N,float id){return lit(mix(uP[5],uP[8],step(.42,hash(floor(p.x*1.3)+floor(p.z*1.7)*3.+id)))*(.55+.5*noise(p.xz*2.)),N,1.)*1.2;}
vec3 shelf(vec3 N,float y,float s){return mix(uP[3],uP[4],.3+.4*N.y)*(.30+.55*uLife*(.5+.5*sin(uBar*TAU-y*.8)))*passing(s)+lit(uP[3]*.4,N,1.);}
vec3 satin(float e,float along,vec3 N){float l=sat(dot(N,normalize(vec3(-.4,.75,.5))));vec3 c=uP[7]*(.30+1.0*l*l);c=mix(c,uP[7]*.35,smoothstep(.70,.78,e)*smoothstep(.90,.84,e));return c*(.75+.5*noise(vec2(along,1.)))+uP[7]*.16+vec3(1.,.62,.5)*.30*pow(l,10.);}
`;

const shelves = (at, k) => turned([[0, -.16], [.55, -.07], [.72, .05], [.45, .13], [0, .15]], 9).scale(k, k, k * .9).translate(...at);
const strand = ([x, y, z], long, wide) => sheet((u, v) => [x + (u - .5) * wide * (1 - v * .8), y - long * v, z], 1, 5);
// A trunk as thick as a tower. Its roots run out like walls, and a few limbs with leaves and hanging moss reach over to the road.
// Parts of everything that is wood: 0 bark, 1 limbs, 2 leaves, 3 hanging moss, 4 glowing shelves, 5 ribbons.
function trunk(r, way) {
  const turn = r() * 6, H = 56, wide = (a, y) => 2.7 + .32 * Math.sin(a * 11 + y * .3) + .16 * Math.sin(a * 23) + Math.exp(-Math.max(0, y) / 4.4) * (1.5 + 6.4 * (.5 + .5 * Math.cos(a * 6 + turn + .7 * Math.sin(a * 2))) ** 1.7), P = [[sheet((u, v) => { const a = u * TAU, y = H * v ** 1.75 - 2, R = wide(a, y); return [Math.sin(a) * R, y, Math.cos(a) * R]; }, 46, 16), 0]], green = [];
  for (const [y, out, z, k] of [[17, 15, 3, 1], [24, 19, -3, 1.2], [13.5, 7, -5, .7]]) {
    const limb = curve([[way * 1.5, y - 2, 0], [way * out * .35, y + 1.6 * k, z * .5], [way * out * .7, y + 2.8 * k, z], [way * out, y + 1.4, z * 1.2]]); P.push([loft(limb, t => .95 * k * (1 - .8 * t), { sides: 7, steps: 11, cap: true }), 1]);
    for (const t of [.48, .66, .82, .97]) { const q = limb.getPointAt(t); green.push(...tuft([q.x, q.y + .4, q.z], 2.3, 17, 1.7, .8, r, .55)); P.push([strand([q.x, q.y - .3, q.z], 2.2 + r() * 3.4, .28 + r() * .22), 3]); }
  }
  for (let i = 0; i < 9; i++) { const a = way * (.5 + .22 * Math.sin(i * 2.4)) + (i > 5 ? way * .9 : 0), y = 2.2 + (i % 6) * .95 + r() * .3, R = wide(a, y) + .05; P.push([shelves([Math.sin(a) * R, y, Math.cos(a) * R], 1.25 - (i % 6) * .13), 4]); }
  P.push([leaves(green, r), 2]); return kit(P);
}
// Three strands that wind around each other: a root. thick(t) is how thick all of them are together.
const strands = (line, thick, turns, steps, side = [0, 0, 1]) => [[0, .74], [2.1, .46], [4.2, .40]].map(([turn, k], i) => { const pts = []; for (let j = 0; j <= steps; j++) { const t = j / steps, c = line.getPointAt(t), T = line.getTangentAt(t), B = new THREE.Vector3().crossVectors(T, new THREE.Vector3(...side)).normalize(), A = new THREE.Vector3().crossVectors(B, T), a = turn + t * turns * TAU, o = i ? thick(t) * .64 : 0; pts.push([0, 1, 2].map(n => c.getComponent(n) + (A.getComponent(n) * Math.cos(a) + B.getComponent(n) * Math.sin(a)) * o)); } return loft(pts, t => thick(t) * k * (1 + .10 * Math.sin(t * 40 + i * 2)), { sides: i ? 7 : 10, steps: Math.round(steps * 1.5), side, cap: true }); });
// A root that rises like a finger, with a knuckle at every joint. It stands on the right side and bends over the road.
function knuckle(r) {
  const line = curve([[27, -3, 0], [25.5, 6, .6], [21.5, 13, .2], [15, 16.6, -.4], [9.6, 15.8, 0], [7.0, 12.6, .3]]), knot = (t, at) => Math.exp(-(((t - at) / .045) ** 2)), thick = t => 2.7 - 2.1 * t ** 1.1 + .6 * knot(t, .30) + .5 * knot(t, .56) + .36 * knot(t, .78), P = strands(line, thick, 1.7, 22).map(g => [g, 0]), green = [];
  for (let i = 0; i < 17; i++) { const t = .20 + i * .045, q = line.getPointAt(t), R = thick(t); if (i % 2) P.push([strand([q.x, q.y - R * .7, q.z], 1.4 + r() * 3.4, .42), 3]); else green.push(...Array.from({ length: 11 }, () => [[q.x + (r() - .5), q.y + R * .95, q.z + (r() - .5) * R], [r() - .5, .6 + r() * .5, r() - .5], 1.5 + r(), .42])); }
  P.push([leaves(green, r), 2]); for (let i = 0; i < 6; i++) { const t = .12 + i * .035, q = line.getPointAt(t); P.push([shelves([q.x - thick(t) * .9, q.y, q.z + (i % 3 - 1) * 1.1], 1 - i * .07), 4]); } return kit(P);
}
// A big root that lies across the way of the pack.
function hurdle(r) {
  const line = curve([[31, 5.5, -3], [24, 3.0, .5], [17, 1.35, -.6], [11, .95, .5], [7.6, .1, 0], [6.6, -1, .1]]), thick = t => 2.0 - 1.15 * t + .16 * Math.sin(t * 17 + 2), P = strands(line, thick, 2.4, 20, [0, 1, 0]).map(g => [g, 0]), green = []; for (let i = 0; i < 26; i++) { const t = .2 + r() * .66, q = line.getPointAt(t); green.push([[q.x, q.y + 1.3 - t * .8, q.z + (r() - .5) * .8], [r() - .5, .5 + r() * .5, r() - .5], .9 + r() * .7, .34]); }
  P.push([leaves(green, r), 2]); for (const t of [.35, .5, .68]) { const q = line.getPointAt(t); P.push([loft([[q.x, q.y, q.z], [q.x - .5, q.y + .2, q.z + 1.5], [q.x - .9, q.y - 1.4, q.z + 2.6]], k => .42 * (1 - .8 * k), { sides: 5, steps: 6 }), 0]); } return kit(P);
}
// The hollow trunk: a fallen giant with splintered ends, big enough for the road. Moonlight comes in through its knotholes: where they are
// around it (0 is the top), where along it, and how big. Parts: 0 outside, 1 inside, 2 leaves, 3 hanging moss, 4 shelves, 6 the broken ends.
const KNOTS = [[-.55, -20, 2.4], [.75, -11, 1.9], [-.9, -3, 2.0], [.25, 5, 2.6], [-.45, 13, 1.8], [.95, 19, 2.2], [-1.25, 24, 1.7]], MIDDLE = 3.2;
function hollow(r) {
  const at = (a, z, R) => [Math.sin(a) * R, MIDDLE + Math.cos(a) * R, z], inner = (a, z) => 8.9 + .30 * Math.sin(a * 7 + z * .3) + .22 * Math.sin(a * 13 - z * .21), outer = (a, z) => 10.7 + .45 * Math.sin(a * 9 + z * .12) + .25 * Math.sin(a * 21 - z * .3), torn = (a, k) => 1.4 * Math.abs(Math.sin(a * 5.5 + k)) + 2.6 * Math.abs(Math.sin(a * 2.3 + 1 + k * 2)) ** 2, span = (a, v) => -LOG / 2 - torn(a, 0) + v * (LOG + torn(a, 0) + torn(a, 1.3)), P = [], green = [];
  P.push([sheet((u, v) => { const a = u * TAU, z = span(a, v); return at(a, z, outer(a, z)); }, 54, 22), 0], [sheet((u, v) => { const a = -u * TAU, z = span(a, v); return at(a, z, inner(a, z)); }, 54, 22), 1]);
  for (const e of [0, 1]) P.push([sheet((u, v) => { const a = u * TAU, z = span(a, e); return at(a, z + (e ? 1 : -1) * .4 * Math.sin(v * Math.PI), inner(a, z) + (outer(a, z) - inner(a, z)) * v); }, 54, 3), 6]);
  for (let i = 0; i < 64; i++) { const a = (r() - .5) * 2.6, z = (r() - .5) * LOG, R = outer(a, z), q = at(a, z, R); if (i % 3) green.push(...Array.from({ length: 6 }, () => [[q[0] + (r() - .5) * 1.4, q[1] - .1, q[2] + (r() - .5) * 1.4], [Math.sin(a) + (r() - .5) * 1.4, Math.cos(a) * 1.2, r() - .5], 1.3 + r(), .4])); else P.push([strand(at(a * 1.35, z, R - .2), 1.5 + r() * 2.5, .5), 3]); }
  for (let i = 0; i < 26; i++) { const a = both[i % 2] * (1.15 + r() * .55), z = (r() - .5) * LOG * .96; P.push([shelves(at(a, z, inner(a, z) - .1), .7 + r() * .9), 4]); } for (let i = 0; i < 22; i++) { const a = (r() - .5) * 1.5, z = (r() - .5) * LOG; P.push([strand(at(a, z, inner(a, z)), .8 + r() * 1.6, .3), 3]); } P.push([leaves(green, r), 2]); return kit(P);
}
// A tall tree torn out with its roots, lying along +x, 66 long.
function timber(r) {
  const line = curve([[-4, 0, 0], [10, .5, .4], [28, .2, -.3], [46, 1.2, .2], [62, 3.2, 0]]), thick = t => 2.7 - 1.7 * t + .10 * Math.sin(t * 60), P = [[loft(line, t => thick(t) * (1 + .05 * Math.sin(t * 31)), { sides: 13, steps: 30, side: [0, 1, 0], cap: true }), 0]], green = [];
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, c = Math.cos(a), d = Math.sin(a); P.push([loft([[-2, c * 1.4, d * 1.4], [-4.5, c * 3.4, d * 3.4], [-5.2 - r() * 2, c * 6.2, d * 6.2], [-7.5, c * 7.6 + r(), d * 7.4]], t => .85 * (1 - .85 * t), { sides: 6, steps: 7, cap: true }), 0]); }
  for (let i = 0; i < 12; i++) { const t = .36 + i * .052, q = line.getPointAt(t), a = i * 2.4, up = Math.cos(a), L = 7 - 4 * t, to = [q.x + 3.4, q.y + (up > -.1 ? Math.abs(up) + .25 : up * .25) * L, q.z + Math.sin(a) * L]; P.push([loft([[q.x, q.y, q.z], [q.x + 1.2, q.y + (to[1] - q.y) * .55, q.z + (to[2] - q.z) * .5], to], k => .46 * (1 - .75 * k), { sides: 5, steps: 6, cap: true }), 1]); green.push(...tuft(to, 2.1, 20, 1.7, .8, r)); if (i % 2) P.push([strand([q.x, q.y - thick(t) * .9, q.z], 1.2 + r() * 1.6, .4), 3]); }
  P.push([leaves(green, r), 2]); for (let i = 0; i < 7; i++) { const q = line.getPointAt(.06 + i * .04); P.push([shelves([q.x, q.y - .5 + i % 2, q.z + 2.45], .9), 4]); } return kit(P);
}
// The oldest oak. People tied their ribbons to it, one for every wish.
function oak(r) {
  const wide = (a, y) => 3.5 + .4 * Math.sin(a * 7 + y * .5) + .25 * Math.sin(a * 15) + 2.3 * Math.exp(-Math.max(0, y) / 2.6) * (.45 + .55 * Math.cos(a * 5 + 1) ** 2) + 1.3 * smooth((y - 11) / 7), P = [[sheet((u, v) => { const a = u * TAU, y = -1.5 + 19 * v, R = wide(a, y); return [Math.sin(a + y * .05) * R, y, Math.cos(a + y * .05) * R]; }, 40, 15), 0]], green = [];
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + r() * .4, out = 13 + r() * 6, c = Math.sin(a), d = Math.cos(a), high = 21 + r() * 8, limb = curve([[c * 2, 14, d * 2], [c * out * .4, 19, d * out * .4], [c * out * .75, high, d * out * .75], [c * out, high + 2.5, d * out]]); P.push([loft(limb, t => 1.7 * (1 - .8 * t), { sides: 7, steps: 11, cap: true }), 1]);
    for (const t of [.45, .62, .8, 1]) { const q = limb.getPointAt(t); green.push(...tuft([q.x, q.y + .6, q.z], 2.9, 22, 1.9, .95, r, .6)); for (let k = 0; k < 3; k++) { const x = q.x + (r() - .5) * 3, z = q.z + (r() - .5) * 3, L = 2.6 + r() * 4.5; P.push([sheet((u, v) => [x + (u - .5) * .42, q.y - .2 - L * v, z], 1, 7), 5]); } } }
  const around1 = (a, y, out) => { const R = wide(a, y) + out; return [Math.sin(a + y * .05) * R, y, Math.cos(a + y * .05) * R]; };
  for (let i = 0; i < 8; i++) {
    const y = 1.9 + i * 1.25 + r() * .4, lean = (r() - .5) * 1.5, turn = r() * 6, a0 = (r() - .5) * 2.2, tall = .30 + r() * .22, way = a => y + lean * Math.sin(a + turn), part = 5 + (i % 4) * .1, [bx, by, bz] = around1(a0, way(a0), .32);
    P.push([sheet((u, v) => { const a = u * TAU; return around1(a, way(a) + (v - .5) * tall, .14); }, 44, 1), part]);
    for (const s of both) { const c = Math.cos(a0) * s, d = -Math.sin(a0) * s; P.push([sheet((u, v) => { const k = Math.sin(u * Math.PI); return [bx + c * (1.35 * (1 - Math.abs(2 * u - 1)) + .0), by + (v - .5) * (.25 + .75 * k) + (u < .5 ? .28 : -.20) * k, bz + d * 1.35 * (1 - Math.abs(2 * u - 1)) + (u < .5 ? .3 : 0) * k]; }, 8, 2), part], [sheet((u, v) => [bx + c * (.2 + .5 * v + (u - .5) * .4) , by - .1 - 2.3 * v, bz + d * (.2 + .5 * v) + .2], 1, 6), part]); }
  }
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, R = 6 + r() * 9, x = Math.sin(a) * R, z = Math.cos(a) * R, y = 15.5 + r() * 3; P.push([stalk([x, y + .5, z], [x, y + 5, z], .04, .04, 3), 1], [ball(.62, x, y, z, 9), 4], [turned([[.34, .5], [.42, .62], [0, .85]], 8).translate(x, y, z), 1]); }
  P.push([leaves(green, r), 2]); return kit(P);
}
// A fern: eight fronds with real leaflets. Parts: 0 stems, 1 leaflets.
function fern(r) {
  const P = [], green = []; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + r() * .5, L = 2.5 + r() * .9, c = Math.sin(a), d = Math.cos(a), at = v => [c * L * (v - .12 * v ** 3), 2.7 * Math.sin(v * 2.05) * (.85 + .1 * i % .3), d * L * (v - .12 * v ** 3)]; P.push([sheet((u, v) => { const q = at(v); return [q[0] + d * (u - .5) * .07, q[1], q[2] - c * (u - .5) * .07]; }, 1, 6), 0]); for (let k = 2; k < 12; k++) for (const s of both) { const v = k / 12, q = at(v), long = .95 * Math.sin(Math.PI * (.16 + .84 * v)) + .1; green.push([q, [d * s + c * .55, .12, -c * s + d * .55], long, .25]); } }
  P.push([leaves(green, r), 1]); return kit(P);
}
// An owl on a stump. Parts: 0 body, 1 head, 2 eyes, 3 beak and feet, 4 wings, 6 stump.
const owl = () => kit([[turned([[.0, 0], [.34, .05], [.52, .45], [.50, .95], [.34, 1.3], [.2, 1.4]], 12).scale(1, 1, .85), 0], [ball(1, 0, 0, 0, 13).scale(.50, .40, .43).translate(0, 1.58, .04), 1], ...both.flatMap(s => [[stalk([s * .26, 1.84, .05], [s * .47, 2.28, 0], .13, .0, 5), 1], [ball(1, 0, 0, 0, 11).scale(.17, .17, .07).translate(s * .19, 1.64, .41), 2], [sheet((u, v) => [s * (.42 + .22 * Math.sin(v * 3)), 1.25 - v * 1.15, (u - .5) * .75 * (1 - v * .6) - .06], 3, 5), 4], [pearl(.11, s * .18, .02, .32), 3]]), [stalk([0, 1.56, .44], [0, 1.38, .58], .07, .0, 5), 3], [turned([[1.25, -2.2], [.85, -1.3], [.72, -.5], [.78, -.06], [.6, .0], [0, .02]], 11), 6]]);
const rock = () => { const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position, bump = (x, y, z) => .82 + .13 * Math.sin(x * 3.1 + y * 2) + .12 * Math.sin(y * 4.3 - z * 3) + .10 * Math.sin(z * 5.1 + x * 2.2); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = bump(x, y, z); p.setXYZ(i, x * k, Math.min(y * k, .62), z * k); } g.computeVertexNormals(); return g; };

// The stag, 70 high. Parts: 0 body, 1 head, 2 antlers, 3 their leaves, 4 eyes, 5 ears, 6 trunks of its forest, 7 and 8 needles and leaves, 9 hanging moss,
// 10 to 13 legs: front left, front right, hind left, hind right. Hooves have .1 more.
const TRUNK = [[-19, 35.5, .3, .3, .3], [-18, 35.2, 3.3, 2.8, 4.2], [-14.5, 34.4, 6.0, 4.9, 8.2], [-9.5, 34.0, 6.7, 5.5, 8.2], [-3, 33.8, 6.3, 5.4, 7.4], [3, 33.6, 7.1, 5.9, 9.0], [8, 34.0, 7.7, 7.1, 10.4], [12, 35.2, 7.2, 7.9, 10.2], [15, 37.6, 5.9, 7.3, 8.4], [17.2, 41.2, 4.8, 5.8, 6.8], [18.8, 45.4, 4.1, 4.8, 5.4], [20, 49.2, 3.5, 3.9, 4.2], [20.8, 51.4, 1.2, 1.4, 1.4]];
// Its head, with antlers that branch like an old oak.
function headOf(r, lush = 1) {
  const P = [[hull([[18.6, 52.2, .4, .4, .4], [19.4, 52.3, 2.7, 2.6, 2.8], [21.4, 52.4, 3.35, 3.1, 3.3], [23.6, 51.9, 3.0, 2.6, 3.0], [26, 51.0, 2.15, 1.9, 2.3], [28.6, 50.1, 1.65, 1.45, 1.75], [30.8, 49.4, 1.65, 1.4, 1.5], [32.2, 48.9, 1.2, 1.05, 1.15], [32.7, 48.8, .1, .1, .1]], 16, 22), 1]], add = (g, part) => P.push([g, part]);
  for (const s of both) {
    add(ball(1, 0, 0, 0, 11).scale(.55, .6, .8).translate(s * 2.75, 52.8, 23.6), 4); add(sheet((u, v) => { const w = 1.7 * Math.sin(Math.PI * Math.min(1, .12 + v * .88)) ** .8; return [s * (2.5 + 7.4 * v), 53.8 + 2.2 * v - 2.6 * v * v + (u - .5) * 2 * w, 20.4 - 1.4 * v - Math.abs(u - .5) * 1.5]; }, 4, 7), 5);
    const beam = curve([[s * 1.6, 54.6, 21.6], [s * 5.2, 57.2, 19.4], [s * 10.6, 60.2, 18.0], [s * 14.6, 64.6, 18.4], [s * 15.4, 69.8, 20.0]]); add(loft(beam, t => 1.15 * (1 - .72 * t), { sides: 9, steps: 20, cap: true }), 2); const green = [], crown = (at, R, n, long) => green.push(...tuft(at, R, Math.round(n * lush), long, long * .53, r));
    const tine = (t, to, thick) => { const a = beam.getPointAt(t), b = [a.x + to[0] * s, a.y + to[1], a.z + to[2]], mid = [(a.x + b[0]) / 2 + s * .9, (a.y + b[1]) / 2 - .7, (a.z + b[2]) / 2]; add(loft([[a.x, a.y, a.z], mid, b], k => thick * (1 - .75 * k), { sides: 7, steps: 8, cap: true }), 2); for (const [x, y] of [[-1.5, 2.0], [1.7, 1.7]]) { const m = [(mid[0] + b[0]) / 2, (mid[1] + b[1]) / 2, (mid[2] + b[2]) / 2]; add(stalk(m, [m[0] + x, m[1] + y, m[2]], thick * .42, .05, 5), 2); crown([m[0] + x, m[1] + y, m[2]], 1.0, 9, 1.5); } crown(b, 1.5, 20, 1.8); };
    tine(.10, [1.6, 5.6, 4.6], .62); tine(.34, [-.6, 6.6, 1.0], .66); tine(.55, [3.6, 5.2, -.6], .60); tine(.70, [-2.8, 6.4, .8], .58); tine(.86, [3.6, 3.8, .2], .46); crown([s * 15.4, 70, 20], 1.7, 24, 1.8); add(leaves(green, r), 3);
  } return P;
}
const limbOf = (pts, rad, s, part) => [loft(pts.map(([z, y, x = 4]) => [s * x, y, z]), t => { const k = ramp(rad)(t); return [k * .88, k * 1.15]; }, { sides: 13, steps: 24, side: [1, 0, 0] }), part];
const FRONT = [[[10.5, 41, 1.2], [11, 36, 4.2], [9.4, 27, 4.4], [11.2, 15.4, 4.1], [10.7, 1.6, 4]], [.6, 4.6, 4.9, 3.7, 2.6, 1.9, 2.2, 1.55, 1.3, 1.5]], HIND = [[[-12, 40, 1.2], [-12.5, 35, 4.2], [-8.2, 26, 4.6], [-15.0, 15.8, 4.2], [-13.3, 1.6, 4]], [.6, 4.9, 5.2, 4.2, 2.9, 2.0, 2.2, 1.55, 1.3, 1.5]];
const hoof = (z, s, part) => both.map(k => [hull([[-1.9, 1.15, .2, .2, 1.1], [-1.2, 1.2, .95, 1.3, 1.2], [.6, 1.0, 1.0, 1.0, 1.0], [2.0, .5, .55, .35, .5], [2.3, .3, .1, .1, .3]], 8, 6).translate(s * 4 + k * .85, 0, z), part]);
function stag(r) {
  const P = [[hull(TRUNK, 24, 34), 0], ...headOf(r)], add = (g, part) => P.push([g, part]), back = z => { let i = 0; while (i < TRUNK.length - 2 && TRUNK[i + 1][0] < z) i++; const a = TRUNK[i], b = TRUNK[i + 1], k = (z - a[0]) / (b[0] - a[0]); return [1, 2, 3, 4].map(n => a[n] + (b[n] - a[n]) * k); };
  for (const s of both) { const side = s > 0 ? 1 : 0; P.push(limbOf(...FRONT, s, 10 + side), ...hoof(10.9, s, 10.1 + side), limbOf(...HIND, s, 12 + side), ...hoof(-13.1, s, 12.1 + side)); }
  // the forest on its back: firs and round trees, the tallest in the middle
  const woods = []; for (let i = 0; i < 92; i++) { const z = -16 + 31 * ((i + r()) / 92), [y, w, up] = back(z), a = (r() - .5) * 2.3, x = Math.sin(a) * w * .96, h = (5.2 + 4.6 * Math.cos((z + 1) * .085)) * (.62 + .6 * r()) * (1 - .30 * Math.abs(a)), at = [x, y + Math.cos(a) * up - .5, z]; add(stalk(at, [at[0], at[1] + h * .5, at[2]], .26, .16, 4), 6); if (r() < .66) for (let k = 0; k < 3; k++) add(turned([[h * (.27 - k * .065), h * (.16 + k * .25)], [h * .10 * (1 - k * .2), h * (.42 + k * .24)], [0, h * (.55 + k * .24)]], 7).translate(...at), 7); else woods.push(...tuft([at[0], at[1] + h * .72, at[2]], h * .30, 20, h * .24, h * .13, r)); }
  for (let i = 0; i < 26; i++) { const z = 13 + i * .32, [y, w, up] = back(z); woods.push(...tuft([(r() - .5) * w, y + up * .97, z], .9, 9, 1.7, .5, r)); } add(leaves(woods, r), 8);
  // moss hangs from its belly, its chest and its throat
  for (let i = 0; i < 130; i++) { const z = i < 80 ? -16 + 33 * r() : 15 + 5.2 * r(), [y, w, , down] = back(z), a = (r() - .5) * (i < 80 ? 2.6 : 3.4); add(strand([Math.sin(a) * w * .96, y - Math.cos(a) * down * .92, z], (z > 9 ? 6.0 : 3.4) * (.5 + r()), .6 + r() * .8), 9); }
  return kit(P);
}
// The giant that sleeps under the road: only its head and the back of its neck look out of the moss. Its chin is at y 0, its nose at z 17.
function sleeper(r) {
  const P = headOf(r, 2.2), green = []; P.push([hull([[-6, 44, 6, 3, 3], [4, 47, 6.5, 4.6, 6], [12, 49.5, 5.6, 4.2, 6], [18, 51.6, 3.8, 3.0, 4.5], [21, 52, 2.6, 2.2, 3]], 16, 14), 0]);
  for (let i = 0; i < 60; i++) { const z = -4 + r() * 24, x = (r() - .5) * 8; green.push(...Array.from({ length: 4 }, () => [[x + (r() - .5), 47.6 + 3.6 * Math.cos(x * .3) + (z - 4) * .16, z], [r() - .5, .8, r() - .5], 1.1 + r() * .8, .3])); } P.push([leaves(green, r), 8]); for (const [g] of P) g.translate(0, -48.4, -21).scale(1.5, 1.5, 1.5); return kit(P);
}

export function stagWood(song) {
  const stays = visits(song, 'stagWood'), r = rand(1805), four = () => [r(), r(), r(), r()], flat = new THREE.PlaneGeometry(1, 1), here = n => stays[n] || stays[stays.length - 1];
  // What the board does. Everything big that it meets stands where these moves are.
  const ride = moves(song, 'stagWood', [
    { bar: 0, from: 13 },
    { bar: 3, beats: 2, shake: .8, visit: 0 }, { bar: 5, beats: 2, up: 7.5, visit: 0 },                                  // a tree falls, and another one lies on the road
    { bar: 2, beats: 6, side: 8, visit: 1 }, { bar: 7, beats: 16, up: 14, spin: 1, visit: 1 },                           // the oak, and the flight between the antlers
    { bar: 2, beats: 2, shake: .9, visit: 2 }, { bar: 5, beats: 16, up: 14, spin: -1, visit: 2 },                        // a hoof comes down, and the flight again
  ], 'tall'), at = i => ride.list.find(m => m.i === i)?.mid ?? -1e5, bar = (n, k) => song.bars.filter(t => t > here(n).t - .1)[k] * SPEED;
  const logs3 = [bar(0, 1) + 22, bar(1, 12) - 20, bar(2, 10) + 6], fell = at(1), trunks3 = [at(2), -1e5, -1e5], oakAt = at(3), hit = at(5), giants3 = [-1e5, at(4) - 6, at(6) - 6], ends = [0, 1, 2].map(i => here(i).to + 15), list3 = l => l.map(v => v.toFixed(1)).join();
  const w = world({
    palettes: PALETTES, fog: [70, 226], ride, board: 'mix(uP[3],uP[4],.25)', passes: [...logs3, fell, trunks3[0], oakAt, hit, ...giants3, ...ends].filter(d => d > 0),
    haze: `return mix(uP[2]*.92,uP[0]*.75,smoothstep(-.02,.26,d.y));`,
    turn: d => .15 * Math.sin(d * .0047 + 1) + .05 * Math.sin(d * .0151), climb: d => .045 * Math.sin(d * .0069 + 1) + .02 * Math.sin(d * .0187), bank: d => .07 * Math.sin(d * .0081),
  });
  w.glsl += LIGHT + RISE + COAT; w.move = PACK(list3(logs3), list3(trunks3), list3(giants3), `vec2(${oakAt.toFixed(1)},-1.),vec2(${hit.toFixed(1)},1.)`); const HIT = k => `hitLight(0.,vS,1.)*${k}`, one = (d, more = {}) => ({ at: [0, 0, d, 0], size: [1, 1, 1, 0], r: four(), ...more });
  // Far trees stand further from the road, so the view to the stag stays open.
  const OPEN = `A.x*=1.+1.25*smoothstep(60.,210.,s);`;

  // The forest floor: felted moss, with pools of moonlight and fallen leaves.
  strip(w, { left: -96, right: 96, across: 40, height: HILL + '*' + UNDER, paint: `
    float e=abs(x),n=noise(vec2(x,d)*.55)*.5+noise(vec2(x,d)*1.7)*.3+noise(vec2(x,d)*4.1)*.2,big=noise(vec2(x*.11,d*.045));vec3 earth=uP[6]*(.22+.30*n),m=uP[5]*(.16+.62*n);col=mix(earth,m,smoothstep(.30,.62,big*.7+n*.45+.10*smoothstep(6.,12.,e)));
    vec2 g=vec2(x,d)*1.15,id=floor(g),f=fract(g)-.5-.5*(vec2(hash2(id),hash2(id+7.))-.5);f=rot(hash2(id+3.)*6.3)*f;float leaf=smoothstep(.02,-.02,abs(f.x)-.13*(1.-pow(abs(f.y)*3.2,2.)))*step(abs(f.y),.31)*step(.62,hash2(id+11.)*.75+.4*big)*smoothstep(75.,30.,s)*smoothstep(7.4,9.,e);col=mix(col,mix(uP[8],uP[3],hash2(id+5.)*.35)*(.55+.5*smoothstep(.0,.05,abs(f.x))),leaf*.85);col=lit(col,N,0.);
    float pool=shaft(x,d)*smoothstep(.35,.75,noise(vec2(x*.16+3.,d*.07)))*smoothstep(6.,10.,e);col+=(m*uP[1]*1.5+uP[1]*.03)*pool*(.75+.35*uMusic.x);col*=1.-.45*smoothstep(8.5,5.,e);col+=hitLight(0.,s,1.)*exp(-e*.07)*.10;` });
  // The road: one enormous root, worn flat, between two others that wind along its edges.
  strip(w, { left: -4.7, right: 4.7, y: 0, clear: true, order: 3, paint: `
    float e=abs(x),ln=fwidth(x),g=noise(vec2(x*3.2+.5*sin(d*.11),d*.10))*.6+noise(vec2(x*9.,d*.32))*.4;col=uP[6]*(.10+.20*g)+uP[0]*.10;a=.90;col*=1.-.35*smoothstep(.06,.0,abs(fract(g*5.)-.5))*smoothstep(90.,20.,s);col+=mix(uP[3],uP[1],.5)*.30*laneLines(x,ln);
    float on=step(s,uMeter*150.);col+=mix(uP[3],uP[4],.28*on)*smoothstep(.2+ln,.05,abs(e-4.5))*(.75+1.0*on);col+=hitLight(x,s,0.);` });
  for (const s of both) strip(w, { left: s < 0 ? -7.7 : 4.7, right: s < 0 ? -4.7 : 7.7, across: 9, height: `-.3+${UNDER}*(1.05+.22*sin(d*.19+${s}.)+.12*sin(d*.47))*sqrt(max(0.,1.-pow((abs(x)-6.15-.28*sin(d*.083+${s}.*2.))/1.35,2.)))`, paint: `
    float k=(abs(x)-4.7)/3.,n=noise(vec2(x*2.2,d*.6));vec3 c=bark(vec3(0.),x*.55+.12*sin(d*.3),d*.8),P=vec3(x*1.4,0.,d*.7);N=rough(N,P*1.3,.6);col=lit(mossy(c,N,V,P,.0+.34*N.y),N,0.)*1.1;
    float amber=smoothstep(.62,.70,noise(vec2(d*.22,${(s + 3).toFixed(1)})))*smoothstep(.34,.12,k);col=mix(col,mix(uP[3],uP[4],n)*(.45+.75*uLife*(.5+.5*uPulse.z))*passing(s),amber);col+=hitLight(0.,s,1.)*.10*(1.-k);` });

  // Trunks as thick as towers, and the dark rows behind them. On the second visit they bend with the guitar.
  const TREES = `float sw=(sin(uTime*.55+R.x*30.)*.5+sin(uTime*.9+A.z)*.3)*(.4+.6*uMusic.x),bow2=step(.5,uVisit)*step(uVisit,1.5)*smoothstep(7.,9.2,uStay)*(1.-smoothstep(12.5,14.,uStay))*sin(uTime*2.1+A.z*.02);q.x+=(sw*.0011+bow2*.0052)*position.y*position.y+shaken(.02)*.0009*position.y*position.y*sign(A.x);`;
  const HANG = `if(is(part,3.)){float low=.4+.6*fract(position.y*.13);q.x+=(sin(uTime*1.5+position.y*.8+position.x)*.16+shaken(.05)*.5)*low;}if(is(part,2.)){q.y+=sin(uTime*2.3+position.x*2.+position.z*3.)*.10;q.x+=shaken(.04)*.25;}`;
  const WOOD = `vec3 F=dot(N,V)<0.?-N:N,P=vU+vR.x*40.;`, EXTRA = `if(is(vPart,2.))col=leafy(vU,F,vR.x)+uP[1]*uP[8]*.12;if(is(vPart,3.))col=lit(uP[5]*(.55+.4*noise(vU.xy*3.)),F,1.)+uP[1]*.05;if(is(vPart,4.))col=shelf(F,vU.y,vS);`;
  const near = [[], []]; for (let i = 0; i < 20; i++) { const s = i % 2 ? 1 : -1, x = s * (28 + r() * 7), d = i * 15 + r() * 5; near[s > 0 ? 0 : 1].push({ at: [x, ground(x, d), d, (r() - .5) * .5], size: [1, 1, 1, 0], r: four() }); }
  for (const k of [0, 1]) prop(w, { shape: trunk(r, k ? 1 : -1), items: near[k], double: true, vertex: TREES + HANG + OPEN, paint: WOOD + `if(vPart<1.5){vec3 c=is(vPart,0.)?bark(P,atan(vU.x,vU.z),vU.y):bark(P,atan(vU.y-16.,vU.z),vU.x);F=rough(F,P*.9,.75);col=lit(mossy(c,F,V,P*.5,.06+.34*F.y+.20*smoothstep(9.,0.,vU.y)),F,vU.y);col+=edge(F,V)*.22;}${EXTRA}col*=mix(.72,1.,smoothstep(0.,40.,vS));col+=uP[1]*col*.85*shaft(vQ.x*.3,vS+uCam)+${HIT('.07')};` });
  const far = []; for (let i = 0; i < 46; i++) { const s = i % 2 ? 1 : -1, x = s * (42 + r() * 48), d = i * 6.5 + r() * 4, k = .6 + r() * .6; far.push({ at: [x, ground(x, d) - 1, d, r() * 6], size: [k, 1, k, 0], r: four() }); }
  prop(w, { shape: sheet((u, v) => { const a = u * TAU, y = 52 * v ** 1.5 - 2, f = Math.exp(-Math.max(0, y) / 4), R = 2.6 + f * (1 + 3.4 * (.5 + .5 * Math.cos(a * 5))); return [Math.sin(a) * R, y, Math.cos(a) * R]; }, 15, 7), items: far, vertex: TREES + OPEN, paint: `float a1=atan(vU.x,vU.z);col=lit(mossy(bark(vU,a1,vU.y),N,V,vU*.5+vR.x*30.,.12+.2*smoothstep(12.,0.,vU.y)),N,vU.y)+edge(N,V)*.25;` });

  // Roots lift their knuckles and let the pack and the player through. They follow the count of the bars, so a handful is enough for the whole song.
  const gates = []; for (let i = -1; i < 3; i++) for (const s of both) gates.push({ at: [0, -.5, 0, 0], size: [s, 1, 1, 0], r: [0, s, i, 0] });
  const ROOT = WOOD + `if(is(vPart,0.)){F=rough(F,P*1.1,.7);vec3 c=bark(P,atan(vU.z,vU.y-abs(vU.x)*.3),vU.x*.9+vU.y*.5);col=lit(mossy(c,F,V,P*.5,.02+.42*F.y),F,1.)*1.1+edge(F,V)*.35;}${EXTRA}`;
  prop(w, { shape: knuckle(r), loop: 0, double: true, items: gates, vertex: `float bar2=floor(uBar*.5)+R.z;R.x=hash(bar2*1.7+R.y);s=(bar2-uBar*.5)*${(BAR * 2).toFixed(2)}*uSpeed+6.+4.5*R.y;n.x*=R.y;float lift=smoothstep(112.,58.,s),flex=.05*sin(uBar*TAU+R.x*6.)+.05*shaken(.0),an=-(1.-lift)*1.35+flex;vec2 o=vec2(R.y*27.,-3.),m=q.xy-o;mat2 T=rot(R.y*an);q.xy=T*m+o;n.xy=T*n.xy;float curl2=smoothstep(.0,20.,27.-abs(position.x));q.y-=curl2*curl2*(1.3*sin(uBar*TAU*.5+R.x*9.)+.8*uPulse.z);if(is(part,3.))q.x+=sin(uTime*2.1+position.y*.9+R.x*9.)*.2;if(taken(0.,s,0.)||abs(boardAt(s).x)>.5)s=-99.;`, paint: ROOT + `col+=${HIT('.07')};` });
  const logs = []; for (let i = -1; i < 9; i++) for (const s of both) logs.push({ at: [0, 0, 0, 0], size: [s, 1, 1, 0], r: [0, s, i, 0] });
  prop(w, { shape: hurdle(r), loop: 0, double: true, items: logs, vertex: `float half2=floor(uBar*2.)+R.z;R.x=hash(half2*1.3+R.y);R.w=hash(half2*2.9+R.y);s=(half2-uBar*2.)*${(BAR / 2).toFixed(2)}*uSpeed;q.x+=R.y*(1.6*R.x*smoothstep(6.,12.,abs(q.x))+max(0.,R.y*boardAt(s).x)*1.05);n.x*=R.y;q.y+=hill(R.y*min(abs(q.x),30.),uCam+s)*.8+.3+.10*sin(uTime*1.1+position.x*.3+R.x*9.);if(is(part,2.))q.x+=sin(uTime*3.+position.x*2.)*.06;if(taken(8.,s,-1.)&&boardAt(s).x<.3)s=-99.;`, paint: ROOT + `col*=1.+1.1*shaft(vQ.x,vS+uCam);col+=${HIT('.07')};` });

  // Ferns. They fold back when the player arrives, and whip when a wolf rushes past.
  const green = []; for (let i = 0; i < 84; i++) { const s = i % 2 ? 1 : -1, row = i % 6 < 4, x = s * (row ? 7.9 + r() * 1.5 : 13 + r() * 14), d = i * 3.58 + r() * 2, k = (row ? .62 : .95) + r() * .45; green.push({ at: [x, ground(x, d) - .1, d, r() * 6], size: [k, k, k, 0], r: four() }); }
  prop(w, { shape: fern(r), items: green, double: true, vertex: `
    float h=position.y*.37,sd=sign(A.x),whip=0.;vec2 push=vec2(0.);for(int i=0;i<5;i++){vec3 p=pack(float(i),sd);vec2 m=vec2(A.x-p.x,(s-p.y+2.)*.55);float k=exp(-dot(m,m)*.10)*p.z;push+=vec2(sign(m.x)*.9,-1.1)*k;whip+=k;}
    float first=step(uVisit,.5)*(1.-smoothstep(.1,1.7,uStay-s*.006));q*=1.+first*.9;q.x-=sd*first*2.4*(1.-h);q.xz=rot(-yaw)*q.xz;vec2 sway=vec2(sin(uTime*1.5+A.z*.3),cos(uTime*1.2+R.y*9.))*.16+push*(1.1+.35*sin(uTime*23.+R.x*20.))+vec2(sd*.5*smoothstep(20.,2.,s),0.);q.xz=rot(yaw)*q.xz;yaw=0.;q.xz+=sway*vec2(1.,-1.)*h*h*2.2;q.y-=min(whip,1.)*h*h*1.0;if(taken(A.x,s,0.))s=-99.;`, paint: `
    vec3 F=dot(N,V)<0.?-N:N;vec3 c=mix(uP[8],uP[5],vR.x*.7)*(.45+.6*noise(vU.xz*3.+vR.x*9.)+.22*vU.y);col=lit(c,F,1.)*(.9+.35*vU.y*.4)+uP[1]*c*.5*pow(1.-abs(dot(F,V)),2.);if(is(vPart,0.))col=lit(uP[6]*.7,F,1.);col*=(.72+.9*shaft(vQ.x,vS+uCam))*mix(.6,1.,smoothstep(-2.,24.,vS));col+=c*${HIT('.22')};` });

  // The pack.
  const wolves = []; for (let i = 0; i < 8; i++) for (const s of both) wolves.push({ at: [s * 9, 0, 0, 0], size: [i === 0 && s > 0 ? 2.3 : i < 2 ? 1.75 : 1.9 + r() * .35, 0, 0, 0], r: [i, s, r(), r()] });
  const DARK = `float once=step(.5,uVisit)*step(uVisit,1.5)*step(vR.x+1.-vR.y,.5),front=mix(3.4,-3.6,smoothstep(12.5,15.2,uStay)),silver=1.-once*smoothstep(front+.35,front-.35,vU.z);`;
  const FUR = `vec3 F=dot(N,V)<0.?-N:N;if(is(vPart,3.))col=mix(uP[4],uP[3],.8*(1.-silver))*(1.3+.9*uLife);else{float id=vR.z;vec3 silver3=mix(uP[1],vec3(.60,.80,.93),.55),pale=silver3*(.95-.25*id),c=coat(vU,F,V,vPart,id,pale,mix(uP[0]*1.5,vec3(.10,.15,.24),.5));c=mix(mix(uP[0]*.55,uP[6]*.35,.3)*(.6+.8*noise(vU.zy*5.)),c,silver);float in1=shaft(vQ.x+6.,vS+uCam);col=(lit(c,F,1.)+c*uP[2]*.34)*(.90+.95*in1)+edge(F,V)*(.30+.45*in1)*(.9+.1*silver)+uP[3]*(1.-silver)*.35*pow(1.-sat(dot(F,V)),2.5);
    col+=uP[4]*once*exp(-abs(vU.z-front)*5.)*1.2*step(.01,uStay-12.5)*step(uStay,15.5);}col+=${HIT('.07')};`;
  prop(w, { shape: wolf(), loop: 0, double: true, items: wolves, vertex: `vec3 at;float heading,on;q=position;n=normal;wolfAt(R.x,R.y,B.x,R.z,part,q,n,at,heading,on);A.xy=at.xy;s=at.z;yaw=heading;if(on<.02||s<-24.)s=-99.;`, paint: DARK + FUR });
  // The red ribbon streams back over the shoulder of the wolf that leads. On the second visit it floats down between the trees first, and
  // the dark wolf catches it in the air. When the whistle returns, it rises out of the treetops.
  prop(w, { shape: sheet((u, v) => [u - .5, v, 0], 2, 64), loop: 0, double: true, items: [{ at: [9, 0, 0, 0], size: [2.3, 0, 0, 0], r: [0, 1, wolves[1].r[2], 0] }], vertex: `
    float back=position.y,across1=position.x;vec3 at;float heading,on;q=vec3(.05,2.22,2.5);n=vec3(0.,1.,0.);wolfAt(0.,1.,B.x,R.z,1.,q,n,at,heading,on);q.xz=rot(heading)*q.xz;vec3 from=vec3(at.x+q.x,at.y+q.y,at.z-q.z);
    float L=back*23.,late=uTime*6.2-L*.46,am=smoothstep(0.,.20,back),sd=sign(at.x);vec3 P=from+vec3(sd*am*(.9+3.4*back)+am*(.8*sin(late*.62)+.45*sin(late*1.17+1.))*(.4+back),am*(2.6+2.3*back+1.2*sin(late*.8+.8)*(.5+back)+.45*sin(late*1.9))-1.1*back*back,-L*.80);
    float second=step(.5,uVisit)*step(uVisit,1.5),free=second*(1.-smoothstep(12.0,12.4,uStay)),sky1=second*smoothstep(25.5,27.2,uStay),T=uStay-12.2;P=mix(P,vec3(3.*sin(T*.9)+9.*(back-.5)+2.5*sin(back*7.-uTime*1.5),9.5-T*1.9+2.2*sin(back*9.-uTime*2.)+5.*back,23.+5.*sin(back*5.+uTime)),free);P=mix(P,vec3((back-.5)*64.+6.*sin(uTime*.8),21.+13.*sin(back*8.-uTime*1.4)+14.*smoothstep(25.5,27.2,uStay),92.+14.*sin(back*6.)),sky1);
    float tw=.8*sin(late*.43+1.)+.5*sin(late*.9),wide=(.50+.8*sky1)*(1.-.6*smoothstep(.86,1.,back))*(.25+.75*max(am,free));A=vec4(P.xy,0.,0.);s=P.z;q=vec3(cos(tw)*across1*wide*2.,sin(tw)*across1*wide*2.,0.);n=vec3(-sin(tw),cos(tw),.25);yaw=0.;float have=uVisit<.5?smoothstep(.2,1.2,uStay):uVisit<1.5?smoothstep(6.,6.4,uStay):1.;if(have<.02||s<-24.)s=-99.;`, paint: `col=satin(abs(vU.x)*2.,vU.y*60.+vU.x*2.,dot(N,V)<0.?-N:N);` });

  // Owls on stumps turn their heads with the beat, blink, and take off when the pack is wild.
  const owls = []; for (let i = 0; i < 10; i++) { const s = i % 2 ? 1 : -1, x = s * (8.6 + (i % 3) * 1.4), d = i * 30 + 11 + r() * 9; owls.push({ at: [x, ground(x, d) + 1.75, d, -s * .55], size: [1.15, 1.15, 1.15, 0], r: four() }); }
  prop(w, { shape: owl(), items: owls, double: true, vertex: `float id=floor(uBar*2.+R.x*4.),turnBy=(mix(hash(id+R.y*40.),hash(id+1.+R.y*40.),smoothstep(.7,1.,fract(uBar*2.+R.x*4.)))-.5)*3.6,fly=smoothstep(.72,.9,uLife)*step(.45,R.z)*smoothstep(46.,8.,s);if((part>.5&&part<3.5)&&position.y>1.3){q.xz=rot(turnBy*(1.-fly))*q.xz;n.xz=rot(turnBy*(1.-fly))*n.xz;}
    if(is(part,4.)){float sd=sign(position.x),fl=fly*(1.25+.75*sin(uTime*15.+R.x*9.));vec2 o=vec2(sd*.46,1.2*1.15),m=q.xy-o;q.xy=rot(-sd*fl)*m*vec2(1.,1.+fly*.9)+o;}if(part<5.5){q.y+=fly*(7.+2.*sin(uTime*3.+R.x*9.))+uPulse.y*.06*(1.-fly);q.x+=sign(A.x)*fly*5.;}if(taken(A.x,s,1.))s=-99.;`, paint: `
    vec3 F=dot(N,V)<0.?-N:N;float bar=step(.5,fract(vU.y*4.5+.35*sin(vU.x*9.)));vec3 c=mix(uP[6]*1.3,uP[1]*.46,bar*.55+.2);if(is(vPart,4.))c=mix(uP[6]*.9,uP[1]*.4,step(.55,fract(vU.y*5.)));if(is(vPart,1.))c=mix(uP[6]*1.2,uP[1]*.62,smoothstep(.34,.24,length(vec2(abs(vU.x)-.19,vU.y-1.64)))*step(0.,vU.z));if(is(vPart,6.)){F=rough(F,vU*3.+vR.x*9.,.7);c=mossy(bark(vU+vR.x*9.,atan(vU.x,vU.z),vU.y*2.),F,V,vU+vR.x*9.,.02+.5*F.y);}col=lit(c,F,1.)*1.25+edge(F,V)*.25;
    if(is(vPart,2.)){float l=length(vec2(abs(vU.x)-.19,vU.y-1.64)),lid=step(.06,fract(uTime*.31+vR.w));col=mix(uP[3],uP[4],.5)*(1.2+.8*uLife)*step(.065,l)*lid+.02;}if(is(vPart,3.))col=lit(uP[3]*.7,F,1.);col+=${HIT('.10')};` });
  // Some of the pack stand on rocks. One after the other lifts its head and howls on the bar.
  const cliffs = []; for (let i = 0; i < 6; i++) { const s = i % 2 ? -1 : 1, x = s * (17.5 + r() * 3), d = i * 50 + 27; cliffs.push({ at: [x, ground(x, d) - .2, d, -s * (.55 + r() * .5)], size: [1.85, 1.85, 1.85, 0], r: [r(), s, r(), i] }); }
  prop(w, { shape: rock(), items: cliffs.map(c => ({ ...c, at: [c.at[0], c.at[1] + .4, c.at[2], c.at[3]], size: [4.6, 4.9, 6.6, 0] })), vertex: 'if(taken(A.x,s,2.))s=-99.;', paint: `vec3 P=vU*4.+vR.x*20.;N=rough(N,P*.9,.9);col=lit(mossy(mix(uP[0],uP[6],.5)*(.6+.9*noise3(P)),N,V,P*.7,.0+.42*N.y),N,1.)*1.15+edge(N,V)*.3+${HIT('.07')};` });
  prop(w, { shape: wolf(), items: cliffs.map(c => ({ ...c, at: [c.at[0], c.at[1] + 3.35, c.at[2], c.at[3]] })), double: true, vertex: `float bar2=uBar*.5+R.w*.5,turn2=step(.5,hash(floor(bar2)*1.7+R.w*3.)),f=fract(bar2),hw=turn2*smoothstep(.04,.24,f)*(1.-smoothstep(.72,.94,f));q=position;n=normal;gallop(q,n,part,R.x,0.,0.,(1.-hw)*(.9*sin(uTime*.7+R.x*20.)),hw*(1.+.05*sin(uTime*21.)));q.y+=.02*sin(uTime*3.+R.x*9.)*position.y;q*=B.x;if(taken(A.x,s,2.))s=-99.;`, paint: `float silver=1.,once=0.,front=0.;` + FUR });

  // The hollow trunk. The road runs through it while the pack runs along on top. Light falls in through the knotholes.
  w.glsl += `const vec3 KNOT[${KNOTS.length}]=vec3[${KNOTS.length}](${KNOTS.map(k => `vec3(${k.map(v => v.toFixed(2)).join()})`).join()});\nfloat knothole(vec3 p){float a=atan(p.x,p.y-${MIDDLE}),k=9.;for(int i=0;i<${KNOTS.length};i++){vec2 m=vec2((a-KNOT[i].x)*9.6,(p.z-KNOT[i].y)*.72)/KNOT[i].z;k=min(k,length(m)+.10*sin(atan(m.y,m.x)*5.+float(i)));}return k;}\n`;
  prop(w, { shape: hollow(r), loop: 0, double: true, items: logs3.map(d => one(d + LOG / 2)), vertex: `q.y+=.10*sin(uTime*1.3+position.z*.2);if(is(part,3.))q.x+=sin(uTime*1.9+position.z*3.)*.22*fract(position.y*.4);if(is(part,2.))q.y+=.12*sin(uTime*2.7+position.x+position.z);`, paint: WOOD + `
    float k=vPart<1.5?knothole(vU):9.,a1=atan(vU.x,vU.y-${MIDDLE});if(k<1.)discard;if(is(vPart,0.)){F=rough(F,P*.8,.8);col=lit(mossy(bark(P,a1*2.2,vU.z*.6),F,V,P*.45,.02+.40*F.y),F,1.)*1.1+edge(F,V)*.3;}
    if(is(vPart,1.)||is(vPart,6.)){float g=noise(vec2(a1*15.+.6*sin(vU.z*.2),vU.z*.16))*.6+noise(vec2(a1*44.,vU.z*.5))*.4,ring=smoothstep(.10,.0,abs(fract(length(vU.xy-vec2(0.,${MIDDLE}))*2.1+g*.5)-.5));F=rough(F,P*1.1,.45);vec3 wood=mix(uP[6],uP[2],.38),c=wood*(.35+.95*g)*(1.-.5*smoothstep(.40,.28,g));if(is(vPart,6.))c=mix(c*1.35,wood*.35,ring);c=mossy(c,F,V,P*.5,-.05+.24*smoothstep(2.5,-1.,vU.y));col=lit(c,F,1.)*1.1+mix(uP[3],uP[4],.5)*c*(.30+.5*uLife*(.5+.5*sin(uBar*TAU-vU.z*.12)))*smoothstep(.75,1.25,abs(a1))*smoothstep(2.1,1.35,abs(a1));
     float beam=0.;for(int i=0;i<${KNOTS.length};i++){vec2 m=vec2(vU.x-sin(KNOT[i].x)*8.9-5.,vU.z-KNOT[i].y)/KNOT[i].z;beam+=exp(-dot(m,m)*.5)*step(vU.y,1.);}col+=uP[1]*c*beam*2.;}
    col=mix(col,col*.35+uP[1]*.05,smoothstep(1.30,1.05,k)*step(vPart,1.5));${EXTRA}col+=${HIT('.08')};` });
  const rays = []; for (const d of logs3) for (const [a, z, size] of KNOTS) rays.push({ at: [Math.sin(a) * 9, MIDDLE + Math.cos(a) * 9, d + LOG / 2 - z, 0], size: [size * 1.25, 15, 1, 0], r: four() });
  prop(w, { shape: sheet((u, v) => [(u - .5) * (1 + .5 * v), -v, 0], 1, 5), loop: 0, items: rays, glow: true, order: 5, fog: [90, 190], vertex: `q.x-=q.y*.34;`, paint: `float u=vU.x/(1.-.5*vU.y)*2.;col=uP[1]*pow(1.-abs(u),1.4)*(.5+.7*smoothstep(.55,.9,noise(vec2(u*6.+vR.x*9.,vU.y*14.+uTime*.5))))*smoothstep(1.02,.35,-vU.y)*.34*mix(.25,1.,smoothstep(3.,40.,vS));` });

  // A tree falls. It hits the trunk on the other side on the bar, the board whips, and the road goes under it. Two wolves run across on top.
  // Later another one lies across the road, and the board and the pack jump over it together.
  const SINCE = d => `float T=uCam/uSpeed-${((d - SPEED) / SPEED).toFixed(3)};`, slope = .40;
  if (fell > 0) {
    prop(w, { shape: timber(r), loop: 0, double: true, items: [{ at: [-33, 1.2, fell, 0], size: [1, 1, 1, 0], r: [r(), 0, 0, 0] }, { at: [-25, 2.3, trunks3[0], .08], size: [1, 1, 1, 0], r: [r(), 0, 1, 0] }], vertex: SINCE(fell) + `float down=T<0.?pow(smoothstep(-1.5,0.,T),2.):1.-.05*abs(sin(T*9.))*exp(-T*3.2);if(R.z<.5){float an=mix(1.42,${slope.toFixed(2)},down),wob=exp(-max(T,0.)*2.)*step(0.,T);q.y+=.35*sin(T*26.+position.x*.3)*wob*smoothstep(8.,40.,position.x);if(is(part,2.)||is(part,3.))q.x-=(1.-down)*smoothstep(-1.5,-.4,T)*2.5+wob*sin(T*19.+position.z)*1.2;q.xy=rot(-an)*q.xy;n.xy=rot(-an)*n.xy;}else{q.y+=.06*sin(uTime*1.4+position.x*.2);if(part>.5&&part<3.5&&abs(A.x+q.x)<10.)q.y=min(q.y,2.6);}if(is(part,2.))q.y+=.12*sin(uTime*2.6+position.x*2.+position.z);`, paint: WOOD + `
      if(vPart<1.5){F=rough(F,P*1.1,.7);col=lit(mossy(bark(P,atan(vU.z,vU.y),vU.x*.7),F,V,P*.5,.02+.38*F.y),F,1.)*1.1+edge(F,V)*.35;}${EXTRA}col+=${HIT('.07')};` });
    prop(w, { shape: wolf(), loop: 0, double: true, items: [0, 1].map(i => ({ at: [0, 0, fell, 0], size: [1.5, 0, 0, 0], r: [i, 1, r(), 0] })), vertex: SINCE(fell) + `T-=.05+R.x*.34;float k=T/1.5;q=position;n=normal;gallop(q,n,part,T*2.6+R.x*.4,1.,0.,0.,0.);hinge(q,n,vec2(0.,0.),${slope.toFixed(2)});q*=B.x;A.x=-28.+64.*k;A.y=1.2+(A.x+33.)*${Math.tan(slope).toFixed(4)}+2.1;yaw=1.5708;if(T<0.||k>1.)s=-99.;`, paint: `float silver=1.,once=0.,front=0.;` + FUR });
  }
  // A cloud of leaves and bits of wood where something heavy hits the ground.
  const chips = []; for (const [d, x, y] of [[fell, 24, 22], [hit, 10, .5]]) if (d > 0) for (let i = 0; i < 90; i++) chips.push({ at: [x, y, d, 0], size: [1, 1, 1, 0], r: four() });
  if (chips.length) prop(w, { shape: leaves([[[0, -.5, 0], [0, 1, 0], 1, .6]], r), loop: 0, double: true, items: chips, vertex: `float T=(uCam-A.z)/uSpeed+1.,a1=R.x*6.28,v=6.+R.y*15.;A.x+=cos(a1)*v*(1.-exp(-T*1.6))*.9;A.y=max(A.y+(3.+R.z*12.)*T-8.*T*T,hill(A.x,A.z)+.1);s+=sin(a1)*v*(1.-exp(-T*1.6))*.5;float sp=uTime*(4.+R.w*5.)+R.x*30.;q*=(.7+R.w)*step(0.,T)*smoothstep(3.,2.,T);q.yz=rot(sp)*q.yz;n.yz=rot(sp)*n.yz;q.xy=rot(sp*.7)*q.xy;n.xy=rot(sp*.7)*n.xy;if(T<0.)s=-99.;`, paint: `vec3 F=dot(N,V)<0.?-N:N;col=lit(mix(uP[8],uP[3],vR.w*.6)*1.1,F,1.)*1.5;` });
  // The oldest oak stands in the middle of the road, full of ribbons. The board swings around it.
  if (oakAt > 0) prop(w, { shape: oak(r), loop: 0, double: true, items: [one(oakAt, { at: [-3.2, 0, oakAt, 0] })], vertex: `q.x+=position.y*position.y*.0011*sin(uTime*.8)+shaken(.02)*.0012*position.y*position.y;if(part>4.9&&part<5.5&&position.y<11.)q.x+=.25*sin(uTime*2.4+position.y*1.3)*smoothstep(.5,2.,length(position.xz)-4.2);if(is(part,5.)&&position.y>11.){float low=fract(position.y*.17);q.xz+=vec2(sin(uTime*2.1+position.x*3.+position.y*.5),cos(uTime*1.7+position.z*3.+position.y*.4))*.5*(.3+low);}if(is(part,2.))q.y+=.14*sin(uTime*2.4+position.x*2.+position.z);`, paint: WOOD + `
    if(vPart<1.5){F=rough(F,P*.9,.8);col=lit(mossy(bark(P,atan(vU.x,vU.z)*1.2,vU.y*.8),F,V,P*.5,.0+.30*F.y+.12*smoothstep(5.,0.,vU.y)),F,1.)*1.15+edge(F,V)*.4;}if(vPart>4.9&&vPart<5.5){float id=vU.y>12.?hash(floor(vU.x*1.7)+floor(vU.z*1.3)*7.):fract(vPart)*3.;col=satin(.2,vU.y*2.,F)*.8;if(id>.25&&id<.55)col=lit(mix(uP[4],uP[1],.5)*.62,F,1.)*1.1;else if(id>.85)col=lit(mix(uP[3],uP[2],.35),F,1.)*1.3;}${EXTRA}if(is(vPart,4.))col=mix(uP[3],uP[4],.35+.4*F.y)*(.9+.35*sin(uTime*2.+vU.x))*mix(.5,1.,passing(vS));col+=${HIT('.08')};` });
  // A giant leg comes down out of the dark beside the road, and steps on.
  if (hit > 0) prop(w, { shape: kit([limbOf(...FRONT, 1, 10), ...hoof(10.9, 1, 10.1), ...Array.from({ length: 16 }, () => [strand([4 + (r() - .5) * 5, 20 + r() * 14, 10 + (r() - .5) * 4], 3 + r() * 5, .7), 9]), ...Array.from({ length: 34 }, (_, i) => { const a = i / 34 * TAU * 2, R = 1.25 + (i % 2) * .15, x = 4 + Math.cos(a) * R, z = 10.7 + Math.sin(a) * R, y = 4.6 - (i % 3) * .5; return [stalk([x, y, z], [x + Math.cos(a) * .9, y - 2.9, z + Math.sin(a) * .9], .38, .02, 4), 8]; })]), loop: 0, double: true, items: [one(hit, { at: [4.4, -.5, hit, -.35], size: [1.55, 1.55, 1.55, 0] })], vertex: SINCE(hit) + `if(is(part,8.))q.xz+=(position.xz-vec2(4.,10.7))*.35*exp(-max(T,0.)*3.)*step(0.,T)*smoothstep(4.6,1.5,position.y);float lift=T<0.?pow(sat(-T/1.15),.8):smoothstep(1.35,2.8,T);if(T<-1.6||T>3.)s=-99.;q.z-=16.9;q.y+=lift*34.;q.x+=lift*(T<0.?-7.:7.);q.z+=lift*(T<0.?16.:-18.);hinge(q,n,vec2(.4,24.+lift*34.),-lift*.9*smoothstep(28.,19.,position.y*1.55));if(is(part,9.))q.x+=.6*sin(uTime*2.+position.y)*(1.+2.*exp(-max(T,0.)*2.)*step(0.,T));`, paint: WOOD + `
    F=rough(F,P*.6,.7);col=is(vPart,9.)?lit(uP[5]*.8,F,1.):is(vPart,8.)?lit(mix(uP[6],uP[1],.42)*(.45+.6*noise(vec2(vU.x*6.,vU.y*1.5))),F,1.):fract(vPart)>.05?lit(uP[0]*.25+.01,F,1.)+uP[1]*.55*pow(sat(dot(reflect(-V,F),normalize(vec3(-.4,.7,.5)))),12.):lit(mix(mix(uP[6],uP[1],.20),uP[6]*.6,smoothstep(3.,15.,vU.y))*(.45+.8*noise(vec2(atan(vU.x-4.,vU.z-10.5)*9.,vU.y*.8))+.25*noise(vec2(atan(vU.x-4.,vU.z-10.5)*23.,vU.y*2.))),F,1.)*1.15;col+=edge(F,V)*.45+${HIT('.08')};` });

  // Shafts of moonlight, full of dust. They breathe with the bass.
  const beams = []; for (let i = 0; i < 24; i++) { const s = i % 2 ? 1 : -1, near2 = i % 3; beams.push({ at: [s * (near2 ? 10 + r() * 8 : 22 + r() * 12), -1, i * 12.5 + r() * 5, 0], size: [3.2 + r() * 4.5, 46, 1, 0], r: four() }); }
  prop(w, { shape: sheet((u, v) => [(u - .5) * (1.5 - .7 * v), v, 0], 1, 5), items: beams, glow: true, order: 5, fog: [120, 250], vertex: OPEN + `q.x-=q.y*.34-1.5;q.x+=sin(uTime*.23+R.x*20.)*1.6*position.y;`, paint: `
    float u=vU.x/(1.5-.7*vU.y)*2.,k=pow(1.-abs(u),1.6),st=.55+.45*noise(vec2(u*5.+vR.x*9.,uTime*.12)),du=smoothstep(.74,.95,noise(vec2(u*9.+vR.y*20.,vU.y*52.+uTime*.55)))*.8;col=mix(uP[1],uP[2]*1.5,.35)*k*(st+du)*smoothstep(0.,.10,vU.y)*smoothstep(1.,.45,vU.y)*(.10+.045*sin(uTime*.6+vR.z*20.)+.07*uMusic.x)*mix(.18,1.,smoothstep(6.,60.,vS));` });
  // Mist crawls over the floor.
  const mist = []; for (let i = 0; i < 44; i++) { const s = i % 2 ? 1 : -1, x = s * (15 + r() * 40), d = i * 6.8 + r() * 4; mist.push({ at: [x, ground(x, d) + .8 + r() * 1.2, d, 0], size: [17 + r() * 14, 4.2 + r() * 3.2, 1, 0], r: four() }); }
  prop(w, { shape: flat, items: mist, clear: true, order: 4, vertex: `A.x+=3.*sin(uTime*.25+R.x*20.);q.y+=q.x*.05*sin(uTime*.4+R.y*9.);`, paint: `vec2 p=vU.xy*2.;float n=noise(vec2(vU.x*4.+uTime*.16+vR.x*20.,vU.y*3.+vR.y*9.))*.6+noise(vec2(vU.x*9.-uTime*.22,vU.y*7.+vR.z*9.))*.4;col=mix(uP[2]*1.25,uP[1]*.6,.30+.4*shaft(vQ.x,vS+uCam));a=smoothstep(1.,.1,length(p))*smoothstep(.25,.8,n)*.46*smoothstep(5.,40.,vS);` });
  // Somebody else is awake: pairs of eyes open between the trunks, look around and close again.
  const eyes = []; for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1, x = s * (21 + r() * 24), d = i * 11.5 + r() * 6; eyes.push({ at: [x, ground(x, d) + 1.5 + r() * 4, d, 0], size: [1, 1, 1, 0], r: four() }); }
  prop(w, { shape: flat, items: eyes, glow: true, order: 6, fog: [110, 200], vertex: OPEN + `float id=floor(uTime*.27+R.x*9.);A.x+=(hash(id+R.y*30.)-.5)*5.;A.y+=(hash(id*1.3+R.z*30.)-.5)*2.;q=vec3(position.xy*vec2(2.3,.95)*(.7+.6*R.w),0.);`, paint: `float f=fract(uTime*.27+vR.x*9.),open=smoothstep(.02,.07,f)*(1.-smoothstep(.80,.85,f))*(1.-smoothstep(.02,.0,abs(f-.42)-.012)),look=.05*sin(uTime*1.1+vR.y*20.);vec2 p=vec2(abs(vU.x)-.27,vU.y+look*.4);p.y+=p.x*.35;float l=length(p*vec2(5.2,5.2/max(open,.05)));col=mix(uP[3],uP[4],.4)*(smoothstep(1.,.55,l)*1.5*step(.16,length(vec2(p.x-look,p.y)*vec2(13.,6.)))+.10*exp(-l*1.2))*step(.06,open);` });
  // Fireflies wander about, and leaves spin down. When the old stag bows, they come down in a shower.
  const flies = []; for (let i = 0; i < 170; i++) { const s = i % 2 ? 1 : -1; flies.push({ at: [s * (6.5 + r() ** 1.4 * 24), .8 + r() * 8, r() * 200, 0], size: [1, 1, 1, 0], r: four() }); }
  prop(w, { shape: flat, items: flies, loop: 200, glow: true, order: 7, fog: [80, 180], vertex: `A.x+=sin(uTime*(.5+R.x)+R.y*40.)*1.5+sin(uTime*1.7+R.z*30.)*.4;A.y+=sin(uTime*(.6+R.y*.6)+R.x*40.)*1.2;s+=sin(uTime*.8+R.w*30.)*2.;q=vec3(position.xy*(.26+.24*R.w+.22*uMusic.y*uLife),0.);`, paint: `float l=length(vU.xy)*2.,on=pow(.5+.5*sin(uTime*(1.1+vR.x*1.6)+vR.w*40.),2.);col=mix(uP[3],uP[4],smoothstep(.45,.0,l))*(exp(-l*4.)*1.5+smoothstep(.22,.1,l))*smoothstep(1.,.6,l)*on*(.55+.9*uLife);` });
  const falling = []; for (let i = 0; i < 96; i++) falling.push({ at: [(r() - .5) * 62, r() * 24, r() * 150, 0], size: [1, 1, 1, 0], r: four() });
  prop(w, { shape: leaves([[[0, -.5, 0], [0, 1, 0], 1, .55]], r), items: falling, loop: 150, double: true, order: 2, fog: [70, 140], vertex: `float rain=step(1.5,uVisit)*smoothstep(10.8,12.2,uStay)*(1.-smoothstep(16.5,19.,uStay)),keep=step(R.w,.30+.25*uLife+rain);A.y=24.-mod(R.x*24.+uTime*(1.7+R.y*1.6)*(1.+.5*rain),25.);A.x+=sin(uTime*1.3+R.z*30.)*1.6;if(abs(A.x)<6.&&A.y<11.)A.x+=sign(A.x+.01)*6.;float sp=uTime*(1.6+R.y*2.)+R.x*30.;q*=(.55+.4*R.z)*keep;q.yz=rot(sp)*q.yz;n.yz=rot(sp)*n.yz;q.xy=rot(sp*.7)*q.xy;n.xy=rot(sp*.7)*n.xy;`, paint: `vec3 F=dot(N,V)<0.?-N:N;col=lit(mix(uP[8],uP[3],vR.x*.5)*1.1,F,1.)*1.5;` });

  // The stag and its moon. It reaches the road when the player does. On the last visit it bows.
  const COME = `s=(uVisit<.5?R.x:uVisit<1.5?R.y:R.z)-uCam;float rem=s/uSpeed;s=s<-60.?-99.:min(s,${FAR}.);`, PLACE = `A.x=-clamp((rem-.5)*2.3,-3.,34.)`, far1 = { at: [0, -.6, 0, 1.02], size: [1, 1, 1, 0], r: [...ends, 0] };
  prop(w, { shape: new THREE.CircleGeometry(1, 56), loop: 0, fog: [900, 999], items: [{ ...far1, size: [37, 37, 1, 0] }], vertex: COME + `s=s<-50.?-99.:300.;A=vec4(-7.,44.,0.,0.);q=facing(position.xy*B.xy,300.);yaw=0.;`, paint: `vec2 p=vU.xy;float l=length(p),sea=smoothstep(.46,.60,noise(p*2.1+4.)*.6+noise(p*5.3)*.4);col=mix(uP[1],uP[4],.25)*(.66-.24*sea)*(1.-.30*l*l);` });
  prop(w, { shape: flat, loop: 0, glow: true, order: 1, fog: [900, 999], items: [{ ...far1, size: [190, 150, 1, 0] }], vertex: COME + `s=s<-50.?-99.:302.;A=vec4(-7.,44.,0.,0.);q=facing(position.xy*B.xy,302.);yaw=0.;`, paint: `vec2 p=vU.xy*vec2(190.,150.);float l=max(0.,length(p)-37.);col=mix(uP[1],uP[2],.45)*(exp(-l*.085)*.42+exp(-l*.03)*.16)*(.85+.25*uMusic.x+.5*uTension)*smoothstep(1.,.6,length(vU.xy)*2.);` });
  const STEP = `float wild=smoothstep(.6,.95,uLife),bow=step(1.5,uVisit)*smoothstep(10.67,12.3,uStay)*(1.-smoothstep(14.4,16.4,uStay));${PLACE};float num=part-10.;
    if(num>-.5&&num<3.6){float l=floor(num+.05);bool front=l<1.5;float ph=fract(uBar*.25+(l<.5?0.:l<1.5?.5:l<2.5?.75:.25)),go=sat((ph-.75)*4.),am=.20+.08*wild,sw=ph<.75?mix(am,-am,ph/.75):mix(-am,am,smoothstep(0.,1.,go)),lift=sin(go*3.14159)*(.75+.35*wild);
     if(front){hinge(q,n,vec2(10.7,3.8),-.7*lift*smoothstep(5.,2.6,position.y));hinge(q,n,vec2(11.2,15.4),-1.25*lift*smoothstep(18.5,12.5,position.y));hinge(q,n,vec2(11.,34.),(sw+.52*lift)*smoothstep(39.,28.,position.y));}
     else{hinge(q,n,vec2(-13.4,3.8),-.6*lift*smoothstep(5.,2.6,position.y));hinge(q,n,vec2(-15.,15.8),.95*lift*smoothstep(19.,12.5,position.y));hinge(q,n,vec2(-8.2,26.),-.75*lift*smoothstep(30.,22.,position.y));hinge(q,n,vec2(-12.,35.),(sw+.38*lift)*smoothstep(39.,28.,position.y));}}
    else{float up=smoothstep(12.5,20.,position.z)*(part<5.5?1.:0.)+(is(part,8.)?smoothstep(13.5,20.,position.z):0.),nod=.035*sin(uBar*TAU-.9)*(.6+wild)-.95*bow;hinge(q,n,vec2(13.5,40.),nod*min(up,1.));if(part>.5&&part<5.5){if(is(part,5.))q.y+=(abs(position.x)-2.6)*(.16*sin(uTime*1.9+sign(position.x))+.4*max(0.,sin(uTime*.9+sign(position.x)*2.)-.85)*sin(uTime*26.));hinge(q,n,vec2(20.,52.),.30*bow-nod*.5);vec2 m=q.xz-vec2(0.,19.5);mat2 T=rot(-1.0+.18*sin(uTime*.5)+.25*bow);q.xz=T*m+vec2(0.,19.5);n.xz=T*n.xz;}
     float h=max(0.,position.y-39.)*(part>5.5&&part<8.5?1.:0.);q.z+=h*(shaken(.03+.05*hash(floor(position.z*.7)))*.16+.012*sin(uTime*1.3+position.z*.4));q.x+=h*.02*sin(uTime*1.1+position.z*.3);if(is(part,3.))q.y+=.25*sin(uTime*3.+position.x*2.+position.z)+shaken(.06)*.7;if(is(part,9.)){float d2=fract(position.x*3.1);q.z+=(shaken(.08)*1.3+.35*sin(uTime*1.4+position.z*.5+d2*6.))*smoothstep(33.,18.,position.y);}}
    q.y-=.55*exp(-fract(uBar)*4.)*(part<9.5?1.:0.)-.15*sin(uBar*TAU);`;
  // What the stag and the sleeping giant look like. MIDY is how high the middle of the body is.
  const HIDE = y => `vec3 F=dot(N,V)<0.?-N:N;float n=noise3(vU*.28)*.55+noise3(vU*.9)*.45,near=smoothstep(140.,30.,vS);vec3 rim=mix(uP[1],uP[4],.25)*pow(1.-sat(abs(dot(F,V))),2.4);
    if(is(vPart,0.)||is(vPart,1.)||vPart>9.5){bool leg=vPart>9.5;float a1=leg?atan(vU.x-sign(vU.x)*4.,vU.z-(vU.z>0.?10.5:-13.)):atan(vU.x,vU.y-${y}.),al=leg?vU.y*.45:vU.z*.5;if(near>.0)F=rough(F,vU*.8,.6*near);vec3 c=bark(vU,a1*.9,al*1.6)*1.25+uP[8]*.10*n;c=mix(c,c*1.9,.35*smoothstep(.5,.8,noise(vec2(a1*9.,al*2.2))));c=mossy(c,F,V,vU*.22+vU*.3*near,leg?.02+.16*F.y+.18*smoothstep(12.,0.,vU.y):.04+.40*F.y+.10*near);col=lit(c,F,vU.y*.3);if(leg&&fract(vPart)>.05)col=lit(uP[0]*.55+uP[6]*.2,F,1.)+uP[1]*.3*pow(sat(dot(reflect(-V,F),normalize(vec3(-.4,.7,.5)))),12.);}
    if(is(vPart,2.))col=lit(mix(uP[6]*1.5,uP[1]*.55,.45)*(.6+.6*n)*(.8+.35*noise(vec2(vU.x*9.,vU.y*2.))),F,1.);if(is(vPart,3.))col=lit(mix(uP[8],uP[3],.45*hash(floor(vU.x)+floor(vU.y)*3.))*1.15,F,1.)*1.2+uP[3]*(.10+.35*uLife*uPulse.z);if(is(vPart,6.))col=lit(uP[6]*.7,F,1.);if(is(vPart,7.))col=lit(uP[5]*(.42+.5*n),F,1.)*.95;if(is(vPart,8.))col=lit(mix(uP[5]*1.1,uP[8],step(.5,hash(floor(vU.z*.5))))*(.7+.4*n),F,1.);
    if(is(vPart,9.))col=lit(uP[5]*.8,F,1.)*.9;if(is(vPart,5.))col=lit(uP[6]*1.3,F,1.);col+=rim*(is(vPart,4.)?0.:(.55+.25*uTension)*mix(.30,1.,smoothstep(30.,120.,vS)));`;
  prop(w, { shape: stag(r), loop: 0, double: true, fog: [900, 999], items: [far1], vertex: COME + STEP, paint: HIDE(34) + `if(is(vPart,1.))col*=1.-.5*smoothstep(31.2,32.,vU.z);if(is(vPart,4.))col=mix(uP[3],uP[4],.55)*(1.9+1.2*uTension+.8*uLife);col=mix(col,haze(normalize(uSky*-V)),.26*smoothstep(60.,230.,vS)+.38*smoothstep(16.,0.,vU.y)*smoothstep(70.,200.,vS));` });
  // One of its kind sleeps under the road. The board flies between its antlers. It opens its eyes when the player comes, and its ears follow.
  const sleepers = giants3.filter(d => d > 0); if (sleepers.length) prop(w, { shape: sleeper(r), loop: 0, double: true, items: sleepers.map(d => one(d, { at: [0, -1.4, d, 0] })), vertex: `float br=sin(uTime*1.1+R.x*9.);if(part<1.5||is(part,8.)){q.y*=1.+.025*br;q.x*=1.+.012*br;}if(is(part,3.))q.y+=.22*sin(uTime*2.6+position.x+position.z*2.);if(is(part,2.)||is(part,3.))q.x+=.0016*position.y*position.y*sin(uTime*.9);if(is(part,5.))q.y+=(abs(position.x)-4.)*(.20*sin(uTime*2.3+sign(position.x))+.5*max(0.,sin(uTime*1.3+sign(position.x)*2.)-.8)*sin(uTime*24.));`, paint: HIDE(5) + `
    if(is(vPart,4.)){float open=smoothstep(120.,74.,vS),y=(vU.y-6.6)/.9;col=mix(lit(uP[6]*.8,F,1.),mix(uP[3],uP[4],.5)*(1.6+.9*uLife)*step(.34,length(vec2((vU.z-3.9)*.9,y))),step(abs(y),open));}if(is(vPart,1.))col*=1.-.55*smoothstep(15.6,17.2,vU.z);col+=${HIT('.06')};` });
  // Leaves come loose from the stag's back with every step, and birds circle its antlers.
  const loose = []; for (let i = 0; i < 90; i++) loose.push({ ...far1, r: [...ends, i / 90] });
  prop(w, { shape: leaves([[[0, -.5, 0], [0, 1, 0], 1, .6]], r), loop: 0, double: true, fog: [900, 999], items: loose, vertex: COME + `float i=R.w*90.,f=fract(uBar*.5+hash(i)*.12+step(.5,hash(i*3.))*.5),h1=hash(i*7.)-.5,h2=hash(i*5.);${PLACE}+h1*44.+sin(f*9.+i)*2.5;A.y=mix(46.+h2*18.,3.,f*(.6+.4*h2));s+=(h2-.5)*18.;yaw=0.;float sp=uTime*3.+i;q*=1.9*smoothstep(0.,.05,f)*smoothstep(1.,.85,f);q.yz=rot(sp)*q.yz;n.yz=rot(sp)*n.yz;q.xy=rot(sp*.6)*q.xy;`, paint: `vec3 F=dot(N,V)<0.?-N:N;col=lit(mix(uP[8],uP[3],.5),F,1.)*1.6;` });
  const birds = []; for (let i = 0; i < 26; i++) birds.push({ ...far1, r: [...ends, i / 26] });
  prop(w, { shape: sheet((u, v) => [(u - .5) * 4, 0, (v - .5) * 1.1 * (1 - Math.abs(u - .5) * 1.6)], 2, 1), loop: 0, double: true, fog: [900, 999], items: birds, vertex: COME + `float i=R.w*26.,t=uTime*(.5+.25*hash(i))+i*2.1,rad=16.+18.*hash(i*3.);q.y+=abs(position.x)*(.55*sin(uTime*(8.+3.*hash(i*9.))+i));${PLACE}+14.+cos(t)*rad;A.y=54.+14.*(hash(i*5.)-.5)+3.*sin(t*1.7);s+=sin(t)*rad*.6;yaw=-t;q*=.85;`, paint: `col=uP[0]*.5;` });
  // A band of mist between the treetops and its legs.
  const veil = []; for (let i = 0; i < 9; i++) veil.push({ ...far1, size: [150 + i * 8, 13 + (i % 3) * 4, 1, 0], r: [...ends, i] });
  prop(w, { shape: flat, loop: 0, clear: true, order: 2, fog: [900, 999], items: veil, vertex: COME + `float i=R.w;s=s<-50.?-99.:s+mix(-26.,24.,i/8.);if(s<90.)s=-99.;A=vec4((mod(i,3.)-1.)*34.+5.*sin(uTime*.2+i*2.),1.+mod(i*3.,4.),0.,0.);`, paint: `vec2 p=vU.xy*2.;float n=noise(vec2(vU.x*7.+uTime*.07+vR.w*9.,vU.y*2.5))*.65+noise(vec2(vU.x*17.-uTime*.09,vU.y*5.+vR.w))*.35;col=mix(uP[2]*1.15,uP[1]*.62,.30);a=smoothstep(1.,.15,abs(p.y))*smoothstep(1.,.5,abs(p.x))*smoothstep(.22,.75,n)*.62*smoothstep(92.,150.,vS);` });

  // The night behind the trees: moonlit clouds, a few stars, and the tops of a thousand firs.
  sky(w, `float h=d.y/max(.05,length(d.xz)),an=atan(d.x,-d.z);float n=noise(vec2(an*3.+uTime*.012,h*11.))*.55+noise(vec2(an*8.-uTime*.02,h*27.+4.))*.45;col=mix(uP[2]*1.02,uP[0]*.82,smoothstep(.0,.27,h));col=mix(col,mix(uP[2]*1.3,uP[1]*.55,.45),smoothstep(.48,.78,n)*smoothstep(.02,.10,h)*.42);vec3 g=d*150.;float st=hash3(floor(g));col+=uP[1]*step(.990,st)*smoothstep(.45,.1,length(fract(g)-.5))*smoothstep(.10,.20,h)*(.6+.4*sin(uTime*2.+st*900.));
    for(int i=0;i<3;i++){float f=float(i),x=an*(34.-f*8.)+f*3.7,id=floor(x),top=.030-f*.009+.020*hash(id+f*17.)+.012*noise(vec2(an*5.,f)),tip=top-abs(fract(x)-.5)*(.045+.02*f)*(.7+.24*fract(h*90.));col=mix(col,mix(uP[2]*(.78-.20*f),uP[0]*.55,.25+.28*f),smoothstep(.0015,-.0015,h-tip));}` );
  return w;
}
