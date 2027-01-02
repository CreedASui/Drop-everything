// A machine that models the heavens, as big as the heavens. The road is a bronze band with a scale etched into it. Gears tick on
// every beat, planets ride on tall arms, rings with the signs of the stars turn around the road, and the keys of the
// harpsichord drift by. At the end waits a dying sun with the crown of the king around it.
import * as THREE from 'three';
import { world, prop, strip, sky, rand, visits, beatPlaces, SPEED } from '../shaders.js';
import { kit, box, tube, ball, hoop, taper, sheet, stalk, finger, pearl, bead, turned, loft } from '../kit.js';
import { moves, along, spots, slams, FALL } from '../rides.js';
import { crownPoint, leader } from './giants.js';
import { ONBOARD, FLIES, ALOFT, FACING, AFAR, over } from './crown-of-cinders-parts.js';

const PALETTES = [
  // shadow, light, horizon, copper, flare, gold, bronze, the deep
  ['#1a2946', '#fff0dc', '#37648c', '#ff6a30', '#ffb060', '#dd9c50', '#8a5a3a', '#0c1a34'],     // carbon blue and copper flare
  ['#3c2660', '#ffeccb', '#cf7a34', '#ff7226', '#ffc46a', '#e2a25a', '#7d4c44', '#5a2f8c'],     // saffron sky and amethyst shadow
];
const TAU = Math.PI * 2, both = [-1, 1], DIAL = 46, FLOOR = -21, FAR = 232, SUN = 19;      // the dials deep below, and where the sun waits, and how big it is

// A clock's hand: still, then one quick step on every beat. `tick(1.)` makes one step a beat, `tick(.25)` one a bar.
const MOVE = /* glsl */`float tick(float k){float b=uBar*4.*k;return floor(b)+smoothstep(.0,min(.28*k+.06,.9),fract(b));}`;
const LIGHT = /* glsl */`
// What polished metal reflects: a dark deep below, a bright line at the horizon, and the sun ahead.
vec3 air(vec3 R){float h=R.y;vec3 c=mix(uP[7]*.55,uP[2]*.75,smoothstep(-.7,.05,h));c=mix(c,uP[7]*1.5+uP[2]*.12,smoothstep(.05,.9,h));return c+uP[1]*.55*exp(-abs(h-.03)*10.)+uP[4]*pow(sat(dot(R,normalize(vec3(.02,.12,-1.)))),9.)*1.5;}
vec3 metal(vec3 c,vec3 N,vec3 V){vec3 R=reflect(-V,N);return c*(air(R)*.80+uP[0]*.45+uP[1]*(.06+.46*sat(dot(N,normalize(vec3(-.55,.66,.52))))))+mix(c,uP[1],.4)*.50*pow(sat(dot(R,normalize(vec3(-.5,.62,.60)))),20.);}
vec3 lit(vec3 c,vec3 N,float h){return c*(uP[0]*(1.05+.45*N.y)+uP[1]*(.06+.82*sat(dot(N,normalize(vec3(-.55,.62,.56)))))+uP[3]*.22*sat(.3-N.y));}
vec3 gild(vec3 N,vec3 V,float h){return metal(uP[5],N,V)*1.12;}
// Light from the sun behind things: a thin bright edge.
vec3 rim(vec3 N,vec3 V){return uP[4]*pow(1.-sat(dot(N,V)),3.)*.55;}
float glyph(vec2 p,float id){float r=abs(length(p-vec2(0.,-.15))-.42),horns=abs(length(p-vec2(0.,.66))-.40)+step(p.y,.24)*9.,bar=abs(p.y+.15)+step(.44,abs(p.x))*9.,stem=abs(p.x)+step(.80,abs(p.y))*9.,arm=abs(p.y-.30)+step(.48,abs(p.x))*9.,wave=abs(p.y-.16*sin(p.x*7.)-.18)+step(.70,abs(p.x))*9.,wave2=abs(p.y-.16*sin(p.x*7.)+.28)+step(.70,abs(p.x))*9.;
 float k=id<.17?min(r,horns):id<.34?min(r,bar):id<.5?min(r,min(stem,arm)):id<.67?min(wave,wave2):id<.84?min(stem,min(arm,bar)):min(r,abs(length(p-vec2(0.,-.15)))-.03);return smoothstep(.17,.08,k);}
// An etched scale. The first number counts ticks along it, v runs from 0 to 1 across it. Every tenth part has a sign.
float etch(float a,float v){float w=fwidth(a),d=.5-abs(fract(a)-.5),t=mod(floor(a+.5),10.),len=t<.5?.58:abs(t-5.)<.5?.42:.26,k=smoothstep(.10+w,.03,d)*step(v,len)*min(1.,.25/w);k=max(k,smoothstep(.035,.015,abs(v-.03)));k=max(k,smoothstep(.03,.012,abs(v-.97)));vec2 g=vec2((fract(a*.1)-.5)*10.*.42,(v-.76)*5.2);return max(k,glyph(g,hash(floor(a*.1)*1.7))*min(1.,.5/w));}
// A dial of brass with rings, signs and two hands. p is measured from its middle, r is its size, and the last one is where the board is from there: when it's high up, the long
// hand of every clock turns to it and follows it around.
vec4 dial(vec2 p,float r,float id,vec2 to){float l=length(p)/r,a=atan(p.y,p.x)/TAU;if(l>1.)return vec4(0.);float t=uTime*.02*(id-.5)+id,line=0.;line=max(line,etch((a+t)*60.,(l-.80)/.18)*step(.80,l)*step(l,.98));line=max(line,smoothstep(.014,.006,abs(l-.79)));line=max(line,smoothstep(.014,.006,abs(l-.52)));line=max(line,smoothstep(.012,.005,abs(l-.20)));
 float pt=abs(fract((a-t*2.)*8.)-.5)*2.;line=max(line,smoothstep(.06,.02,abs(l-mix(.52,.24,pt))));float h1=uBar*TAU*.25+id*9.,h2=uBar*TAU*.0625+id*5.;vec2 q=p/r,aim=rot(.16*sin(uTime*4.+id*40.)*exp(-fract(uBar*4.)*3.))*normalize(to+.001),c1=normalize(mix(vec2(cos(h1),sin(h1)),aim,smoothstep(5.,22.,uRide.y)*.998)),c2=vec2(cos(h2),sin(h2));float k1=max(abs(dot(q,vec2(-c1.y,c1.x)))-.022*(1.+1.5*smoothstep(5.,22.,uRide.y))*(1.-dot(q,c1)),.0)+step(dot(q,c1),0.)+step(.74,l),k2=max(abs(dot(q,vec2(-c2.y,c2.x)))-.035*(1.-dot(q,c2)),.0)+step(dot(q,c2),0.)+step(.50,l);
 return vec4(line,1.-min(1.,min(k1,k2)*160.),l,1.);}
`;

