// What the board does to the worlds around it: its wind, things that it throws and sets swinging, water that jumps up where it comes down, and a test that keeps new things off the notes.
// The worlds of Black Sail Sunrise, The Ninth Toll and Neon Perihelion share this.
import { prop, rand, shared, SPEED } from '../shaders.js';
import { sheet, pearl } from '../kit.js';
import { BEHIND, STEP, COUNT } from '../path.js';

const both = [-1, 1];
// GLSL for w.move:
export const WIND = /* glsl */`
float soon(float t){return .5*(t+sqrt(t*t+.02));}      // a start without a jerk
// Something light that the wind throws with the speed v. The air slows it down (k), and in the end it sinks at 9.8/k units a second.
vec3 blown(vec3 v,float k,float t){float e=(1.-exp(-k*t))/k;return v*e-vec3(0.,9.8/k*(t-e),0.);}
// Something that hangs and got a push t seconds ago. It swings as slowly as its rope is long, and comes to rest.
float swung(float t,float rope,float calm){return t<=0.?0.:sin(t*sqrt(9.8/rope))*exp(-t*calm);}
// A flat picture that always looks at the player, also in a looping: where its point p goes.
vec3 facing(vec4 A,float s,vec2 p){vec3 c,r,u;roadFrame(s,c,r,u);vec3 v=normalize(uEye-c-r*A.x-u*A.y),a=normalize(cross(vec3(0.,1.,0.),v)),W=a*p.x+cross(v,a)*p.y;return vec3(dot(r,W),dot(u,W),dot(cross(r,u),W));}
`;
// Every place where the board comes down: the player's distance at the first touch and a little after the landing, and how hard it is.
export function landings(ride, low = 2.6) {
  const high = d => ride.over(d)?.up ?? ride.flat(d)[1];
  return ride.list.filter(m => m.track || m.dive || m.up > 2).map(m => { let from = m.to - 1; while (from > m.from && high(from - 1) < low) from--; return { m, from, to: m.to + 16, strong: m.ride === 'corkscrew' ? .5 : m.track ? 1 : .6 }; });
}
// Whether the board lies behind the place p, as the player sees it. New things cut themselves out there, so they never cover a note. `watch(w)` adds it to a world, for vertex and paint.
const HIDES = /* glsl */`uniform highp sampler2D uAir;
vec2 onScreen(vec3 p){p-=uEye;return p.xy/max(.5,-p.z);}
float side2(vec2 a,vec2 b,vec2 p){b-=a;p-=a;return b.x*p.y-b.y*p.x;}
bool hides(vec3 p){vec2 q=onScreen(p),a=vec2(0.),b=a,a1,b1;float d=length(p-uEye);
 for(int i=0;i<18;i++){int k=${BEHIND}-2+i*2+i*i/3;vec3 c=texelFetch(uAir,ivec2(k,0),0).xyz,r=texelFetch(uAir,ivec2(k,1),0).xyz*5.15;a1=onScreen(c-r);b1=onScreen(c+r);
  if(i>0&&c.z<uEye.z-.5&&length(c-uEye)>d){vec4 o=vec4(side2(a,b,q),side2(b,b1,q),side2(b1,a1,q),side2(a1,a,q));if(all(greaterThan(o,vec4(0.)))||all(lessThan(o,vec4(0.))))return true;}a=a1;b=b1;}
 return false;}\n`;
