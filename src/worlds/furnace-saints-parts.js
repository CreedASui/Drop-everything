// What the three worlds of Furnace Saints share: the iron angel, piece by piece, the little devils who build it, chains, and how metal looks.
import * as THREE from 'three';
import { prop as place, strip as lay } from '../shaders.js';
import { kit, box, tube, ball, hoop, taper, sheet, stalk, finger, pearl, turned, loft, curve, around, ramp } from '../kit.js';
const TAU = Math.PI * 2, both = [-1, 1];
// Everything in these worlds is painted in real colors: never darker than black, and never so bright that it blinds.
const real = make => (w, o) => make(w, { ...o, paint: o.paint + '\ncol=clamp(col,0.,6.);' });
export const prop = real(place), strip = real(lay);
const near = (x, at, w) => Math.exp(-(((x - at) / w) ** 2)), sat = x => Math.min(1, Math.max(0, x)), smooth = (a, b, x) => { x = sat((x - a) / (b - a)); return x * x * (3 - 2 * x); };
// A smooth line through [[place, value], ...].
const flow = list => x => { let i = 0; while (i < list.length - 2 && x > list[i + 1][0]) i++; const at = k => list[Math.min(list.length - 1, Math.max(0, k))], [x1, y1] = at(i), [x2, y2] = at(i + 1), slope = k => { const [a, p] = at(k - 1), [b, q] = at(k + 1); return b > a ? (q - p) / (b - a) : 0; }, h = x2 - x1, t = sat((x - x1) / h), m1 = slope(i) * h, m2 = slope(i + 1) * h; return (2 * t ** 3 - 3 * t * t + 1) * y1 + (t ** 3 - 2 * t * t + t) * m1 + (3 * t * t - 2 * t ** 3) * y2 + (t ** 3 - t * t) * m2; };

// ---- The calm face. Sizes are in heads: the chin is at y -1, the eyes at .1 and the top of the head at 1.1.
const WIDE = flow([[-1.02, .02], [-.985, .15], [-.90, .275], [-.76, .39], [-.55, .515], [-.30, .61], [-.05, .655], [.15, .665], [.35, .655], [.55, .62], [.75, .55], [.92, .42], [1.05, .25], [1.12, .02]]);
const DEEP = flow([[-1.02, .38], [-.985, .47], [-.90, .535], [-.76, .555], [-.55, .575], [-.30, .60], [-.05, .61], [.15, .615], [.35, .645], [.55, .645], [.75, .585], [.92, .45], [1.05, .26], [1.12, .02]]);
const NOSE = flow([[-.31, .0], [-.276, .050], [-.252, .150], [-.215, .195], [-.17, .190], [-.08, .145], [.05, .095], [.17, .060], [.30, .030], [.45, .0]]), NOSEWIDE = flow([[-.31, .085], [-.20, .080], [-.05, .056], [.08, .046], [.18, .052], [.28, .095], [.42, .16]]);
export const lash = e => .040 + .058 * ((e - .285) / .150) ** 2, lips = x => -.492 + .034 * (x / .22) ** 2;
function relief(x, y) {
  const e = Math.abs(x), brow = .305 - 1.55 * (e - .30) ** 2, lx = (e - .285) / .172, lid = Math.hypot(lx, (y - .094) / (y > .094 ? .098 : .088));
  let z = NOSE(y) * Math.exp(-((e / NOSEWIDE(y)) ** 2.1));
  z += .072 * near(e, .086, .036) * near(y, -.222, .040) - .035 * near(e, .046, .026) * near(y, -.280, .022) - .018 * near(e, .145, .02) * near(y, -.22, .05);       // nostrils
  z += .024 * near(y, brow + .018, .042) * smooth(.64, .44, e) * smooth(.02, .12, e) - .078 * Math.exp(-(((e - .29) / .20) ** 2) - (((y - .135) / (y > .135 ? .100 : .13)) ** 2));       // brows, and the hollows under them
  z += .094 * Math.max(0, 1 - lid ** 2.2) ** .62 - .020 * near(y, lash(e), .012) * smooth(1.02, .86, Math.abs(lx)) - .014 * near(y, .180 - .062 * lx * lx, .012) * smooth(1.1, .8, Math.abs(lx)) + .010 * near(y, lash(e) - .030, .014) * smooth(1, .6, Math.abs(lx));       // closed lids
  z += .048 * near(e, .39, .17) * near(y, -.11, .17) - .014 * near(e, .42, .12) * near(y, -.46, .15);       // cheeks
  const m = lips(x), full = smooth(.235, .08, e), bow = .014 * near(e, .060, .04) - .016 * near(e, 0, .026);
  z += .034 * near(e, 0, .25) * near(y, -.49, .13) + .050 * near(y, m + .036 + bow, .027) * full + .064 * near(y, m - .046, .034) * smooth(.205, .04, e) - .040 * near(y, m, .0115) * smooth(.235, .17, e) - .022 * near(e, .238, .028) * near(y, m, .032);       // lips
  z += -.028 * near(e, 0, .15) * near(y, -.632, .040) + .060 * near(e, 0, .165) * near(y, -.80, .105) - .014 * near(e, 0, .020) * smooth(-.43, -.39, y) * smooth(-.27, -.31, y) + .006 * near(e, .035, .014) * smooth(-.43, -.39, y) * smooth(-.27, -.31, y); return z;
}
// More squares where the eyes, the nose and the mouth are.
const ROWS = (() => { const k = [0]; for (let i = 0; i < 400; i++) { const y = -1.02 + 2.14 * (i + .5) / 400; k.push(k[i] + .45 + 1.5 * near(y, .09, .10) + 1.3 * near(y, -.49, .09) + .9 * near(y, -.24, .06)); } return v => { const want = v * k[400]; let i = 0; while (i < 399 && k[i + 1] < want) i++; return -1.02 + 2.14 * (i + (want - k[i]) / (k[i + 1] - k[i])) / 400; }; })();
// fine: how many squares across. The face is a sheet that reaches around to the ears.
export const face = (fine = 44) => sheet((u, v) => { const t = u * 2 - 1, a = 1.85 * (.52 * t + .48 * t ** 3), y = ROWS(v), s = Math.sin(a), c = Math.cos(a), x = Math.sign(s) * Math.abs(s) ** .90 * WIDE(y), z = Math.sign(c) * Math.abs(c) ** .82 * DEEP(y); return [x, y, z + relief(x, y) * smooth(-.05, .30, z)]; }, fine, Math.round(fine * 1.5));
// Hair: long waves from a parting in the middle, each one a rod of its own, all the way around the head.
const wave = (s, k, n, steps, sides) => {
  const f = k / (n - 1), a = .84 + f * 2.16, R = .85 + .06 * Math.sin(f * 3), pts = [[-s * .03, 1.06 - .30 * (f - .35) ** 2, .50 - 1.0 * f], [s * .30 * Math.sin(a) + s * .06, 1.09 - .35 * (f - .35) ** 2, .46 - .96 * f], [s * .70 * Math.sin(a), .72, .40 - .92 * f ** .9]];
  for (let i = 0; i < 6; i++) { const y = .30 - i * .315, t = i * 1.9 + k * .9, r = R + .045 * i + .075 * Math.sin(t), b = a + .10 * Math.cos(t) - .02 * i; pts.push([s * Math.sin(b) * r, y, Math.cos(b) * r * .82 - .13]); }
  const [ex, ey, ez] = pts[pts.length - 1], X = s * Math.sin(a), Z = Math.cos(a); pts.push([ex + X * .05, ey - .16, ez + Z * .05], [ex + X * .17, ey - .27, ez + Z * .17]);      // the end flicks outwards
  return loft(pts, t => { const r = ramp([.10, .150, .165, .165, .160, .150, .125, .085, .045])(t); return [r * 1.12, r * .82]; }, { sides, steps, side: [Math.cos(a), 0, -s * Math.sin(a)], cap: true });
};
// A head with a neck. Parts: 30 face, 32 hair, 33 a narrow band with rivets, 34 neck, 35 the head itself, which is hollow without its face.
// A `hollow` one has only its front, for a road that goes through its mouth.
export function head({ fine = 44, locks = 7, steps = 22, sides = 7, hollow = false } = {}) {
  const parts = [[face(fine), 30]]; if (!hollow) parts.push([ball(1, 0, 0, 0, 16).scale(.72, .88, .68).translate(0, .20, -.18), 35], [loft([[0, -.62, -.02], [0, -1.05, -.10], [0, -1.45, -.16], [0, -1.80, -.20]], ramp([.36, .305, .33, .46]), { sides: 14, steps: 8 }), 34]);
  for (const s of both) for (let k = 0; k < locks - (hollow ? 2 : 0); k++) parts.push([wave(s, k, locks, steps, sides), 32]);
  parts.push([sheet((u, v) => { const a = (u - .5) * 2.7, y = .640 + .070 * (v - .5) + .05 * Math.cos(a * 1.1); return [Math.sin(a) * .655, y, Math.cos(a) * .685 + .012]; }, 20, 1), 33]); for (let i = -3; i <= 3; i++) { const a = i * .33; parts.push([pearl(.030, Math.sin(a) * .66, .640 + .05 * Math.cos(a * 1.1), Math.cos(a) * .69 + .02), 33]); }
  return parts;
}

