// What the three worlds of The Last Portcullis share: the falcon that carries the castle's pennant, people with joints, their castle, and what it's all made of.
// Every palette of this song has the same order: shade, sun, haze, sky, limewash, roof, quince, cornflower, oak, stone, leaf, cloud.
// A world needs its own lit(color, N, height) and metal(color, N, V) in `w.glsl` before CRAFT.
import * as THREE from 'three';
import { prop, shared, SPEED } from '../shaders.js';
import { COUNT, STEP, BEHIND } from '../path.js';
import { kit, box, tube, ball, hoop, taper, spin, sheet, stalk, finger, pearl, bead, turned, loft, ramp } from '../kit.js';
export const TAU = Math.PI * 2, both = [-1, 1], glNumber = (v, n = 2) => `(${v.toFixed(n)})`;      // a number for GLSL. It may be negative, so it goes into brackets

// ---------------------------------------------------------------- materials

export const CRAFT = /* glsl */`
#define CRIMSON vec3(.56,.022,.035)
#define GOLD vec3(.86,.46,.075)
#define LINEN vec3(.74,.64,.47)
float bar(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*sat(dot(p-a,d)/dot(d,d)));}      // how far p is from the line between a and b
float rect(vec2 p,vec2 b){vec2 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,q.y),0.);}       // below 0 inside a rectangle
float ink(float d){float w=fwidth(d)+.0001;return smoothstep(w,-w,d);}                          // 1 inside a shape, with a clean edge
vec3 sat3(vec3 c){return clamp(c,0.,1.);}
float gone(float w,float a,float b){return smoothstep(a,b,w);}                                  // 1 where a pattern is too fine to draw
// Oak with its grain, x along the wood.
vec3 oak(vec2 p,float seed){float g=noise(vec2(p.x*.7+seed*17.,p.y*6.))*.6+noise(vec2(p.x*2.3,p.y*21.)+seed*9.)*.4;return uP[8]*(.60+.90*g);}
// Cut stones. One of them is as big as b.
vec3 ashlar(vec2 p,vec2 b,vec3 c){float w=fwidth(p.y)+fwidth(p.x)*.5;vec2 g=p/b;g.x+=.5*mod(floor(g.y),2.);vec2 i=floor(g),f=(.5-abs(fract(g)-.5))*b;float j=smoothstep(.02,.10,min(f.x,f.y)),far=gone(w,.12,.7);return c*mix(.78+.38*hash2(i+3.),.95,far*.7)*mix(mix(.55,1.,j),.9,far)*(.88+.24*noise(p*2.1));}
// Roof tiles with round ends, p.y up the roof.
vec3 tiles(vec2 p,vec3 c){float w=fwidth(p.y)+fwidth(p.x)*.5;vec2 g=p/vec2(.72,.66);float row=floor(g.y);g.x+=.5*mod(row,2.);vec2 f=vec2(fract(g.x)-.5,fract(g.y));float k=f.y-1.15*f.x*f.x,far=gone(w,.16,.8);if(k<0.)row-=1.;float h=hash2(vec2(floor(g.x+(k<0.?.5:0.)),row)+5.);return c*mix((.70+.55*h)*mix(.45,1.,smoothstep(.0,.20,abs(k)))*(1.06-.25*f.y),.86,far);}
// Folds in cloth that hangs down.
float folds(vec3 p){return .78+.22*sin(atan(p.x,p.z)*11.+p.y*1.5);}
// A coat of arms, two colors and one simple figure. p runs from -1 to 1.
vec3 heraldry(vec2 p,float id){float k=floor(fract(id*7.31)*7.),h=fract(id*3.77);vec3 a=h<.40?CRIMSON:h<.72?uP[7]*.9:uP[10]*.8,b=fract(id*5.13)<.55?GOLD:LINEN;float m=k<1.?ink(-p.x*p.y):k<2.?ink(abs(abs(p.x)-.5)-.17):k<3.?ink(abs(p.y-.15-.9*abs(p.x)+.5)-.22):k<4.?ink(min(abs(p.x),abs(p.y))-.19):k<5.?ink(abs(p.x-p.y)-.34):k<6.?ink(length(p)-.48):ink(p.x);return mix(a,b,m);}
// The castle's own sign, a golden keep with three teeth on top. Below 0 is inside.
float keep(vec2 p){float d=rect(p-vec2(0.,-.12),vec2(.34,.50));d=min(d,rect(p-vec2(0.,.42),vec2(.46,.12)));for(int i=-1;i<=1;i++)d=min(d,rect(p-vec2(float(i)*.36,.62),vec2(.10,.14)));return max(d,-max(rect(p-vec2(0.,-.42),vec2(.13,.20)),-9.));}
// Skin, clothes and everything people carry. The ones of a part number are the material, the tens the limb. R picks the person, c1 and c2 are the clothes.
vec3 folk(float part,vec3 p,vec3 F,vec3 V,vec4 R,vec3 c1,vec3 c2){
 float m=mod(part+.01,10.),j=floor(part*.1+.01),h=hash(R.x*57.),sk=hash(R.x*31.);vec3 skin=sk<.45?vec3(.80,.48,.31):sk<.72?vec3(.62,.34,.20):sk<.88?vec3(.36,.18,.10):vec3(.17,.08,.05),hair=h<.3?vec3(.075,.04,.025):h<.55?vec3(.24,.10,.035):h<.8?vec3(.52,.29,.09):vec3(.42,.12,.03),c=c1;
 if(m<1.){c=skin;if(j>8.5&&j<9.5&&p.z>.04){vec2 f=vec2(p.x,p.y-2.22)/.26;float shut=step(fract(uTime*.27+R.x*9.),.035),e=length(vec2(abs(f.x)-.37,(f.y-.10)*mix(.72,5.,shut)));
   c=mix(c,skin*vec3(1.05,.50,.42),.55*smoothstep(.34,.05,length(vec2(abs(f.x)-.60,f.y+.22))));c=mix(c,vec3(.022,.012,.012),smoothstep(.15,.10,e));float sing=.05+.26*uMusic.y*step(.35,fract(R.x*13.+floor(uBar)*.37));c=mix(c,vec3(.16,.018,.02),smoothstep(.06,-.04,rect(f-vec2(0.,-.46-.10*sing),vec2(.24-.30*sing,sing))+f.x*f.x*-.9+.05));c=mix(c,hair*.8,smoothstep(.055,.02,abs(f.y-.37+.35*f.x*f.x))*step(abs(abs(f.x)-.36),.18));}}
 else if(m<2.)c=c1*folds(p);else if(m<3.)c=c2*folds(p*1.3);else if(m<4.)c=hair*(.7+.5*noise(vec2(atan(p.x,p.z)*9.,p.y*3.)));else if(m<5.)c=mix(c2,c1,.15);else if(m<6.)c=vec3(.16,.075,.035);else if(m<7.)return metal(GOLD,F,V);else if(m<8.)c=LINEN*(.85+.2*sin(atan(p.x,p.z)*14.));else if(m<9.)return metal(vec3(.34,.36,.40),F,V);else c=uP[8]*(.9+.4*noise(p.xy*9.));
 return lit(c,F,p.y*1.5)*mix(.72,1.,smoothstep(.0,.35,abs(dot(F,V))));}
`;