// Things that ride along beside the board. boardFrame: where the board is at a place ahead, which way is right and up for it. put_: takes a place W and a direction M in the world, and sets
// what a prop needs to be there. beside: p is a place on the board (right, up, ahead), and q and n turn with it, also upside down in a looping. For a world with `watch(w)`.
export const ALONG = /* glsl */`
void boardFrame(float ahead,out vec3 c,out vec3 r,out vec3 u){float at=clamp(ahead/${STEP.toFixed(1)}+${BEHIND.toFixed(1)},0.,${(COUNT - 1.001).toFixed(3)});int i=int(at);float f=fract(at);
 c=mix(texelFetch(uAir,ivec2(i,0),0).xyz,texelFetch(uAir,ivec2(i+1,0),0).xyz,f);r=mix(texelFetch(uAir,ivec2(i,1),0).xyz,texelFetch(uAir,ivec2(i+1,1),0).xyz,f);u=mix(texelFetch(uAir,ivec2(i,2),0).xyz,texelFetch(uAir,ivec2(i+1,2),0).xyz,f);}
void put_(vec3 W,vec3 M,inout float s,inout vec4 A,inout vec3 q,inout vec3 n){vec3 c,r,u;s=0.;for(int i=0;i<3;i++){roadFrame(s,c,r,u);s-=dot(cross(r,u),W-c);}roadFrame(s,c,r,u);vec3 b=cross(r,u);A=vec4(dot(r,W-c),dot(u,W-c),A.z,0.);q=vec3(0.,0.,dot(b,W-c));n=vec3(dot(r,M),dot(u,M),dot(b,M));}
void beside(vec3 p,inout float s,inout vec4 A,inout vec3 q,inout vec3 n){vec3 c,r,u;boardFrame(p.z,c,r,u);vec3 b=cross(r,u);put_(c+r*(p.x+q.x)+u*(p.y+q.y)+b*q.z,r*n.x+u*n.y+b*n.z,s,A,q,n);}
`;
// GLSL: from 0 to 1 while one of these rides lasts, `late` seconds later than the ride.
export const riding = (list, late = '0.') => `sat(${list.map(m => `smoothstep(${(m.from / SPEED - .1).toFixed(2)},${(m.from / SPEED + 1.3).toFixed(2)},uCam/uSpeed-(${late}))*(1.-smoothstep(${(m.to / SPEED - 1.3).toFixed(2)},${(m.to / SPEED).toFixed(2)},uCam/uSpeed-(${late})))`).join('+') || '0.'})`;
export const watch = w => { w.uniforms.uAir = shared.uPath; w.glsl += HIDES; w.move += HIDES; };
// Thrown water, for paint: a sheet with streaks that gets thin, tears open and ends in drops. vU has the seconds since it was thrown, 0 at its foot to 1 at its edge, and a place along it.
export const SHEET = (deep, light) => `float T=vU.x,v=vU.y,g=vU.z,st=noise(vec2(g*1.5,v*1.5-T*1.1))*.44+noise(vec2(g*4.6,v*3.4-T*1.9))*.34+noise(vec2(g*13.,v*9.-T*3.))*.22,body=st+.26-smoothstep(.15,2.1,T)*(.40+.30*v)-.20*v*v*v;if(T<=.02||body<.05||hides(vW))discard;float foam=max(smoothstep(.02,.07,v-.80-.50*(st-.5)),max(smoothstep(.13,.08,body),smoothstep(.60,.66,st)*.75));
  col=mix(${deep}*(.62+.55*v+.30*st),${light},foam)*mix(.66,1.,smoothstep(4.,44.,vS));a=mix(.58,.88,foam)*smoothstep(.02,.20,T)*smoothstep(3.1,2.0,T);`;