// ---- An open hand with long fingers, the palm towards +z and the fingers up, for a hand one unit from palm to fingertip and a half.
// Parts: 0 palm and wrist, 10 thumb, 11-14 fingers, 20-24 nails. `grip` in GLSL closes it, finger by finger.
const FINGERS = [[[-.30, -.20, .09], [-.70, .66, .26], .80, .138], [[-.325, .44, .0], [-.10, 1, 0], .90, .116], [[-.11, .51, .01], [-.015, 1, 0], 1.0, .121], [[.108, .48, .0], [.075, 1, 0], .92, .114], [[.315, .385, -.02], [.19, 1, 0], .72, .099]].map(([b, d, l, r], i) => { const n = new THREE.Vector3(...d).normalize(), p = (i ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(.62, .05, .78)).projectOnPlane(n).normalize(); return { b, d: n.toArray(), p: p.toArray(), l, r }; });
const JOINTS = [.03, .43, .73];
export function hand({ sides = 12, steps = 18, cuff = true } = {}) {
  const parts = [[loft([[0, -.95, -.06], [0, -.62, -.05], [0, -.36, -.01], [0, 0, .02], [0, .34, .0], [0, .54, -.01]], t => [ramp([.25, .245, .33, .425, .455, .40])(t), ramp([.20, .19, .185, .175, .145, .105])(t)], { sides: 18, steps: 14, side: [1, 0, 0], cap: true }), 0], [ball(1, 0, 0, 0, 12).scale(.17, .30, .135).rotateZ(.42).translate(-.235, -.13, .105), 0], [ball(1, 0, 0, 0, 10).scale(.12, .26, .11).translate(.27, -.10, .075), 0]];
  FINGERS.forEach(({ b, d, p, l, r }, i) => {
    const at = (t, o = 0) => b.map((v, k) => v + d[k] * l * t + p[k] * o), thick = t => r * (1 - .24 * t) * (1 + .10 * near(t, JOINTS[1], .05) + .07 * near(t, JOINTS[2], .045) - .05 * near(t, .22, .1) - .05 * near(t, .58, .07)); parts.push([loft([at(-.16), at(.25), at(.6), at(1)], t => thick(t * 1.16 - .16), { sides, steps, side: [1, 0, 0], cap: true }), 10 + i]);
    const w = new THREE.Vector3(...d).cross(new THREE.Vector3(...p)).toArray(); parts.push([sheet((u, v) => { const t = .83 + .19 * v, a = (u - .5) * 1.7 * Math.sqrt(Math.max(.05, 1 - (v * 2 - 1) ** 4 * .6)), R = thick(Math.min(1, t)) * 1.05, c = at(t); return c.map((q, k) => q - p[k] * Math.cos(a) * R - w[k] * Math.sin(a) * R); }, 6, 5), 20 + i]);
  });
  if (cuff) parts.push([turned([[.25, -1.02], [.335, -1.0], [.345, -.90], [.285, -.86], [.28, -.80], [.315, -.78], [.315, -.72], [.26, -.70]], 18), 3]);
  return parts;
}
const v3 = a => `vec3(${a.map(v => v.toFixed(4)).join(',')})`, pick = (k, list) => list.slice(0, -1).map((v, i) => `${k}<${i}.5?${v}:`).join('') + list[list.length - 1];
// c closes finger k (0 is the thumb) of a hand of size S: 0 is open, 1 a fist. `soft` is how round the joints bend.
export const GRIP = /* glsl */`void grip(inout vec3 q,inout vec3 n,float k,float c,float S,float soft){vec3 b=${pick('k', FINGERS.map(f => v3(f.b)))},d=${pick('k', FINGERS.map(f => v3(f.d)))},p=${pick('k', FINGERS.map(f => v3(f.p)))};float L=${pick('k', FINGERS.map(f => f.l.toFixed(3)))};vec3 turn=(k<.5?vec3(.75,.85,.7):vec3(1.35,1.55,.95))*c;q/=S;
 for(int j=2;j>=0;j--){float t=j==0?${JOINTS[0]}:j==1?${JOINTS[1]}:${JOINTS[2]};vec3 o=b+d*L*t,m=q-o;float a=turn[j]*smoothstep(-soft,soft,dot(m,d)),s=sin(a),e=cos(a);vec2 g=vec2(dot(m,d),dot(m,p)),f=vec2(dot(n,d),dot(n,p));q+=d*(g.x*e-g.y*s-g.x)+p*(g.x*s+g.y*e-g.y);n+=d*(f.x*e-f.y*s-f.x)+p*(f.x*s+f.y*e-f.y);}q*=S;}
`;
// The same in JavaScript, for hands that never move.
export function gripped(parts, closes, soft = .06) {
  for (const [g, part] of parts) { const k = part % 10; if (part < 10) continue; const { b, d, p, l } = FINGERS[k], c = closes[k], turn = (k ? [1.35, 1.55, .95] : [.75, .85, .7]).map(v => v * c), P = g.attributes.position; for (let i = 0; i < P.count; i++) { let q = [P.getX(i), P.getY(i), P.getZ(i)]; for (let j = 2; j >= 0; j--) { const m = q.map((v, x) => v - b[x] - d[x] * l * JOINTS[j]), dot = w => m[0] * w[0] + m[1] * w[1] + m[2] * w[2], x = dot(d), y = dot(p), a = turn[j] * smooth(-soft, soft, x); q = q.map((v, w) => v + d[w] * (x * Math.cos(a) - y * Math.sin(a) - x) + p[w] * (x * Math.sin(a) + y * Math.cos(a) - y)); } P.setXYZ(i, ...q); } g.computeVertexNormals(); }
  return parts;
}