// ---------------------------------------------------------------- what the rides meet

// Things in the air keep to the way of the board itself: give the prop `uniforms: ONBOARD`, put FLIES into `w.move`, work out the place W and the direction M, and end its
// vertex code with ALOFT. Everything that is thrown, blows away or falls uses `tumble` and `drifts`.
export const ONBOARD = { uAir: shared.uPath };
export const FLIES = /* glsl */`
uniform highp sampler2D uAir;
// Where the board is, s ahead of the player, and which way is right and up for it. Behind the player is cross(right, up).
void airFrame(float s,out vec3 c,out vec3 r,out vec3 u){float at=clamp(s/${STEP.toFixed(1)}+${BEHIND.toFixed(1)},0.,${(COUNT - 1.001).toFixed(3)});int i=int(at);float f=fract(at);
 c=mix(texelFetch(uAir,ivec2(i,0),0).xyz,texelFetch(uAir,ivec2(i+1,0),0).xyz,f);r=mix(texelFetch(uAir,ivec2(i,1),0).xyz,texelFetch(uAir,ivec2(i+1,1),0).xyz,f);u=mix(texelFetch(uAir,ivec2(i,2),0).xyz,texelFetch(uAir,ivec2(i+1,2),0).xyz,f);}
// Turns something over: by a around its front, and by b around its side.
void tumble(inout vec3 q,inout vec3 n,float a,float b){mat2 k=rot(a);q.xy=k*q.xy;n.xy=k*n.xy;k=rot(b);q.yz=k*q.yz;n.yz=k*n.yz;}
// Something light, thrown with the speed v, t seconds ago. The air slows it down, the more the bigger k is, and then it sinks at an even speed.
vec3 drifts(vec3 v,float k,float t){float e=(1.-exp(-k*t))/k;return t<=0.?vec3(0.):v*e-vec3(0.,9.8/k*(t-e),0.);}
`;
export const ALOFT = `vQ=q;vW=W;vN=normalize(M);vS=abs(S);vR=R;gl_Position=S<-24.||S>290.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(W,1.);return;`;
// A flat thing that always faces the player, as a place next to W. `at` is GLSL for a point on it.
export const FACING = at => `(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*(${at}).x+vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])*(${at}).y)`;
// Where the board comes down again, as [place on the road, song time]. The air hits the ground there a moment before it does, and runs along the road as a wave.
export const landings = (ride, high = 9) => ride.list.filter(m => m.track && m.ride !== 'corkscrew').map(m => { let d = m.to; while (d > m.mid && ride.meet(d)[1] < high) d -= 2; return [ride.meet(d)[2], d / SPEED]; });
// GLSL for it: how long ago that wave came by at the place d. Below 0 it is still on its way.
export const SLAP = list => /* glsl */`float slapped(float d){float b=-9.,T;${list.map(([d, t]) => `T=uCam/uSpeed-${(t - .5).toFixed(3)}-abs(d-${d.toFixed(1)})/58.;if(T>-.5)b=T;`).join('')}return b;}
// How hard something at (x, y), s ahead, is blown about: by the board as it comes by, and by that wave. It's quick to rise and slow to rest.
float blown(float x,float y,float s){float T=slapped(s+uCam);return max(gust(x,y,s),T>0.?(1.-exp(-T*9.))*exp(-T*1.5):0.);}
`;

