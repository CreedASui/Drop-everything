// Sculptures that several worlds share: a giant's hand, lions, the points of his crown, and the little bird that leads the way.
import * as THREE from 'three';
import { prop } from '../shaders.js';
import { kit, ball, bead, box, hoop, taper, sheet, stalk, finger, pearl, turned, loft, curve, around, ramp } from '../kit.js';
const TAU = Math.PI * 2, both = [-1, 1];

// A giant's hand that plays. It faces the player: nails in front, knuckles on top, and the arm going up behind it. `tips` is where the
// thumb and the four fingers stand from side to side, in units of S, the hand's height. Parts: 10-14 fingers, 20-24 nails.
const mixed = (a, b, k) => a + (b - a) * k, bump = (t, at, w) => Math.exp(-(((t - at) / w) ** 2));
export function hand(S, tips, arm) {
  const parts = [], at = (...p) => p.map(v => v * S), KNUCKLES = [[-.43, .70, -.26], [-.33, .98, .0], [-.10, 1.06, .05], [.13, 1.01, .03], [.35, .88, -.05]], OUT = [.20, .47, .56, .50, .35], TIP = [.13, .27, .36, .30, .17], THICK = [.150, .128, .132, .126, .110], lines = [];
  tips.forEach((x, i) => {
    const [kx, ky, kz] = KNUCKLES[i], R = THICK[i], o = OUT[i], line = curve([at(kx, ky - .03, kz - .05), at(mixed(kx, x, .30), ky + .035, mixed(kz, o, .62)), at(mixed(kx, x, .74), ky * .70, o), at(mixed(kx, x, .96), ky * .34, o * .88), at(x, R * .80, TIP[i])]); lines.push(line);
    const thick = t => S * R * (1 - .26 * t) * (1 + .12 * bump(t, .18, .09) + .13 * bump(t, .50, .07) + .07 * bump(t, .76, .05) + .06 * bump(t, .95, .07)); parts.push([loft(line, thick, { sides: 14, steps: 20, side: [1, 0, 0], cap: true }), 10 + i]);
    parts.push([sheet((u, v) => { const t = .845 + .15 * v, c = line.getPointAt(t), T = line.getTangentAt(t), long = Math.hypot(T.y, T.z), f = [-T.y / long, T.z / long], a = (u - .5) * (1.75 - .35 * v ** 3) * Math.sqrt(1 - (1 - Math.min(1, .04 + v * 2.1)) ** 2), r = thick(t) * 1.045; return [c.x + Math.sin(a) * r, c.y + f[1] * Math.cos(a) * r - (v > .99 ? S * .02 * Math.cos(a * 1.6) : 0), c.z + f[0] * Math.cos(a) * r]; }, 8, 9), 20 + i]);
  });
  const wide = ramp([.38, .46, .47, .40, .26, .195]), deep = ramp([.10, .165, .185, .185, .165, .155]);
  parts.push([loft([at(0, .965, .07), at(0, 1.065, -.10), at(-.01, 1.085, -.34), at(0, 1.05, -.62), at(.03, 1.06, -.86)], t => [wide(t) * S, deep(t) * S], { sides: 20, steps: 14, side: [1, 0, 0] }), 0], [ball(1, 0, 0, 0, 12).scale(.17 * S, .15 * S, .27 * S).translate(...at(-.33, .84, -.36)), 0]);
  // the wrist, two ruffs of stone lace, and the sleeve
  const line = curve([at(.03, 1.06, -.80), ...arm.map(p => at(...p))]), s0 = .24; parts.push([loft(line, () => S * .185, { sides: 12, steps: 8 }), 0]);
  for (const [t, R] of [[s0, .47], [s0 + .035, .56]]) parts.push([around(line, t, sheet((u, v) => { const a = u * TAU, q = (.19 + v * (R - .19)) * S; return [Math.cos(a) * q, Math.sin(a) * q, S * .065 * v * Math.sin(a * 15)]; }, 90, 3)), 1]);
  parts.push([loft(curve([.30, .45, .65, .85, 1].map(t => line.getPointAt(t).toArray())), t => S * (.30 + .16 * t) * (1 + .03 * Math.sin(t * 40)), { sides: 16, steps: 14 }), 2], [around(line, .30, hoop(.315 * S, .035 * S, 0, 0, 0, 24, 8)), 3]);
  for (const [i, t, k] of [[2, .17, 1], [3, .19, .7]]) { parts.push([around(lines[i], t, hoop(THICK[i] * S * 1.10, .026 * S * k, 0, 0, 0, 20, 8)), 3]); const c = lines[i].getPointAt(t); if (i === 2) parts.push([pearl(.065 * S, c.x, c.y + .155 * S, c.z + .04 * S), 4]); }
  return parts;
}