// A stone face that sings. q is in heads: the jaw goes down and the cheeks follow. `wide` is how wide the mouth opens, .2 for a calm one.
// Set vU to q afterwards. Then `gape` tells paint how far inside the open mouth a place is, from 0 to 1.
export const SING = /* glsl */`void sing(inout vec3 q,float open,float wide){float e=abs(q.x),m=-.492+.702*min(e*e,.06);q.y-=open*mix(smoothstep(-.20,-.74,q.y),smoothstep(m+.012,m-.012,q.y),smoothstep(wide*1.45,wide*.95,e))*smoothstep(-.05,.25,q.z);}`;
export const GAPE = /* glsl */`float gape(vec2 p,float open,float wide){float e=abs(p.x)/wide,m=-.492+.702*min(p.x*p.x,.06),k=sqrt(1.-e*e);return step(e,1.)*smoothstep(0.,.014,p.y-m+open*.95*k)*smoothstep(0.,.014,m+.02*open*k-p.y)*smoothstep(.0,.04,open);}`;

// The same hand as a machine, made of pistons, plates and hinges. `grip` closes it too, with a hard bend (soft .01). Parts: 0 palm, 1 brass, 2 pistons of the
// palm, 10-14 fingers, 20-24 their hinges, 30-34 the bright rods in them.
export function gripper() {
  const P = [[taper(.66, 1.02, .30, .94, .26, 0, -.06, -.01), 0], [box(.78, .30, .07, 0, .20, .16), 0], [box(.62, .30, .07, 0, -.22, .17), 0], [tube(.30, .34, .34, 0, -.72, -.02, 12), 1], [tube(.25, .25, .5, 0, -.95, -.02, 12), 0], ...[-.21, 0, .21].map(x => [stalk([x, -.55, .15], [x * 1.3, .36, .15], .045, .045, 6), 2]), ...[-.30, .30].map(x => [tube(.075, .075, .12, 0, 0, 0, 8).rotateX(Math.PI / 2).translate(x, -.42, .16), 1])];
  FINGERS.forEach(({ b, d, p, l, r }, i) => {
    const D = new THREE.Vector3(...d), N = new THREE.Vector3(...p), W = new THREE.Vector3().crossVectors(D, N), O = new THREE.Vector3(...b), at = (t, x = 0, z = 0) => O.clone().addScaledVector(D, l * t).addScaledVector(W, x * r).addScaledVector(N, z * r).toArray(), T = [...JOINTS, 1.0], turn = new THREE.Matrix4().makeBasis(W, D, N);
    for (let j = 0; j < 3; j++) {
      const a = T[j], e = T[j + 1], k = 1 - j * .14, mid = at((a + e) / 2, 0, -.35), g = taper(1.5 * r * k, l * (e - a) * .78, .62 * r * k, 1.3 * r * k, .55 * r * k).applyMatrix4(turn).translate(...mid); P.push([g, 10 + i], [stalk(at(a + .03, .48 * k, .42), at(e - .03, .44 * k, .42), .24 * r, .24 * r, 6), 30 + i], [stalk(at(a + .03, -.48 * k, .42), at(e - .03, -.44 * k, .42), .24 * r, .24 * r, 6), 30 + i], [tube(.52 * r * k, .52 * r * k, 1.9 * r * k, 0, 0, 0, 9).rotateZ(Math.PI / 2).applyMatrix4(turn).translate(...at(a)), 20 + i]);
    }
    P.push([taper(1.2 * r * .7, l * .12, .9 * r * .7, .5 * r, .4 * r).applyMatrix4(turn).translate(...at(1.02)), 10 + i]);
  }); return P;
}

