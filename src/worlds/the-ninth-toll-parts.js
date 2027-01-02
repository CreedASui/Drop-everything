// What the three worlds of The Ninth Toll share: the devil who is trapped in the clock, his hand, his eye and his tail, the imps
// who keep the clock running for him, bats, clock faces, and the light of a night with one moon and many candles.
//
// All three worlds use the same order of colors, so he looks right in each of them:
// 0 shadow, 1 moonlight, 2 haze, 3 garnet, 4 candle or gaslight, 5 metal, 6 dark iron or wood, 7 the deep
import * as THREE from 'three';
import { kit, ball, bead, box, hoop, tube, taper, sheet, stalk, pearl, turned, loft, ramp } from '../kit.js';
export const TAU = Math.PI * 2, both = [-1, 1];

// A smooth line through points [x, y], for outlines.
const flow = (...p) => x => {
  let i = 0; while (i < p.length - 2 && x > p[i + 1][0]) i++; const m = k => k < 1 || k > p.length - 2 ? 0 : (p[k + 1][1] - p[k - 1][1]) / (p[k + 1][0] - p[k - 1][0]), [x1, y1] = p[i], [x2, y2] = p[i + 1], h = x2 - x1, t = Math.min(1, Math.max(0, (x - x1) / h)), s = t * t * (3 - 2 * t);
  return y1 + (y2 - y1) * s + h * (t * (1 - t) ** 2 * m(i) - t * t * (1 - t) * m(i + 1));
};
const near = (x, at, w) => Math.exp(-(((x - at) / w) ** 2));

export const LIGHT = /* glsl */`
// Cold moonlight from the upper left, candles from below on the right, and the dark of the clock everywhere else.
vec3 lit(vec3 c,vec3 N,float h){return c*(uP[0]*(1.10+.70*N.y)+uP[1]*(.05+.90*sat(dot(N,normalize(vec3(-.62,.60,.50)))))+uP[4]*(.34*sat(dot(N,normalize(vec3(.78,-.28,.46))))+.16*sat(-N.y))*(.93+.07*sin(uTime*7.+h)));}
// What polished metal reflects: a dark room with one tall window, a candle, and a glowing edge at the horizon.
vec3 air(vec3 R){float h=R.y;vec3 c=mix(uP[7],uP[2]*.85,smoothstep(-.7,.05,h));c=mix(c,uP[7]*1.5+uP[0]*.5,smoothstep(.04,.6,h));float m=sat(dot(R,normalize(vec3(-.66,.34,.52))));return c+uP[1]*(1.05*pow(m,16.)+.22*pow(m,3.))+uP[4]*.75*pow(sat(dot(R,normalize(vec3(.82,-.04,.42)))),9.)+uP[2]*.9*exp(-abs(h-.02)*11.);}
vec3 metal(vec3 c,vec3 N,vec3 V){vec3 R=reflect(-V,N);return c*(air(R)*1.55+uP[0]*.40+uP[1]*.20*sat(dot(N,normalize(vec3(-.6,.62,.5)))))+mix(c,uP[1],.35)*.55*pow(sat(dot(R,normalize(vec3(-.52,.62,.58)))),26.);}
vec3 gild(vec3 N,vec3 V,float h){return metal(uP[5],N,V)*1.15+uP[5]*uP[4]*.10;}
float fbm(vec2 p){return noise(p)*.52+noise(p*2.13+5.)*.30+noise(p*4.4+2.)*.18;}
// A curl of carved leaves inside a circle with radius 1.
float curl(vec2 p){float r=length(p),a=atan(p.y,p.x)/TAU,k=abs(fract(log2(max(r,.03))*1.30-a)-.5);return smoothstep(.19,.10,k-.05*sin(a*TAU*9.)*r)*smoothstep(1.02,.94,r)*step(.05,r);}
// The hand of a clock, pointing up. How far p is from it, below 0 inside.
float pointer(vec2 p,float w,float tall){float y=p.y/tall,blade=max(abs(p.x)-w*(y<0.?1.1:1.-.5*sat(y)),max(p.y-tall*.62,-p.y-tall*.24)),tip=max(abs(p.x)-w*1.5*sat((1.-y)/.24),max(tall*.75-p.y,p.y-tall)),eye=abs(length(p-vec2(0.,tall*.685))-tall*.07)-w*.55;return min(min(blade,tip),min(eye,length(p)-w*2.6));}
// The shadow of a wheel with teeth.
float cog(vec2 p,float R,float teeth,float an){float l=length(p)/R,a=atan(p.y,p.x)+an,rim=.91+.09*smoothstep(-.4,.4,sin(a*teeth)),hole=smoothstep(.30,.34,l)*smoothstep(.76,.72,l)*smoothstep(.06,.10,abs(fract(a/TAU*5.)-.5)*l);return smoothstep(rim+.03,rim-.03,l)*(1.-hole)*smoothstep(.07,.10,l);}
// The marks on a clock face, without a single number: moons at the quarters, diamonds between them, and a track of dots. The middle is 0 and the edge 1.
float marks(vec2 p){float l=length(p),a=atan(p.x,p.y)/TAU,w=fwidth(l),k=a*12.,i=floor(k+.5),f=(k-i)/12.*TAU*l;vec2 q=vec2(f,l-.77);float big=step(abs(mod(i,3.)),.5),d=abs(q.x)/.040+abs(q.y)/.105-1.,moon=max(length(q)-.085,-(length(q-vec2(0.,.042))-.068))/.03;
 float m=smoothstep(.5,-.5,mix(d,moon,big)),f2=(fract(a*60.+.5)-.5)/60.*TAU*l;m=max(m,smoothstep(.010+w,.006,length(vec2(f2,l-.915))));return max(m,smoothstep(.007+w,.002,min(abs(l-.955),min(abs(l-.875),abs(l-.63)))));}
// An eye. p runs from -1 to 1, from corner to corner. look: where it looks. open: how far its lids are apart. slit: how wide its pupil is. The last number is 1 between the lids.
vec4 eyeball(vec2 p,vec2 look,float open,float slit){float k=sat(1.-p.x*p.x),top=.60*pow(k,.75)*open,low=-.42*pow(k,.95)*open,gap=min(top-p.y,p.y-low);vec2 q=p-look*vec2(.27,.10)*open-vec2(0.,.07);float l=length(q)/.46,a=atan(q.y,q.x),fib=noise(vec2(a*8.,l*2.2))*.55+noise(vec2(a*21.,l*4.)+3.)*.45;
 vec3 c=mix(uP[4],vec3(.80,.78,.62),.35)*(.50+.20*k)*(.80+.2*noise(p*7.))*smoothstep(-.05,.30,gap);vec3 iris=mix(mix(uP[4],vec3(1.,.85,.45),.5)*1.35,uP[3],smoothstep(.18,.80,l+.35*(fib-.5)))*(.45+.95*fib)*(1.-.75*smoothstep(.80,1.,l));c=mix(c,iris,smoothstep(1.02,.97,l));
 float hole=abs(q.x)-.46*(.055+.34*slit)*pow(sat(1.-q.y*q.y/.185),.8);c=mix(c,vec3(.004,.002,.008),smoothstep(.018,-.006,hole));c+=mix(uP[3],uP[4],.5)*.55*smoothstep(.10,.0,abs(hole))*smoothstep(1.,.6,l);c*=.45+.55*smoothstep(.0,.22,top-p.y);
 vec2 g=q-vec2(-.15,.17);c+=uP[1]*.85*smoothstep(.075,.055,length(g*vec2(1.,.8)))*(1.-smoothstep(.07,.05,length(g-vec2(.035,-.03))));return vec4(c,smoothstep(.0,.022,gap));}
`;

