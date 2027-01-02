// What the three worlds of The Wolves of May share: the running wolf and its coat, and the red ribbon that turns into a pack.
import * as THREE from 'three';
import { kit, box, ball, hoop, pearl, bead, sheet, stalk, turned, loft } from '../kit.js';
export { ONBOARD, FLIES, ALOFT, FACING as TOWARDS, SLAP, landings } from './the-last-portcullis-parts.js';      // what the rides of the board need
const TAU = Math.PI * 2, both = [-1, 1];

// Many leaves in one shape, two triangles each, folded along the middle. list: [[where it grows, which way it points, how long, how wide], ...]
export function leaves(list, r) {
  const pos = [], nor = [], idx = [], a = new THREE.Vector3(), d = new THREE.Vector3(), side = new THREE.Vector3(), n = new THREE.Vector3();
  for (const [at, to, long, wide] of list) {
    a.set(...at); d.set(...to).normalize(); side.set(r() - .5, (r() - .5) * .5, r() - .5).cross(d).normalize(); n.crossVectors(side, d).normalize(); if (n.y < 0) { n.negate(); side.negate(); } const b = pos.length / 3;
    for (const [l, w, h, e] of [[0, 0, 0, 0], [.48, -.5, .12, -.45], [1, 0, -.06, 0], [.48, .5, .12, .45]]) { pos.push(a.x + d.x * l * long + side.x * w * wide + n.x * h * wide, a.y + d.y * l * long + side.y * w * wide + n.y * h * wide, a.z + d.z * l * long + side.z * w * wide + n.z * h * wide); nor.push(n.x - side.x * e, n.y - side.y * e, n.z - side.z * e); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
// A ball of leaves that all point outwards: n of them around `at`.
export const tuft = (at, R, n, long, wide, r, flat = 1) => Array.from({ length: n }, (_, i) => { const y = 1 - (i + .5) / n * 2, a = i * 2.39996 + r(), q = Math.sqrt(1 - y * y), d = [Math.cos(a) * q, y * flat, Math.sin(a) * q], k = R * (.55 + .45 * r()); return [d.map((v, j) => at[j] + v * k), [d[0] + (r() - .5) * .9, d[1] + (r() - .5) * .9, d[2] + (r() - .5) * .9], long * (.7 + .6 * r()), wide * (.7 + .6 * r())]; });

// A smooth line through rows of numbers: between([[1, 5], [2, 9]])(.5) is the row halfway.
const between = rows => t => { const k = Math.min(rows.length - 1.0001, Math.max(0, t * (rows.length - 1))), i = Math.floor(k), f = k - i, at = n => rows[Math.min(rows.length - 1, Math.max(0, n))], [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; return b.map((v, n) => v + .5 * f * (c[n] - a[n] + f * (2 * a[n] - 5 * v + 4 * c[n] - d[n] + f * (3 * (v - c[n]) + d[n] - a[n])))); };
// A body made of slices: [z, y, half its width, how far up, how far down]. Backs are flatter than bellies.
export function hull(cuts, sides = 14, steps = 18) {
  const cut = between(cuts), g = sheet((u, v) => { const [z, y, w, up, down] = cut(v), a = u * TAU, s = Math.cos(a); return [-Math.sin(a) * w, y + s * (s > 0 ? up : down), z]; }, sides, steps), n = g.attributes.normal;
  for (let j = 0; j <= steps; j++) { const a = j * (sides + 1), b = a + sides, v = [0, 1, 2].map(k => n.getComponent(a, k) + n.getComponent(b, k)), L = Math.hypot(...v) || 1; n.setXYZ(a, v[0] / L, v[1] / L, v[2] / L); n.setXYZ(b, v[0] / L, v[1] / L, v[2] / L); } return g;
}

// A running wolf, 2.1 high at the shoulders, with its nose towards +z. All four legs hang straight down, and `gallop` below moves them.
// Parts: 0 body, 1 head, 2 jaw, 3 eyes, 4 ears, 5 nose, 6 tail, 7 teeth, 10 to 13 legs: front left, front right, hind left, hind right.
const TORSO = [[-1.40, 1.72, .02, .02, .02], [-1.33, 1.71, .20, .18, .25], [-1.08, 1.68, .37, .34, .46], [-.76, 1.67, .42, .41, .50], [-.38, 1.67, .37, .37, .40], [-.02, 1.66, .35, .36, .37], [.32, 1.62, .42, .44, .54], [.68, 1.60, .48, .54, .66], [.98, 1.68, .46, .61, .58], [1.24, 1.86, .41, .57, .47], [1.46, 2.08, .34, .44, .36], [1.66, 2.26, .24, .28, .26], [1.78, 2.34, .08, .10, .10]];
// The skull, up to the nose, and where the hair lies on a tail.
const SKULL = [[1.46, 2.42, .04, .04, .04], [1.56, 2.43, .26, .25, .22], [1.76, 2.45, .36, .32, .28], [1.97, 2.45, .345, .30, .27], [2.14, 2.42, .265, .24, .22], [2.27, 2.37, .19, .175, .17], [2.44, 2.335, .17, .15, .145], [2.62, 2.31, .158, .14, .13], [2.75, 2.295, .12, .115, .10], [2.80, 2.29, .02, .02, .02]], BRUSH = [[-1.22, 1.72, .10, .10, .10], [-1.50, 1.80, .17, .17, .17], [-1.85, 1.80, .26, .25, .25], [-2.25, 1.72, .30, .28, .29], [-2.65, 1.62, .24, .22, .24], [-3.0, 1.55, .12, .11, .12], [-3.2, 1.52, .01, .01, .01]];
export function wolf(plain = false, smooth = false) {
  const P = [], add = (g, part = 0) => P.push([g, part]);
  if (smooth) {      // without hair: a body that ribbons can be wound around
    add(hull(TORSO, 18, 34)); add(hull(SKULL, 15, 20), 1); add(hull(BRUSH.slice().reverse(), 9, 26), 6); add(hull([[1.86, 2.20, .15, .05, .09], [2.14, 2.185, .155, .045, .085], [2.42, 2.165, .135, .035, .07], [2.60, 2.155, .105, .03, .055], [2.67, 2.155, .01, .01, .01]], 8, 6), 2);
    for (const s of both) { add(ball(1, 0, 0, 0, 8).scale(.055, .04, .095).rotateZ(s * .50).rotateY(s * .60).translate(s * .212, 2.515, 2.16), 3); add(turned([[0, -.06], [.20, -.03], [.185, .12], [.115, .32], [.03, .48], [0, .50]], 8).scale(1, 1, .42).rotateY(s * .50).rotateZ(-s * .20).translate(s * .235, 2.69, 1.80), 4); for (const [k, pts, r] of [[10, [[.80, 1.76], [.74, 1.08], [.83, .56], [.81, .25], [.88, .06]], [[.24, .42], [.18, .28], [.115, .145], [.09, .10], [.10, .13]]], [12, [[-.84, 1.74], [-.60, 1.08], [-1.09, .60], [-1.03, .26], [-.96, .06]], [[.27, .54], [.23, .41], [.14, .20], [.082, .11], [.10, .13]]]]) add(loft(pts.map(([z, y]) => [s * .29, y, z]), between(r), { sides: 9, steps: 18, side: [1, 0, 0], cap: true }), k + (s > 0 ? 1 : 0)); }
    return kit(P);
  }
  if (plain) {      // only the outline, for shadows
    add(hull(TORSO, 8, 12)); add(hull(SKULL, 7, 8), 1); add(hull(BRUSH.slice().reverse(), 6, 7), 6); for (const s of both) { add(turned([[.20, -.03], [.15, .2], [0, .50]], 5).scale(1, 1, .42).rotateZ(-s * .20).translate(s * .235, 2.69, 1.80), 4); for (const [k, pts, thick] of [[10, [[.80, 1.76], [.74, 1.08], [.83, .56], [.86, .08]], .22], [12, [[-.84, 1.74], [-.60, 1.08], [-1.09, .60], [-.98, .08]], .28]]) add(loft(pts.map(([z, y]) => [s * .29, y, z]), t => thick * (1 - .62 * t), { sides: 4, steps: 8, side: [1, 0, 0], cap: true }), k + (s > 0 ? 1 : 0)); }
    return kit(P);
  }
  // A lock of hair. It takes its light from the coat it grows out of, so it looks soft.
  const lock = (at, to, out, r = .1, part = 0) => { const g = stalk(at, at.map((v, i) => v + to[i]), r, .004, 4), n = g.attributes.normal, L = Math.hypot(...out); for (let i = 0; i < n.count; i++) { const m = [0, 1, 2].map(k => out[k] / L * 1.6 + n.getComponent(i, k)), l = Math.hypot(...m); n.setXYZ(i, m[0] / l, m[1] / l, m[2] / l); } add(g, part); };
  // A collar of hair around a body. Its points stand out a little, so every row throws a shadow on the next one.
  const collar = (body, from, to, lift, tips, part, turn = 0) => { const at = between(body), n = tips * 2; add(sheet((u, v) => { const i = Math.round(u * n), a = (u + turn / n) * TAU, tip = i % 2, t = from + (to - from) * v * (tip ? 1 : .55), [z, y, w, up, down] = at(t), k = 1 + lift * (tip ? v ** .7 * 1.1 : v * .25), s = Math.cos(a); return [Math.sin(a) * w * k, y + s * (s > 0 ? up : down) * k, z]; }, n, 3), part); };
  add(hull(TORSO, 16, 24)); collar(TORSO, .97, .79, .34, 9, 0); collar(TORSO, .91, .71, .36, 10, 0, 1); collar(TORSO, .84, .63, .32, 11, 0); collar(TORSO, .76, .54, .25, 11, 0, 1); collar(TORSO, .68, .45, .18, 11, 0); collar(TORSO, .34, .12, .12, 10, 0, 1); collar(TORSO, .24, .02, .14, 9, 0);
  const body = between(TORSO); for (let i = 0; i < 9; i++) { const [z, y, , up] = body(.17 + i * .045); lock([(i % 2 - .5) * .10, y + up * .88, z], [(i % 2 - .5) * .05, .12, -.34], [0, 1, 0], .10); }
  for (const s of both) for (const [t, a] of [[.11, 1.3], [.16, 1.9], [.21, 2.4], [.45, 2.3], [.50, 2.7], [.55, 2.4], [.60, 2.8], [.40, 2.7]]) { const [z, y, w, up, down] = body(t), c = Math.cos(a), x = s * Math.sin(a); lock([x * w * .9, y + c * (c > 0 ? up : down) * .9, z], [x * .06, c * .10 - .03, -.34], [x, c, 0], .12); }
  // the head: a wide skull, heavy brows, a strong muzzle, cheeks of hair, and a jaw that can open
  add(hull(SKULL, 14, 18), 1); add(sheet((u, v) => { const i = Math.round(u * 22), a = u * TAU, side = Math.abs(Math.sin(a)) ** 1.5 * (Math.cos(a) < .3 ? 1 : .45) + .12 * +(Math.cos(a) < -.5), q = v * (i % 2 ? 1 : .6), k = 1 + .52 * side * Math.sin(1.25 * q * Math.PI / 2), c = Math.cos(a); return [Math.sin(a) * .35 * k, 2.44 + c * .29 * (1 + .10 * side * q) - .17 * side * q, 2.04 - .58 * q * (.5 + .5 * side)]; }, 22, 4), 1);
  add(hull([[1.86, 2.20, .15, .05, .09], [2.14, 2.185, .155, .045, .085], [2.42, 2.165, .135, .035, .07], [2.60, 2.155, .105, .03, .055], [2.67, 2.155, .01, .01, .01]], 9, 7), 2); add(ball(1, 0, 0, 0, 8).scale(.085, .065, .075).translate(0, 2.37, 2.755), 5);
  for (const s of both) {
    add(ball(1, 0, 0, 0, 9).scale(.15, .05, .17).rotateZ(s * .55).rotateY(s * .30).translate(s * .165, 2.60, 2.12), 1); add(ball(1, 0, 0, 0, 9).scale(.055, .04, .095).rotateZ(s * .50).rotateY(s * .60).translate(s * .212, 2.515, 2.16), 3);
    add(turned([[.0, -.06], [.20, -.03], [.185, .12], [.115, .32], [.03, .48], [0, .50]], 9).scale(1, 1, .42).rotateY(s * .50).rotateX(-.06).rotateZ(-s * .20).translate(s * .235, 2.69, 1.80), 4);
    add(stalk([s * .10, 2.22, 2.63], [s * .095, 2.09, 2.65], .03, .003, 5), 7); add(stalk([s * .08, 2.15, 2.58], [s * .08, 2.25, 2.59], .022, .003, 5), 7);
    // legs with a knee, a heel and toes
    const front = s > 0 ? 11 : 10, hind = front + 2, x = s * .29, leg = (pts, r, part) => add(loft(pts.map(([z, y]) => [x, y, z]), between(r), { sides: 9, steps: 13, side: [1, 0, 0] }), part);
    leg([[.80, 1.76], [.74, 1.08], [.83, .56], [.81, .25], [.86, .08]], [[.24, .42], [.18, .28], [.115, .145], [.09, .10], [.085, .09], [.085, .085]], front); leg([[-.84, 1.74], [-.60, 1.08], [-1.09, .60], [-1.03, .26], [-.98, .08]], [[.27, .54], [.23, .41], [.14, .20], [.082, .11], [.08, .085], [.08, .08]], hind);
    for (const [z, part] of [[.94, front], [-.90, hind]]) { add(ball(1, 0, 0, 0, 8).scale(.155, .09, .21).translate(x, .09, z), part); for (const k of [-1, 0, 1]) add(pearl(.068, x + k * .092, .066, z + .175 - Math.abs(k) * .035), part); }
    for (const [y, z, r] of [[1.20, .56, .10], [1.02, .60, .085], [.86, .68, .06]]) lock([x, y, z], [s * .02, -.10, -.27], [s, 0, -1], r, front); for (const [y, z, r] of [[1.42, -1.18, .15], [1.22, -1.08, .13], [1.02, -1.0, .11], [.84, -1.0, .08]]) lock([x, y, z], [s * .03, -.13, -.28], [s, 0, -1], r, hind);
  }
  // the tail: a thick brush
  add(hull(BRUSH.slice().reverse(), 10, 14), 6); collar(BRUSH, .08, .36, .40, 6, 6); collar(BRUSH, .22, .50, .36, 7, 6, 1); collar(BRUSH, .36, .64, .34, 7, 6); collar(BRUSH, .50, .78, .36, 7, 6, 1); collar(BRUSH, .64, .96, .42, 6, 6);
  return kit(P);
}

// How it moves. `t` counts strides, `run` goes from 0 (it stands) to 1 (full gallop), `reach` stretches it out for a leap, `look` turns its head
// to the side, and `howl` lifts it. The back bends with every stride, the legs fold on their way forward, and ears and tail follow late.
export const GALLOP = /* glsl */`
void hinge(inout vec3 q,inout vec3 n,vec2 at,float a){float c=cos(a),s=sin(a);vec2 p=q.zy-at;q.zy=at+vec2(p.x*c-p.y*s,p.x*s+p.y*c);n.zy=vec2(n.z*c-n.y*s,n.z*s+n.y*c);}
void gallop(inout vec3 q,inout vec3 n,float part,float t,float run,float reach,float look,float howl){
 vec3 o=q;float z=o.z,ph=TAU*t,stretch=mix(sin(ph),1.,reach),leg=part-10.;
 if(leg>-.5&&leg<3.5){bool front=leg<1.5;float side=mod(leg,2.),k=TAU*(t+(front?0.:.5)+(side-.5)*(front?.15:.12)),sw=mix(sin(k),(front?1.:-1.)*(.90+.18*side),reach),up=max(cos(k),0.)*(1.-reach),late=max(cos(k+.55),0.)*(1.-reach),on=max(sw,0.),off=max(-sw,0.);
  if(front){z=.80;hinge(q,n,vec2(.84,.17),run*(-.85*on-.55*up)*smoothstep(.25,.12,o.y));hinge(q,n,vec2(.83,.54),run*(-1.85*late*up-.04*on+.40*off)*smoothstep(.70,.38,o.y));hinge(q,n,vec2(.74,1.08),run*(1.20*up+.22*on)*smoothstep(1.28,.88,o.y));hinge(q,n,vec2(.80,1.66),run*(.04+1.04*sw)*smoothstep(1.92,1.36,o.y));}
  else{z=-.84;hinge(q,n,vec2(-1.01,.17),run*(-1.0*off-.45*up)*smoothstep(.25,.12,o.y));hinge(q,n,vec2(-1.09,.60),run*(1.0*up-.78*off+.05*on)*smoothstep(.76,.46,o.y));hinge(q,n,vec2(-.60,1.08),run*(-1.20*up+.56*off-.10*on)*smoothstep(1.28,.88,o.y));hinge(q,n,vec2(-.84,1.62),run*(-.02+1.00*sw)*smoothstep(1.90,1.34,o.y));}}
 // the head stays level while the body rocks, and looks around
 float w=smoothstep(.95,1.62,o.z)*(part<5.5||is(part,7.)?1.:0.),pitch=.13*mix(cos(ph),.35,reach)*run;
 if(is(part,2.))hinge(q,n,vec2(1.90,2.22),-.05-.36*howl-.07*run*(.5+.5*sin(ph*2.)));
 if(is(part,4.)){float e=smoothstep(2.66,3.15,o.y);hinge(q,n,vec2(1.80,2.69),e*run*(.38+.30*sin(ph-1.2))-.10*howl*e);}
 if(w>0.){hinge(q,n,vec2(1.0,1.78),w*(-.9*pitch-.20*run+howl*1.02));if(o.z>1.62||part>1.5)hinge(q,n,vec2(1.66,2.36),.20*run+howl*.18);vec2 m=q.xz-vec2(0.,1.2);mat2 L=rot(look*w);q.xz=L*m+vec2(0.,1.2);n.xz=L*n.xz;}
 if(is(part,6.)){float d=max(-1.22-o.z,0.);hinge(q,n,vec2(-1.22,1.72),-(.18*sin(ph-.9)*run+.10*run-.62*(1.-run)*min(d,1.)));q.y+=.17*d*sin(ph-d*2.1)*run;q.x+=.13*d*sin(ph*.5+o.z*1.6)*run+.12*d*sin(uTime*2.3+t*9.)*(1.-run);}
 // the back: round when the legs are gathered, long when they reach out
 float arch=-stretch*run,b=clamp(z,-1.15,1.15);q.y+=arch*(.19-.15*b*b);q.z-=b*.07*arch;hinge(q,n,vec2(0.,1.55),pitch);q.y+=run*(.17-.16*cos(ph*2.)*(1.-reach)+.05*stretch);}
`;

// The coat. Moonlight lies on it in streaks, along the way the hair grows. p is the point on the standing wolf, id is different for every wolf.
// A world that has wolves needs lit(color, N, height).
export const COAT = /* glsl */`
vec3 coat(vec3 p,vec3 N,vec3 V,float part,float id,vec3 pale,vec3 dark){
 bool leg=part>9.5;float a=leg?atan(p.x-sign(p.x)*.29,p.z-(p.z>0.?.82:-.95)):is(part,6.)?atan(p.x,p.y-1.78-.16*(p.z+1.7)):p.z>1.5?atan(p.x,p.y-2.38):atan(p.x,p.y-1.66),z=leg?p.y*1.7:p.z;
 float hair=noise(vec2(a*5.+z*.7+id*31.,z*1.9+id*7.))*.5+noise(vec2(a*12.-z*1.3,z*4.6+id*11.))*.5,top=cos(a),saddle=leg?smoothstep(.9,1.5,p.y)*.5:smoothstep(-.05,.75,top+.5*(hair-.5));
 if(is(part,1.)||is(part,4.))saddle=smoothstep(2.46,2.62,p.y-.10*hair)*smoothstep(2.62,2.20,p.z)*.75+.55*smoothstep(.07,.02,abs(p.x))*smoothstep(2.2,2.4,p.z);if(is(part,6.))saddle=.35+.5*smoothstep(-2.55,-2.95,p.z)+.25*top;
 vec3 c=mix(mix(pale,dark,.30),dark,saddle*(.72+.28*hash(id*7.7)));c*=.55+.75*hair;c=mix(c,pale*1.12,smoothstep(.55,.72,hair)*(.72-.34*saddle));
 if(is(part,4.)&&dot(N,V)>0.&&abs(abs(p.x)-.25)<.10)c=mix(c,dark*.45,smoothstep(1.90,1.97,p.z)*.8);if(is(part,1.))c*=1.-.72*smoothstep(.055,.02,length((vec2(abs(p.x)-.20,p.y-2.52))*vec2(.6,1.)))*step(2.1,p.z);if(is(part,5.)||leg&&p.y<.10&&p.z-(p.z>0.?.97:-.95)>.13)c=dark*.22;if(is(part,7.))c=vec3(.86,.82,.72);return c;}
`;

// Turns a flat picture towards the player, however the road bends. p is a point on it, and s is how far ahead it stands.
export const FACING = /* glsl */`vec3 facing(vec2 p,float s){vec3 c,r,u;roadFrame(s,c,r,u);return vec3(p.x*r.x+p.y*r.y,p.x*u.x+p.y*u.y,dot(vec3(p,0.),cross(r,u)));}
`;

// Somebody from the village, 2.5 high, looking towards +z. Arms and legs hang straight down, and `act` below moves them on their joints.
// Parts: 0 trousers or shirt tails, 1 chest, 2 face, 3 hair, 4 hat or wreath, 5 skirt, 6 trim, 7 fiddle, 8 bow, 9 pipe, 14 drum, 15 drumsticks,
// 10 and 11 legs, 12 and 13 arms: left is at -x, right at +x, 16 ropes of a swing and 17 its seat.
export function folk({ skirt = false, play = '', plain = false } = {}) {
  const P = [], add = (g, part) => P.push([g, part]);
  if (plain) {      // only the outline, for shadows
    add(hull([[-.16, 1.36, .05, .1, .2], [0, 1.34, .27, .31, .42], [.17, 1.36, .05, .1, .2]], 6, 3), 1); add(ball(.22, 0, 1.95, 0, 6), 2); add(skirt ? turned([[.86, .26], [.5, .75], [.22, 1.12]], 9) : turned([[.40, 2.1], [.2, 2.14], [.18, 2.34]], 7), skirt ? 5 : 4);
    for (const s of both) { const k = s > 0 ? 1 : 0; add(loft([[s * .125, 1.02, 0], [s * .13, .52, 0], [s * .13, .02, .03]], () => .09, { sides: 4, steps: 5, side: [1, 0, 0] }), 10 + k); add(loft([[s * .27, 1.60, 0], [s * .29, 1.27, 0], [s * .29, .88, 0]], () => .065, { sides: 4, steps: 5, side: [1, 0, 0] }), 12 + k); } return kit(P);
  }
  const ring = (R, y, n, size, part) => { for (let i = 0; i < n; i++) { const a = i / n * TAU; add(bead(size * (1 + .25 * (i % 2)), Math.sin(a) * R, y + .02 * (i % 3), Math.cos(a) * R), part + .1 * (i % 3)); } };
  add(hull([[-.17, 1.36, .01, .01, .01], [-.15, 1.36, .15, .24, .38], [-.07, 1.34, .26, .30, .42], [.04, 1.34, .27, .31, .42], [.14, 1.36, .21, .26, .37], [.19, 1.36, .01, .01, .01]], 10, 7), 1); add(stalk([0, 1.60, 0], [0, 1.80, .01], .085, .075, 6), 2); add(ball(1, 0, 0, 0, 9).scale(.185, .215, .19).translate(0, 1.95, .02), 2); add(pearl(.035, 0, 1.94, .21), 2);
  for (const s of both) { const k = s > 0 ? 1 : 0; add(loft([[s * .125, 1.02, 0], [s * .13, .52, .01], [s * .13, .10, -.02]], between([[.125, .13], [.085, .095], [.07, .075]]), { sides: 5, steps: 6, side: [1, 0, 0] }), 10 + k); add(ball(1, 0, 0, 0, 6).scale(.085, .07, .17).translate(s * .13, .065, .06), 10 + k); add(loft([[s * .27, 1.60, 0], [s * .29, 1.27, 0], [s * .29, .97, .01]], between([[.095, .095], [.07, .075], [.05, .055]]), { sides: 5, steps: 5, side: [1, 0, 0] }), 12 + k); add(ball(1, 0, 0, 0, 5).scale(.055, .08, .06).translate(s * .29, .90, .015), 12 + k); }
  if (skirt) {
    add(sheet((u, v) => { const a = u * TAU, k = v ** 1.25, R = .22 + .66 * k, fold = 1 + .07 * k * Math.cos(a * 9); return [Math.sin(a) * R * fold, 1.12 - .86 * v, Math.cos(a) * R * fold]; }, 18, 4), 5); add(sheet((u, v) => { const a = (u - .5) * 1.5, k = v ** 1.2, R = .235 + .58 * k; return [Math.sin(a) * R, 1.11 - .66 * v, Math.cos(a) * R + .03]; }, 4, 3), 6);
    add(ball(1, 0, 0, 0, 9).scale(.205, .225, .19).translate(0, 1.99, -.035), 3); for (const s of both) add(loft([[s * .15, 1.93, -.10], [s * .24, 1.70, -.06], [s * .25, 1.42, .06], [s * .24, 1.22, .12]], t => .055 * (1 - .4 * t) * (1 + .22 * Math.sin(t * 26)), { sides: 4, steps: 7 }), 3); ring(.205, 2.085, 11, .055, 4);
  } else {
    add(hull([[-.15, 1.02, .15, .12, .16], [0, 1.02, .24, .13, .17], [.13, 1.02, .16, .12, .16]], 10, 4), 0); add(ball(1, 0, 0, 0, 9).scale(.20, .20, .185).translate(0, 1.99, -.04), 3); add(turned([[.40, 2.09], [.41, 2.115], [.22, 2.13], [.20, 2.30], [.12, 2.36], [0, 2.37]], 13), 4); add(turned([[.215, 2.125], [.225, 2.18], [.21, 2.19]], 13), 6); add(loft([[.16, 2.16, -.06], [.24, 2.42, -.12], [.20, 2.56, -.28], [.12, 2.52, -.42]], t => [.06 * Math.sin(Math.PI * Math.min(1, t * .9 + .1)), .015], { sides: 3, steps: 6 }), 6);
    for (const s of both) add(hoop(.10, .030, 0, 0, 0, 8, 4).rotateX(Math.PI / 2).translate(s * .13, .50, .01), (s > 0 ? 11 : 10) + .2);
  }
  if (play === 'fiddle') { add(sheet((u, v) => { const a = u * TAU, w = [.0, .13, .15, .10, .14, .17, .15, .0], k = v * 6.999, i = Math.floor(k), q = w[i] + (w[i + 1] - w[i]) * (k - i); return [-.17 + Math.cos(a) * q - .05 * v, 1.63 + Math.sin(a) * .045, .74 - .56 * v]; }, 8, 14), 7); add(stalk([-.20, 1.645, .66], [-.24, 1.68, 1.10], .024, .02, 5), 7.1); add(pearl(.045, -.245, 1.70, 1.13), 7.1); add(stalk([-.60, 1.70, .48], [.62, 1.74, .44], .014, .012, 4), 8); add(box(1.1, .006, .03, .02, 1.69, .46), 8.1); }
  if (play === 'swing') { for (const s of both) add(stalk([s * .42, .93, .10], [s * .12, 7.6, 0], .022, .022, 3), 16); add(box(1.0, .07, .46, 0, .92, .12), 17); }      // on a swing with long ropes
  if (play === 'pipe') { add(stalk([0, 1.87, .22], [0, 1.45, .78], .028, .038, 7), 9); for (let i = 0; i < 5; i++) add(pearl(.016, 0, 1.79 - i * .065, .335 + i * .085), 9.1); }
  if (play === 'drum') { add(turned([[0, -.20], [.34, -.20], [.34, .20], [0, .20]], 16).translate(0, .98, .52), 14); add(hoop(.35, .03, 0, 0, 0, 16, 5).rotateX(Math.PI / 2).translate(0, 1.17, .52), 14.1); add(hoop(.35, .03, 0, 0, 0, 16, 5).rotateX(Math.PI / 2).translate(0, .79, .52), 14.1); for (const s of both) add(stalk([s * .29, .90, .02], [s * .29, .86, .42], .018, .026, 5), s > 0 ? 13.1 : 12.1); }
  return kit(P);
}
// Moves a villager. `step` counts steps and `skip` is how high they go. Every arm gets: how far forward, how far up to the side, and how much the
// elbow bends. `hip` swings the skirt and the braids, which follow late.
export const ACT = /* glsl */`
void swing(inout vec3 q,inout vec3 n,vec2 at,float a){vec2 p=q.xy-at;mat2 T=rot(a);q.xy=T*p+at;n.xy=T*n.xy;}
void act(inout vec3 q,inout vec3 n,float part,float step1,float skip,vec3 left,vec3 right,float hip,float nod){
 vec3 o=q;float ph=step1*3.14159;
 if(part>9.5&&part<11.5){float sd=part<10.5?-1.:1.,a=sin(ph+(sd<0.?0.:3.14159)),up=max(a,0.);hinge(q,n,vec2(.01,.52),-1.5*up*skip*smoothstep(.62,.44,o.y));hinge(q,n,vec2(0.,1.0),(1.05*up-.35*max(-a,0.))*skip*smoothstep(1.1,.86,o.y));}
 if(part>11.5&&part<13.5){float sd=part<12.5?-1.:1.;vec3 k=sd<0.?left:right;hinge(q,n,vec2(0.,1.27),k.z*smoothstep(1.36,1.18,o.y));hinge(q,n,vec2(0.,1.60),k.x*smoothstep(1.66,1.50,o.y));swing(q,n,vec2(sd*.26,1.60),-sd*k.y*smoothstep(1.66,1.50,o.y));}
 if(part>1.5&&part<4.5){float w=smoothstep(1.66,1.86,o.y);if(is(part,3.)&&abs(o.x)>.16&&o.y<1.9){float low=smoothstep(1.95,1.2,o.y);q.x-=hip*low*.9;q.y+=abs(hip)*low*.5;q.z-=low*abs(sin(ph-.8))*.12*skip;}hinge(q,n,vec2(0.,1.72),-nod*w);swing(q,n,vec2(0.,1.72),hip*.35*w);}
 if(is(part,5.)||is(part,6.)&&o.y<1.15){float low=smoothstep(1.12,.3,o.y);q.x-=hip*low*.55;q.z-=low*.16*skip*sin(ph*2.-.9);float flare=1.+low*(.10*skip+.55*abs(hip));q.xz*=flare;q.y+=low*(.20*abs(hip)+.06*skip*sin(ph*2.-1.4));}
 float lift=skip*.20*abs(cos(ph));q.y+=lift;swing(q,n,vec2(0.,.0),hip*.10);}
`;

// A carved hobby horse: a painted head on a striped stick. With `wild` it has pulled itself loose and grown a body, legs and a tail of leaves,
// in the same places as the wolf's, so that `gallop` moves them. Parts: 20 painted wood, 21 mane, 22 bridle, 23 eyes, 24 flowers, 25 stick,
// 0 leaves of the body, 1 the dark inside, 6 tail, 10 to 13 legs.
export function hobby(r, wild = false) {
  const P = [], add = (g, part) => P.push([g, part]), neck = [[0, -.25, -.02], [0, .45, .0], [0, 1.0, .18], [0, 1.42, .46]], mane = [], H = [];
  H.push([loft(neck, between([[.24, .42], [.22, .38], [.18, .31], [.15, .23]]), { sides: 9, steps: 8, side: [1, 0, 0] }), 20]);
  H.push([hull([[-.33, 0, .03, .03, .03], [-.25, 0, .14, .16, .17], [-.02, 0, .19, .20, .27], [.25, -.02, .17, .17, .25], [.55, -.05, .13, .13, .165], [.86, -.07, .135, .125, .15], [1.03, -.08, .115, .10, .125], [1.09, -.08, .02, .02, .02]], 10, 11).rotateX(.50).translate(0, 1.50, .52), 20]);
  for (const s of both) { H.push([turned([[0, -.05], [.075, -.02], [.075, .08], [.03, .25], [0, .32]], 5).scale(1, 1, .5).rotateZ(-s * .22).translate(s * .10, 1.72, .42), 20]); H.push([ball(1, 0, 0, 0, 7).scale(.045, .075, .085).translate(s * .165, 1.50, .66), 23]); H.push([turned([[0, .0], [.13, .0], [.10, .05], [0, .07]], 10).rotateZ(-s * Math.PI / 2).translate(s * .175, 1.30, .60), 24]); H.push([loft([[s * .14, 1.05, 1.30], [s * .30, .72, .95], [s * .30, .55, .42], [s * .22, .78, -.05]], () => .022, { sides: 3, steps: 7 }), 22]); H.push([pearl(.06, s * .15, 1.06, 1.30), 22]); }
  H.push([hoop(.165, .024, 0, 0, 0, 12, 4).scale(1, 1.05, 1).rotateX(.50).translate(0, 1.10, 1.17), 22], [hoop(.235, .026, 0, 0, 0, 12, 4).scale(.95, 1.2, 1).rotateX(.34).translate(0, 1.40, .62), 22]);
  const crest = new THREE.CatmullRomCurve3([[0, 1.74, .34], [0, 1.40, .02], [0, .85, -.20], [0, .2, -.38]].map(p => new THREE.Vector3(...p))); for (let i = 0; i < 26; i++) { const q = crest.getPointAt(i / 25), s = both[i % 2]; mane.push([[q.x, q.y, q.z], [s * (.35 + r() * .3), -.35 + r() * .5, -.9], .48 + r() * .22, .17]); } for (let i = 0; i < 6; i++) mane.push([[0, 1.74, .42], [(r() - .5) * .8, -.15, .9], .36 + r() * .12, .13]); H.push([leaves(mane, r), 21]);
  for (let i = 0; i < 13; i++) { const a = i / 13 * TAU; H.push([bead(.095 * (1 + .3 * (i % 2)), Math.sin(a) * .28, -.16 + .04 * (i % 2), Math.cos(a) * .46), 24 + .1 * (i % 3)]); }
  if (!wild) { for (const [g, p] of H) add(g, p); add(stalk([0, -3.4, 0], [0, .1, 0], .09, .09, 8, 6), 25); return kit(P); }
  for (const [g, p] of H) add(g.scale(1.12, 1.12, 1.12).translate(0, 1.90, .62), p);
  add(hull([[-1.25, 1.72, .05, .05, .05], [-1.0, 1.70, .30, .30, .34], [-.4, 1.68, .33, .32, .34], [.3, 1.66, .34, .34, .38], [.8, 1.76, .30, .34, .36], [1.05, 1.86, .05, .05, .05]], 9, 8), 1); add(leaves([...tuft([0, 1.72, .55], .52, 46, .62, .30, r), ...tuft([0, 1.68, 0], .50, 40, .62, .30, r), ...tuft([0, 1.70, -.62], .54, 46, .62, .30, r), ...tuft([0, 1.95, .85], .36, 20, .5, .26, r)], r), 0);
  for (const s of both) for (const [front, pts] of [[1, [[.80, 1.76], [.74, 1.08], [.83, .56], [.81, .25], [.86, .08]]], [0, [[-.84, 1.74], [-.60, 1.08], [-1.09, .60], [-1.03, .26], [-.98, .08]]]]) {
    const part = (front ? 10 : 12) + (s > 0 ? 1 : 0), line = new THREE.CatmullRomCurve3(pts.map(([z, y]) => new THREE.Vector3(s * .29, y, z))), list = []; add(loft(line, t => .15 * (1 - .55 * t), { sides: 5, steps: 8, side: [1, 0, 0] }), part); add(loft(pts.map(([z, y], i) => [s * .29 + .11 * Math.cos(i * 2.4), y, z + .11 * Math.sin(i * 2.4)]), () => .05, { sides: 3, steps: 8, side: [1, 0, 0] }), part);
    for (let i = 0; i < 20; i++) { const q = line.getPointAt(.05 + .78 * i / 20), a = i * 2.4; list.push([[q.x, q.y, q.z], [Math.cos(a), .35, Math.sin(a)], .44 - .010 * i, .22]); } const end = pts[4]; list.push(...tuft([s * .29, .14, end[0] + .06], .13, 15, .34, .17, r, .5)); add(leaves(list, r), part + .1);
  }
  const tail = []; for (let i = 0; i < 34; i++) { const z = -1.15 - i * .055, a = i * 2.4; tail.push([[Math.cos(a) * .07, 1.80 + .12 * Math.sin(i * .12), z], [Math.cos(a) * .6, Math.sin(a) * .5 - .3, -1], .62, .20]); } add(leaves(tail, r), 6); return kit(P);
}

// A carved mask of a wolf, for the feast: a wooden head without a body, 1.4 long, looking towards +z. Its chin is open.
// Parts: 30 painted wood, 31 ears, 32 eyes, 33 teeth, 34 nose, 35 the hair around it.
export function mask() {
  const P = [], add = (g, part) => P.push([g, part]); add(hull(SKULL.slice(1), 18, 20), 30); add(ball(1, 0, 0, 0, 9).scale(.085, .065, .075).translate(0, 2.37, 2.755), 34);
  add(sheet((u, v) => { const i = Math.round(u * 26), a = u * TAU, side = .35 + .65 * Math.abs(Math.sin(a)) ** 1.2, q = v * (i % 2 ? 1 : .55), c = Math.cos(a); return [Math.sin(a) * .34 * (1 + .62 * side * q), 2.44 + c * .30 * (1 + .45 * side * q), 1.98 - .55 * q]; }, 26, 4), 35);
  for (const s of both) { add(ball(1, 0, 0, 0, 10).scale(.16, .055, .18).rotateZ(s * .55).rotateY(s * .30).translate(s * .165, 2.61, 2.12), 30); add(ball(1, 0, 0, 0, 10).scale(.066, .050, .10).rotateZ(s * .50).rotateY(s * .60).translate(s * .214, 2.515, 2.16), 32); add(turned([[0, -.06], [.20, -.03], [.185, .12], [.115, .32], [.03, .48], [0, .50]], 9).scale(1, 1, .42).rotateY(s * .50).rotateZ(-s * .24).translate(s * .235, 2.69, 1.80), 31);
    for (const [x, z, L] of [[.105, 2.66, .17], [.135, 2.50, .09], [.15, 2.38, .08]]) add(stalk([s * x, 2.20, z], [s * x * .96, 2.20 - L, z + .01], .028, .003, 6), 33); } return kit(P);
}
// A dragonfly. Parts: 0 body, 1 wings, 2 eyes.
export const dragonfly = () => kit([[loft([[0, 0, .62], [0, .03, .40], [0, .02, .10], [0, .0, -.5], [0, -.04, -1.55]], between([[.09, .09], [.15, .15], [.12, .12], [.055, .055], [.04, .04]]), { sides: 8, steps: 20, cap: true }), 0], ...both.flatMap(s => [[ball(1, 0, 0, 0, 9).scale(.10, .11, .11).translate(s * .085, .05, .68), 2], ...[[.34, .30], [.10, -.28]].map(([z, sweep]) => [sheet((u, v) => { const w = .34 * Math.sin(Math.PI * Math.min(1, .10 + v * .86)) ** .6; return [s * (.08 + v * 1.55), .10 + .05 * v, z + sweep * v + (u - .5) * w]; }, 3, 8), 1])])]);