// ---- The little devils who build the angel: soot-black, with horns, a leather apron, a hammer, and a grin full of embers. 2.4 high.
// Parts: 0 body, 1 head, 2 horns, hooves and teeth, 3 eyes, 5 apron, 6 and 7 right arm, 8 and 9 left arm, 10 hammer, 11 and 12 legs, 13 tail, 14 brass.
// `far` makes one with half the triangles.
export function devil(far = false) {
  const P = [[turned([[0, .40], [.27, .43], [.40, .62], [.405, .88], [.29, 1.14], [.15, 1.33]], far ? 6 : 10).scale(1, 1, .86), 0], [ball(1, 0, 0, 0, far ? 7 : 10).scale(.375, .325, .34).translate(0, 1.62, .03), 1], [ball(1, 0, 0, 0, far ? 5 : 9).scale(.30, .19, .27).translate(0, 1.45, .10), 1], [pearl(.055, 0, 1.575, .385), 1]];
  for (const s of both) {
    P.push([stalk([s * .28, 1.63, -.02], [s * .50, 1.71, -.08], .10, .115, 5), 1], [stalk([s * .50, 1.71, -.08], [s * .80, 1.86, -.16], .115, .005, 5), 1], [loft([[s * .17, 1.86, .04], [s * .31, 2.02, -.02], [s * .38, 2.22, .03], [s * .29, 2.40, .14]], t => .088 * (1 - .9 * t), { sides: far ? 4 : 5, steps: far ? 4 : 6 }), 2], [ball(1, 0, 0, 0, far ? 5 : 7).scale(.098, .098, .06).translate(s * .150, 1.665, .325), 3]);
    const up = s < 0 ? 6 : 8, x = s * .34; P.push([stalk([x, 1.24, 0], [x, .84, 0], .088, .072, 5), up], [pearl(.105, x, 1.23, 0), up], [stalk([x, .88, 0], [x, .46, 0], .075, .090, 5), up + 1], [pearl(.13, x, .41, .01), up + 1], [stalk([x - s * .03, .46, .06], [x - s * .13, .36, .17], .05, .03, 4), up + 1]);
    const leg = s < 0 ? 11 : 12; P.push([stalk([s * .17, .60, 0], [s * .20, .12, .0], .125, .078, 5), leg], [taper(.20, .15, .30, .16, .20, s * .20, .075, .04), leg + .01]);
  }
  P.push([stalk([-.34, .42, -.16], [-.34, .42, .62], .032, .032, 4), 10], [box(.21, .44, .21, -.34, .42, .66), 10.01], [box(.23, .07, .23, -.34, .23, .66), 10.02]);
  P.push([sheet((u, v) => { const a = (u - .5) * (1.35 + .35 * v), y = 1.14 - .82 * v, r = .315 + .135 * Math.sin(Math.min(1, v * 1.3) * 1.75) + .05 * v; return [Math.sin(a) * r, y, Math.cos(a) * r * .90]; }, 6, 4), 5], [hoop(.405, .030, 0, 0, 0, 12, 3).rotateX(Math.PI / 2).scale(1, 1, .88).translate(0, .80, 0), 14], [box(.12, .10, .05, 0, .80, .385), 14]);
  P.push([loft([[0, .58, -.30], [.05, .42, -.56], [-.04, .52, -.86], [.02, .84, -1.02]], t => .052 * (1 - .5 * t), { sides: 4, steps: 7 }), 13], [taper(.20, .20, .05, .01, .01, .02, .93, -1.03), 13]); return kit(P);
}
// How they move. `job` picks what one does: 0 hammers, 1 pulls a chain, 2 waves, 3 leans on the hammer and wipes the forehead, 4 carries. `look` turns the head.
// The arms hang down when a and b are 0; a lifts them forward and b out to the side. Everybody jumps when the crowd goes wild.
export const DEVIL = /* glsl */`void turnAt(inout vec3 q,inout vec3 n,vec3 o,float a,float b){vec3 m=q-o;mat2 A=rot(a),B=rot(b);m.yz=A*m.yz;n.yz=A*n.yz;m.xy=B*m.xy;n.xy=B*n.xy;q=o+m;}
void devil(inout vec3 q,inout vec3 n,float part,float job,float seed,float look){float p=floor(part+.05),b=uBar*4.+floor(seed*4.)*.5,k=fract(b),wild=smoothstep(.62,.92,uLife),t=uTime*(1.+seed*.3)+seed*40.,lift=smoothstep(.0,.66,k)*(1.-smoothstep(.80,.99,k)),hit=exp(-k*6.);
 float ra=.35,rb=.25,re=.5,la=.35,lb=-.25,le=.5,bow=.06*sin(t*1.3),legs=0.;
 if(job<.5){ra=.95+1.75*lift;re=.25+1.15*lift;rb=.10;la=.75+.2*lift;le=.7;bow=.34-.42*lift;}
 else if(job<1.5){float c=sin(uBar*TAU+seed*6.);ra=2.35+.55*c;re=.35-.3*c;la=2.35-.55*c;le=.35+.3*c;rb=.05;lb=-.05;bow=.10*c;}
 else if(job<2.5){la=2.75;lb=-.45+.42*sin(t*7.);le=.25;ra=.5;re=.9;bow=-.06;}
 else if(job<3.5){float w=smoothstep(.15,.35,fract(uBar*.25+seed))*(1.-smoothstep(.75,.95,fract(uBar*.25+seed)));ra=.55;rb=.3;re=.1;la=mix(.3,2.2,w);lb=mix(-.3,.55+.12*sin(t*5.),w);le=mix(.4,1.9,w);bow=mix(.18,-.05,w);}
 else{float c=sin(t*6.);legs=.62*c;ra=1.1;re=.7;la=1.1;le=.7;bow=.12;q.y+=abs(c)*.05;}
 float up=wild*(.6+.4*sin(uBar*TAU*2.+seed*30.));ra=mix(ra,2.7+.3*sin(t*9.),wild*.9);la=mix(la,2.7-.3*sin(t*9.),wild*.9);rb=mix(rb,.35,wild);lb=mix(lb,-.35,wild);bow*=1.-wild;
 if(p==7.||p==10.){turnAt(q,n,vec3(-.34,.86,0.),re,0.);}if(p==9.)turnAt(q,n,vec3(.34,.86,0.),le,0.);if(p==6.||p==7.||p==10.)turnAt(q,n,vec3(-.34,1.22,0.),ra,rb);if(p==8.||p==9.)turnAt(q,n,vec3(.34,1.22,0.),la,lb);
 if(p==11.)turnAt(q,n,vec3(-.17,.60,0.),legs,0.);if(p==12.)turnAt(q,n,vec3(.17,.60,0.),-legs,0.);if(p==13.){float f=max(0.,-.3-q.z);q.x+=sin(t*4.-f*3.)*f*.38;q.y+=cos(t*3.1-f*2.)*f*.18;}
 if(q.y>1.25&&(p==1.||p==2.||p==3.)){vec3 m=q-vec3(0.,1.34,0.);float nod=.16*hit-.10*lift;m.yz=rot(-nod)*m.yz;m.xz=rot(look)*m.xz;n.xz=rot(look)*n.xz;m.xy=rot(.10*sin(t*1.7))*m.xy;q=vec3(0.,1.34,0.)+m;}
 if(p!=11.&&p!=12.){vec3 m=q-vec3(0.,.62,0.);m.yz=rot(-bow)*m.yz;n.yz=rot(-bow)*n.yz;q=vec3(0.,.62,0.)+m;}q.y+=up*.42*abs(sin(uBar*TAU*2.+seed*9.));q.y*=1.+.05*sin(uBar*TAU*2.+seed*6.);}
`;