// ---- The devil ------------------------------------------------------------------------------------------------------------------
// He is 15 high with his horns, and his feet are at 0. Arms and cape have their place from `devil` in MOVE, so here they hang at 0.
// Parts: 0 coat, 1 lace, 2 gold, 3 face, 4 hair (4.1 beard, 4.2 and 4.3 eyebrows), 5 eyes, 6 ears, 7 the clock in his chest, 8 horns, 9 their
// rings, 10 cape, 11 collar, 12 legs, 13 shoes, 14 tail, 20-29 the arm on the right, 30-39 on the left: sleeve, forearm, cuff, palm, five fingers
// (.3 for a nail), and the hand of a clock that he conducts with.
const MID = 9.65, HALF = 1.65, WIDE = 1.12;
const cheek = flow([-1, .05], [-.92, .17], [-.78, .31], [-.58, .50], [-.38, .70], [-.15, .88], [.05, .98], [.25, 1], [.48, .97], [.68, .86], [.84, .64], [.95, .34], [1, 0]);
function features(a, y) {      // how far his face is pushed out at the angle a and the height y, from -1 at the chin to 1 at the top
  const e = Math.abs(a), t = (.32 - y) / .50, nose = t > 0 && t < 1.14 ? (.08 + .36 * t ** .75 + .05 * near(t, .36, .14)) * Math.min(1, (1.14 - t) / .12) * Math.min(1, t / .08) : 0, grin = -.46 + .52 * a * a;
  return nose * near(a, 0, .085 + .055 * t) + .07 * near(e, .15, .06) * near(y, -.14, .05) + .12 * near(e, .46, .28) * near(y, .31 + .16 * (e - .46), .07) - .16 * near(e, .43, .20) * near(y, .14, .10) + .11 * near(e, .80, .22) * near(y, .0, .12) - .12 * near(e, .72, .22) * near(y, -.34, .17)
    + .05 * (near(y, grin + .11, .035) + near(y, grin - .12, .035)) * near(a, 0, .55) + .17 * near(a, 0, .26) * near(y, -.84, .13) - .04 * near(e, .36 + (.0 - y) * .55, .05) * near(y, -.22, .14);
}
const deep = flow([-1, .50], [-.92, .74], [-.78, .80], [-.58, .80], [-.38, .84], [-.1, .90], [.25, .95], [.5, .92], [.7, .80], [.86, .58], [.96, .30], [1, 0]);
const face = (a, y) => { const w = cheek(y), k = features(a, y), z = Math.cos(a); return [Math.sin(a) * WIDE * (w + k * .5), MID + y * HALF, z * WIDE * ((z > 0 ? deep(y) : w * .95) + k)]; };