// ---------------------------------------------------------------- people

// GLSL for everything with joints. Arms and legs hang straight down in the shape, and the vertex code turns them.
export const JOINTS = /* glsl */`
float limb(float part){return floor(part*.1+.01);}
// Everything past the joint o turns: a to the right, b to the front.
void joint(inout vec3 q,inout vec3 n,vec3 o,float a,float b){vec3 m=q-o;mat2 k=rot(-a);m.xy=k*m.xy;n.xy=k*n.xy;k=rot(b);m.yz=k*m.yz;n.yz=k*n.yz;q=o+m;}
void swivel(inout vec3 q,inout vec3 n,vec3 o,float a){vec3 m=q-o;mat2 k=rot(a);m.xz=k*m.xz;n.xz=k*n.xz;q=o+m;}
// How a person stands. arms: the left one out to the side and to the front, then the right one. bend: both elbows. legs: both thighs to the front, both knees. head: turn, nod.
void pose(float part,inout vec3 q,inout vec3 n,vec4 arms,vec2 bend,vec4 legs,vec2 head){
 float j=limb(part);if(j<.5||j>9.5)return;
 if(j<4.5){float s=j<2.5?-1.:1.;vec2 a=s<0.?arms.xy:arms.zw;if(j==2.||j==4.)joint(q,n,vec3(s*.30,1.33,0.),0.,s<0.?bend.x:bend.y);joint(q,n,vec3(s*.27,1.72,0.),s*a.x,a.y);}
 else if(j<8.5){float s=j<6.5?-1.:1.;if(j==6.||j==8.)joint(q,n,vec3(s*.13,.52,.02),0.,-(s<0.?legs.z:legs.w));joint(q,n,vec3(s*.13,.96,0.),0.,s<0.?legs.x:legs.y);}
 else{joint(q,n,vec3(0.,1.95,0.),0.,-head.y);swivel(q,n,vec3(0.,1.95,0.),head.x);}}
vec4 stride(float ph,float k){return vec4(sin(ph)*.62,-sin(ph)*.62,max(0.,cos(ph))*1.0,max(0.,-cos(ph))*1.0)*k;}      // the legs of somebody who walks
float every(float n,float id){return floor(uBar*n)+id;}
// One short move on some of the beats: n chances a bar, and how often it happens. Goes from 0 to 1 and back.
float now(float n,float id,float some){float b=uBar*n,i=floor(b),f=fract(b);return step(hash(i*1.37+id*7.1),some)*smoothstep(0.,.18,f)*smoothstep(1.,.45,f);}
`;