// How a devil looks, for paint code.
export const DEVILS = /* glsl */`vec3 F=dot(N,V)<0.?-N:N;float p=floor(vPart+.05);vec3 c=mix(vec3(.050,.040,.045),uP[0]*1.3,.35)*(.8+.5*noise3(vU*9.+vR.x*30.));
 if(p==2.||p==11.&&vPart>11.005||p==12.&&vPart>12.005)c=vec3(.50,.42,.32)*(.6+.4*sin(vU.y*34.+vU.x*9.));if(p==5.)c=mix(vec3(.26,.13,.07),uP[3]*.35,hash(vR.x*17.)*.5)*(.65+.5*noise(vU.xy*7.+vR.x*9.))*(1.-.5*smoothstep(.03,.0,abs(abs(vU.x)-.30-.05*vU.y)));
 col=lit(c,F)*1.5+uP[1]*.16*pow(1.-sat(dot(F,V)),2.5);if(p==10.)col=vPart>10.005?steel(uP[6],F,V):lit(vec3(.30,.18,.10),F);if(p==14.)col=brass(F,V);
 if(p==1.&&vU.z>.12){vec2 m=vec2(vU.x,vU.y-1.455+.10*(1.-vU.x*vU.x*9.)*0.);float w=.215,y0=.075*(vU.x*vU.x/(w*w)),open2=.030+.085*uMusic.y+.05*uLife;float in1=step(abs(vU.x),w)*smoothstep(.0,.008,m.y-y0+open2)*smoothstep(.0,.008,y0+.022-m.y);col=mix(col,hot(.66)*.9,in1);float tooth=step(abs(fract(vU.x*17.)-.5),.34)*step(y0+.022-m.y,.040)*in1;col=mix(col,vec3(.80,.74,.60),tooth);}
 if(p==3.){float blink=step(.06,fract(uTime*.31+vR.x*7.)),l=length(vU.xy-vec2(sign(vU.x)*.150,1.665));col=blink>.5?mix(hot(.97)*1.5,vec3(.02,.01,.01),smoothstep(.040,.030,length(vec2((vU.x-sign(vU.x)*.150)*1.9,vU.y-1.665)))):lit(c,F);}`;

// ---- Wings. One feather of riveted steel, one long and one wide, its root at 0 and its tip at y 1. Parts: 0 blade, 1 shaft, 2 the sleeve at its root.
export function feather(rows = 14) {
  const wide = flow([[0, .07], [.05, .10], [.12, .26], [.24, .43], [.45, .50], [.70, .48], [.86, .38], [.95, .22], [1, .015]]), bend = v => -.55 * v * v, lean = v => .10 * Math.sin(v * 2.6);
  return kit([[sheet((u, v) => { const t = u * 2 - 1, w = wide(v) * (t < 0 ? .72 : 1.1) * (1 - .13 * near(v, .60, .018) * sat(t * 4) - .11 * near(v, .78, .016) * sat(-t * 4)); return [lean(v) + t * w, v, bend(v) + .20 * (1 - Math.abs(t)) ** .8 * Math.min(1, v * 7)]; }, 6, rows), 0], [loft([0, .2, .45, .7, .96].map(v => [lean(v), v, bend(v) + .20]), t => [.075 * (1 - .72 * t), .07 * (1 - .6 * t)], { sides: 5, steps: 8, side: [1, 0, 0], cap: true }), 1], [turned([[.11, -.02], [.145, .0], [.13, .07], [.15, .085], [.09, .11]], 7), 2]]);
}
// A rib of the angel, as it comes out of the press: a bow that starts at its spine, one wide and about .8 high. Parts: 0 bone, 1 the two joints.
export const rib = (steps = 20) => { const line = curve([[0, 0, 0], [.20, .165, .0], [.52, .20, .04], [.83, .02, .10], [.965, -.30, .15], [.86, -.60, .18]]); return [[loft(line, t => [.085 * (1 - .35 * t) * (1 + .25 * near(t, .0, .08)), .060 * (1 - .30 * t) * (1 + .4 * near(t, 1, .06))], { sides: 8, steps, side: [0, 0, 1], cap: true }), 0], [ball(.115, 0, 0, 0, 8), 1], [hoop(.10, .026, 0, 0, 0, 12, 5).rotateY(1.57).rotateZ(.7).translate(.17, .15, 0), 1]]; };
// A piece of chain with n links, each one long. It hangs from y 0 to y -n.
export const chain = (n, thick = .15, round = 5, sides = 12) => kit(Array.from({ length: n }, (_, i) => [hoop(.42, thick, 0, 0, 0, sides, round).scale(.72, 1.38, 1).rotateY(i % 2 ? Math.PI / 2 : 0).translate(0, -i - .5, 0), i % 2]));