// A hand with long fingers and pointed nails. It hangs down from its wrist at 0 and shows its back. s: which side of him it is on. n: how finely it is made.
export function claw(s, base = 20, n = 1) {
  const P = [], sides = Math.round(7 * n), steps = Math.round(9 * n), at = [[-.30, -.20, -.64, -.66, .085], [-.25, -.74, -.36, -1.98, .082], [-.085, -.80, -.10, -2.22, .086], [.085, -.78, .15, -2.08, .080], [.24, -.70, .40, -1.72, .068]];
  P.push([loft([[0, .10, 0], [0, -.15, .02], [-.01, -.48, .04], [0, -.86, .01]], t => [ramp([.155, .20, .33, .30])(t), ramp([.13, .14, .145, .09])(t)], { sides: sides + 4, steps, side: [1, 0, 0], cap: true }), base + 3]);
  at.forEach(([x, y, tx, ty, r], i) => {
    const mid = [(x + tx) / 2 + (i ? 0 : -.05), (y + ty) / 2, .05], fat = t => r * (1 - .38 * t) * (1 + .22 * near(t, .04, .09) + .24 * near(t, .46, .07) + .14 * near(t, .80, .06)); P.push([loft([[x, y, .02], mid, [tx, ty, 0]], fat, { sides, steps, cap: true }), base + 4 + i]);
    const d = Math.hypot(tx - mid[0], ty - mid[1]), ux = (tx - mid[0]) / d, uy = (ty - mid[1]) / d; P.push([loft([[tx - ux * .16, ty - uy * .16, .045], [tx + ux * .12, ty + uy * .12, .05], [tx + ux * .44, ty + uy * .44, -.03]], t => [r * .82 * (1 - t) ** .7 + .004, r * .40 * (1 - t) + .004], { sides: 6, steps: 6, side: [1, 0, 0] }), base + 4.3 + i]);
  });
  return s < 0 ? P.map(([g, p]) => [g.scale(-1, 1, 1), p]) : P;
}
function arm(s) {
  const b = s > 0 ? 20 : 30, lace = (R, y) => sheet((u, v) => { const a = u * TAU, q = .17 + (R - .17) * v ** .7; return [Math.cos(a) * q, y - .34 * v - .05 * Math.sin(a * 11) * v, Math.sin(a) * q]; }, 40, 3);
  return [[loft([[0, .30, 0], [s * .06, -.10, 0], [s * .04, -.8, 0], [0, -1.55, 0], [0, -2.1, 0]], ramp([.30, .60, .56, .36, .30]), { sides: 12, steps: 12, cap: true }), b], [loft([[0, .22, 0], [0, -.4, 0], [0, -1.2, 0], [0, -1.72, 0]], ramp([.30, .33, .27, .24]), { sides: 11, steps: 9 }), b + 1],
    [loft([[0, -1.18, 0], [0, -1.45, 0], [0, -1.80, 0]], ramp([.28, .36, .47]), { sides: 14, steps: 4 }), b + 2], [hoop(.36, .035, 0, 0, 0, 16, 5).rotateX(Math.PI / 2).translate(0, -1.44, 0), b + 2.3], [lace(.50, -1.72), b + 2.6], [lace(.40, -1.62), b + 2.6], ...claw(s, b)];
}
// The cape is a grid. Where it hangs depends on his arms.
const cape = () => sheet((u, v) => [u * 2 - 1, v, 0], 56, 16);
// `wand` gives him the hand of a clock to conduct with.
export function devil({ wand = true } = {}) {
  const P = [], add = (g, part = 0) => P.push([g, part]);
  add(loft([[0, 4.1, 0], [0, 4.7, 0], [0, 5.5, .03], [0, 6.4, .08], [0, 7.15, .05], [0, 7.65, 0], [0, 8.15, .02]], t => [ramp([.72, .80, .60, .88, 1.16, .92, .36])(t), ramp([.50, .56, .46, .60, .62, .50, .34])(t)], { sides: 20, steps: 18, side: [1, 0, 0] }), 0);
  add(sheet((u, v) => { const a = (u - .5) * 5.2, R = .68 + .62 * v; return [Math.sin(a) * R * 1.1, 4.95 - 1.9 * v - .9 * v * (1 - Math.cos(a)) * .5, Math.cos(a) * R * .8 - .05]; }, 26, 5), 0);      // the skirt of his coat
  for (let i = 0; i < 4; i++) add(sheet((u, v) => [(u - .5) * (.62 - i * .06) * (.45 + .9 * v), 7.95 - i * .30 - v * .46, .46 + .09 * i + .10 * v + .06 * Math.sin(u * 19) * v], 14, 3), 1);      // lace
  add(turned([[0, -.02], [.44, 0], [.56, .03], [.62, .10], [.56, .16], [.46, .12], [.44, .05]], 26).rotateX(Math.PI / 2).translate(0, 6.25, .68), 2); add(tube(.45, .45, .03, 0, 0, 0, 26).rotateX(Math.PI / 2).translate(0, 6.25, .745), 7);
  for (const s of both) { for (let i = 0; i < 3; i++) add(pearl(.065, s * .30, 5.45 - i * .32, .50 + .03 * i), 2); add(loft([[s * .50, 7.9, .25], [s * .62, 7.2, .56], [s * .55, 6.4, .62], [s * .30, 5.6, .52]], t => [.15 * (1 - .5 * t), .03], { sides: 6, steps: 9, side: [1, 0, 0] }), 2.3); }
  // his head
  add(sheet((u, v) => face((u - .5) * 3.9, v * 2 - 1), 46, 48), 3); add(ball(1, 0, 0, 0, 14).scale(1.14, 1.52, 1.02).translate(0, 9.92, -.30), 4); add(loft([[0, 7.9, 0], [0, 8.6, .02]], () => .40, { sides: 10, steps: 2 }), 3.4);
  for (const s of both) {
    add(ball(1, 0, 0, 0, 12).scale(.34, .25, .15).translate(s * .44, 9.90, .90), 5);
    add(loft([[s * .15, 10.04, 1.22], [s * .44, 10.17, 1.20], [s * .80, 10.52, .98], [s * 1.06, 11.0, .70]], t => [.085 * (1 - t) + .012, .13 * (1 - .8 * t) + .01], { sides: 6, steps: 9, side: [0, 0, 1], cap: true }), s > 0 ? 4.2 : 4.3);      // eyebrows
    add(loft([[s * .03, 9.16, 1.34], [s * .32, 9.17, 1.27], [s * .74, 9.38, 1.06], [s * 1.12, 9.62, .92], [s * 1.40, 9.96, .84], [s * 1.28, 10.24, .82], [s * 1.06, 10.16, .84], [s * 1.10, 9.99, .86]], t => .088 * (1 - t) ** .7 + .022, { sides: 6, steps: 22, cap: true }), 4.05);      // a moustache that curls up
    add(loft([[s * 1.02, 9.70, -.05], [s * 1.38, 10.02, -.16], [s * 1.86, 10.62, -.36]], t => [.27 * (1 - t) ** .8 + .01, .07 * (1 - t) + .01], { sides: 8, steps: 7, side: [0, 1, 0] }), 6);
    const horn = [[s * .58, 10.75, .30], [s * 1.02, 11.55, .22], [s * 1.95, 12.25, .05], [s * 2.72, 13.05, -.10], [s * 2.78, 14.05, -.05], [s * 2.15, 14.95, .10], [s * 1.55, 15.25, .22]];
    add(loft(horn, t => .36 * (1 - t) ** .62 * (1 + .075 * Math.sin(t * 92)) + .012, { sides: 10, steps: 54 }), 8);
    for (const [t, R] of [[.03, .40], [.30, .315], [.335, .31]]) { const c = new THREE.CatmullRomCurve3(horn.map(p => new THREE.Vector3(...p))), at = c.getPointAt(t); add(hoop(R, .05, 0, 0, 0, 16, 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), c.getTangentAt(t))).translate(at.x, at.y, at.z), 9); }
    // legs in stockings, and shoes with a curl
    add(loft([[s * .36, 4.6, 0], [s * .46, 3.4, .10], [s * .50, 2.4, .05], [s * .56, 1.3, -.06], [s * .58, .42, 0]], ramp([.40, .33, .23, .26, .13]), { sides: 9, steps: 12 }), 12); add(loft([[s * .58, .34, -.16], [s * .60, .20, .30], [s * .64, .16, .85], [s * .66, .42, 1.22], [s * .66, .60, 1.10]], t => [ramp([.17, .20, .15, .06, .04])(t), ramp([.24, .17, .10, .06, .04])(t)], { sides: 8, steps: 10, side: [1, 0, 0], cap: true }), 13); add(hoop(.27, .05, 0, 0, 0, 14, 5).rotateX(Math.PI / 2).translate(s * .50, 2.5, .05), 2); add(taper(.24, .30, .24, .28, .28, s * .58, .13, -.14), 2);
  }
  add(loft([[0, 8.42, .74], [0, 8.10, .93], [0, 7.62, 1.06], [0, 7.12, 1.24], [.02, 6.84, 1.50]], t => { const k = Math.min(1, .15 + t * 6) * (1 - t) ** .75; return [.34 * k + .008, .20 * k + .008]; }, { sides: 9, steps: 18, side: [1, 0, 0] }), 4.1);      // the pointed beard
  add(sheet((u, v) => { const a = .62 + u * (TAU - 1.24), side = near(a, 1.62, .42) + near(a, TAU - 1.62, .42), R = .56 + (1.0 + .62 * side) * v ** 1.15; return [Math.sin(a) * R * 1.05, 7.62 + v * (1.9 + 1.25 * side - .5 * near(a, .62, .5) - .5 * near(a, TAU - .62, .5)), Math.cos(a) * R * .86 - .22]; }, 44, 8), 11);      // the high collar
  add(sheet((u, v) => { const a = .62 + u * (TAU - 1.24), side = near(a, 1.62, .42) + near(a, TAU - 1.62, .42), R = .56 + 1.0 + .62 * side + (v - .5) * .09; return [Math.sin(a) * R * 1.05, 7.62 + 1.9 + 1.25 * side - .5 * near(a, .62, .5) - .5 * near(a, TAU - .62, .5) + .03, Math.cos(a) * R * .86 - .22]; }, 44, 1), 2);
  add(cape(), 10); for (const s of both) for (const p of arm(s)) P.push(p);
  add(loft([[0, 4.2, -.6], [.3, 2.6, -1.9], [1.5, .9, -2.2], [3.0, .4, -1.3], [4.1, 1.1, -.3], [4.3, 2.2, .1]], t => .16 * (1 - .6 * t), { sides: 7, steps: 28 }), 14); add(spade(.46).rotateZ(-.1).translate(4.3, 2.1, .1), 14);
  if (wand) { const H = [[0, 0], [.10, .3], [.06, 2.2], [.055, 2.5]]; add(turned(H, 6).scale(1, 1, .5).rotateX(Math.PI).translate(.0, -.9, -.18), 29); add(hoop(.22, .05, 0, 0, 0, 16, 5).translate(0, -3.62, -.18), 29); add(taper(.30, 1.2, .07, .01, .02, 0, 0, 0).rotateX(Math.PI).translate(0, -4.40, -.18), 29); }
  return kit(P);
}
// The tip of a devil's tail: a flat heart that ends in a point.
export const spade = k => sheet((u, v) => { const w = Math.sin(Math.PI * Math.min(1, v ** .62)) * (1 - .35 * v) + .10 * (1 - v); return [(u - .5) * 2 * w * k * 1.25, v * k * 2.4, .10 * k * Math.cos((u - .5) * Math.PI) * (1 - v)]; }, 6, 10);