// A person with joints, 2.5 high, looking at +z. The tens of a part number are the limb: 0 body, 1 and 2 the left arm, 3 and 4 the right arm, 5 to 8 the legs, 9 head, 10 skirt.
// The ones are the material: 0 skin, 1 and 2 cloth, 3 hair, 4 hat, 5 leather, 6 brass, 7 linen, 8 steel, 9 wood. Things in the hands belong to the forearms.
const HATS = {
  cap: () => [[turned([[.31, 2.33], [.35, 2.40], [.27, 2.50], [0, 2.54]], 9), 4]],
  feather: () => [[turned([[.44, 2.34], [.25, 2.37], [.23, 2.52], [0, 2.57]], 9), 4], [loft([[.16, 2.40, .12], [.30, 2.72, -.05], [.20, 2.90, -.36], [.06, 2.78, -.62]], t => [.03, .10 * (1 - .7 * t)], { sides: 5, steps: 6, side: [1, 0, 0] }), 1]],
  straw: () => [[turned([[.52, 2.33], [.24, 2.38], [.22, 2.53], [0, 2.57]], 10), 7]],
  hood: () => [[turned([[.24, 1.90], [.32, 2.06], [.31, 2.30], [.20, 2.50], [0, 2.58]], 9).translate(0, 0, -.045), 4], [loft([[0, 2.52, -.06], [0, 2.50, -.36], [.05, 2.20, -.50]], t => .12 * (1 - .7 * t), { sides: 5, steps: 5 }), 4]],
  veil: () => [[sheet((u, v) => { const a = (u - .5) * 4.6, R = .285 + .10 * v; return [-Math.sin(a) * R, 2.50 - .68 * v - .12 * (1 - v) * Math.abs(a) * .3, -Math.cos(a) * R + .02]; }, 9, 4), 7], [turned([[.285, 2.36], [.27, 2.46], [0, 2.52]], 9), 7]],
  braids: () => both.map(s => [loft([[s * .22, 2.20, .05], [s * .33, 1.96, .10], [s * .30, 1.66, .20], [s * .26, 1.44, .24]], t => .075 * (1 + .25 * Math.sin(t * 24)) * (1 - .4 * t), { sides: 5, steps: 9 }), 3]),
  jester: () => both.flatMap(s => [[loft([[s * .06, 2.38, 0], [s * .30, 2.66, 0], [s * .52, 2.58, .02], [s * .60, 2.36, .04]], t => .17 * (1 - .75 * t), { sides: 6, steps: 7 }), s < 0 ? 1 : 2], [pearl(.06, s * .61, 2.31, .04), 6]]),
  kettle: () => [[turned([[.45, 2.27], [.42, 2.33], [.27, 2.37], [.24, 2.50], [.12, 2.58], [0, 2.60]], 10), 8]],
  helm: () => [[turned([[.27, 2.02], [.29, 2.24], [.27, 2.40], [.14, 2.55], [0, 2.60]], 10), 8], [box(.34, .045, .06, 0, 2.27, .265), 5], [loft([[0, 2.55, 0], [0, 2.78, -.10], [0, 2.76, -.34], [0, 2.52, -.50]], t => [.05, .11 * (1 - .5 * t)], { sides: 5, steps: 6, side: [1, 0, 0] }), 1]],
  crown: () => [[turned([[.265, 2.32], [.285, 2.44]], 10), 6], ...[0, 1, 2, 3, 4].map(i => [stalk([Math.sin(i * 1.257) * .27, 2.43, Math.cos(i * 1.257) * .27], [Math.sin(i * 1.257) * .31, 2.60, Math.cos(i * 1.257) * .31], .05, .01, 4), 6])],
};
export function person({ gown = false, hat = 'cap', left = [], right = [], apron = false, beard = false, more = [], legs = true } = {}) {
  const P = [], add = (g, limb, made) => P.push([g, limb * 10 + made]);
  if (gown) { add(turned([[.80, .06], [.84, .13], [.62, .62], [.36, 1.06], [.235, 1.34], [.315, 1.62], [.25, 1.82], [.10, 1.96]], 12), 10, 1); add(turned([[.845, .10], [.86, .18], [.80, .24]], 12), 10, 2); }
  else {
    add(turned([[.43, .72], [.36, .96], [.265, 1.24], [.325, 1.60], [.26, 1.82], [.10, 1.96]], 10), 0, 1); add(turned([[.275, 1.19], [.305, 1.24], [.275, 1.29]], 9), 0, 5);
    if (legs) for (const s of both) { const k = s < 0 ? 5 : 7; add(stalk([s * .13, 1.0, 0], [s * .13, .50, .02], .135, .10, 5), k, 2); add(stalk([s * .13, .54, .02], [s * .13, .08, 0], .10, .075, 5), k + 1, 2); add(pearl(.12).scale(1, .72, 1.75).translate(s * .13, .07, .08), k + 1, 5); }
  }
  if (apron) add(sheet((u, v) => { const a = (u - .5) * 1.5, R = gown ? .25 + .60 * v ** 1.4 : .29 + .17 * v; return [Math.sin(a) * R, 1.27 - .78 * v, Math.cos(a) * R + .02]; }, 5, 3), gown ? 10 : 0, 7);
  add(turned([[.20, 1.84], [.235, 1.91], [.13, 1.99]], 8), 0, 2);
  for (const [s, k, held] of [[-1, 1, left], [1, 3, right]]) {
    add(stalk([s * .25, 1.76, 0], [s * .30, 1.31, 0], .115, .09, 5), k, 1); add(stalk([s * .30, 1.35, 0], [s * .31, .99, 0], .092, .065, 5), k + 1, gown ? 2 : 1); add(pearl(.095, s * .31, .92, 0), k + 1, 0); for (const [g, made] of held) add(g.translate(s * .31, .92, 0), k + 1, made);
  }
  add(ball(.26, 0, 2.22, 0, 9), 9, 0); add(pearl(.055, 0, 2.17, .26), 9, 0); add(ball(1, 0, 0, 0, 8).scale(.285, .27, .27).translate(0, 2.27, -.055), 9, 3);
  if (beard) add(turned([[0, 1.80], [.13, 1.93], [.21, 2.10], [.17, 2.16]], 8).translate(0, 0, .08), 9, 3);
  for (const [g, made] of HATS[hat]?.() || []) add(g, 9, made); for (const [g, limb, made] of more) add(g, limb, made); return kit(P);
}

// Several shapes with parts in one. Each has its part numbers moved up by 200 more than the one before.
export function company(list) {
  const pos = [], nor = [], num = [], idx = []; let base = 0;
  list.forEach((g, k) => { const a = g.attributes, n = a.position.count; for (const v of a.position.array) pos.push(v); for (const v of a.normal.array) nor.push(v); for (const v of a.part.array) num.push(v + k * 200); for (const v of g.index.array) idx.push(v + base); base += n; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(num, 1)); g.setIndex(idx); return g;
}

// ---------------------------------------------------------------- the castle

// A round tower with battlements on brackets, and a roof like a witch's hat. Parts: 0 stone, 1 roof, 2 dark openings, 3 gold.
export function tower(R, H, { x = 0, z = 0, sides = 18, roof = R * 2.3, slits = [.35, .55, .72], open = 1 } = {}) {
  const P = [], add = (g, part) => P.push([g.translate(x, 0, z), part]), n = Math.round(sides * .62);
  add(turned([[R * 1.14, 0], [R * 1.02, H * .09], [R * .96, H * .80], [R * 1.00, H * .82], [R * 1.20, H * .89], [R * 1.20, H]], sides), 0);
  for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU; add(box(R * 1.20 * TAU / n * .58, H * .055, R * .16, 0, H * 1.027, R * 1.12).rotateY(a), 0); add(taper(R * .12, H * .07, R * .16, R * .12, R * .36, 0, H * .85, R * 1.05).rotateY(a), 0); }
  for (const k of slits) for (const a of [-.5, .15, .8]) add(box(R * .11 * open, H * .065 * open, .3, 0, H * k + Math.sin(a * 9) * H * .03, R * .965).rotateY(a), 2);
  if (roof) { add(turned([[R * 1.10, H * 1.0], [R * 1.14, H * 1.03], [R * .70, H + roof * .34], [R * .33, H + roof * .68], [0, H + roof]], sides), 1); add(turned([[R * .07, H + roof * .97], [R * .05, H + roof * 1.05], [R * .12, H + roof * 1.08], [0, H + roof * 1.14]], 7), 3); }
  return P;
}