// ---- The iron angel. She is 80 high when she kneels, and the road runs through her open chest at y 0. She faces the player.
// Parts: 0 iron, 1 brass edges, 2 the dark inside, 3 the heart, 30 face, 32 hair, 33 band, 40-44 five pairs of ribs, 50 upper arms, 51 sleeves, 52 the back
// of the hand, 53 cuffs, 10-14 and 20-24 fingers and nails, 60 and 61 the upper and lower pipes of her gown, 62 and 63 their mouths and rims (.2 more in the lower row), 70 chest doors.
export const HEAD = [0, 29.4, 1.2], HEADSIZE = 8.0, WRIST = [27.4, 11.6, 6.5], PALM = 6.3, SHOULDER = [15.5, 14.5, -2];
export function angel() {
  const P = [], add = (g, part = 0) => P.push([g, part]), mirror = (g, s) => { if (s < 0) { g.scale(-1, 1, 1); const n = g.index.array; for (let i = 0; i < n.length; i += 3) [n[i], n[i + 1]] = [n[i + 1], n[i]]; g.computeVertexNormals(); } return g; };
  for (const [g, part] of head({ fine: 46, locks: 7, steps: 20, sides: 7 })) add(g.scale(HEADSIZE, HEADSIZE, HEADSIZE).translate(...HEAD), part);
  // shoulders, collar, and the posts that carry the ribs
  add(loft([[-17.5, 11.8, -3], [-14.5, 15.6, -2.6], [-8, 17.6, -1.6], [0, 18.4, -1.2], [8, 17.6, -1.6], [14.5, 15.6, -2.6], [17.5, 11.8, -3]], t => { const k = Math.abs(t * 2 - 1); return [3.3 + 1.5 * smooth(.3, .8, k), 4.6 + .8 * smooth(.3, .8, k)]; }, { sides: 16, steps: 26, side: [0, 1, 0], cap: true }));
  for (const [R, y, h] of [[6.0, 19.4, 1.6], [4.9, 21.0, 1.5], [7.4, 17.9, 1.5]]) add(turned([[R * .86, y], [R * 1.04, y + .25], [R * 1.07, y + h * .7], [R * .92, y + h]], 26).scale(1, 1, .9).translate(0, 0, -1), 1);
  for (const s of both) {
    add(loft([[s * 12.5, 13.5, -5], [s * 12.6, 6, -6], [s * 11.0, -2, -6], [s * 8.5, -8, -5]], ramp([3.4, 2.5, 2.4, 3.2]), { sides: 10, steps: 12 }));
    for (let i = 0; i < 5; i++) { const y = 12.4 - i * 3.35, k = 1 - .05 * i; add(loft([[s * 9.5, y + 1.0, -7], [s * 13.9 * k, y + 1.5, -2.2], [s * 13.1 * k, y + .2, 3.4], [s * 9.6 * k, y - 1.5, 7.0], [s * 6.9, y - 2.5, 7.9]], t => [.98 * (1 - .22 * t), .74 * (1 - .12 * t)], { sides: 8, steps: 16, side: [0, 1, 0], cap: true }), 40 + i); add(hoop(1.15, .34, s * 13.9 * k, y + 1.5, -2.2, 14, 6).rotateY(0), 1); }
    // Two halves of a breastplate close her chest until it opens. They turn around x 13.4, z 3.
    add(mirror(sheet((u, v) => { const x = 13.4 * (1 - u), y = 16.5 - 23 * v, k = Math.cos(x / 13.4 * 1.45); return [x * (1 - .16 * smooth(.45, 1, v)) + .02, y - 2.2 * (1 - v) * near(x, 0, 5) * 0, 3 + 5.6 * k ** .7 * (1 - .25 * smooth(.5, 1, v)) + .9 * near(v, .30, .16) * near(x, 6.2, 3.6)]; }, 9, 12), s), 70);
    // arms: raised, with the palms to the player
    add(mirror(loft([[15.0, 14.3, -2.4], [20.0, 9.6, -.6], [24.4, 1.6, 2.2]], ramp([5.0, 4.2, 3.5]), { sides: 14, steps: 10, cap: true }), s), 50); add(mirror(turned([[5.6, 0], [5.9, .5], [5.0, 1.5], [4.4, 2.2]], 18).rotateZ(-.55).translate(15.4, 11.4, -2), s), 1);
    add(mirror(loft([[23.9, -1.2, 1.4], [25.2, 3.4, 3.6], [26.4, 7.4, 5.2], [27.2, 10.4, 6.2]], ramp([5.9, 4.3, 3.0, 2.3]), { sides: 16, steps: 10 }), s), 51); add(mirror(around(curve([[23.9, -1.2, 1.4], [27.2, 10.4, 6.2]]), 0, hoop(5.85, .42, 0, 0, 0, 24, 6)), s), 1);
    for (const [g, part] of hand({ sides: 10, steps: 16 })) add(mirror(g.scale(PALM, PALM, PALM).rotateZ(-.16).translate(WRIST[0], WRIST[1] + 4.6, WRIST[2]), s), part === 0 ? 52 : part === 3 ? 53 : part);
  }
  // her heart, and the ring at her waist
  add(ball(2.5, 0, 12.4, 1.5, 16), 3); add(hoop(3.3, .36, 0, 12.4, 1.5, 24, 6), 1); add(loft([[0, 15.4, 1.5], [0, 14.8, 1.5]], () => .6, { sides: 6, steps: 1 }), 1);
  add(turned([[9.6, -12.4], [10.6, -11.6], [10.8, -9.0], [9.8, -8.0], [9.2, -6.4]], 26).scale(1.06, 1, .80).translate(0, 0, -1), 1);
  // the gown: two rows of organ pipes
  const pipe = (a, R0, y0, R1, y1, r0, r1, part) => { const at = (R, y) => [Math.sin(a) * R * 1.10, y, Math.cos(a) * R * .84 - 1], line = curve([at(R0, y0), at(R0 + (R1 - R0) * .36, y0 + (y1 - y0) * .4), at(R0 + (R1 - R0) * .68, y0 + (y1 - y0) * .72), at(R1, y1)]); add(loft(line, t => r0 + (r1 - r0) * t, { sides: 8, steps: 8, side: [Math.cos(a), 0, -Math.sin(a)] }), part); add(around(line, .999, hoop(r1 * 1.03, .30, 0, 0, 0, 12, 5)), part === 60 ? 63 : 63.2); const m = line.getPointAt(.70), T = line.getTangentAt(.70), r = (r0 + (r1 - r0) * .7) * 1.02, out = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)).projectOnPlane(T).normalize(), w = new THREE.Vector3().crossVectors(T, out); add(sheet((u, v) => { const b = (u - .5) * 1.5, h = (v - .5) * r * (1.25 - .9 * (1 - v) * (2 * u - 1) ** 2); return [m.x + out.x * Math.cos(b) * r + w.x * Math.sin(b) * r - T.x * h, m.y + out.y * Math.cos(b) * r + w.y * Math.sin(b) * r - T.y * h, m.z + out.z * Math.cos(b) * r + w.z * Math.sin(b) * r - T.z * h]; }, 5, 3), part === 60 ? 62 : 62.2); };
  for (let i = 0; i < 15; i++) { const k = i / 14 * 2 - 1; pipe(k * 1.95, 9.4, -9.5, 20.5, -25.5 - 2.6 * Math.cos(k * 9.4), 1.25, 2.75, 60); } for (let i = 0; i < 17; i++) { const k = i / 16 * 2 - 1; pipe(k * 1.9, 12.5, -18, 31, -42 + 1.6 * Math.cos(k * 12.6), 2.3, 4.4, 61); }
  return P;
}