// A gear: teeth outside, holes inside, and a raised ring and hub.
function gear(R, teeth, spokes, deep = 1.3) {
  const s = new THREE.Shape(), step = TAU / teeth, at = (a, r) => [Math.cos(a) * r * R, Math.sin(a) * r * R];
  for (let i = 0; i < teeth; i++) for (const [k, r] of [[0, .885], [.14, 1], [.36, 1], [.5, .885]]) s[i || k ? 'lineTo' : 'moveTo'](...at((i + k) * step, r));
  for (let i = 0; i < spokes; i++) { const h = new THREE.Path(), a = i / spokes * TAU, w = TAU / spokes * .39; for (let k = 0; k <= 7; k++) h[k ? 'lineTo' : 'moveTo'](...at(a - w + 2 * w * k / 7, .74)); for (let k = 5; k >= 0; k--) h.lineTo(...at(a - w * .8 + 1.6 * w * k / 5, .32)); h.closePath(); s.holes.push(h); }
  const g = new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -deep / 2); return [[g, 0], [hoop(R * .80, deep * .22, 0, 0, deep * .5, 40, 5), 1], [turned([[R * .24, -deep * .9], [R * .24, deep * .7], [R * .15, deep * .9], [R * .13, deep * 1.5], [0, deep * 1.6]], 14).rotateX(Math.PI / 2), 1]];
}
// A planet on a tall arm, with a moon on a thin wire. Parts: 0 planet, 1 brass, 2 its ring, 3 moon and wire.
const planet = ringed => kit([[ball(1, 0, 0, 0, 26), 0], ...(ringed ? [[sheet((u, v) => { const a = u * TAU, R = 1.35 + .75 * v; return [Math.cos(a) * R, Math.sin(a) * R * .34, Math.sin(a) * R * .94]; }, 48, 1), 2]] : []), [hoop(1.10, .035, 0, 0, 0, 36, 5).rotateY(Math.PI / 2), 1], [turned([[.10, -9], [.10, -1.5], [.22, -1.42], [.12, -1.3], [.16, -1.12], [.05, -1.0]], 8), 1], [turned([[.10, -4.2], [.30, -4.1], [.30, -3.9], [.10, -3.8]], 8), 1], [loft([[0, -1.3, 0], [1.1, -1.25, 0], [1.75, -.7, 0], [1.85, .0, 0]], () => .025, { sides: 4, steps: 8 }), 3], [ball(.24, 1.86, .2, 0, 10), 3]]);
// A ring of the heavens: a flat band with a scale on both sides. `gap` leaves a part of it out.
const band = (R, wide, gap = 0) => sheet((u, v) => { const a = u * (TAU - gap); return [Math.cos(a) * R, Math.sin(a) * R, (v - .5) * wide]; }, 72, 1);
const signet = () => kit([[hoop(1, .17, 0, 0, 0, 30, 8).scale(1, 1, 1.9), 0], [turned([[0, -.1], [.42, -.06], [.62, .10], [.66, .26], [.55, .34], [0, .34]], 16).scale(1, 1, .8).translate(0, .98, 0), 0], [ball(1, 0, 0, 0, 12).scale(.40, .16, .31).translate(0, 1.33, 0), 1], ...both.map(s => [loft([[s * .55, 1.05, 0], [s * .8, .85, 0], [s * .92, .5, 0]], t => .17 * (1 - .5 * t), { sides: 5, steps: 5, cap: true }), 0])]);
// Left over from the harpsichord: two keys and a jack.
const leftovers = () => kit([[taper(7, .8, 1.9, 6.95, 1.8, 0, 0, 0), 0], [box(.16, .9, 1.9, -3.55, -.05, 0), 1], [taper(4.4, .9, 1.1, 4.1, .85, 1.3, .85, 1.5), 2], [box(.3, 4.6, 1.1, -2.6, 3.2, -2.8), 3], [box(.12, 1.7, .5, -2.8, 4.3, -2.8), 0], [taper(.5, .9, .4, .4, .3, -2.6, 5.7, -2.4), 4]]);
// Two wings of ash. The number of each feather is its part.
function wings() {
  const parts = []; for (const s of both) for (let i = 0; i < 13; i++) { const long = 30 + 30 * Math.sin((i + 2) / 15 * Math.PI) ** 1.2, wide = 5.2 - i * .1; parts.push([sheet((u, v) => [s * (SUN * .55 + v * long), (u - .5) * wide * (1 - v ** 3) * (.55 + .9 * Math.min(1, v * 3)), -.1 * i], 2, 9), i + (s > 0 ? 0 : 20)]); } return kit(parts);
}