// How he moves, for w.move. Set his pose, then call `devil`. Angles of an arm: upper arm, forearm, hand. 0 hangs down, 1.57 points away from him and 3.14 up.
// lean: how far each of them tips towards the player. twist: 0 shows the back of the hand, 3.14 the palm.
export const MOVE = /* glsl */`
vec3 armR=vec3(.3),armL=vec3(.3),leanR=vec3(0.),leanL=vec3(0.);float nod=0.,turned_=0.,tilt=0.,jaw=0.,brow=0.,curlR=.2,curlL=.2,twistR=0.,twistL=0.,drum=.1,sway=0.,lag=0.;
vec3 swing(vec3 v,float a,float f){float c=cos(f),s=sin(f);v=vec3(v.x,v.y*c+v.z*s,v.z*c-v.y*s);c=cos(a);s=sin(a);return vec3(v.x*c-v.y*s,v.x*s+v.y*c,v.z);}
vec3 spinY(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x*c+v.z*s,v.y,v.z*c-v.x*s);}
void limb(float sd,out vec3 S,out vec3 E,out vec3 W){vec3 a=sd>0.?armR:armL,f=sd>0.?leanR:leanL;S=vec3(sd*1.22,7.38,0.);E=S+swing(vec3(0.,-1.95,0.),sd*a.x,f.x);W=E+swing(vec3(0.,-1.90,0.),sd*a.y,f.y);}
// Turn an arm so that its wrist gets to T, as seen from the front. The elbow hangs on the outside.
void reachFor(float sd,vec3 T){vec2 v=T.xy-vec2(sd*1.22,7.38);float L=clamp(length(v),.30,3.80),b=acos(clamp((.1925+L*L)/(3.9*L),-1.,1.)),g=acos(clamp((L*L-.1925)/(3.8*L),-1.,1.)),m=atan(sd*v.x,-v.y);if(m<-1.6)m+=TAU;if(sd>0.)armR.xy=vec2(m-b,m+g);else armL.xy=vec2(m-b,m+g);}
// Bend a finger towards the palm, from its knuckle on.
void bendIn(inout vec3 p,inout vec3 n,float from,float k){k=max(k,.01);float l=max(0.,-p.y-from),t=min(l*k,2.9),c=cos(t),s=sin(t);if(l>0.){p=vec3(p.x,-from-s/k-p.z*s,-(1.-c)/k+p.z*c);n=vec3(n.x,n.y*c-n.z*s,n.y*s+n.z*c);}}
vec3 capeAt(float x,float v){float sd=x<0.?-1.:1.,u=abs(x);vec3 S,E,W;limb(sd,S,E,W);vec3 s1=S+vec3(-sd*.10,.34,-.34),top=u<.20?mix(vec3(0.,8.05,-.52),s1,u/.20):u<.58?mix(s1,E+vec3(0.,.16,-.20),(u-.20)/.38):mix(E+vec3(0.,.16,-.20),W+vec3(0.,.06,-.05),(u-.58)/.42);
 float out_=max(abs(W.x),1.2),up=max(0.,W.y-6.5);vec3 hem=vec3(sd*mix(.0,out_*.78+1.5,u),.12+up*.50*u*u*u,-1.35+(W.z*.55+.75)*u*u);vec3 q=mix(top,hem,v);q.z-=sin(v*2.8)*.35*(1.-u*.6);float f=u*27.+.6*sin(v*3.+uTime*.8);q.z+=sin(f)*(.03+.24*v)*(1.-.35*u);q.x+=cos(f)*.10*v;
 float w=v*v;q.z+=.42*sin(uTime*1.5+u*4.+v*2.6)*w;q.x+=(.22*sin(uTime*1.1+v*3.+u*2.)+lag*1.4)*w;return q;}
void devil(float part,vec3 p,inout vec3 q,inout vec3 n){q=p;
 if(part>9.5&&part<10.5){q=capeAt(p.x,p.y);vec3 du=capeAt(p.x+.012,p.y)-capeAt(p.x-.012,p.y),dv=capeAt(p.x,p.y+.02)-capeAt(p.x,p.y-.02);n=normalize(cross(du,dv));}
 else if(part>19.5){float sd=part<29.5?1.:-1.,k=part-(sd>0.?20.:30.);if(part>28.5&&part<29.5)k=9.;vec3 a=sd>0.?armR:armL,f=sd>0.?leanR:leanL,S,E,W;limb(sd,S,E,W);
  if(k<.5){q=S+swing(p,sd*a.x,f.x);n=swing(n,sd*a.x,f.x);}else if(k<2.8){q=E+swing(p,sd*a.y,f.y);n=swing(n,sd*a.y,f.y);}
  else{float i=floor(k-3.5),cu=sd>0.?curlR:curlL;if(k>3.5&&k<8.8)bendIn(p,n,i<.5?.30:.74,(i<.5?.45:1.)*max(.0,cu+drum*sin(uTime*5.3+i*1.9+sd)*(.5+.5*sin(uTime*1.7+i*2.6))));float tw=sd*(sd>0.?twistR:twistL);p=spinY(p,tw);n=spinY(n,tw);q=W+swing(p,sd*a.z,f.z);n=swing(n,sd*a.z,f.z);}}
 else if(part>2.5&&part<9.5&&!(part>6.5&&part<7.5)){
  if(is(part,3.)||part>4.05&&part<4.15){float y=(p.y-9.65)/1.65,a=atan(p.x,p.z),m=-.46+.52*a*a;q.y-=jaw*(part>4.05?1.:smoothstep(m+.012,m-.03,y)*smoothstep(1.3,.5,abs(a)));}
  if(part>4.15&&part<4.35){float t=sat((abs(p.x)-.15)/.9);q.y+=brow*(.10+.30*t)+(part>4.25?1.:-1.)*.05*sin(uTime*.9);q.z+=.04;}
  vec3 o=vec3(0.,8.35,-.05),m2=q-o;float c=cos(nod),s=sin(nod);m2.yz=vec2(m2.y*c-m2.z*s,m2.y*s+m2.z*c);n.yz=vec2(n.y*c-n.z*s,n.y*s+n.z*c);m2=spinY(m2,turned_);n=spinY(n,turned_);c=cos(tilt);s=sin(tilt);m2.xy=vec2(m2.x*c-m2.y*s,m2.x*s+m2.y*c);n.xy=vec2(n.x*c-n.y*s,n.x*s+n.y*c);q=o+m2;}
 else if(is(part,14.)){float t=sat(p.x*.22);q.x+=(.5*sin(uTime*2.1+t*3.))*t;q.y+=.35*sin(uTime*2.7+t*4.)*t;}
 if(part<1.5)q.xz*=1.+.018*sin(uTime*2.2)*smoothstep(4.6,6.6,p.y);      // he breathes
 float h=q.y*.1;q.x+=sway*h*h*3.;}
`;
// His paint, for a prop with double: true. He needs LIGHT. `h` is GLSL for how high it is, for the flicker of the candles.
export const SKIN = `mix(vec3(.70,.47,.38),uP[5],.18)`;
export const DEVIL = /* glsl */`
 vec3 F=dot(N,V)<0.?-N:N;float h=vU.y*.4,fres=pow(1.-sat(dot(F,V)),2.6);vec3 skin=${SKIN};
 if(vPart<.5){float x=abs(vU.x);col=lit(mix(uP[7]*1.6,uP[3]*.20,.5),F,h)+uP[1]*.16*fres;if(F.z>.1&&x<.34&&vU.y<5.9)col=lit(uP[3]*.55*(.8+.2*sin(vU.y*19.)),F,h);col=mix(col,gild(F,V,h)*.7,smoothstep(.05,.03,abs(x-.34))*step(.1,F.z)*step(vU.y,5.9));if(vU.y<4.96&&vU.y<4.9)col=mix(col,gild(F,V,h)*.7,smoothstep(.10,.06,abs(vU.y-3.15+.45*(1.-F.z))));}
 if(is(vPart,1.))col=lit(vec3(.74,.70,.64)*(.72+.28*sin(vU.x*46.)),F,h);
 if(is(vPart,2.))col=gild(F,V,h)*1.1;if(vPart>2.2&&vPart<2.4)col=lit(uP[3]*.7,F,h)+uP[3]*.3*fres;
 if(is(vPart,3.)){col=lit(skin*.8,F,h);if(vPart<3.2){float y=(vU.y-9.65)/1.65,a2=atan(vU.x,vU.z),e=abs(a2);skin*=.90+.16*noise(vU.xy*5.);skin=mix(skin,skin*vec3(.80,.26,.26),.60*smoothstep(.34,.06,length(vec2(e-.84,(y+.04)*1.7))));skin=mix(skin,mix(uP[7],uP[3],.25)*.8,.80*smoothstep(.30,.10,length(vec2(e-.45,(y-.17)*1.7))));
  float hair=.68-.34*exp(-a2*a2*28.)-.55*smoothstep(.80,1.25,e);col=lit(skin*1.15,F,h)*(.78+.22*smoothstep(.0,.25,abs(y+.30)))+uP[4]*.14*fres;if(y>hair)col=lit(vec3(.022,.020,.030)+vec3(.10,.10,.12)*smoothstep(.55,.95,sin(e*26.+y*3.))*smoothstep(.55,.9,e),F,h)+uP[1]*.22*pow(sat(dot(reflect(-V,F),normalize(vec3(-.4,.75,.5)))),9.);
  float m=y+.46-.52*a2*a2,hm=.088*sqrt(1.-e*e/.42);if(e<.648&&abs(m)<hm){float t=abs(fract(a2*10.5+.5)-.5),fang=smoothstep(.10,.03,abs(e-.34))*.032,up=step(.014-fang+.020*t*t*4.,m),dn=step(m,-.018-.012*t);vec3 tooth=vec3(.84,.78,.62)*(.62+.5*smoothstep(.5,.3,t))*(.75+.25*smoothstep(hm,hm*.4,abs(m)));col=mix(uP[3]*.55*(.25+.75*smoothstep(.05,.0,abs(m))),lit(tooth,F,h)*.75+tooth*.18,max(up,dn));col*=smoothstep(.49,.40,t)*.5+.5;}
  col=mix(col,col*.25,smoothstep(.022,.006,abs(abs(m)-hm-.006))*step(e,.66));}}
 if(is(vPart,4.))col=lit(vec3(.022,.020,.030),F,h)+uP[1]*.30*pow(sat(dot(reflect(-V,F),normalize(vec3(-.4,.7,.5)))),8.)+uP[4]*.10*fres;
 if(is(vPart,5.)){float sd=sign(vU.x),bl=fract(uTime*.23+.1*sin(uTime*.31));bl=1.-smoothstep(.0,.014,bl)*smoothstep(.05,.03,bl);vec2 e2=vec2((vU.x-sd*.44)*sd,vU.y-9.90);e2=vec2(e2.x*.94-e2.y*.34,e2.x*.34+e2.y*.94);e2/=vec2(.33,.20);float k=sat(1.-e2.x*e2.x),lid=min(.92*pow(k,.7)*bl-e2.y,e2.y+.62*k*bl);vec2 lk=vec2(.16*sin(uTime*.7)*sd,0.);float pu=abs(e2.x-lk.x)-.13*sqrt(1.-e2.y*e2.y*1.2);vec3 glow=mix(uP[4],vec3(1.,.86,.5),.35)*(1.15+.35*uPulse.y);glow=mix(glow,uP[3]*1.2,smoothstep(.45,1.,length(e2-lk)));glow=mix(glow,vec3(.01),smoothstep(.05,-.02,pu));col=mix(lit(mix(uP[7],uP[3],.3),F,h),glow,smoothstep(.0,.07,lid));}
 if(is(vPart,6.))col=lit(mix(skin,skin*vec3(.8,.3,.3),.5),F,h);
 if(is(vPart,7.)){vec2 p2=(vU.xy-vec2(0.,6.25))/.45;float c1=uBar*TAU,c2=uBar*TAU/12.,ink=max(marks(p2),max(smoothstep(.03,-.01,pointer(rot(c1)*p2,.05,.80)),smoothstep(.03,-.01,pointer(rot(c2)*p2,.06,.55))));col=mix(uP[4],vec3(.95,.90,.70),.3)*(.95+.25*uPulse.y)*(1.-.94*ink);}
 if(is(vPart,8.)){float t=length(vU.xy-vec2(sign(vU.x)*.6,10.7));col=lit(mix(vec3(.05,.035,.045),mix(uP[5],vec3(.5,.4,.3),.5)*.55,smoothstep(1.8,5.2,t)),F,h)*1.2+uP[1]*.40*pow(sat(dot(reflect(-V,F),normalize(vec3(-.5,.6,.6)))),10.)+uP[4]*.16*fres;}
 if(is(vPart,9.))col=gild(F,V,h)*1.1;
 if(is(vPart,10.)){float lining=step(dot(N,V),0.),fold=.62+.38*sin(abs(vU.x)*27.+1.2);vec3 c=mix(uP[7]*1.3+uP[0]*.25,uP[3]*.62,lining);col=lit(c*fold,F,h)*1.2+mix(uP[1]*.10,uP[3]*.55,lining)*fres*fold;float ed=max(smoothstep(.955,.975,vU.y),smoothstep(.965,.98,abs(vU.x)));col=mix(col,gild(F,V,h)*.8,ed);}
 if(is(vPart,11.)){float in_=step(0.,dot(N,V)*sign(dot(N,vec3(0.,0.,1.)))*1.);vec2 c2=vec2(vU.x,vU.z+.22);float inner=step(dot(normalize(vec3(c2.x,0.,c2.y)),F),0.);col=lit(mix(uP[7]*1.5,uP[3]*.75,inner),F,h)*1.15+mix(uP[1]*.1,uP[3]*.4,inner)*fres;col*=.8+.2*sin(atan(c2.x,c2.y)*40.);}
 if(is(vPart,12.))col=lit(uP[3]*.45*(.85+.15*sin(vU.y*12.)),F,h);if(is(vPart,13.))col=lit(vec3(.03),F,h)+uP[1]*.5*pow(sat(dot(reflect(-V,F),normalize(vec3(-.5,.7,.5)))),14.);if(is(vPart,14.))col=lit(mix(uP[3],skin,.3)*.6,F,h)+uP[3]*.3*fres;
 if(vPart>19.5){float k=vPart-(vPart<29.5?20.:30.);if(k>8.6&&k<9.5)col=gild(F,V,h)*1.25+uP[4]*.12;else if(k<1.5){col=lit(mix(uP[7]*1.6,uP[3]*.20,.5),F,h)+uP[1]*.18*fres;if(k<.5)col=mix(col,lit(uP[3]*.6,F,h),smoothstep(.35,.55,sin(atan(vU.x,vU.z)*7.))*smoothstep(-1.5,-1.0,vU.y));}else if(k<2.1)col=lit(uP[3]*.65,F,h);else if(k<2.5)col=gild(F,V,h);else if(k<2.8)col=lit(vec3(.72,.68,.62)*(.75+.25*sin(atan(vU.x,vU.z)*22.)),F,h);
  else if(fract(k)>.2&&k>3.5)col=lit(uP[3]*.34,F,h)+uP[1]*.55*pow(sat(dot(reflect(-V,F),normalize(vec3(-.4,.6,.6)))),12.);else col=lit(skin*1.1*(.86+.14*sin(vU.y*17.)),F,h)+uP[4]*.14*fres;}
`;