// ---- How things look. A palette has: 0 shadow, 1 the second color as light, 2 haze, 3 and 4 the melt, dark and bright, 5 brass, 6 iron, 7 stone or porcelain.
// Every world defines `float melt()`, how strongly its furnaces light the place, before it adds this.
export const METAL = /* glsl */`
// Glowing metal: k is 0 when it's cold, and 1 when it comes out of the furnace.
vec3 hot(float k){return uP[3]*smoothstep(.04,.55,k)+uP[4]*smoothstep(.40,.95,k)*1.15+vec3(1.,.80,.46)*.55*smoothstep(.85,1.3,k);}
// What steel mirrors: soot, a long bright window of the second color high up on the left, and the melt low down.
vec3 works(vec3 R){float h=R.y;vec3 c=mix(uP[2]*.60,uP[0]*.60,smoothstep(-.15,.75,h));c+=uP[1]*(.95*pow(sat(dot(R,normalize(vec3(-.62,.55,.55)))),9.)+.30*smoothstep(.16,.0,abs(h-.30)));return c+mix(uP[3],uP[4],.42)*melt()*(.62*smoothstep(.0,-.8,h)+.60*pow(sat(dot(R,normalize(vec3(.80,-.20,.50)))),5.));}
vec3 steel(vec3 c,vec3 N,vec3 V){vec3 R=reflect(-V,N);return c*(works(R)*1.9+uP[0]*.55+uP[1]*.55*sat(dot(N,normalize(vec3(-.50,.66,.55)))))+mix(c,uP[1],.55)*.55*pow(sat(dot(R,normalize(vec3(-.48,.62,.62)))),26.);}
vec3 brass(vec3 N,vec3 V){return steel(uP[5]*.95,N,V);}
// Rough things: stone, soot, leather, skin.
vec3 lit(vec3 c,vec3 N){return c*(uP[0]*(1.25+.75*N.y)+uP[1]*(.05+.90*sat(dot(N,normalize(vec3(-.52,.64,.54)))))+mix(uP[3],uP[4],.45)*melt()*(.62*sat(.12-N.y)+.34*sat(dot(N,normalize(vec3(.80,-.30,.45))))));}
vec3 edge(vec3 N,vec3 V){return uP[1]*pow(1.-sat(dot(N,V)),3.)*.45;}
// Plates with rivets. p is a place on the surface and b how big a plate is. x: the seam, y: a rivet's light side minus its dark one, z: one number for each plate.
vec3 plates(vec2 p,vec2 b,float gap){vec2 g=p/b;g.x+=.5*mod(floor(g.y),2.);vec2 i=floor(g),f=(fract(g)-.5)*b,e=b*.5-abs(f),w=fwidth(p)+.0001;float far=min(1.,.10*min(b.x,b.y)/max(w.x,w.y)),seam=smoothstep(gap+max(w.x,w.y),gap*.4,min(e.x,e.y));
 vec2 r=vec2(.16,.16)*min(b.x,b.y),n=max(vec2(1.),floor(b/(min(b.x,b.y)*.5)+.5)),c=(fract(f/b*n+.5)-.5)*b/n;vec2 near=e.x<e.y?vec2((e.x-r.x)*sign(f.x),c.y):vec2(c.x,(e.y-r.y)*sign(f.y));float R=min(b.x,b.y)*.062,l=length(near);return vec3(seam,(smoothstep(R,R*.5,length(near-vec2(-.35,.35)*R))-.8*smoothstep(R*1.45,R*.8,length(near+vec2(-.45,.45)*R))*step(R*.75,l))*far,hash2(i+.7));}
// Soot and wear on iron, from 0 dark to 1 bare.
float worn(vec3 p){return noise3(p*.31)*.5+noise3(p*1.3+7.)*.32+noise3(p*vec3(5.,1.2,5.))*.18;}
// The colors steel takes on when it was hot: straw, purple, blue. k runs from 1 next to the heat to 0.
vec3 temper(float k){return mix(mix(vec3(1.),vec3(.52,.62,1.02),smoothstep(.05,.35,k)),mix(vec3(.82,.46,.86),vec3(1.12,.84,.46),smoothstep(.62,.9,k)),smoothstep(.35,.60,k));}
// Old stone: patches, chips, and dark streaks where the water runs.
vec3 stone(vec3 p){float n=noise3(p*.55)*.5+noise3(p*1.7+3.)*.3+noise3(p*5.3)*.2,run=noise(vec2(p.x*1.9+p.z*1.4,p.y*.22));return uP[7]*(.55+.85*n)*(1.-.42*smoothstep(.50,.78,run));}
float cracks(vec3 p){return smoothstep(.026,.0,abs(noise3(p*.62+3.)*.72+noise3(p*1.9)*.28-.5))*smoothstep(.40,.62,noise3(p*.23+9.));}
// The lines of the calm face. p is in heads. x: lashes and lips, y: inside the open eye, z: the brows.
vec3 features(vec2 p,float open){float e=abs(p.x),d=(e-.285)/.150,low=.040+.058*d*d,up=low+open*.125*(1.-d*d*.9),in1=step(abs(e-.285),.155),l=smoothstep(.015,.004,abs(p.y-mix(low,up,step(.02,open))))*in1,m=-.492+.034*p.x*p.x/.0484,lip=smoothstep(.012,.003,abs(p.y-m))*smoothstep(.235,.20,e);
 return vec3(max(l,lip),smoothstep(low,low+.006,p.y)*smoothstep(up,up-.006,p.y)*in1*step(.02,open),smoothstep(.020,.006,abs(p.y-(.318-1.35*(e-.30)*(e-.30))))*smoothstep(.56,.40,e)*smoothstep(.06,.12,e));}
`;
// How a wing is built and how it beats. u runs from her body, 0, to the tip, 1. open: 0 at rest, 1 spread. flap bends the three bones one after the other.
export const WING = /* glsl */`
vec3 bones(float open,vec3 flap){return (mix(vec3(38.,64.,-58.),vec3(30.,10.,22.),open)+flap)*.0174533;}
vec2 along(vec3 a,float u){vec3 k=clamp(u*3.-vec3(0.,1.,2.),0.,1.)*vec3(16.,21.,21.);return vec2(dot(cos(a),k),dot(sin(a),k));}
// Puts one feather in its place. row: 0 the long ones, 1 and 2 the short ones that cover their roots.
void plume(inout vec3 q,inout vec3 n,float u,float row,float side,float open,vec3 flap,float stir){vec2 p=along(bones(open,flap),u);float h=sat((u-.62)/.38),k=min(1.,u/.62),phi=mix(mix(-104.,-84.,k)+16.*h,mix(-98.,-66.,k)+80.*pow(h,1.1),open)+dot(flap,vec3(.45,.35,.20))*(.35+.65*u)+stir,
 len=(u<.62?mix(19.,29.,k):mix(33.,36.,sin(h*2.2))-4.*h*h*h)*(row<.5?1.:row<1.5?.56:.30),wide=mix(5.4,4.8,u),a=(90.-phi)*.0174533;vec3 B=vec3(wide,len,wide*.8);q=position*B;n=normalize(normal/B);q.xy=rot(a)*q.xy;n.xy=rot(a)*n.xy;
 q+=vec3(p,(row<.5?0.:row<1.5?1.3:2.5)+open*9.*u*u+.25*mod(floor(u*40.),2.));q.x*=side;n.x*=side;}
`;