// A lion, sitting or in mid-leap. About 5 high. Parts: 0 body, 1 mane, 2 jaw, 3 eyes, 4 teeth.
export function lion(leaps = false) {
  const parts = [], add = (g, part = 0) => parts.push([g, part]), head = leaps ? [0, 3.3, 3.1] : [0, 4.35, 1.25], [, hy, hz] = head;
  add(loft(leaps ? [[0, 2.5, -2.9], [0, 2.75, -1.6], [0, 2.7, .2], [0, 2.85, 1.7], [0, 3.1, 2.7]] : [[0, .9, -1.9], [0, 1.7, -1.5], [0, 2.7, -.55], [0, 3.3, .35], [0, 4.0, .9]], ramp([.55, 1.0, .88, 1.12, .8]), { sides: 12, steps: 14 }));
  for (const s of both) {
    if (leaps) { add(loft([[s * .6, 2.6, 1.7], [s * .75, 2.1, 2.9], [s * .72, 2.0, 4.1], [s * .72, 1.9, 4.9]], ramp([.52, .40, .28, .30]), { sides: 8, steps: 9, cap: true })); add(loft([[s * .65, 2.5, -2.3], [s * .9, 1.7, -3.1], [s * .8, 1.5, -4.3], [s * .8, 1.0, -5.3]], ramp([.72, .52, .26, .27]), { sides: 8, steps: 9, cap: true })); add(ball(.36, s * .72, 1.86, 4.95, 8)); }
    else { add(loft([[s * .62, 3.0, .6], [s * .74, 1.9, 1.0], [s * .72, .8, 1.05], [s * .72, .25, 1.15]], ramp([.56, .44, .32, .34]), { sides: 9, steps: 9 })); add(ball(1, 0, 0, 0, 9).scale(.38, .25, .52).translate(s * .72, .22, 1.4)); add(ball(1, 0, 0, 0, 11).scale(.62, .95, 1.02).translate(s * .86, .98, -1.05)); add(ball(1, 0, 0, 0, 9).scale(.36, .24, .68).translate(s * 1.06, .22, .05)); }
    add(ball(.25, s * .62, hy + .78, hz - .05, 8)); add(pearl(.115, s * .30, hy + .24, hz + .80), 3); add(stalk([s * .20, hy - .18, hz + 1.16], [s * .20, hy - .46, hz + 1.18], .065, .01, 5), 4); add(ball(1, 0, 0, 0, 8).scale(.30, .25, .30).translate(s * .17, hy - .10, hz + 1.02));
  }
  add(ball(1, 0, 0, 0, 14).scale(.66, .70, .74).translate(...head)); add(ball(1, 0, 0, 0, 9).scale(.34, .28, .50).translate(0, hy + .06, hz + .86)); add(taper(.30, .20, .2, .14, .1, 0, hy + .12, hz + 1.30), 3); add(ball(1, 0, 0, 0, 9).scale(.33, .17, .52).translate(0, hy - .40, hz + .72), 2);
  for (const [R, y, z, big] of [[.62, .05, .28, .9], [.86, -.05, -.12, 1.15], [.80, -.30, -.55, 1.25]]) for (let i = 0; i < 13; i++) { const a = i / 13 * TAU + z * 3, x = Math.sin(a), c = Math.cos(a); add(finger([x * R * .5, hy + y + c * R * .5, hz + z + .1], [x * R * (1.42 + .15 * big), hy + y + c * R * 1.45 - .22, hz + z - .45], .34 * big, 5), 1); }
  add(loft(leaps ? [[0, 2.6, -2.8], [0, 3.3, -3.9], [.3, 4.0, -4.7], [.1, 4.9, -4.9]] : [[0, .7, -2.0], [1.0, .5, -2.6], [1.7, 1.2, -2.3], [1.6, 2.1, -2.0]], t => .15 - .05 * t, { sides: 6, steps: 10 })); add(ball(.28, ...(leaps ? [.1, 5.05, -4.9] : [1.6, 2.35, -1.95]), 7), 1);
  return parts;
}

// One of the nine points of the king's crown: a golden blade with two curled leaves and a red stone. 12 high.
export const crownPoint = () => [[turned([[0, -.4], [1.5, 0], [1.75, .5], [1.35, 1.2], [1.1, 2.2], [1.45, 4.2], [1.15, 7.2], [.55, 10], [0, 12]], 8).scale(1, 1, .55), 0], [box(4.6, .9, 1.5, 0, .3, 0), 0], ...both.map(s => [loft([[s * .7, 1.2, 0], [s * 2.2, 3.6, 0], [s * 2.9, 5.6, 0], [s * 2.1, 6.7, 0], [s * 1.55, 5.9, 0]], ramp([.5, .55, .40, .30, .22]), { sides: 6, steps: 12, cap: true }), 0]), [ball(1, 0, 0, 0, 10).scale(.75, 1.05, .6).translate(0, 3.6, .62), 1], ...both.map(s => [pearl(.38, s * 1.75, .3, .85), 2]), [pearl(.42, 0, 12.2, 0), 2]];