// A wall with a pointed arch through it. `deep` is how thick it is, and its front is at z 0.
export function archway(wide, tall, half, spring, top, deep) {
  const s = new THREE.Shape(), k = half * .52; s.moveTo(-wide, 0); s.lineTo(-wide, tall); s.lineTo(wide, tall); s.lineTo(wide, 0); s.lineTo(half, 0); s.lineTo(half, spring); s.bezierCurveTo(half, spring + (top - spring) * .55, k, top - (top - spring) * .16, 0, top); s.bezierCurveTo(-k, top - (top - spring) * .16, -half, spring + (top - spring) * .55, -half, spring); s.lineTo(-half, 0); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: false, curveSegments: 9 }).translate(0, 0, -deep);
}

// A flag on a pole, 9 high, a long banner that hangs from a bar, and how the flag waves.
export const ensign = () => kit([[stalk([0, 0, 0], [0, 9, 0], .22, .16, 5), 1], [pearl(.42, 0, 9.3, 0), 1], [sheet((u, v) => [.1 + v * 8.5, 8.7 - u * 3.6 * (1 - .35 * v) - .5 * v, 0], 4, 12), 0]]);
export const drape = () => kit([[sheet((u, v) => [(u - .5) * 7, -v * 21 + (v > .94 ? Math.abs(u - .5) * 3.8 : 0), 0], 8, 14), 0], [spin(tube(.25, .25, 8, 0, 0, 0, 6), 'z', Math.PI / 2), 1], [pearl(.55, 4.1, 0, 0), 1], [pearl(.55, -4.1, 0, 0), 1]]);
export const WAVES = `if(is(part,0.)){float v=position.x*.12;q.y+=v*(.9*sin(position.x*.9-uTime*5.+R.w*9.))*B.y;q.z+=v*1.6*sin(position.x*1.1-uTime*5.6+R.w*9.)*B.y;n.x+=.6*cos(position.x*.9-uTime*5.+R.w*9.);}`;

// ---------------------------------------------------------------- the falcon

// It flies to -z. Parts: 0 body, 1 head, 2 tail, 3 eyes, 4 wings, 5 beak and claws, 6 the golden bar the pennant hangs from.
function falconShape() {
  const P = [], scallop = (v, n) => Math.abs(Math.sin(v * n * Math.PI));
  P.push([loft([[0, .02, 1.08], [0, 0, .55], [0, -.02, -.05], [0, .05, -.60], [0, .15, -.94]], ramp([.10, .25, .37, .35, .23]), { sides: 10, steps: 12 }), 0], [ball(1, 0, 0, 0, 11).scale(.27, .26, .30).translate(0, .21, -1.06), 1], [loft([[0, .20, -1.28], [0, .20, -1.43], [0, .09, -1.51]], ramp([.115, .085, .012]), { sides: 6, steps: 5 }), 5]);
  P.push([sheet((u, v) => [(u - .5) * (.34 + .95 * v), .05 - .10 * v + .06 * Math.cos((u - .5) * 6), .85 + 1.30 * v - .30 * v * Math.abs(u - .5) + .06 * v * scallop(u, 6)], 12, 4), 2]);
  for (const s of both) {
    P.push([bead(.055, s * .17, .27, -1.19), 3], [stalk([s * .14, -.22, .22], [s * .16, -.56, .40], .085, .05, 5), 5]); for (const k of [-.5, 0, .5]) P.push([stalk([s * .16, -.54, .40], [s * .16 + k * .22, -.70, .34], .04, .02, 4), 5]);
    const front = ramp([-.50, -.74, -.86, -.70, -.50]), back = ramp([.50, .48, .44, .50, .62]); P.push([sheet((u, v) => [s * (.20 + 1.75 * v), .10 + .10 * Math.sin(v * 2.6) + .09 * Math.sin(u * Math.PI) * (1 - .5 * v), front(v) + (back(v) + .07 * scallop(v, 7) - front(v)) * u], 5, 14), 4]);      // the arm of the wing
    for (let i = 0; i < 7; i++) { const a = -.12 + i * .175, L = 1.75 - i * .11, bx = 1.55 + .05 * i, bz = -.48 + i * .145; P.push([sheet((u, v) => { const w = (u - .5) * .34 * Math.sqrt(1 - Math.max(0, v - .55) ** 2 * 4.6); return [s * (bx + Math.cos(a) * L * v - Math.sin(a) * w), .17 - i * .012 + .05 * v, bz + Math.sin(a) * L * v + Math.cos(a) * w]; }, 2, 7), 4]); }      // and its seven long feathers
  }
  P.push([stalk([-.95, -.66, .36], [.95, -.66, .36], .05, .05, 6), 6], [pearl(.10, -.98, -.66, .36), 6], [pearl(.10, .98, -.66, .36), 6]); return kit(P);
}