export function cinderOrrery(song) {
  // The board flies through the rings of the heavens, rolls, and swings around the planets. Gears fall out of the clockwork.
  const fly = moves(song, 'cinderOrrery', [{ bar: 2, beats: 8, up: 13, spin: 1, visit: 0 }, { bar: 6, beats: 5, side: -8, visit: 0 }, { bar: 0, from: 12, visit: 1 }, { bar: 2, beats: 5, side: 9, visit: 1 }, { bar: 4, beats: 5, up: 9, visit: 1 }, { bar: 2, beats: 8, up: 14, spin: -1, visit: 2 }, { bar: 6, shake: 1, visit: 2 }, { bar: 9, beats: 5, up: 9, visit: 2 }, { bar: 2, loop: 1, visit: 1 }], 'wide');
  const stays = visits(song, 'cinderOrrery'), r = rand(1543), w = world({
    palettes: PALETTES, fog: [110, 292], ride: fly, board: 'mix(uP[3],uP[5],.5+.5*sin(d*.05))',
    haze: `return mix(uP[7]*.75,uP[2]*.88,smoothstep(-.30,.0,d.y))+uP[4]*.10*exp(-abs(d.y)*9.);`,
    turn: d => .34 * Math.sin(d * .0058) + .11 * Math.sin(d * .0147), climb: d => .17 * Math.sin(d * .0071 + 1) + .05 * Math.sin(d * .0193), bank: d => .42 * Math.sin(d * .0057 + .4) + .18 * Math.sin(d * .0113),
  });
  w.glsl += AFAR(fly) + LIGHT; w.move = MOVE + FLIES; const HIT = k => `hitLight(0.,vS,1.)*${k}`, half = `(step(.5,uVisit)*0.+1.)`;

  // Far below: the face of the great clock. Dials everywhere, with the glow of the furnace between them.
  strip(w, { left: -138, right: 138, y: FLOOR, across: 10, paint: `
    vec2 g=vec2(x,d)/${DIAL.toFixed(1)},i=floor(g),p=(fract(g)-.5)*${DIAL.toFixed(1)};float id=hash2(i+3.),id2=hash2(floor(g+.5)+11.);vec2 p2=(fract(g+.5)-.5)*${DIAL.toFixed(1)};vec2 me=vec2(uRide.x,uCam+afar())-vec2(x,d);vec4 k=dial(p,${(DIAL * .49).toFixed(1)},id,me+p),k2=dial(p2,${(DIAL * .20).toFixed(1)},id2,me+p2);float n=noise(vec2(x,d)*.35);
    vec3 plate=uP[6]*(.16+.16*n),c=plate;if(k.w>.5){c=uP[6]*(.20+.14*n)*(k.z>.79?1.25:k.z>.52?.75:k.z>.2?1.05:1.5);c=mix(c,uP[5]*(.55+.35*uP[1]),k.x*.8);c=mix(c,uP[5]*1.3,k.y);}else if(k2.w>.5){c=uP[6]*(.34+.2*n);c=mix(c,uP[5]*.9,max(k2.x*.8,k2.y));}
    else{float gl=.5+.5*sin(uTime*.8+id2*30.);c=mix(c,mix(uP[3],uP[4],.3)*(.25+.35*gl+.5*uLife*uMusic.x),smoothstep(.04,.0,abs(noise(vec2(x,d)*.16)-.5))*.8);}
    col=c*(uP[0]*.9+uP[1]*.55)*(.55+.45*smoothstep(260.,20.,s))*1.35;col+=hitLight(0.,s,1.)*exp(-abs(x)*.025)*.10;` });
  // The road: soot-black glass between two bands of bronze. On the second visit nine shadows run over the scale.
  strip(w, { left: -7.9, right: 7.9, y: -.16, across: 4, paint: `
    float e=abs(x);if(e<4.5)col=uP[7]*.2;else{float v=(e-4.75)/3.0,k=etch(d*.36,v)*step(0.,v)*step(v,1.);vec3 N=vec3(0.,1.,0.),c=mix(uP[7]*.9,uP[6],.34)*(.55+.18*noise(vec2(x*26.,d*.25)));col=metal(c,N,V)*.9;col=mix(col,uP[5]*(.62+.42*uLife*uPulse.z)+uP[4]*.10,k*.95);float ed=smoothstep(.16,.06,abs(e-7.72));col=mix(col,metal(uP[5],normalize(vec3(sign(x)*.5,.8,0.)),V),ed);
     float sh=step(.5,uVisit)*step(uVisit,1.5)*smoothstep(7.5,8.6,uStay);col*=1.-.62*sh*smoothstep(.30,.12,abs(fract(d*.045+uTime*.35)-.5))*step(fract(d*.005+uTime*.0389),.99);}col+=hitLight(0.,s,1.)*.16*step(4.5,e);` });
  strip(w, { left: -4.7, right: 4.7, y: 0, clear: true, order: 3, paint: `
    float e=abs(x),ln=fwidth(x),n=noise(vec2(x*3.,d*.7));col=mix(uP[7],vec3(.02),.55)*(.5+.5*n);a=.90;col+=uP[5]*.45*laneLines(x,ln);float arc=abs(fract(length(vec2(x,mod(d,34.)-17.))*.25)-.5);col+=uP[5]*.10*smoothstep(.06,.02,arc)*smoothstep(110.,20.,s)*step(length(vec2(x,mod(d,34.)-17.)),15.);
    float on=step(s,uMeter*150.);col+=mix(uP[3],uP[5],on)*smoothstep(.2+ln,.05,abs(e-4.5))*(1.1+1.7*on);col+=hitLight(x,s,0.);` });

  // Gears. The ones that lie flat mesh with each other under the road, the others stand beside it. All of them tick on the beat.
  const METAL = `vec3 F=dot(N,V)<0.?-N:N;float l=length(vU.xy),wear=noise(vU.xy*.9+vR.x*20.);float kind=fract(vR.w*7.3);vec3 c=(kind<.40?mix(uP[7]*1.5,vec3(.10,.11,.14),.45):kind<.72?uP[6]*.85:mix(uP[3]*.42,uP[6],.4))*(.62+.5*wear);if(is(vPart,1.))c=uP[5]*.9;col=metal(c,F,V)+rim(F,V)*.5;`, flat = [], tall = [];
  for (let i = 0; i < 16; i++) for (const s of both) flat.push({ at: [s * (15.5 + (i % 2) * 6.5), -5.2 - (i % 3) * 3.6, i * 18.75 + 4, 0], size: [1, 1, 1, 0], r: [r(), ((i + (s > 0)) % 2 ? 1 : -1), 1, r()] });
  for (let i = 0; i < 6; i++) for (const s of both) tall.push({ at: [s * (19.5 + r() * 7), 1.5 + r() * 5, i * 50 + 12 + (s > 0 ? 25 : 0), -s * (.25 + r() * .35)], size: [1, 1, 1, 0], r: [r(), i % 2 ? 1 : -1, 0, r()] });
  const TURN = n => `float an=tick(1.)*${(TAU / n / 2).toFixed(4)}*R.y+R.x*6.;q.xy=rot(an)*q.xy;n.xy=rot(an)*n.xy;`;
  prop(w, { shape: kit(gear(10.5, 36, 6)), items: flat, vertex: TURN(36) + `q.yz=rot(1.5708)*q.yz;n.yz=rot(1.5708)*n.yz;`, paint: METAL + `float k=etch(atan(vU.y,vU.x)/TAU*72.,sat((l-7.9)/1.3))*step(7.9,l)*step(l,9.2)*step(vPart,.5)*step(.6,abs(N.y));col=mix(col,uP[5]*(.5+.3*uP[1]),k*.85);col+=${HIT('.14')};` });
  prop(w, { shape: kit([...gear(8.4, 24, 5, 1.5), [tube(.5, .5, 30, 0, -15, -1.6, 8), 1]]), items: tall, vertex: `if(abs(position.x)>.6||position.y>-9.||position.z>-.9){${TURN(24)}}`, paint: METAL + `col+=${HIT('.18')};` });

  // A gear breaks out of the sky, lands on its teeth beside the road, and rolls on.
  const loose = slams(fly, 12.5, .8).map(i => ({ ...i, at: [i.at[0], 5.6, i.at[2], Math.PI / 2] }));
  prop(w, { shape: kit(gear(8.4, 24, 5, 1.5)), loop: 0, items: loose, double: true, vertex: FALL(52, .9) + `float ro=(T<0.?uTime*5.:0.)+max(T,0.)*1.6;s+=max(T,0.)*13.;A.x+=R.y*max(T,0.)*1.2;q.xy=rot(ro)*q.xy;n.xy=rot(ro)*n.xy;`, paint: METAL + `col+=${HIT('.20')};` });
  // Planets on tall arms.
  const WORLDS = `vec3 F=dot(N,V)<0.?-N:N,c;float h=vU.y,an=atan(vU.z,vU.x)+uTime*.12*(vR.y-.3),n1=noise3(vec3(cos(an),h*1.2,sin(an))*2.6+vR.x*40.),n2=noise3(vec3(cos(an)*2.,h*9.+n1*2.,sin(an)*2.)+vR.x*9.);if(vR.z<.25){c=mix(uP[3]*.9,uP[4],n2)*(.6+.5*n1);}else if(vR.z<.5){c=mix(mix(uP[2],uP[0],.3),vec3(.85,.88,.92),smoothstep(.52,.64,n1))*(.8+.3*n2);}
    else if(vR.z<.75){float cr=smoothstep(.045,.0,abs(n1-.5));c=mix(vec3(.10,.09,.12)+uP[0]*.25,uP[3]*1.2,0.);col=lit(c,F,1.)+rim(F,V)+mix(uP[3],uP[4],.5)*cr*(.9+1.4*uLife*(.4+.6*uPulse.x));}else{float la=etch(an/TAU*60.,sat((h+.14)/.28))*step(abs(h),.14);c=mix(uP[6],uP[5],smoothstep(.49,.53,n1));c=mix(c,vec3(.03),la);}
    if(is(vPart,0.)&&(vR.z<.5))col=lit(c,F,1.)*1.1+rim(F,V)*1.3;if(is(vPart,0.)&&vR.z>.75)col=metal(c,F,V)+rim(F,V);if(is(vPart,1.))col=metal(uP[5],F,V);if(is(vPart,2.)){float R2=length(vU);col=lit(mix(uP[4],uP[6],.5+.5*sin(R2*34.)),vec3(0.,1.,0.),1.)*(.7+.3*noise(vec2(R2*30.,1.)));}if(is(vPart,3.))col=abs(vU.x-1.86)<.25?lit(vec3(.80,.78,.76)*(.7+.4*noise3(vU*9.)),F,1.)+rim(F,V):metal(uP[5],F,V);col+=${HIT('.16')};`;
  const globes = [[], []]; for (let i = 0; i < 18; i++) { const s = i % 2 ? 1 : -1, k = 2.1 + r() * 3.1; globes[i % 3 ? 0 : 1].push({ at: [s * (14 + k * 1.5 + r() * 22), 2.5 + r() * 11, i * 16.6 + r() * 6, 0], size: [k, k, k, 0], r: [r(), r(), (i * .29) % 1, r()] }); }
  const ORBIT = `A.xy=aside(A.xy,s,9.+B.x*1.3);if(is(part,3.)){float an=uBar*TAU*.5+R.x*9.;q.xz=rot(an)*q.xz;n.xz=rot(an)*n.xz;}A.y+=.7*sin(uTime*.6+R.x*20.);if(is(part,2.)){q.xy=rot(.35)*q.xy;}`;
  for (const k of [0, 1]) prop(w, { shape: planet(!!k), items: globes[k], double: true, vertex: ORBIT, paint: WORLDS });

  // Rings of the heavens around the road, every two bars. They turn one segment with every bar.
  const hoops = along(fly, beatPlaces(song, 'cinderOrrery', 8).flatMap((d, i) => [0, 1].map(k => ({ at: [0, 3.2, d, 0], size: [1, 1, 1, 0], r: [r(), i, k, i % 2 ? 1 : -1] }))));
  const RINGS = `vec3 F=dot(N,V)<0.?-N:N;float R0=length(vU.xy),a2=atan(vU.y,vU.x)/TAU,v=vU.z/2.4+.5;vec3 c=mix(mix(uP[7]*1.2,uP[6],.5),uP[5],.25*vR.z)*(.7+.3*noise(vec2(a2*90.,v*3.)));col=metal(c,F,V);if(is(vPart,0.)){float k=etch(a2*110.,v);col=mix(col,uP[5]*.9+uP[4]*(.15+.9*uLife*uPulse.z),k*.9);}if(is(vPart,1.))col=gild(F,V,1.);col+=rim(F,V)*.7+${HIT('.16')};`;
  prop(w, { shape: kit([[band(12.6, 2.4, 1.15), 0], ...[0, TAU - 1.15].map(a => [taper(1.1, 1.6, 2.4, .3, 1.2).rotateZ(a + (a ? -.0 : Math.PI)).translate(Math.cos(a) * 12.6, Math.sin(a) * 12.6, 0), 1]), ...Array.from({ length: 9 }, (_, i) => { const a = i / 9 * (TAU - 1.3) + .1; return [pearl(.42, Math.cos(a) * 13.0, Math.sin(a) * 13.0, 0), 1]; })]), loop: 0, double: true, items: hoops.filter(h => h.r[2] === 0), vertex: `float an=tick(.25)*${(TAU / 9).toFixed(4)}*R.w+R.x*6.+uTime*uLife*uLife*.5*R.w;q.xy=rot(an)*q.xy;n.xy=rot(an)*n.xy;q.xy*=1.+.03*uPulse.x*uLife;`, paint: RINGS });
  prop(w, { shape: kit([[band(14.6, 1.5), 2], [hoop(14.6, .2, 0, 0, .75, 60, 4), 1], [hoop(14.6, .2, 0, 0, -.75, 60, 4), 1], [pearl(1.1, 14.6, 0, 0), 1], [pearl(1.1, -14.6, 0, 0), 1]]), loop: 0, double: true, items: hoops.filter(h => h.r[2] === 1), vertex: `float an=uTime*(.35+.9*uLife)*R.w+R.x*6.,t2=.42+.25*sin(R.x*40.);q.yz=rot(t2)*q.yz;n.yz=rot(t2)*n.yz;q.xz=rot(.30*sin(an))*q.xz;q.xy=rot(an)*q.xy;n.xy=rot(an)*n.xy;`, paint: RINGS + `if(is(vPart,1.))col=gild(F,V,1.);` });

  // Lost things: signet rings of the court, and keys and jacks of the harpsichord.
  const TUMBLE = `float sp=uTime*(.25+R.y*.7)+R.x*30.;q.xy=rot(sp)*q.xy;n.xy=rot(sp)*n.xy;q.yz=rot(sp*.8+R.z*6.)*q.yz;n.yz=rot(sp*.8+R.z*6.)*n.yz;A.xy+=vec2(sin(uTime*.5+R.w*20.),cos(uTime*.4+R.x*20.))*.9;A.xy=aside(A.xy,s,10.);`, away = (lo, hi) => { let x, y; do { x = (r() - .5) * 2 * hi; y = -9 + r() * 30; } while (Math.hypot(x, y - 4) < lo || Math.hypot(x, y - 4) > hi); return [x, y]; };
  const lost = [], rings = []; for (let i = 0; i < 40; i++) lost.push({ at: [...away(13, 34), i * 7.5 + r() * 5, 0], size: [.75 + r() * .5, 0, 0, 0], r: [r(), r(), r(), r()] }); for (const q of lost) q.size = [q.size[0], q.size[0], q.size[0], 0];
  for (let i = 0; i < 14; i++) { const k = 1.5 + r() * 2.1; rings.push({ at: [...away(13, 30), i * 21.4 + r() * 8, 0], size: [k, k, k, 0], r: [r(), r(), r(), r()] }); }
  prop(w, { shape: leftovers(), items: lost, vertex: TUMBLE, paint: `float n=noise(vU.xz*vec2(1.,8.));vec3 c=is(vPart,0.)?vec3(.86,.76,.58)*(.75+.3*n):is(vPart,1.)?uP[5]:is(vPart,2.)?vec3(.06,.04,.04):is(vPart,4.)?vec3(.6,.05,.08):vec3(.42,.25,.14)*(.7+.5*n);col=lit(c,N,1.)*1.1+rim(N,V)*.9+${HIT('.20')};float burn=smoothstep(.55,.75,noise3(vU*.7+vR.x*20.));col=mix(col,vec3(.02)+uP[3]*.3*uLife,burn*.8);` });
  prop(w, { shape: signet(), items: rings, double: true, vertex: TUMBLE, paint: `vec3 F=dot(N,V)<0.?-N:N;col=gild(F,V,1.)*(.85+.25*noise3(vU*6.))+rim(F,V)*.6;if(is(vPart,1.)){vec3 g=vR.z<.5?uP[3]:mix(uP[2],uP[7],.3)*1.5;col=g*(.35+1.1*pow(1.-sat(dot(F,V)),1.5))+uP[1]*pow(sat(dot(reflect(-V,F),normalize(vec3(-.4,.7,.5)))),16.)+g*.8*uPulse.y*uLife;}col+=${HIT('.16')};` });

  // ---------------------------------------------------------------- what the rides meet

  const K = SPEED / 28, big = Math.sqrt(K), births = spots(fly, ['loop'], .29), nowhere = [{ at: [0, -99, -9999, 0], size: [1, 1, 1, 0], r: [-9999, 0, 0, 0] }], some = list => list.length ? list : nowhere;
  // A ball of star dust hangs in the loop. The board shoots through it, and it bursts. Seen from the top of the loop, the dust has found its way: most of it goes around in
  // two rings, the inner one faster than the outer one, and the rest has become a little planet. `settle` puts a grain p of the ball to its place, T seconds later.
  w.move += `const vec3 POLE=vec3(.295,.915,.275);const vec3 EQ1=vec3(.952,-.306,0.);const vec3 EQ2=vec3(.084,.262,-.961);
  vec3 globe(vec3 p){return EQ1*p.x+POLE*p.y+EQ2*p.z;}
  // The middle of the ball: beside the way of the board until the player is there, and then it stays where it is. Gives the directions of the road, and the way through.
  void cradle(vec4 A,float T,float side,out vec3 c,out vec3 r,out vec3 u,out vec3 f,out vec3 line){vec3 ar,au;if(T<0.){roadFrame(0.,c,r,u);airFrame(-T*uSpeed,c,ar,au);line=c+au*3.5;c=line+ar*side;f=cross(au,ar);}else{roadFrame(A.z-uCam,c,r,u);c+=r*A.x+u*A.y;f=line=vec3(0.);}}`;
  const DUST = `vec3 band(float y,float n){float k=y*5.5+n;vec3 c=mix(uP[1]*.80,uP[5]*.85,smoothstep(-.3,.5,sin(k)));c=mix(c,uP[6]*.95,smoothstep(.2,.8,sin(k*1.7+2.)));return mix(c,uP[3]*.62,smoothstep(.55,.95,sin(k*.9+4.)));}
vec3 dusty(float y,float n){float k=y*6.5+n;vec3 c=mix(uP[1]*.74,vec3(.26,.34,.66),smoothstep(-.2,.5,sin(k)));c=mix(c,vec3(.62,.34,.44),smoothstep(.3,.8,sin(k*1.7+2.)));return mix(c,vec3(.20,.14,.40),smoothstep(.5,.95,sin(k*.9+4.)));}\n`; w.glsl += DUST;
  const R0 = 15 * big, aside_ = b => -b.m.hand * 12 * big, grains = births.flatMap(b => Array.from({ length: 1700 }, () => ({ at: over(b, 3.5, aside_(b)), size: [(.10 + .24 * r() ** 2) * big, r(), aside_(b), 0], r: [b.t, r(), r(), r()] })));
  prop(w, { shape: bead(1), loop: 0, uniforms: ONBOARD, items: some(grains), vertex: `{
    float T=uCam/uSpeed-R.x,S=-T*uSpeed,y=R.y*2.-1.,a=R.z*TAU+uTime*(.25+.3*hash(floor(y*5.)+3.)),w1=sqrt(1.-y*y),m=smoothstep(.15,2.0,T),rho=(R.w<.45?12.6+12.9*R.w:21.+15.8*(R.w-.45))*${big.toFixed(3)},a2=R.z*TAU+T*2.1*pow(12.6*${big.toFixed(3)}/rho,1.5);vec3 c,r,u,f,line;cradle(A,T,B.z,c,r,u,f,line);vec3 b=cross(r,u),p=globe(vec3(w1*cos(a),y,w1*sin(a)))*${R0.toFixed(2)}*(.78+.24*sqrt(B.y));
    if(T>5.5||S>240.)s=-99.;else{vec3 P=r*p.x+u*p.y+b*p.z;if(T<0.){vec3 o=c+P-line;o-=f*dot(o,f);float l=length(o);P+=o/max(l,.01)*max(0.,10.-l)*smoothstep(-.9,-.2,T);}else{vec3 g=globe(vec3(cos(a2),.012*sin(R.z*90.),sin(a2)))*rho;P*=1.+.8*(1.-exp(-2.2*T));P=mix(P,r*g.x+u*g.y+b*g.z,m);}
    float sp=uTime*(1.+2.*R.w)+R.z*40.;q=position*B.x*smoothstep(5.5,4.,T);n=normal;tumble(q,n,sp,sp*.7);vec3 W=c+P;float near_=smoothstep(3.,16.,length(W-uEye));W+=(r*q.x+u*q.y+b*q.z)*near_;vec3 M=r*n.x+u*n.y+b*n.z;S=abs(S);` + ALOFT + `}}`, paint: `vec3 c=dusty(vR.y*2.-1.,0.)*(.7+.6*vR.w);col=lit(c,N,2.)*1.25+rim(N,V)*.6+uP[1]*pow(sat(dot(reflect(-V,N),normalize(vec3(-.5,.62,.60)))),10.)*.5;` });
  prop(w, { shape: ball(1, 0, 0, 0, 40), loop: 0, double: true, clear: true, order: 3, uniforms: ONBOARD, items: some(births.map(b => ({ at: over(b, 3.5, aside_(b)), size: [R0 * .95, 0, aside_(b), 0], r: [b.t, r(), 0, 0] }))), vertex: `{
    float T=uCam/uSpeed-R.x,S=-T*uSpeed;vec3 c,r,u,f,line;cradle(A,T,B.z,c,r,u,f,line);vec3 b=cross(r,u),g=globe(position),P=(r*g.x+u*g.y+b*g.z)*B.x,o=c+P-line;if(T>-.02||S>240.)s=-99.;else{vec3 M=normalize(P);q=vec3(length(o-f*dot(o,f))/B.x,0.,0.);vec3 W=c+P;` + ALOFT + `}}`, paint: `
    float T=uCam/uSpeed-vR.x,an=atan(vU.z,vU.x)+uTime*(.25+.3*hash(floor(vU.y*5.)+3.)),n=noise3(vec3(cos(an)*2.2,vU.y*6.,sin(an)*2.2)+uTime*.05)*.9+noise3(vec3(cos(an)*6.,vU.y*15.,sin(an)*6.))*.4,tear=noise3(vU*5.+uTime*.2)*.6+noise3(vU*13.)*.4;float go=smoothstep(-1.15,-.05,T),gap=vQ.x-go*2.3*(.55+.8*tear);if(gap<0.)discard;
    vec3 F=dot(N,V)<0.?-N:N;float e=1.-abs(dot(N,V));col=lit(dusty(vU.y,n*1.3),F,2.)*1.10+mix(uP[4],uP[1],.3)*.35*e*e*e;a=.82*smoothstep(0.,.10+.25*go,gap)*(1.-.75*go)*smoothstep(4.,20.,length(vW-uEye));` });
  prop(w, { shape: kit([[ball(1, 0, 0, 0, 30), 0], [sheet((u, v) => { const a = u * TAU, R = 1.66 + 2.44 * v; return [Math.cos(a) * R, 0, Math.sin(a) * R]; }, 80, 1), 2]]), loop: 0, fixed: true, double: true, clear: true, order: 2, items: some(births.map(b => ({ at: over(b, 3.5, aside_(b)), size: [7.1 * big, 0, 0, 0], r: [b.t, r(), 0, 0] }))), vertex: `
    float T=uCam/uSpeed-R.x,k=max(0.,T-.45),g=(1.-exp(-2.6*k)*cos(k*5.))*step(0.,k);if(T<.45||T>6.)s=-99.;vec3 p=position;if(part<.5)p.xz=rot(uTime*.9)*p.xz;q=globe(p)*B.x*(part<.5?g:1.);n=part<.5?globe(p):POLE;`, paint: `
    float T=uCam/uSpeed-vR.x;vec3 F=dot(N,V)<0.?-N:N;if(is(vPart,0.)){float n1=noise3(vU*4.)*.8+noise3(vU*10.)*.4;col=lit(dusty(vU.y*.8,n1),F,2.)*1.3+rim(F,V)*1.5;a=1.;}else{float R1=length(vU.xz),k=(R1-1.66)/2.44,gap=smoothstep(.04,.0,abs(k-.44)-.045),st=noise(vec2(R1*26.,1.))*.6+noise(vec2(R1*70.,4.))*.4,an=atan(vU.z,vU.x)-T*1.2*pow(1.66/R1,1.5);
     col=lit(mix(uP[1]*.72,vec3(.30,.32,.62),st),vec3(0.,1.,0.),1.)*(.8+.4*noise(vec2(an*9.,R1*6.)));a=(1.-gap)*(.30+.50*st)*smoothstep(0.,.06,k)*smoothstep(1.,.90,k)*smoothstep(.9,2.1,T)*smoothstep(6.,4.5,T);}` });

  // Four planets stand in the slalom like poles, and the board swings around them with a hand's breadth between. What it brushes begins to spin, the way a globe does.
  const giants = fly.list.filter(m => m.ride === 'slalom').flatMap(m => [.24, .38, .59, .74].map((u, i) => { const d = m.from + (m.to - m.from) * u, [x, y, far] = fly.meet(d), side = m.hand * (i % 2 ? -1 : 1), R = [8, 10.5, 9.5, 7.5][i] * K ** .8; return { at: [x + side * (5 + 2.4 * K + R), y + 2, far, 0], size: [R, R, R, 0], r: [d / SPEED, side, i, r()] }; }));
  prop(w, { shape: kit([[ball(1, 0, 0, 0, 52), 0], [hoop(1.10, .030, 0, 0, 0, 64, 6), 1], [hoop(1.10, .016, 0, 0, .05, 64, 5), 1], ...both.flatMap(s => [[turned([[.0, 0], [.10, 0], [.07, .06], [.035, .10], [.035, .16], [.07, .20], [0, .26]], 12).rotateX(s > 0 ? 0 : Math.PI).translate(0, s * .995, 0), 1]])]), loop: 0, fixed: true, items: some(giants), vertex: `
    float T=uCam/uSpeed-R.x,k=max(0.,T+.35),spin=R.w*6.+uTime*.14+R.y*uSpeed/B.x*((1.-exp(-.55*k))/.55-(1.-exp(-5.*k))/5.),ring=.5*R.y+.35*exp(-k*.8)*sin(k*9.)*step(.001,k);if(part<.5){q.xz=rot(spin)*q.xz;n.xz=rot(spin)*n.xz;}else{q.xz=rot(ring)*q.xz;n.xz=rot(ring)*n.xz;}mat2 tl=rot(.34*R.y);q.xy=tl*q.xy;n.xy=tl*n.xy;`, paint: `
    vec3 F=N,P=normalize(vU),c;float T=uCam/uSpeed-vR.x,near_=exp(-abs(T)*1.6);if(is(vPart,1.)){col=metal(uP[5],F,V)*.9;}else if(vR.z<.5){float n1=noise3(P*vec3(3.,9.,3.))*.9+noise3(P*vec3(7.,26.,7.))*.35,sw=length((vec2(atan(P.z,P.x),P.y*1.5)-vec2(.8,-.42))*vec2(1.,1.6));c=mix(band(P.y*.9,n1*1.2),uP[6]*1.15,.38)*.88;c=mix(c,uP[3]*.50,smoothstep(.34,.24,sw)*(.6+.4*sin(sw*50.+uTime)));col=lit(c,F,2.)*.92+rim(F,V)*1.2;}
    else if(vR.z<1.5){float cr=abs(noise3(P*4.2+3.)-.5),c2=abs(noise3(P*10.)-.5),n2=noise3(P*17.);c=mix(vec3(.07,.06,.085)+uP[0]*.14,uP[6]*.5,n2*.6)*(.6+.8*noise3(P*7.));col=lit(c,F,1.)*1.2+rim(F,V);col+=mix(uP[3],uP[4],smoothstep(.03,.0,cr))*(smoothstep(.055,.0,cr)*.95+smoothstep(.030,.0,c2)*.30)*(.55+.75*near_+.25*uPulse.x*uLife);}
    else if(vR.z<2.5){vec2 g=vec2(atan(P.z,P.x)/TAU*24.,asin(clamp(P.y,-1.,1.))/TAU*24.),w2=fwidth(g);float line=max(smoothstep(.04+w2.x,.0,abs(fract(g.x+.5)-.5))*step(w2.x,.3),smoothstep(.04+w2.y,.0,abs(fract(g.y+.5)-.5))),land=smoothstep(.50,.53,noise3(P*2.6+5.)*.7+noise3(P*7.)*.3),coast=smoothstep(.03,.0,abs(noise3(P*2.6+5.)*.7+noise3(P*7.)*.3-.515));c=mix(mix(uP[7]*.75,vec3(.02,.10,.16),.55),uP[5]*.80,land);c=mix(c,uP[1]*.8,coast*.6);col=metal(c,F,V)*mix(.9,1.05,land);col=mix(col,uP[5]*.9,line*.45*(1.-land));col+=rim(F,V);}
    else{float n1=noise3(P*3.)*.6+noise3(P*9.)*.4,cr=0.;for(int i=0;i<5;i++){vec3 o=normalize(vec3(hash(float(i)*3.1+1.)-.5,hash(float(i)*5.7+2.)-.5,hash(float(i)*7.3+3.)-.5));float l=length(P-o),R1=.20+.22*hash(float(i)*9.);cr+=smoothstep(.05,.0,abs(l-R1))*.5-smoothstep(R1,R1*.6,l)*.28;}c=mix(vec3(.33,.31,.38),uP[1]*.52,n1)*(.72+.5*n1+.35*cr);col=lit(max(c,0.),F,1.)*.95+rim(F,V)*1.3;}
    col*=mix(.55,1.,smoothstep(2.,26.,vS));col+=hitLight(0.,vS,1.)*.03;` });

  // High in the big turn the board goes through three armillaries. Their rings tumble, and one after the other clicks into place on the last three beats before the player
  // is there. When he is through, they tumble on.
  const gyros = fly.list.filter(m => m.ride === 'twister').flatMap(m => { const L = m.to - m.from, bars = song.bars.map(t => t * SPEED).filter(d => d > m.from + .26 * L && d < m.from + .74 * L); return bars.flatMap((d, n) => [0, 1, 2].map(i => ({ at: [0, 3.6, d, 0], size: [[13.2, 16.6, 20.4][i], [2.0, 2.4, 2.8][i], 1, 0], r: [d / SPEED, i, n + i * .37, song.beats.filter(t => t < d / SPEED - .1).slice(-3)[i] ?? d / SPEED - 1] }))); });
  prop(w, { shape: kit([[sheet((u, v) => { const a = u * TAU; return [Math.cos(a), Math.sin(a), v - .5]; }, 90, 1), 0], ...both.map(s => [hoop(1, .018, 0, 0, s * .5, 90, 5), 1]), ...Array.from({ length: 12 }, (_, i) => [pearl(.040, Math.cos(i * TAU / 12) * 1.03, Math.sin(i * TAU / 12) * 1.03, 0), 1]), ...both.map(s => [pearl(.085, s * 1.05, 0, 0), 2])]), loop: 0, double: true, uniforms: ONBOARD, items: some(gyros), vertex: `{
    float S=A.z-uCam,now=uCam/uSpeed,T=now-R.x,L=now-R.w,free=1.-smoothstep(-.30,0.,L)+smoothstep(.10,1.3,T),ax=R.z*2.4,tilt=free*.98*sin(uTime*(1.25+.3*R.y)+R.z*9.)+(L>0.?.20*exp(-L*7.)*sin(L*34.):0.),turn=uTime*.25*(R.y-.9)+R.z*5.;q=vec3(position.xy*B.x,position.z*B.y);if(part>.5)q=vec3(position.xy*B.x,position.z*B.y);n=vec3(normal.xy,normal.z);
    q.xy=rot(turn)*q.xy;n.xy=rot(turn)*n.xy;q.xy=rot(ax)*q.xy;n.xy=rot(ax)*n.xy;q.yz=rot(tilt)*q.yz;n.yz=rot(tilt)*n.yz;q.xy=rot(-ax)*q.xy;n.xy=rot(-ax)*n.xy;vec3 c,r,u;airFrame(S,c,r,u);vec3 b=cross(r,u),W=c+r*q.x+u*(A.y+q.y)+b*q.z,M=r*n.x+u*n.y+b*n.z;R.z=L;` + ALOFT + '}', paint: `
    vec3 F=dot(N,V)<0.?-N:N;float a2=atan(vU.y,vU.x)/TAU,v=vU.z+.5,lock=vR.z>0.?exp(-vR.z*2.2):0.;vec3 c=mix(mix(uP[7]*1.2,uP[6],.5),uP[5],.3)*(.7+.3*noise(vec2(a2*90.,v*3.)));col=metal(c,F,V);if(is(vPart,0.)){float k=etch(a2*(vR.y<.5?100.:vR.y<1.5?120.:150.),v);col=mix(col,uP[5]*.85+uP[4]*(.10+.8*lock),k*.9);}if(is(vPart,1.))col=gild(F,V,1.);if(is(vPart,2.))col=uP[3]*(.55+.8*lock)+uP[1]*pow(sat(dot(reflect(-V,F),normalize(vec3(-.4,.7,.5)))),16.)*.6;col+=rim(F,V)*.7;col*=mix(.40,1.,smoothstep(2.,34.,vS));` });

  // The sun. It waits at the far end and the player flies into it on the drop. On the last visit it stays out of reach.
  const ends = [0, 1, 2].map(i => { const v = stays[i] || stays[stays.length - 1]; return v.to + (v.last ? 150 : 14); }), at = `s=(uVisit<.5?R.x:uVisit<1.5?R.y:R.z)-uCam;s=s<-40.?-99.:min(s,${FAR}.);`, here = (size, more = 0) => ({ at: [0, 15, 0, 0], size: [...size, 0], r: [...ends, more] });
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), loop: 0, glow: true, order: 1, fog: [700, 900], items: [here([150, 130, 1])], vertex: at + 's+=14.;', paint: `
    vec2 p=vU.xy*vec2(150.,130.);float l=length(p),an=atan(p.y,p.x),ray=.55+.45*noise(vec2(an*7.+uTime*.05,uTime*.25)),f=max(0.,l-${SUN}.);float flare=step(.5,uVisit)*step(uVisit,1.5)*exp(-abs(uStay-2.3)*.9);col=mix(uP[3],uP[4],.5)*(exp(-f*.060)*.26*ray+exp(-f*.24)*.50)*(.75+.30*uLife+.20*uPulse.x*uLife+1.0*uTension);col+=mix(uP[3],uP[7]*2.,.5)*flare*exp(-f*.05)*ray*1.2;col*=smoothstep(1.,.55,max(abs(vU.x),abs(vU.y))*2.);` });
  prop(w, { shape: new THREE.CircleGeometry(1, 64), loop: 0, fog: [700, 900], items: [here([SUN, SUN, 1])], vertex: at + 'q*=1.+.03*uPulse.x*uLife;', paint: `
    vec2 p=vU.xy;float l=length(p),z=sqrt(1.-l*l);vec3 q=vec3(p,z);q.xz=rot(uTime*.05)*q.xz;float n=noise3(q*3.2+vec3(0.,0.,uTime*.10))*.55+noise3(q*8.+vec3(0.,uTime*.25,0.))*.30+noise3(q*21.)*.15,cr=smoothstep(.07,.0,abs(noise3(q*2.4+5.)-.5)),spot=smoothstep(.62,.74,noise3(q*1.7+9.));
    col=mix(uP[3]*.34,mix(uP[4],uP[3],.25),smoothstep(.34,.74,n))*(.72+.30*(1.-z));col=mix(col,uP[3]*.14,spot*.9);col+=uP[4]*cr*.35;col*=.82+.25*uLife+.8*uTension;col+=uP[4]*smoothstep(.88,1.,l)*.45;` });
  // Wings of ash unfold when the crowd goes wild, and for good on the last visit.
  prop(w, { shape: wings(), loop: 0, double: true, clear: true, order: 2, fog: [700, 900], items: [here([1, 1, 1])], vertex: at + `s+=6.;float i=mod(part,20.),sd=part>19.5?-1.:1.,open=max(smoothstep(.62,.95,uLife),step(1.5,uVisit)*smoothstep(1.,4.5,uStay)),an=mix(-1.35-i*.012,1.15-i*.135,open)+.05*sin(uBar*TAU*.5-i*.25)*open;q.x*=mix(.35,1.,open);vec2 o=vec2(sd*${(SUN * .5).toFixed(1)},2.),m=q.xy-o*vec2(1.,0.);m=rot(-sd*an)*m;q.xy=o+m;`, paint: `
    float v=sat((abs(vU.x)-${(SUN * .55).toFixed(1)})/55.),i=mod(vPart,20.),e=abs(vU.y)/2.6,vein=smoothstep(.10,.0,abs(vU.y)),barb=.55+.45*sin(abs(vU.x)*2.3-abs(vU.y)*3.),open=max(smoothstep(.62,.95,uLife),step(1.5,uVisit)*smoothstep(1.,4.5,uStay));float fl=noise(vec2(abs(vU.x)*.22-uTime*1.2,vU.y+i));col=mix(uP[7]*.34,uP[3]*.16,barb)*(1.-.4*v)+mix(uP[4],uP[3],smoothstep(.0,.9,v))*(1.15*vein+.55*smoothstep(.72,1.,e)+.30*smoothstep(.55,.8,fl))*(1.-.7*v)*(.75+.45*uPulse.z);a=open*(.94-.5*smoothstep(.75,1.,v));` });
  // An armillary around it, and far ruins of broken arches. It opens like a cage.
  prop(w, { shape: kit([[band(33, 3.4, .9), 0], [band(38, 2.6, 1.6).rotateX(1.0), 0], [band(43, 3.8, 2.3).rotateX(-.9).rotateZ(1.2), 0], [hoop(33, .4, 0, 0, 1.9, 72, 4), 1], [pearl(1.6, 33, 0, 0), 1], [pearl(1.6, -33, 0, 0), 1]]), loop: 0, double: true, fog: [600, 860], items: [here([1, 1, 1])], vertex: at + `float R0=length(position),k=R0<36.?0.:R0<41.?1.:2.,an=uTime*(.07+.05*k+.28*uLife)*(k==1.?-1.:1.)+k*2.;q.xz=rot(an*.7+k)*q.xz;n.xz=rot(an*.7+k)*n.xz;q.xy=rot(an)*q.xy;n.xy=rot(an)*n.xy;q*=1.+.18*smoothstep(.62,.95,uLife);`, paint: `vec3 F=dot(N,V)<0.?-N:N;col=metal(mix(uP[7]*1.3,uP[6],.6),F,V)*.9;if(is(vPart,0.)){float k=etch(atan(vU.y+vU.z,vU.x)/TAU*90.,fract(vU.z*.27+.5));col=mix(col,uP[5]*.9,k*.7);}col+=uP[4]*pow(1.-abs(dot(F,V)),2.)*.7;col=mix(col,haze(normalize(uSky*-V)),.20);` });
  // The crown of the king, nine blades around the sun. They turn one place every bar. On the last visit the harpsichord takes the crown
  // apart: one blade after the other comes loose and drifts past the player.
  prop(w, { shape: kit(crownPoint()), loop: 0, double: true, fog: [700, 900], items: Array.from({ length: 9 }, (_, i) => here([1.25, 1.25, 1.25], i)), vertex: at + `
    float i=R.w,an=(i+tick(.25))*${(TAU / 9).toFixed(4)},T=uStay-2.5-i*3.05,go=step(1.5,uVisit)*step(0.,T)*max(T,0.);q.y+=${(SUN + 3.2).toFixed(1)};q.xy=rot(an)*q.xy;n.xy=rot(an)*n.xy;q.xy*=1.+.05*uPulse.y*uLife+.25*uTension;
    if(go>0.){vec2 dir=vec2(sin(an),cos(an)),c0=dir*${(SUN + 9).toFixed(1)};vec3 m=q-vec3(c0,0.);float sp=go*(.5+.1*i);m.yz=rot(sp)*m.yz;n.yz=rot(sp)*n.yz;m.xy=rot(sp*.6)*m.xy;n.xy=rot(sp*.6)*n.xy;float k=1.-exp(-go*.5),side=dir.x<0.?-1.:1.;vec2 to=vec2(side*(17.+mod(i*3.,7.)),-7.+mod(i*5.,9.));q=m*mix(1.,.72,k)+vec3(mix(c0,to,k),0.);s-=go*go*5.5;if(s<-24.)s=-99.;}`, paint: `
    vec3 F=dot(N,V)<0.?-N:N;col=gild(F,V,2.)*1.1+rim(F,V)*.8+uP[4]*.14;if(is(vPart,1.))col=uP[3]*(.8+1.1*uPulse.y*uLife+.8*pow(1.-abs(dot(F,V)),2.));if(is(vPart,2.))col=uP[1]*(.5+.4*pow(sat(dot(F,V)),3.));` });
  // First visit: a little moon is pulled out from behind the sun.
  prop(w, { shape: ball(1, 0, 0, 0, 24), loop: 0, fog: [700, 900], items: [here([5.2, 5.2, 5.2])], vertex: at + `float T=uStay-9.9,k=smoothstep(0.,5.,T);s=uVisit>.5||T<0.?-99.:s-20.*k;A.x-=k*52.;A.y+=sin(k*3.14159)*16.+k*13.;q.xz=rot(uTime*.3)*q.xz;`, paint: `float n=noise3(vU*3.)*.6+noise3(vU*8.)*.4,cr=smoothstep(.10,.0,abs(noise3(vU*2.2+3.)-.45));col=lit(vec3(.78,.76,.74)*(.5+.7*n)*(1.-.35*cr),N,1.)*1.25+rim(N,V)*1.6;` });

  // The bird leads the way. Near the end of the song it flies ahead and settles on the crown.
  leader(w, r, { shows: 'uStay+4.', path: `float la=step(1.5,uVisit)*smoothstep(13.2,16.5,uStay-back);s=mix(s,min((uVisit<.5?${ends[0].toFixed(1)}:uVisit<1.5?${ends[1].toFixed(1)}:${ends[2].toFixed(1)})-uCam,${FAR}.)-30.,la);A.x=mix(A.x,0.,la);A.y=mix(A.y,${(15 + SUN + 16).toFixed(1)},la);q*=1.+1.6*la;` });
  // Quills for comets, and ash.
  const quills = []; for (let i = 0; i < 5; i++) quills.push({ at: [both[i % 2] * (26 + r() * 34), 14 + r() * 16, i * 60 + 30, 0], size: [1, 1, 1, 0], r: [r(), 60 + r() * 50, r(), r()] });
  prop(w, { shape: kit([[sheet((u, v) => [(u - .5) * 2.2 * (1 - v) ** .6, (u - .5) * .5, v * 34], 2, 10), 0], [sheet((u, v) => [(u - .5) * 1.5 * Math.sin(Math.PI * Math.min(1, v * .9 + .1)), .25 * v, v * 5.5 - 1], 2, 8), 1]]), items: quills, double: true, glow: true, order: 4, vertex: `s=mod(A.z-uCam-uTime*R.y,uLoop)-26.;q.xy=rot(R.x*6.)*q.xy;A.y-=s*.03;yaw=3.14159+(A.x>0.?.25:-.25);`, paint: `col=is(vPart,1.)?mix(uP[1],uP[4],.3)*(.6+.4*sin(vU.z*9.+abs(vU.x)*12.)):mix(uP[4],uP[3],vU.z/34.)*pow(1.-vU.z/34.,2.)*.55;` });
  const ash = []; for (let i = 0; i < 420; i++) ash.push({ at: [(r() - .5) * 70, -12 + r() * 36, r() * 200, 0], size: [.06 + r() * .12, 0, 0, 0], r: [r(), r(), r(), r()] });
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), items: ash, loop: 200, glow: true, order: 7, fog: [90, 190], vertex: `q=vec3(position.xy*B.x*2.,0.);A.x+=sin(uTime*.5+R.x*40.)*1.8+(abs(A.x)<6.&&A.y<11.&&A.y>-1.?sign(A.x+.01)*7.:0.);A.y+=sin(uTime*.35+R.y*40.)*1.5;`, paint: `col=mix(uP[4],uP[3],vR.z)*smoothstep(1.,.0,length(vU.xy)*2.)*(.55+1.1*uLife)*(.6+.4*sin(uTime*5.+vR.w*60.));` });

  // The heavens, as on an old map: stars, and the lines between them in gold. By day, clouds the color of amethyst.
  sky(w, `float h=d.y/max(.05,length(d.xz)),an=atan(d.x,-d.z),day=smoothstep(.10,.42,dot(uP[2],vec3(.3,.6,.1)));col=mix(uP[2]*.92,uP[7]*1.05,smoothstep(.0,.30,h));if(h<0.)col=mix(uP[2]*.90,uP[7]*.7,smoothstep(.0,-.4,h));col+=uP[4]*.16*exp(-abs(h)*11.)*(1.+.5*cos(an));
    vec2 p=vec2(an*3.,h*6.5);float n=noise(p+vec2(uTime*.015,0.))*.5+noise(p*2.1+4.)*.3+noise(p*4.7+1.)*.2,cl=smoothstep(.45,.70,n);col=mix(col,mix(uP[7]*1.25,uP[2],.25+.4*smoothstep(.62,.45,n)),cl*(.30+.55*day)*smoothstep(-.35,.05,h));col+=uP[4]*.10*smoothstep(.09,.0,abs(n-.46))*(.3+.7*day);
    if(h>.0){vec2 g=vec2(an*11.,h*17.),i=floor(g);float lines=0.,stars=0.;for(int y=0;y<=1;y++)for(int x=0;x<=1;x++){vec2 c=i+vec2(x,y),o=c+.18+.64*vec2(hash2(c),hash2(c+31.));vec2 df=g-o;stars+=exp(-dot(df,df)*(260.+500.*hash2(c+5.)))*(1.2+sin(uTime*2.+hash2(c)*40.)*.4);for(int k=0;k<2;k++){vec2 e=c+(k==0?vec2(-1.,0.):vec2(0.,-1.));if(hash2(c*1.7+float(k)*9.)<.46){vec2 b=e+.18+.64*vec2(hash2(e),hash2(e+31.)),ba=b-o;float t=sat(dot(df,ba)/dot(ba,ba));lines+=smoothstep(.022,.006,length(df-ba*t))*.55;}}}
     col+=(uP[5]*lines*.55+uP[1]*stars)*(1.-.75*day)*(1.-cl*.8);col+=uP[1]*step(.9965,hash2(floor(vec2(an*240.,h*260.))))*.45*(1.-day);}` );
  w.passes = hoops.filter(h => !h.r[2]).map(h => h.at[2]); return w;
}