// A wooden songbird with a key in its back.
export const bird = () => kit([[ball(1, 0, 0, 0, 12).scale(.36, .34, .62), 0], [ball(.27, 0, .26, -.50, 11), 0], [turned([[.10, 0], [.06, .18], [0, .34]], 7).rotateX(-Math.PI / 2).translate(0, .24, -.74), 2], [bead(.055, .19, .33, -.64), 3], [bead(.055, -.19, .33, -.64), 3], [sheet((u, v) => [(u - .5) * (.28 + .62 * v), .10 + .20 * v + .05 * Math.cos((u - .5) * 9), .50 + .62 * v], 6, 2), 1], ...both.map(s => [sheet((u, v) => [s * (.26 + v * 1.25), .14 + .10 * Math.sin(v * 3), -.34 + .22 * v + u * (.72 - .42 * v) + .05 * Math.sin(u * 16) * v], 5, 5), 4]), [stalk([0, .28, .08], [0, .66, .08], .05, .05, 5), 2], [hoop(.13, .045, -.14, .78, .08, 12, 5), 5], [hoop(.13, .045, .14, .78, .08, 12, 5), 5]]);
// Its paint, and how it flaps its wings and turns its key. A world that has birds needs lit(color, N, height) and gild(N, V, height).
export const FEATHERS = `vec3 F=dot(N,V)<0.?-N:N,a1=hash(vR.x*91.)<.5?uP[3]:hash(vR.x*91.)<.75?uP[4]*.75:uP[2],c=mix(uP[7]*2.,uP[6]*.8,.5)*(.8+.3*noise(vU.xz*vec2(4.,20.)));if(is(vPart,0.)){c=mix(c,a1,smoothstep(.0,.06,sin(vU.z*16.)*.5-.1));c=mix(c,uP[6],smoothstep(-.10,-.16,vU.y)*.8);}if(is(vPart,1.)||is(vPart,4.))c=mix(a1,uP[5],step(.5,fract(length(vU.xz)*3.4)));if(is(vPart,3.))c=vec3(.02);col=lit(c,F,4.)*1.2+hitLight(0.,vS,1.)*.20;if(is(vPart,2.)||is(vPart,5.))col=gild(F,V,4.);`;
export const FLAP = `float ph=uTime*(11.+R.z*5.)+R.x*40.;if(is(part,4.))q.y+=(.25+.75*sin(ph))*max(0.,abs(position.x)-.26)*.95;if(is(part,5.)){q.x*=cos(uTime*5.+R.x*9.);}`;
// The bird flies ahead of the player with a trail of sparks. `shows` is GLSL: since how many seconds it's there. `path` may change where it flies.
export function leader(w, r, { shows, path = '' }) {
  const LEAD = `float T=${shows},k=smoothstep(0.,1.5,T);float tt=uTime-back;s=T<back?-99.:mix(52.,36.+5.*sin(tt*.6),k)-back*uSpeed;A.x=mix(33.,7.4+1.6*sin(tt*.8),k);A.y=mix(17.,6.9+1.1*sin(tt*1.3),k);A.xy+=boardAt(s);${path}`, trail = [];
  prop(w, { shape: bird(), loop: 0, double: true, items: [{ at: [0, 0, 0, 0], size: [2.5, 2.5, 2.5, 0], r: [.37, 0, .9, 0] }], vertex: 'float back=0.;' + LEAD + `yaw=-.25*cos(uTime*.8);` + FLAP, paint: FEATHERS + `col*=1.25;` });
  for (let i = 0; i < 90; i++) trail.push({ at: [0, 0, 0, 0], size: [1, 1, 1, 0], r: [r(), r(), r(), i / 90] });
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), loop: 0, glow: true, order: 6, items: trail, vertex: `float back=fract(R.w+uTime*1.1)*.62;` + LEAD + `A.x+=(R.x-.5)*back*4.;A.y+=(R.y-.5)*back*4.-back*back*3.;q=vec3(position.xy*(.34-.42*back)*(.5+R.z),0.);`, paint: `col=mix(uP[4],vec3(1.,.95,.8),.35)*smoothstep(1.,.1,length(vU.xy)*2.)*1.7;` });
}