// The falcon flies ahead of the player, and the pennant follows every turn it makes. `path` is GLSL that may change where it flies: `p` is sideways, up and ahead,
// `t` is a clock for its drifting, and `stay` how long the player has been here. Both are in the past for the end of the pennant, because that part follows late.
export function falcon(w, { path = '', size = 1.55, long = 15, wide = 1.9, pinned = '', vertex = '', cloth = '' } = {}) {
  w.move += /* glsl */`
  // From the board to the road. The falcon stays beside the board when it jumps and rolls.
  mat2 board(){float c=cos(uRide.z),s=sin(uRide.z);return mat2(c,s,-s,c);}
  vec2 aboard(vec2 p,float ahead){return boardAt(ahead)+board()*p;}
  vec3 lead(float back){float t=uTime-back,stay=uStay-back;vec3 p=vec3(8.6*sin(1.5708*sin(t*.66))+.9*sin(t*2.1+1.),8.9+1.2*sin(t*1.03+1.)+.45*sin(t*2.6),33.+4.*sin(t*.43));${path}return p;}
  // The middle of the pennant, v from the claws to the tips.
  vec3 cloth(float v){vec3 p=lead(v*1.15);float w=smoothstep(.0,.30,v);p.z=mix(lead(0.).z,lead(v*.5).z,.5)-v*${long.toFixed(1)};p.y-=${(.95 * size).toFixed(2)}+v*1.9;p.x+=lead(0.).x*.62*v+w*(1.15*sin(v*8.5-uTime*7.5)+.45*sin(v*17.-uTime*12.))*(.55+.6*v);p.y+=w*(.60*sin(v*7.-uTime*6.3+1.)+.25*sin(v*15.-uTime*10.))*(.5+.6*v);${pinned}return p;}
  vec3 garland(float v){vec3 p=lead(v*1.9);p.z=lead(0.).z-1.5-v*30.;p.y-=1.3+v*1.2;p.x+=v*(1.6*sin(v*7.-uTime*4.)+2.2*sin(uTime*.9));p.y+=v*.9*sin(v*9.-uTime*5.);return p;}      // anything the falcon drags along
  `;
  prop(w, { shape: falconShape(), loop: 0, double: true, items: [{ at: [0, 0, 0, 0], size: [1, 1, 1, 0], r: [.3, 0, 0, 0] }], vertex: `
    vec3 L=lead(0.),W=(L-lead(.12))/.12;float power=.30+.70*smoothstep(-.35,.55,sin(uBar*TAU*.5)),ph=uTime*8.5,a1=.10+power*.62*sin(ph),a2=power*.70*sin(ph-1.0)-.05;
    if(is(part,4.)){float x=abs(position.x)-.2,sd=sign(position.x),i=min(x,.95),o=max(x-.95,0.);q.x=sd*(.2+cos(a1)*i+cos(a1+a2)*o);q.y=position.y+sin(a1)*i+sin(a1+a2)*o;n.xy=rot(-sd*(x>.95?a1+a2:a1))*n.xy;n*=sd;}
    if(is(part,2.)){float k=max(position.z-.8,0.);q.y+=k*(.16*sin(ph-1.6)*power-.02*W.y);q.x+=k*-.03*W.x;}if(is(part,1.)||is(part,3.)||(is(part,5.)&&position.z<-1.)){vec3 m=q-vec3(0.,.15,-.9);mat2 k=rot(-W.x*.05+.25*sin(uTime*.9));m.xz=k*m.xz;q=m+vec3(0.,.15,-.9);}
    q*=${size.toFixed(2)};q.y-=.16*sin(ph)*power;mat2 tip=rot(-.58-clamp(W.y*.05,-.35,.5));q.yz=tip*q.yz;n.yz=tip*n.yz;mat2 roll=rot(clamp(W.x*.085,-.95,.95));q.xy=roll*q.xy;n.xy=roll*n.xy;float yw=clamp(-W.x*.05,-.7,.7);q.xz=rot(yw)*q.xz;n.xz=rot(yw)*n.xz;q.xy=board()*q.xy;n.xy=board()*n.xy;yaw=0.;A.xy=aboard(L.xy,L.z);s=L.z;${vertex}`, paint: `
    vec3 F=dot(N,V)<0.?-N:N,c;vec3 top=vec3(.30,.115,.040),slate=vec3(.13,.17,.25),cream=vec3(.74,.56,.34);
    if(is(vPart,0.)){c=mix(top,cream,smoothstep(.06,-.10,vU.y));c=mix(c,vec3(.07,.035,.02),smoothstep(.05,.0,length(fract(vU.xz*vec2(5.,3.6)+.5*step(.5,fract(vU.z*1.8)))-.5)-.20)*.8);}
    else if(is(vPart,1.)){c=mix(slate,cream,smoothstep(.20,.12,vU.y));c=mix(c,vec3(.03,.03,.05),smoothstep(.06,.02,abs(vU.z+1.16))*step(vU.y,.24)*step(.12,abs(vU.x)));}
    else if(is(vPart,2.)){float k=vU.z;c=mix(slate*1.1,cream,.25);c=mix(c,vec3(.03,.03,.05),step(.80,sin(k*9.))*.8);c=mix(c,vec3(.03,.03,.05),smoothstep(1.78,1.84,k)*smoothstep(2.02,1.96,k));c=mix(c,cream,smoothstep(1.98,2.04,k));}
    else if(is(vPart,3.))c=vec3(.01);
    else if(is(vPart,4.)){float x=abs(vU.x),tip=smoothstep(1.55,2.1,x),f=fract(x<1.9?x*5.2:atan(vU.z+.9,x-1.2)*5.);c=mix(top,vec3(.055,.040,.045),max(tip,smoothstep(.05,.30,vU.z)*.75));c=mix(c,cream*.8,smoothstep(.10,.0,abs(f-.5)-.02)*.30+.45*step(.0,sin(vU.z*16.+x*2.))*step(.12,vU.z)*(1.-tip));if(dot(N,V)<0.)c=mix(cream,vec3(.16,.09,.05),sat(step(.35,sin(x*12.)*sin(vU.z*13.+x*3.))*.75+.5*tip));}
    col=lit(c,F,8.)*1.15;if(is(vPart,5.))col=lit(vec3(.72,.40,.05),F,8.)*(vU.z<-1.40?.35:1.);if(is(vPart,6.))col=metal(GOLD,F,V)*1.1;col+=uP[1]*.35*pow(1.-abs(dot(F,V)),3.)+hitLight(0.,vS,1.)*.10;` });
  const strip = new THREE.PlaneGeometry(1, 1, 5, 64); strip.rotateX(-Math.PI / 2); for (let i = 0, p = strip.attributes.position; i < p.count; i++) p.setZ(i, p.getZ(i) + .5);      // x across the cloth, z along it
  prop(w, { shape: strip, loop: 0, double: true, items: [{ at: [0, 0, 0, 0], size: [1, 1, 1, 0], r: [0, 0, 0, 0] }], vertex: `
    float v=position.z,e=.02;vec3 P=cloth(v),D=cloth(v+e)-P;D.z*=-1.;float tw=1.5708*(1.-smoothstep(.0,.16,v))+.55*sin(v*5.-uTime*3.1)*smoothstep(.1,.6,v),wd=${wide.toFixed(2)}*(1.-.30*v);${cloth}vec3 up=vec3(sin(tw),cos(tw),0.);up=normalize(up-normalize(D)*dot(up,normalize(D)));
    q=up*position.x*wd;q+=normalize(cross(up,D))*.14*sin(position.x*5.+v*30.-uTime*9.)*smoothstep(.05,.4,v);n=normalize(cross(up,D));q.xy=board()*q.xy;n.xy=board()*n.xy;A.xy=aboard(P.xy,lead(0.).z);s=P.z;yaw=0.;`, paint: `
    float v=vU.z,e=vU.x*2.,cut=(v-.74)/.26;if(cut>0.&&abs(e)<cut*.86)discard;vec3 F=dot(N,V)<0.?-N:N;float w=fwidth(e)+.001,rim=cut>0.?abs(e)-cut*.86:9.;
    vec3 c=mix(CRIMSON*1.15,GOLD*.95,smoothstep(.70-w,.70+w,abs(e)));c=mix(c,CRIMSON*1.15,smoothstep(.90-w,.90+w,abs(e)));c=mix(c,GOLD*.95,smoothstep(.20,.12,rim));
    vec2 k=vec2(e,(v-.20)*${(long * 2 / wide).toFixed(2)});c=mix(c,GOLD,ink(keep(k.yx/.86)));float st=fract((v-.32)*9.);c=mix(c,GOLD*.95,step(.34,v)*step(v,.72)*ink(abs(e*.9)+abs(st-.5)*1.6-.34));
    col=lit(c,F,8.)*1.05+c*uP[1]*.30*(.5+.5*sin(v*40.-uTime*9.));col*=.86+.14*sin(v*30.-uTime*8.5);col+=hitLight(0.,vS,1.)*.08;` });
}