// ---- The imps --------------------------------------------------------------------------------------------------------------------
// A little devil in a nightcap, two and a half high. tool: 'hammer', 'lantern' or nothing. Parts: 0 body, 1 head, 2 horns and claws, 3 eyes, 4 and 5 arms, 6 and 7 legs, 8 tail,
// 9 tool, 10 cap, 11 its bobble, 12 the light of the lantern.
export function imp(tool) {
  const P = [[turned([[.0, .52], [.26, .58], [.36, .80], [.30, 1.08], [.17, 1.28], [0, 1.34]], 10), 0], [ball(1, 0, 0, 0, 12).scale(.47, .40, .42).translate(0, 1.66, .02), 1], [ball(1, 0, 0, 0, 7).scale(.07, .07, .12).translate(0, 1.60, .46), 1]];
  for (const s of both) {
    P.push([loft([[s * .36, 1.68, -.02], [s * .66, 1.82, -.06], [s * .98, 2.06, -.12]], t => [.17 * (1 - t) ** .7 + .01, .05 * (1 - t) + .01], { sides: 6, steps: 5, side: [0, 1, 0] }), 1], [loft([[s * .20, 1.98, .06], [s * .34, 2.20, .05], [s * .32, 2.42, .08]], t => .075 * (1 - t) + .008, { sides: 6, steps: 5 }), 2], [pearl(.105, s * .17, 1.74, .36), 3]);
    P.push([loft([[s * .24, 1.16, 0], [s * .44, .98, .02], [s * .50, .70, .10]], ramp([.085, .065, .055]), { sides: 6, steps: 6, cap: true }), s > 0 ? 4 : 5], [ball(.085, s * .50, .66, .12, 6), s > 0 ? 4 : 5], [loft([[s * .15, .64, 0], [s * .22, .36, .10], [s * .18, .10, .02]], ramp([.115, .075, .06]), { sides: 6, steps: 6, cap: true }), s > 0 ? 6 : 7], [ball(1, 0, 0, 0, 6).scale(.09, .06, .17).translate(s * .18, .06, .09), s > 0 ? 6 : 7]);
  }
  P.push([loft([[0, .66, -.28], [0, .50, -.62], [.10, .72, -.92], [.12, 1.10, -.98]], t => .05 * (1 - .5 * t), { sides: 5, steps: 9 }), 8], [spade(.14).translate(.12, 1.06, -.98), 8]);
  P.push([loft([[0, 1.90, -.02], [0, 2.20, -.10], [.10, 2.42, -.26], [.30, 2.34, -.42], [.42, 2.08, -.48]], t => .36 * (1 - t) ** .8 + .03, { sides: 10, steps: 10 }), 10], [hoop(.36, .065, 0, 0, 0, 16, 6).rotateX(Math.PI / 2 - .05).translate(0, 1.93, -.02), 11], [ball(.11, .44, 2.0, -.49, 7), 11]);
  if (tool === 'hammer') P.push([stalk([.50, .70, .0], [.50, .70, .95], .035, .035, 5), 9], [tube(.15, .15, .46, .50, .70, .95, 9), 9.3]);
  if (tool === 'lantern') P.push([stalk([.50, .66, .12], [.50, .40, .12], .012, .012, 3), 9], [turned([[.11, -.30], [.13, -.28], [.03, -.25]], 7).translate(.50, .34, .12), 9], [turned([[.03, .06], [.13, .0], [.11, -.02]], 7).translate(.50, .38, .12), 9], [turned([[.09, -.26], [.11, -.13], [.09, 0]], 7).translate(.50, .36, .12), 12]);
  return kit(P);
}
// How an imp moves, for w.move. Set `reach` (how high each arm is, 0 down and 3 up), `stepping` (how its legs swing) and `wag` first.
export const IMP_MOVE = /* glsl */`vec2 reach=vec2(0.),stepping=vec2(0.);float wag=0.,look_=0.;
void imp(float part,vec3 p,inout vec3 q,inout vec3 n){q=p;float sd=p.x<0.?-1.:1.;
 if(is(part,4.)||is(part,9.)||is(part,12.)||is(part,5.)){if(part>8.5)sd=1.;vec3 o=vec3(sd*.24,1.16,0.);float a=-(sd>0.?reach.x:reach.y),c=cos(a),s=sin(a);q-=o;q.yz=vec2(q.y*c-q.z*s,q.y*s+q.z*c);n.yz=vec2(n.y*c-n.z*s,n.y*s+n.z*c);q+=o;}
 else if(is(part,6.)||is(part,7.)){vec3 o=vec3(sd*.15,.64,0.);float a=sd>0.?stepping.x:stepping.y,c=cos(a),s=sin(a);q-=o;q.yz=vec2(q.y*c-q.z*s,q.y*s+q.z*c);n.yz=vec2(n.y*c-n.z*s,n.y*s+n.z*c);q+=o;}
 else if(is(part,8.)){float t=sat(-p.z-.28);q.x+=wag*t*.8;q.y+=.16*sin(uTime*3.+t*4.)*t;}
 else if(part>.5&&part<3.5||part>9.5&&part<11.5){float c=cos(look_),s=sin(look_);q.xz=vec2(q.x*c+q.z*s,q.z*c-q.x*s);n.xz=vec2(n.x*c+n.z*s,n.z*c-n.x*s);if(part>9.5){float t=sat((p.y-1.98)*2.)+sat(-p.z*2.-.3);q.x-=wag*.22*t;q.y+=.05*sin(uTime*4.)*t;}}}
`;
// Its paint. vR.x picks its colors.
export const IMP = /* glsl */`vec3 F=dot(N,V)<0.?-N:N;float fres=pow(1.-sat(dot(F,V)),2.);vec3 hide=mix(uP[3]*.55,mix(uP[5],uP[6],.5)*.8,step(.5,fract(vR.x*7.3)))*(.8+.3*noise(vU.xy*9.)),c=hide;if(vPart>5.5&&vPart<7.5)c=hide*.8;if(is(vPart,2.))c=vec3(.50,.44,.34);if(is(vPart,10.))c=mix(uP[3]*.8,mix(uP[2],uP[1],.3),step(.4,fract(vR.x*3.7)))*(.72+.4*step(.5,fract(vU.y*5.5+vU.z*2.)));if(is(vPart,11.))c=vec3(.70,.66,.58);col=lit(c,F,2.)*1.15+mix(uP[4],uP[1],.5)*fres*.16;
 if(is(vPart,1.)&&vU.z>.2){vec2 m=vec2(vU.x,vU.y-1.545+.09);float g=abs(m.y-m.x*m.x*1.6)-.028;if(g<0.&&abs(m.x)<.24)col=mix(vec3(.03,.0,.01),vec3(.78,.72,.55),step(.3,abs(fract(m.x*13.)-.5)))*.8;}
 if(is(vPart,3.)){vec2 e=vec2(abs(vU.x)-.17,vU.y-1.74);col=mix(uP[4],vec3(1.,.9,.55),.3)*1.3*(1.-.95*smoothstep(.045,.03,abs(e.x+.01*sin(uTime))));}if(is(vPart,9.))col=vPart>9.2?gild(F,V,1.):lit(vec3(.26,.16,.10),F,1.);if(is(vPart,12.))col=mix(uP[4],vec3(1.,.82,.45),.4)*(1.5+.3*sin(uTime*13.+vR.x*40.));`;