// ---- Things that hang, pour, spark and steam.
// A ladle full of melt with its frame and hook. It hangs from y 0. The pot turns around y -4.6. Parts: 0 frame and hook, 1 pot, 2 the melt in it, 3 brass.
export const ladle = () => kit([[turned([[0, -7.6], [1.5, -7.5], [1.95, -6.9], [2.3, -4.2], [2.45, -3.3], [2.62, -3.25], [2.62, -2.95], [2.3, -2.95], [2.1, -3.6]], 14), 1], [taper(1.0, .9, 1.1, 1.3, 1.5, 0, -3.35, 2.6), 1], [new THREE.CircleGeometry(2.25, 14).rotateX(-Math.PI / 2).translate(0, -3.35, 0), 2], [hoop(2.32, .17, 0, 0, 0, 18, 5).rotateX(Math.PI / 2).translate(0, -5.2, 0), 1.1], ...both.flatMap(s => [[box(.42, 4.4, .7, s * 2.95, -2.7, 0), 0], [tube(.5, .5, .9, 0, 0, 0, 9).rotateZ(Math.PI / 2).translate(s * 2.8, -4.6, 0), 3]]), [box(6.5, .6, .9, 0, -.5, 0), 0], [hoop(.62, .17, 0, .45, 0, 12, 5), 3]]);
// A hook on its block. It hangs from y 0. Parts: 0 iron, 1 brass.
export const hook = () => kit([[box(1.0, 1.3, .7, 0, -.7, 0), 0], [tube(.42, .42, .86, 0, 0, 0, 9).rotateX(Math.PI / 2).translate(0, -.6, 0), 1], [loft([[0, -1.3, 0], [0, -2.0, 0], [.35, -2.6, 0], [.1, -3.25, 0], [-.55, -3.1, 0], [-.72, -2.5, 0]], t => .20 * (1 - .65 * t * t), { sides: 6, steps: 12, cap: true }), 0]]);
export const LEAP = /* glsl */`
// Where a spark is t seconds after it left with speed v. It falls, and bounces off the floor at y 0, lower each time.
vec3 leap(vec3 v,float t,float g){float u=v.y,x=t;for(int i=0;i<3;i++){float T=2.*u/g;if(x<T)break;x-=T;u*=.45;}return vec3(v.x*t/(1.+.5*t),max(0.,u*x-.5*g*x*x),v.z*t/(1.+.5*t));}
// Something heavy on a chain: how far to the side it hangs at y. The lower end follows late.
float dangle(float y,float seed,float wide){return wide*(sin(uTime*(.9+seed*.5)+seed*40.+y*.045)*.7+.3*sin(uTime*2.1+seed*70.+y*.11))*abs(y)*.05;}
`;
// Steam for paint code. p runs from -1 to 1, age from 0 to 1. Returns how thick it is.
export const PUFF = /* glsl */`float puff(vec2 p,float seed,float age){float n=noise(p*1.9+vec2(seed*37.,-age*2.2))*.6+noise(p*4.3+vec2(seed*11.,-age*3.5))*.4;return smoothstep(1.,.15,length(p)+(n-.5)*.9)*smoothstep(.0,.12,age)*(1.-age)*(1.-age)*(.5+n);}
`;