// ---------------------------------------------------------------- smoke, and animals of the town

// Puffs that rise from the places in `items`. A puff grows, drifts with the wind, and fades.
export function smoke(w, items, { loop = 300, tint = 'mix(uP[11],uP[0],.35)', high = 9, rate = .16, wide = 2.6, each = 5, order = 4, more = '', strength = .5 } = {}) {
  const puffs = items.flatMap(i => Array.from({ length: each }, (_, k) => ({ ...i, r: [(k + (i.r?.[0] || 0)) / each, i.r?.[0] || 0, k, i.r?.[3] || 0] })));
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), items: puffs, loop, clear: true, order, vertex: `float age=fract(R.x+uTime*${rate.toFixed(3)});A.y+=age*${high.toFixed(1)};A.x+=age*age*2.6+sin(uTime*.7+R.y*30.+age*5.)*.6*age;q=vec3(rot(R.x*6.+age*1.2)*position.xy*${wide.toFixed(2)}*(.35+1.15*age),0.);${more}`, paint: `
    float l=length(vU.xy)*2.,age=fract(vR.x+uTime*${rate.toFixed(3)}),n2=noise(vU.xy*5.+vR.yz*9.+uTime*.2)*.6+noise(vU.xy*11.-uTime*.3)*.4;a=smoothstep(1.,.35,l+.55*(n2-.5))*smoothstep(0.,.12,age)*pow(1.-age,1.3)*${strength.toFixed(2)};col=(${tint})*(.80+.35*(vU.y-vU.x*.6));` });
}