export const DROP = (deep, light) => `float up=.5+.5*N.y,rim1=pow(1.-abs(dot(N,V)),2.);col=(mix(${deep}*.9,${light},.30+.45*up+.35*rim1)+${light}*.6*pow(sat(dot(N,normalize(vec3(-.45,.7,.5)))),8.))*mix(.62,1.,smoothstep(4.,40.,vS));`;
// A drop that gets longer the faster it falls. v is its speed when it was thrown, and R.x says when.
export const FALLING = `vec3 w0=vec3(v.x,v.y-9.8*T,-v.z),w1=normalize(w0);q=position*B.x;q+=w1*dot(q,w1)*min(2.4,length(w0)*.10);`;
// Water that the board pushes aside where it comes down: a wing of water on both sides of it, and the drops that fly off. It starts a moment ahead of the player, because the
// board pushes the air before it. `x` is how far from the middle the water begins, and `level` how high it lies.
export function splash(w, ride, { x, level, deep, light, lead = 1.35, low, order = 4, more = 110 }) {
  const r = rand(4711), sheets = [], drops = [], place = d => ride.meet(d)[2];
  for (const { from, to, strong } of landings(ride, low)) {
    const n = Math.ceil((to - from) / 7), at = i => from + (to - from) * i / n, power = d => { const k = (d - from) / (to - from); return strong * Math.min(1, .15 + k * 6) * (1 - k) ** .8; };
    for (let i = 0; i < n; i++) for (const s of both) { const [a, b] = [at(i), at(i + 1)]; sheets.push({ at: [s * x, level, place(a), 0], size: [1, power(a), place(b) - place(a), power(b)], r: [a / SPEED - lead, b / SPEED - lead, place(a), s] }); }
    for (let i = 0; i < more * (.4 + .6 * strong); i++) { const d = from + (to - from) * r() ** 1.5, s = both[i % 2]; drops.push({ at: [s * (x + r() * 1.5), level, place(d), 0], size: [.07 + r() ** 2 * .22, 0, 0, 0], r: [d / SPEED - lead + r() * .12, (8 + 8 * r()) * Math.sqrt(power(d)), s * (2.5 + 6.5 * r()), r() * 9 - 2] }); }
  }
  if (!sheets.length) return [];
  return [prop(w, { shape: sheet((u, v) => [0, v, u], 10, 7), loop: 0, clear: true, double: true, order, items: sheets, vertex: `float u1=position.z,v1=position.y,d=A.z+u1*B.z,T=uCam/uSpeed-mix(R.x,R.y,u1),a1=sqrt(mix(B.y,B.w,u1)),j=noise(vec2(d*.23,R.w*5.+9.)),k1=noise(vec2(d*.70,R.w*9.+3.)),t1=max(T,0.);
    q=vec3(R.w*a1*(1.6+2.4*j+(2.+1.5*k1)*v1)*t1,max(0.,v1*a1*(9.5+6.5*j+2.4*k1)*t1-4.9*t1*t1),-u1*B.z);n=normalize(vec3(-R.w,.5,0.));vU=vec3(T,v1,d);if(T>3.2)s=-99.;`, paint: SHEET(deep, light) }),
    prop(w, { shape: pearl(1), loop: 0, items: drops, vertex: `float T=uCam/uSpeed-R.x;vec3 v=vec3(R.z,R.y,R.w),o=thrown(v,T);if(T<0.||o.y<-.5)s=-99.;${FALLING}A.x+=o.x;A.y+=o.y;s+=o.z;`, paint: DROP(deep, light) })];
}
// A round splash: a crown of water around a place, and the drops that fly out of it. places: { at: [x, y, d], t: when, wide and long: how big the hole is, high: how fast the water
// goes up, road: 1 if the road runs through it, which stays free then }.
export function crown(w, places, { deep, light, order = 4, more = 60 }) {
  if (!places.length) return []; const r = rand(977), drops = places.flatMap(p => Array.from({ length: more }, () => { const a = r() * Math.PI * 2, out = 2 + 8 * r(), x = Math.cos(a) * (p.wide + 1), road = p.road && Math.abs(p.at[0] + x) < 9; return { at: [p.at[0] + (road ? Math.sign(x) * 9 : x), p.at[1], p.at[2] + Math.sin(a) * (p.long + 1), 0], size: [.10 + r() ** 2 * .34, 0, 0, 0], r: [p.t + r() * .2, p.high * (.45 + .75 * r()), Math.cos(a) * out, Math.sin(a) * out] }; }));
  return [prop(w, { shape: sheet((u, v) => [u, v, 0], 64, 7), loop: 0, clear: true, double: true, order, items: places.map(p => ({ at: [...p.at, 0], size: [p.wide, p.high, p.long, p.road || 0], r: [p.t, r(), 0, 0] })), vertex: `float T=uCam/uSpeed-R.x,t1=max(T,0.),an=position.x*TAU,v1=position.y,j=noise(vec2(cos(an),sin(an))*2.3+R.y*9.),k1=noise(vec2(cos(an),sin(an))*6.+R.y*5.),out1=(1.5+3.5*j+2.5*v1)*t1,h1=max(0.,v1*B.y*(.62+.60*j+.25*k1)*t1-4.9*t1*t1);
    q=vec3(cos(an)*(B.x+out1),h1,sin(an)*(B.z+out1));if(B.w>.5)q.y*=smoothstep(6.5,11.,abs(A.x+q.x));n=vec3(cos(an),.4,sin(an));vU=vec3(T,v1,an*max(B.x,B.z)*.8);if(T>3.2)s=-99.;`, paint: SHEET(deep, light) }),
    prop(w, { shape: pearl(1), loop: 0, items: drops, vertex: `float T=uCam/uSpeed-R.x;vec3 v=vec3(R.z,R.y,R.w),o=thrown(v,T);if(T<0.||o.y<-.5)s=-99.;${FALLING}A.x+=o.x;A.y+=o.y;s+=o.z;`, paint: DROP(deep, light) })];
}