// A bat. Parts: 0 body, 1 wings, 2 eyes. And how it flaps.
export const bat = () => kit([[ball(1, 0, 0, 0, 7).scale(.13, .13, .24), 0], [ball(.125, 0, .06, .23, 7), 0], ...both.flatMap(s => [[taper(.07, .17, .03, .01, .01, s * .07, .21, .22), 0], [bead(.03, s * .05, .08, .33), 2], [sheet((u, v) => [s * (.08 + v * 1.12), .08 * Math.sin(v * 3.1), -.26 + .12 * v + u * (.52 - .34 * v) - .15 * Math.abs(Math.sin(v * 8.2)) * (1 - u)], 2, 7), 1]])]);
export const FLUTTER = `float ph=uTime*(13.+R.z*5.)+R.x*40.,w1=abs(position.x);if(is(part,1.)){q.y+=(sin(ph)*w1*.85+sin(ph-1.1)*w1*w1*.45)*B.x;}A.y+=sin(ph+2.)*.10+sin(uTime*1.3+R.x*20.)*1.3;A.x+=sin(uTime*.8+R.z*20.)*2.6;`;
export const BAT = `vec3 F=dot(N,V)<0.?-N:N;float fing=smoothstep(.06,.0,abs(fract(abs(vU.x)*2.7)-.5)*.5);col=is(vPart,2.)?uP[4]*1.5:lit(mix(vec3(.035,.03,.045),uP[3]*.20,is(vPart,1.)?.6:0.)*(1.-.4*fing),F,3.)+mix(uP[4],uP[1],.4)*pow(1.-abs(dot(F,V)),2.)*.14;`;
// Things next to the road make room where the board swerves. For vertex code, before anything else.
export const YIELD = `A.x+=sign(A.x)*max(0.,boardAt(s).x*sign(A.x));`;
// A candle flame for a flat pane. p.x from -1 to 1, p.y from 0 to 1.
export const FLAME = `float flame(vec2 p,float seed){float n=noise(vec2(p.x*1.2+seed*9.,p.y*2.-uTime*3.+seed*30.));p.x+=(n-.5)*.9*p.y*p.y+.10*sin(uTime*6.+seed*40.)*p.y;float w=.62*sin(3.14159*pow(sat(p.y*.93+.05),.62))*(1.-.35*p.y);return smoothstep(w,w*.35,abs(p.x))*smoothstep(1.,.85,p.y)*smoothstep(.0,.05,p.y);}`;
// Joins kits that already have part numbers.
export function merge(list) {
  const pos = [], nor = [], num = [], idx = []; let base = 0; for (const g of list) { pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); num.push(...g.attributes.part.array); for (const i of g.index.array) idx.push(i + base); base += g.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(num, 1)); g.setIndex(idx); return g;
}