// A swallow with a forked tail. Parts: 0 body, 1 wings.
export const swallow = () => kit([[loft([[0, 0, .35], [0, 0, 0], [0, 0, -.4]], ramp([.03, .10, .05]), { sides: 5, steps: 4, cap: true }), 0], ...both.map(s => [sheet((u, v) => [s * v * .95, 0, -.16 + .42 * v * v + u * (.26 - .24 * v)], 1, 5), 1]), ...both.map(s => [sheet((u, v) => [s * (.03 + .16 * v) + (u - .5) * .05, 0, .3 + .42 * v], 1, 1), 0])]);
// A dog in full gallop, looking at -z. Parts: 0 body, 1 ears, 2 tail, 3 nose and eyes, 4 collar, 10 to 13 legs (front left, front right, back left, back right).
export const dog = () => kit([[loft([[0, 1.02, .78], [0, 1.08, .30], [0, 1.02, -.30], [0, 1.12, -.72]], ramp([.24, .27, .30, .24]), { sides: 8, steps: 8 }), 0], [loft([[0, 1.14, -.66], [0, 1.42, -.92], [0, 1.50, -1.06]], ramp([.21, .17, .18]), { sides: 7, steps: 5 }), 0], [ball(1, 0, 0, 0, 8).scale(.22, .21, .25).translate(0, 1.54, -1.10), 0], [loft([[0, 1.50, -1.22], [0, 1.46, -1.44], [0, 1.44, -1.56]], ramp([.14, .10, .07]), { sides: 6, steps: 4, cap: true }), 0], [pearl(.06, 0, 1.50, -1.62), 3],
  ...both.flatMap(s => [[bead(.04, s * .12, 1.62, -1.27), 3], [sheet((u, v) => [s * (.17 + .22 * v), 1.68 - .05 * v, -1.10 + (u - .5) * .24 * (1 - .5 * v) + .10 * v], 2, 3), 1]]), [loft([[0, 1.08, .76], [0, 1.34, 1.06], [.03, 1.62, 1.16]], t => .075 * (1 - .5 * t), { sides: 5, steps: 6 }), 2], [hoop(.20, .04, 0, 0, 0, 10, 4).rotateX(.7).translate(0, 1.28, -.80), 4], ...[[-1, -.55, 10], [1, -.55, 11], [-1, .62, 12], [1, .62, 13]].flatMap(([s, z, p]) => [[stalk([s * .16, 1.0, z], [s * .17, .48, z + .06], .10, .065, 5), p], [stalk([s * .17, .50, z + .06], [s * .17, .04, z - .04], .065, .05, 5), p], [pearl(.075, s * .17, .05, z - .08), p]])]);
export const GALLOP = `float gp=uTime*15.+R.x*9.;if(part>9.5){float fr=part<11.5?0.:1.,o=part<11.5?-.55:.62;vec3 m=q-vec3(0.,1.,o);m.yz=rot(.95*sin(gp+fr*2.4+(part==11.||part==13.?.5:0.)))*m.yz;q=m+vec3(0.,1.,o);}if(is(part,1.))q.y+=(abs(position.x)-.17)*(1.4*sin(gp-1.)+.3);if(is(part,2.))q.x+=(position.y-1.05)*.7*sin(uTime*19.);q.y+=.14*sin(gp+.6)+position.z*.16*sin(gp);`;

// A hen. She looks at +z. Parts: 0 body, 1 head and neck, 2 comb, 3 beak and legs, 4 wings, 5 tail.
export const hen = () => kit([[ball(1, 0, 0, 0, 8).scale(.30, .28, .40).translate(0, .46, 0), 0], [loft([[0, .55, .22], [0, .80, .34], [0, .92, .38]], ramp([.19, .12, .12]), { sides: 6, steps: 4, cap: true }), 1], [sheet((u, v) => [0, .98 + .16 * v * (.5 + .5 * Math.abs(Math.sin(u * 9.4))), .22 + .30 * u], 6, 1), 2], [stalk([0, .93, .48], [0, .91, .62], .05, .005, 4), 3], [bead(.05, 0, .82, .50), 2], ...both.flatMap(s => [[stalk([s * .11, .24, 0], [s * .12, 0, .03], .028, .022, 3), 3], [sheet((u, v) => [s * (.27 + .06 * Math.sin(v * 3)), .62 - .26 * v, .24 - .62 * u * (1 - .3 * v)], 3, 2), 4]]), ...[-1, 0, 1].map(k => [sheet((u, v) => [k * .10 * v + (u - .5) * .10, .58 + .42 * v, -.32 - .24 * v + .10 * v * v], 1, 3), 5])]);
