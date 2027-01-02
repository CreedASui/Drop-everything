// Inside a giant's harpsichord. The road runs along its keyboard while stone hands play it: keys sink, wooden jacks leap up
// behind them and pluck golden strings. Courtiers waltz on the rail, painted nobles sing, and at the far end a hand as
// big as a castle drums its fingers over the road.
// On the rides: a page of the score unrolls in front of the board, and the wind shakes the notes off it, so that they hop over the keys. Where
// the board rolls, it runs around the inside of a barrel of strings and plucks one after the other: every blow races ahead along its string and
// throws the couples up that waltz on it. And when the board jumps, the giant tries to catch it like a fly, and is a little too late.
import * as THREE from 'three';
import { world, prop, strip, sky, rand, visits, SPEED } from '../shaders.js';
import { kit, box, ball, hoop, taper, sheet, stalk, finger, pearl, bead, turned, loft } from '../kit.js';
import { moves } from '../rides.js';
import { hand, bird, FEATHERS, FLAP, leader } from './giants.js';
import { FLIES } from './crown-of-cinders-parts.js';

const PALETTES = [
  // shadow, key light, far glow, lacquer, string light, gold, key tops, wood
  ['#33202e', '#fff1dc', '#b8662c', '#9c1626', '#ffd27a', '#f2b04a', '#f3e6cc', '#5a2c1c'],     // oxblood lacquer and beeswax
  ['#141a33', '#dfe8ff', '#1a3fae', '#122a78', '#58d4ff', '#d9a45a', '#1c2030', '#171724'],     // burnt ebony and electric cobalt
];
const TAU = Math.PI * 2, KEYS = 119, KEY = 300 / KEYS, FRONT = 7.7, LONG = 11.3, WALL = 34, both = [-1, 1];
// Where the hands beside the road sit, which side they play on, and which finger holds which key next to it.
const HANDS = [{ key: 14, side: 1 }, { key: 44, side: -1 }, { key: 74, side: 1 }, { key: 104, side: -1 }], HELD = [[-2, 2], [-1, 1], [0, 0]], NEAR = 11.5, FAR = 44;

// Used by everything that moves with the music. down(k): is finger or key k pressed? It changes eight times a bar.
const MOVE = /* glsl */`
float down(float k){float e=uBar*8.,i=floor(e);return mix(step(.52,hash(i*1.31-1.31+k*7.7)),step(.52,hash(i*1.31+k*7.7)),smoothstep(.0,.30,fract(e)));}
// The jacks rise in broad waves that run down the road, and higher when the crowd goes wild.
float leap(float d,float side,float k){float w=sin(TAU*(uBar*2.-d*.0100+side*.25));return pow(max(w,0.),5.)*(.35+.9*uLife)*(.6+.4*hash(k));}
`;
// For the rides.
const RIDES = /* glsl */`
// A blow runs along a string both ways, and comes back upside down from its ends. z: a place on the string, z0: where it was hit, L: how long it is, t: seconds since then.
float bump(float x,float P){x-=P*floor(x/P+.5);return exp(-x*x*.05);}
float struck(float z,float z0,float L,float t){float a=z-150.*t,b=z+150.*t,P=2.*L;return .5*(bump(a-z0,P)-bump(a+z0,P)+bump(b-z0,P)-bump(b+z0,P))*exp(-t*.42);}
// How high something is that flies up with the speed v from the height h, and bounces on the keys.
float bounces(float h,float v,float T){float t1=(v+sqrt(v*v+19.6*h))/9.8;if(T<t1)return h+v*T-4.9*T*T;T-=t1;float k=(9.8*t1-v)*.5;for(int i=0;i<4;i++){float f=k/4.9;if(T<f)return k*T-4.9*T*T;T-=f;k*=.55;}return 0.;}
// The wind of the board in the torn page: how far a point moves to the side, up and away. low: 0 at the top and 1 at the bottom, e: 1 at the tear and 0 at the outer edge, T: seconds since the board came by.
vec3 flaps(float low,float e,float T){float b=smoothstep(-1.5,-.15,T)*exp(-max(T,0.)*.7),k=b*low*(.35+.65*e),f=sin(low*7.-uTime*9.+e*2.)*.5+sin(low*13.-uTime*14.)*.25;return vec3(k*4.5+b*low*f*.5,k*k*5.,k*12.+b*low*f*1.6+.35*low*sin(uTime*1.3+low*4.));}
`;
const LIGHT = /* glsl */`
#define UPWARD (transpose(uSky)*vec3(0.,1.,0.))
vec3 lit(vec3 c,vec3 N,float h){N=uSky*N;float up=N.y*.5+.5;return c*(uP[0]*(.55+.65*up)+uP[1]*(.10+.80*sat(dot(N,normalize(vec3(-.50,.66,.56)))))+uP[2]*.18*sat(.35-.65*N.y)+uP[5]*.15*exp(-max(h,0.)*.14));}
vec3 gild(vec3 N,vec3 V,float h){return lit(uP[5],N,h)*1.05+mix(uP[5],vec3(1.),.35)*pow(sat(dot(uSky*reflect(-V,N),normalize(vec3(-.45,.60,.66)))),12.)*.9;}
vec3 stone(vec3 p){float n=noise3(p*.35)*.5+noise3(p*1.15)*.32+noise3(p*4.1)*.18;return mix(uP[0]*1.1+vec3(.10),uP[1]*.42+vec3(.20),n);}
float cracks(vec3 p){return smoothstep(.030,.0,abs(noise3(p*.50+3.)-.5))*smoothstep(.34,.66,noise3(p*.19+9.));}
float rounded(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
// A curl of carved leaves inside a circle with radius 1.
float curl(vec2 p){float r=length(p),a=atan(p.y,p.x)/TAU,k=abs(fract(log2(max(r,.03))*1.30-a)-.5);return smoothstep(.19,.10,k-.05*sin(a*TAU*9.)*r)*smoothstep(1.02,.94,r)*step(.05,r);}
vec3 wood(vec2 p,float seed){float g=noise(vec2(p.x*.55+seed*17.,p.y*5.))*.6+noise(vec2(p.x*1.7,p.y*19.)+seed*9.)*.4;return uP[7]*(.62+.95*g);}

// A noble, painted in oil. p runs from -1 to 1. The eyes follow the player, and the mouth sings along.
vec3 portrait(vec2 p,float id,vec3 V){
 vec3 c=mix(uP[7]*.35,uP[7]*1.3+uP[2]*.12,smoothstep(1.2,.1,length(p-vec2(-.25,.25))))*(.8+.4*noise(p*9.+id*7.));float fat=.85+.35*hash(id*3.1),tall=.9+.25*hash(id*5.7);
 vec2 b=p-vec2(0.,-1.12);if(length(b*vec2(1.15/fat,1.25))<.86){c=mix(uP[3],uP[7]*2.2,step(.5,hash(id*9.)))*(.55+.35*noise(p*vec2(16.,5.)));c=mix(c,uP[5],smoothstep(.05,.02,abs(abs(b.x)-.16-.10*b.y)));if(length(b-vec2(.34,.42))<.10)c=uP[5]*1.2;}
 float hair=1e3;for(int i=0;i<7;i++){float a=(float(i)-3.)*.62;vec2 o=vec2(sin(a)*.40*fat,.18+cos(a)*.44*tall);hair=min(hair,length(p-o)-.21);}hair+=.045*sin(p.y*34.+sin(p.x*21.)*1.6);vec3 wig=mix(vec3(.82,.79,.74),vec3(.36,.19,.10),step(.55,hash(id*7.3)));
 if(hair<0.)c=wig*(.48+.55*smoothstep(-.20,.0,hair)+.12*sin(p.y*40.))*(.75+.5*sat(.5-p.x));
 vec2 f=(p-vec2(0.,.10))/vec2(.265*fat,.36*tall);if(length(p-vec2(0.,-.34))<.24)c=vec3(.86,.83,.76)*(.66+.34*sin(atan(p.x,p.y+.34)*17.));
 if(length(f)<1.){vec3 skin=mix(vec3(.93,.70,.54),vec3(.48,.29,.19),step(.72,hash(id*11.)));c=skin*(.55+.62*sat(.72-f.x*.55));c=mix(c,skin*vec3(1.,.55,.5),.55*smoothstep(.34,.1,length(vec2(abs(f.x)-.52,f.y+.22))));
  vec2 look=clamp(V.xy*vec2(.10,.07),-.055,.055),e=vec2(abs(f.x)-.40,f.y-.12);if(length(e*vec2(1.,1.9))<.17){c=vec3(.88,.86,.80);vec2 pu=vec2(f.x-sign(f.x)*.40,f.y-.12)-look*2.2;if(length(pu)<.085)c=vec3(.03,.02,.02);}
  if(abs(e.y-.20-.08*e.x)<.035&&abs(e.x)<.20)c=wig*.45;if(abs(f.x-.06+.10*f.y)<.03&&f.y<.08&&f.y>-.32)c*=.72;float m=.03+.20*uMusic.y;if(length((f-vec2(0.,-.55))/vec2(.24-.08*uMusic.y,m))<1.)c=vec3(.30,.04,.05);}
 return c*1.15;}
// A landscape with a castle at sunset.
vec3 view(vec2 p,float id){float sunx=hash(id*3.3)-.5;vec3 c=mix(uP[2]*1.3,uP[7]*1.1+uP[4]*.10,smoothstep(-.3,1.,p.y));c+=uP[4]*.9*smoothstep(.20,.17,length(p-vec2(sunx,.16)))+uP[2]*.5*exp(-length(p-vec2(sunx,.16))*3.);c=mix(c,uP[1]*.55,smoothstep(.56,.70,noise(vec2(p.x*2.2+id*9.,p.y*7.)))*.6);
 float far=-.10+.14*noise(vec2(p.x*3.+id*5.,1.)),near=-.42+.20*noise(vec2(p.x*2.+id*8.,4.));vec2 k=p-vec2(.38-sunx*.6,far+.02);float keep=min(rounded(k-vec2(0.,.10),vec2(.13,.15),.01),min(rounded(k-vec2(-.13,.16),vec2(.04,.24),.01),rounded(k-vec2(.13,.18),vec2(.045,.28),.01)));
 if(keep<0.)c=uP[0]*.9+uP[4]*step(.35,hash2(floor(k*26.)))*step(.3,fract(k.y*26.))*.5;if(p.y<far)c=mix(uP[0],uP[2],.35)*(.8+.4*noise(p*12.));if(p.y<near){c=uP[7]*(.5+.5*noise(p*vec2(30.,12.)));}float tr=length((p-vec2(-.55+.3*sunx,near+.28))*vec2(1.,.8))-.24-.06*noise(p*18.);if(tr<0.)c=uP[7]*(.35+.6*sat(-tr*5.));if(abs(p.x+.55-.3*sunx)<.03&&p.y<near+.2&&p.y>near-.1)c=uP[7]*.4;return c;}
`;

const natural = () => kit([[taper(LONG, .95, KEY * .95, LONG - .04, KEY * .90, LONG / 2, -.48, 0), 0], [box(.22, 1.15, KEY * .93, -.10, -.62, 0), 1]]);
const sharp = () => kit([[taper(7.1, 1.05, 1.34, 6.75, 1.02, 7.7, .50, 0, 0), 0], [taper(6.7, .12, 1.0, 6.6, .92, 7.72, 1.08, 0), 1]]);
// A jack: a slip of wood with a tongue, a quill that plucks the string, and a flag of red felt.
const jack = () => kit([[box(.44, 6.6, 1.62, 0, 2.8, 0), 0], [box(.16, 2.5, .66, -.28, 4.3, 0), 1], [pearl(.13, -.32, 3.3, 0), 2], [stalk([-.2, 5.2, 0], [-1.3, 5.36, 0], .13, .10, 5), 3], [finger([-1.3, 5.36, 0], [-2.6, 5.48, 0], .10, 5), 3], [sheet((u, v) => [-.5 - v * 1.5, 5.3 + v * .14 + (u - .5) * .5 * Math.sin(v * 3), .02], 1, 4), 3], [taper(.62, 1.2, .56, .5, .46, 0, 6.2, .58), 4], [taper(.62, 1.2, .56, .5, .46, 0, 6.2, -.58), 4], [box(.46, .18, 1.64, 0, 1.5, 0), 2]]);
// A lady and a gentleman, carved from wood, who waltz.
function couple() {
  const lady = (x, z) => [[turned([[.98, 0], [1.0, .10], [.80, .55], [.48, 1.05], [.20, 1.40], [.27, 1.66], [.22, 1.92], [.07, 2.05]], 14).translate(x, 0, z), 1], [turned([[1.02, .08], [1.05, .15], [.98, .20]], 14).translate(x, 0, z), 5], [ball(.20, x, 2.24, z, 9), 2], [turned([[.17, 2.28], [.27, 2.40], [.25, 2.75], [.14, 3.0], [0, 3.06]], 10).translate(x, 0, z - .04), 3], [pearl(.07, x + .1, 3.08, z), 5], [stalk([x + .2, 1.84, z], [x + .5, 2.05, z + .55], .08, .06, 5), 1], [stalk([x - .2, 1.84, z], [x - .3, 1.95, z + .7], .08, .06, 5), 1]];
  const lord = (x, z) => [[stalk([x - .13, 0, z], [x - .12, .95, z], .08, .12, 6), 6], [stalk([x + .13, 0, z], [x + .12, .95, z], .08, .12, 6), 6], [turned([[.48, .62], [.40, .95], [.26, 1.30], [.31, 1.72], [.24, 1.98], [.08, 2.08]], 12).translate(x, 0, z), 4], [ball(.20, x, 2.28, z, 9), 2], [ball(.25, x, 2.36, z + .06, 8), 3], [turned([[.44, 2.52], [.20, 2.56], [.18, 2.72], [0, 2.76]], 3).translate(x, 0, z), 4], [stalk([x + .28, 1.86, z], [x + .34, 1.80, z - .55], .085, .06, 5), 4], [stalk([x - .28, 1.86, z], [x - .48, 2.02, z - .5], .085, .06, 5), 4], [box(.10, .5, .04, x, 1.55, z + .30), 5]];
  return kit([...lady(0, -.58), ...lord(0, .58), [turned([[1.5, -.25], [1.5, -.05], [1.35, 0], [0, 0]], 18), 5]]);
}
const page = () => sheet((u, v) => [(u - .5) * 1.5, (v - .5) * 2.1, .22 * Math.sin(v * 3.4) + .12 * Math.cos(u * 4)], 3, 6);
const sconce = () => kit([[turned([[.0, -1.3], [.28, -1.0], [.12, -.5], [.42, 0], [.2, .4], [.1, .5]], 9), 0], ...[-1, 0, 1].flatMap(k => [[loft([[0, -.2, 0], [k * .7, -.5, .5], [k * 1.35, .2, .75], [k * 1.35, .6, .75]], () => .07, { sides: 5, steps: 8 }), 0], [turned([[.05, .6], [.26, .66], [.26, .74], [.1, .76]], 9).translate(k * 1.35, 0, .75), 0], [stalk([k * 1.35, .74, .75], [k * 1.35, 1.7 + (k ? 0 : .5), .75], .12, .11, 7), 1], [pearl(.14, 0, 0, 0).scale(1, 2.1, 1).translate(k * 1.35, 1.98 + (k ? 0 : .5), .75), 2]])]);

export function royalJack(song) {
  // The board jumps between the hands, rolls under the strings, and whips when one of them snaps.
  const fly = moves(song, 'royalJack', [{ bar: 1, beats: 5, up: 7, visit: 0 }, { bar: 3, shake: 1.1, visit: 1 }, { bar: 4, beats: 5, up: 8, visit: 1 }, { bar: 2, beats: 8, up: 12, spin: 1, visit: 2 }, { bar: 6, beats: 4, up: 7, visit: 2 }]);
  const stays = visits(song, 'royalJack'), leans = (stays[1]?.t ?? -99) + 7.44, r = rand(1709), w = world({
    palettes: PALETTES, fog: [78, 268], ride: fly, board: 'mix(uP[4],uP[5],step(0.,x))',
    haze: `return mix(uP[2],uP[7]*.9+uP[0]*.5,smoothstep(.02,.42,d.y));`,
    turn: d => .15 * Math.sin(d * .0047) + .05 * Math.sin(d * .0161), climb: d => .05 * Math.sin(d * .0073) + .025 * Math.sin(d * .019),
    bank: d => .05 * Math.sin(d * .0087 + 1) + .62 * Math.exp(-(((d - leans * SPEED) / (SPEED * 1.05)) ** 2)),      // on the second visit a string snaps and the whole gallery leans
  });
  w.glsl += LIGHT; w.move = MOVE + FLIES + RIDES;
  const FLAME = `mix(vec3(1.,.66,.26),uP[4],.35)*(1.9+.5*sin(uTime*11.+vR.x*40.+vU.x*9.))*mix(.55,1.,passing(vS))`, HIT = k => `hitLight(0.,vS,1.)*${k}`;
  const held = new Map(); for (const h of HANDS) for (const [k, i] of HELD) held.set(`${h.side} ${h.key + k}`, i + 1);

  // The floor: red felt next to the road, and the soundboard behind the keys, painted with flowers and a golden rose.
  strip(w, { left: -WALL - 1, right: WALL + 1, y: -.75, across: 8, paint: `
    float e=abs(x);if(e<7.7){col=lit(uP[3]*(.55+.25*noise(vec2(x,d)*7.)),UPWARD,.5);vec2 pn=vec2(e-6.5,(fract(d/1.26)-.5)*1.26);float pl=length(pn);col=mix(col,uP[5]*(.45+.75*smoothstep(.16,.02,length(pn-vec2(-.05,.05)))),smoothstep(.19+.01*abs(s)*.1,.13,pl));col=mix(col,uP[5]*.8,smoothstep(.10,.05,abs(e-5.05)));}
    else{col=lit(mix(wood(vec2(d,x),.3),uP[6]*.55,.45),UPWARD,.6);vec2 g=vec2(x,d)/3.4,i=floor(g),f=fract(g)-.5-.28*(vec2(hash2(i),hash2(i+9.))-.5);float h=hash2(i+4.),l=length(f),an=atan(f.y,f.x);if(h>.42&&e>20.){float pet=.24*(.62+.38*cos(an*5.+h*9.));vec3 fl=h>.8?uP[3]*1.3:h>.6?uP[4]*.8:uP[5];col=mix(col,uP[7]*1.1,smoothstep(.02,.0,abs(f.x+.1*sin(f.y*9.))-.01)*step(f.y,0.));col=mix(col,fl,smoothstep(.02,-.02,l-pet));col=mix(col,uP[5],smoothstep(.055,.045,l));}
     vec2 o=vec2(e-27.,mod(d,150.)-75.);float R=length(o);if(R<5.4){float a2=atan(o.y,o.x),k=abs(fract(a2/TAU*12.)-.5),lace=smoothstep(.10,.04,abs(R-2.2-1.2*cos(a2*12.)*.5))+smoothstep(.10,.04,abs(R-3.9+.8*cos(a2*12.)))+smoothstep(.14,.06,abs(R-5.1))+smoothstep(.05,.02,k*R*.3);col=mix(vec3(.01),uP[5]*(.8+.5*uLife*uPulse.z),sat(lace));}}
    col*=1.-.55*smoothstep(7.4,8.2,e)*smoothstep(21.5,19.,e);col+=hitLight(0.,s,1.)*exp(-e*.07)*.18;` });
  strip(w, { left: -4.7, right: 4.7, y: 0, clear: true, order: 3, paint: `
    float e=abs(x),ln=fwidth(x),b=d/5.,f=abs(fract(b)-.5);col=mix(uP[7],uP[0],.5)*(.16+.20*noise(vec2(x*9.,d*.5+floor(b)*7.)));a=.88;col+=uP[5]*.30*smoothstep(.485,.497,f)*smoothstep(110.,30.,s)+uP[5]*.5*laneLines(x,ln);
    col+=uP[4]*.10*pow(sat(.5+.5*sin(x*6.+sin(d*.05)*2.)),9.)*smoothstep(4.,60.,s);float on=step(s,uMeter*150.);col+=mix(uP[4],uP[5],on)*smoothstep(.2+ln,.05,abs(e-4.5))*(1.+1.8*on);col+=hitLight(x,s,0.);` });

  // The keyboard. Keys under a finger go down with it, and the others with the waves of the jacks.
  const naturals = [], sharps = [], jacks = []; for (let i = 0; i < KEYS; i++) for (const s of both) {
    const d = (i + .5) * KEY, turn = s > 0 ? 0 : Math.PI, by = held.get(`${s} ${i}`) || 0; naturals.push({ at: [s * FRONT, -.15, d, turn], size: [1, 1, 1, 0], r: [r(), s, by, i] }); jacks.push({ at: [s * 20.3, 1.2, d, turn], size: [1, 1, 1, 0], r: [r(), s, by, i] });
    if ([0, 1, 3, 4, 5].includes(i % 7)) { sharps.push({ at: [s * FRONT, -.15, d + KEY / 2, turn], size: [1, 1, 1, 0], r: [r(), s, 0, i + .5] }); jacks.push({ at: [s * 22.1, 1.7, d + KEY / 2, turn], size: [1, 1, .8, 0], r: [r(), s, 0, i + .5] }); }
  }
  const DIP = `float dip=R.z>.5?down(R.z-1.+(R.y<0.?5.:0.)):leap(A.z,R.y,R.w);`, SINK = DIP + `q.y+=position.x*.155-dip*.95*(1.-position.x/${LONG});`;
  prop(w, { shape: natural(), items: naturals, vertex: SINK, paint: `
    float top=step(.5,(uSky*N).y),fr=step(vU.x,-.02);vec2 p=vec2(vU.x,vU.z);vec3 c=uP[6]*(.80+.26*noise(p*vec2(.9,7.)+vR.x*30.));float side=smoothstep(.93,.86,abs(vU.z)/${(KEY * .475).toFixed(3)});c*=mix(.55,1.,side);if(top>.5)c=mix(c,uP[7]*.6,.7*max(smoothstep(.05,.02,abs(vU.x-4.05)),smoothstep(.05,.02,abs(vU.x-4.35))));
    col=lit(c,N,1.)*(top>.5?1.:.55);if(is(vPart,1.)){vec2 q=vec2(vU.z/${(KEY * .46).toFixed(3)},(vU.y+.62)/.55);float ar=abs(length(vec2(q.x,max(q.y+.1,0.)))-.66);col=mix(lit(uP[7]*1.3,N,1.),gild(N,V,1.),max(smoothstep(.13,.06,ar),step(.86,abs(q.y))));}
    col+=uP[4]*(1.-side)*top*(.10+.55*uLife)*(vR.z>.5?1.:.35)+${HIT('.30')}*(.5+.5*top);col*=mix(.62,1.,smoothstep(-4.,26.,vS));` });
  prop(w, { shape: sharp(), items: sharps, vertex: SINK, paint: `vec3 c=is(vPart,1.)?mix(uP[7]*.5,uP[1]*.55,step(1.2,uP[6].b/max(uP[6].r,.01))*.55):uP[7]*(.42+.3*noise(vU.xz*vec2(1.,9.)));col=lit(c,N,1.5)+vec3(1.)*uP[1]*pow(sat(dot(reflect(-V,N),normalize(vec3(-.3,.7,-.6)))),16.)*.35+${HIT('.16')};` });
  prop(w, { shape: jack(), items: jacks, double: true, vertex: DIP + `q.y+=dip*1.6;`, paint: `
    vec3 F=dot(N,V)<0.?-N:N,c=mix(wood(vec2(vU.y*.5,vU.z),vR.x)*1.5,uP[6]*.62,.42);if(is(vPart,1.))c=uP[6]*.95;if(is(vPart,3.))c=mix(uP[7]*.3,uP[1]*.8,smoothstep(-1.7,-2.3,vU.x));if(is(vPart,4.))c=uP[3]*(.85+.3*noise(vU.yz*9.));col=lit(c,F,vQ.y*.35);if(is(vPart,2.))col=gild(F,V,3.);col+=${HIT('.16')};col*=mix(.62,1.,smoothstep(-4.,26.,vS));` });
  // A spark on the string when a jack plucks it.
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), glow: true, order: 6, items: jacks.map(j => ({ ...j, at: [Math.sign(j.at[0]) * (Math.abs(j.at[0]) - 2.6), 6.9 + j.at[1], j.at[2], 0] })), vertex: DIP + `A.y+=dip*.8;q=vec3(position.xy*3.*smoothstep(.25,.9,dip),0.);`, paint: `vec2 p=vU.xy*2.;float l=length(p);col=uP[4]*(smoothstep(1.,.0,l)*.16+exp(-abs(p.x)*18.)*exp(-abs(p.y)*3.)+exp(-abs(p.y)*18.)*exp(-abs(p.x)*3.))*(.35+.9*uLife)*mix(.25,1.,passing(vS));` });

  // The jack rail: one long gilded beam over the jacks, with a waltz on top.
  const rail = [], dancers = []; for (let i = 0; i < 30; i++) for (const s of both) rail.push({ at: [s * 21.2, 10.5, i * 10 + 5, s > 0 ? 0 : Math.PI], size: [1, 1, 1, 0], r: [r(), s, i, 0] }); for (let i = 0; i < 17; i++) for (const s of both) dancers.push({ at: [s * 20.9, 11.65, i * 300 / 17 + 4, r() * 6], size: [1.55, 1.55, 1.55, 0], r: [r(), s, i, r()] });
  prop(w, { shape: kit([[box(3.3, 1.9, 10.05, 0, 0, 0), 0], [box(3.8, .3, 10.05, 0, .98, 0), 1], [box(3.7, .25, 10.05, 0, -.95, 0), 1], [box(2.9, .4, 10.05, 0, -1.25, 0), 2]]), items: rail, paint: `
    vec2 p=vec2(vU.z,vU.y);vec3 c=uP[3]*(.55+.3*noise(p*vec2(.8,6.)));col=lit(c,N,3.);if(is(vPart,0.)&&abs((uSky*N).x)>.5){float i=floor(p.x/1.67),s2=mod(i,2.)*2.-1.;vec2 f=vec2((fract(p.x/1.67)-.5)*1.67*s2,p.y)/.80;float o=curl(f);col=mix(col,gild(N,V,3.),o);}if(is(vPart,1.))col=gild(N,V,3.)*(.8+.3*step(.5,fract(p.x*1.2)));if(is(vPart,2.))col=lit(uP[3]*.9,N,3.);col+=${HIT('.14')};` });
  prop(w, { shape: couple(), items: dancers, double: true, vertex: `yaw+=uBar*TAU*.5*(R.z*.5-floor(R.z*.5)>.2?1.:-1.);q.y+=abs(sin(uBar*TAU*1.5+R.x*3.))*.10*(.4+uLife);q.x+=sin(uBar*TAU*1.5+R.x*3.)*.05*q.y;`, paint: `
    vec3 F=dot(N,V)<0.?-N:N,a1=hash(vR.x*71.)<.5?uP[3]:uP[4]*.8,a2=hash(vR.x*37.)<.5?uP[6]:uP[2];float fold=.75+.25*sin(atan(vU.x,vU.z+(vU.z<0.?.58:-.58))*13.);vec3 c=is(vPart,1.)?a1*fold:is(vPart,4.)?a2*.8*fold:is(vPart,2.)?vec3(.92,.70,.52):is(vPart,3.)?vec3(.84,.81,.76)*(.7+.3*sin(vU.y*40.)):vec3(.85,.82,.76);col=is(vPart,5.)?gild(F,V,2.):lit(c,F,2.)*1.15+${HIT('.18')};` });

  // The strings: a canopy of gold on both sides. Each one blurs when it sounds.
  const STRINGS = `float e=abs(x),n=(e-9.)/.92,w=fwidth(n),id=floor(n),f=fract(n)-.5,band=e<20.?uMusic.z:uMusic.y,ring=pow(sat(.5+.5*sin(uBar*TAU*2.-id*.72+(x>0.?1.:0.))),4.),amp=(.02+.34*ring*band*(.5+uLife))*abs(sin(d*.085+id*1.7));
    float line=smoothstep(.075+w,.0,abs(abs(f)-amp))*min(1.,.15/(.02+w)),blur=smoothstep(amp+.03,amp-.03,abs(f))*.25*step(.05,amp);col=mix(uP[4],uP[5],hash(id)*.5)*(line*(.85+1.1*ring*uLife)+blur)*smoothstep(-6.,30.,s)*smoothstep(8.6,10.,e);`;
  for (const s of both) strip(w, { left: s > 0 ? 8.6 : -25, right: s > 0 ? 25 : -8.6, y: 0, across: 5, glow: true, order: 5, height: '12.4+max(0.,abs(x)-9.)*.40', paint: STRINGS });

  // The case: lacquer, gold frames, and portraits whose eyes follow the player.
  const PANEL = 18.75, panels = [], lamps = []; for (let i = 0; i < 16; i++) for (const s of both) { panels.push({ at: [s * WALL, -1, (i + .5) * PANEL, -s * Math.PI / 2], size: [PANEL + .05, 40, 1, 0], r: [i * 2 + (s > 0 ? 1 : 0), s, 0, 0] }); lamps.push({ at: [s * (WALL - .6), 19.5, i * PANEL, -s * Math.PI / 2], size: [1.7, 1.7, 1.7, 0], r: [r(), s, 0, 0] }); }
  prop(w, { shape: new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), items: panels, paint: `
    vec2 p=vec2(vQ.x,vQ.y-22.8),q=abs(p);vec3 c=uP[3]*(.34+.26*noise(vQ.xy*vec2(.6,.2)+vR.x)+.10*noise(vQ.xy*4.));float gold=0.,o=rounded(p,vec2(7.9,13.2),1.6);gold=max(smoothstep(.30,.18,abs(o)),smoothstep(.12,.05,abs(o+.75)));vec2 m=q-vec2(5.3,11.0);gold=max(gold,curl(vec2(m.x,m.y)/2.1)*step(o,0.));gold=max(gold,curl(vec2(q.x-1.9,q.y-10.7)/1.7)*step(o,0.)*.9);
    vec2 ov=p/vec2(5.0,7.4);float l=length(ov);gold=max(gold,smoothstep(.10,.05,abs(l-1.08))+smoothstep(.03,.01,abs(l-1.20)));gold=max(gold,smoothstep(.10,.07,abs(fract(atan(ov.y,ov.x)/TAU*40.)-.5))*smoothstep(.05,.03,abs(l-1.14)));gold=max(gold,smoothstep(.34,.28,abs(q.x-9.2)));
    if(vQ.y<1.6||vQ.y>38.2)gold=max(gold,.35+.65*step(.5,fract(vQ.x*.8)));col=lit(c,N,8.)*1.1;col=mix(col,gild(N,V,6.)*1.05,sat(gold));if(l<1.03){vec3 art=mod(vR.x,3.)<1.5?portrait(ov*vec2(.72,1.),vR.x,V):view(ov*vec2(.72,1.),vR.x);col=art*(uP[1]*.50+uP[0]*.5+.25)*(1.-.35*smoothstep(.8,1.03,l));col+=uP[5]*.06;}
    col+=uP[5]*.16*exp(-length((vec2(${(PANEL / 2).toFixed(2)}-q.x,vQ.y-22.5))*vec2(1.,.6))*.42)+${HIT('.16')};` });
  prop(w, { shape: sconce(), items: lamps, paint: `col=is(vPart,2.)?${FLAME}*1.1:is(vPart,1.)?vec3(.95,.90,.78)*(.45+.5*smoothstep(.9,2.2,vU.y)):gild(N,V,1.);` });

  // Hands play beside the road, each a different tune. On the last visit the keys throw them off.
  const ROCK = (S, h) => `vec3 F=dot(N,V)<0.?-N:N,Q=vU/${S.toFixed(1)},P=Q*13.+vR.w*60.,c=stone(P);float ck=cracks(P);col=lit(c*(1.-.6*ck),F,${h});if(vPart>9.5&&vPart<14.5){float y=Q.y+.03*cos(vU.x*${(30 / S).toFixed(2)}),j=min(abs(y-.69),abs(y-.335)),l=smoothstep(.012,.003,abs(j-.0))+smoothstep(.010,.003,abs(j-.026));col*=1.-.55*sat(l)*step(.1,F.z);}
    col+=uP[4]*ck*(.25+1.3*uLife*(.5+.5*uPulse.x)+1.2*uTension);if(vPart>19.5&&vPart<24.5)col=lit(mix(c,uP[1],.35)*1.25,F,${h})+uP[1]*.35*pow(sat(dot(reflect(-V,F),normalize(vec3(-.4,.6,.7)))),9.);
    if(is(vPart,1.)){vec2 g=vec2(atan(vU.x,vU.y)*16.,length(Q)*17.);col=lit(mix(c,uP[1],.35)*1.15,F,${h})*(.75+.35*noise(g));}if(is(vPart,2.)){vec2 f=fract(vec2(atan(F.x,F.y)*2.2,dot(Q,vec3(.3,.8,-.5))*3.4)+.25)*2.-1.;col=mix(lit(uP[3]*(.55+.3*noise3(Q*9.)),F,${h}),gild(F,V,3.)*.9,curl(f*1.1)*.9);}
    if(is(vPart,3.))col=gild(F,V,2.);if(is(vPart,4.))col=uP[3]*(.5+1.2*pow(1.-abs(dot(F,V)),2.))+uP[4]*(.3+.8*uPulse.y);col+=uP[2]*.45*pow(1.-sat(dot(F,V)),3.);`;
  prop(w, { shape: kit(hand(NEAR, [-.62, -.36, -.07, .22, .48], [[.34, 1.30, -1.12], [.95, 2.1, -1.7], [1.9, 3.3, -2.6]])), double: true, items: HANDS.map(h => ({ at: [h.side * 14.6, .5, (h.key + .5) * KEY, 0], size: [h.side, 1, 1, 0], r: [r(), h.side, 0, r()] })), vertex: `
    n.x*=R.y;float k=mod(part,10.),wt=part>19.5?1.:part>9.5?smoothstep(${NEAR.toFixed(1)},${(NEAR * .2).toFixed(1)},position.y):0.,dn=down(k+(R.y<0.?5.:0.)),off=step(1.5,uVisit)*smoothstep(.0,1.8,uStay-R.x);q.y+=wt*((1.-dn)*(2.2+1.4*uLife)-dn*.55);q.z+=wt*(1.-dn)*1.5;q.y+=.5*sin(uBar*TAU*2.+R.x*9.)*(1.-wt)+off*(16.+2.*sin(uTime*1.3+R.x*9.));q.x+=R.y*off*9.;`, paint: ROCK(NEAR, 'vQ.y*.5') + `col+=${HIT('.14')};` });
  // The hand at the far end drums its fingers, and raises them all while the player holds a build-up. The road goes between two of them.
  const steps5 = [-1.02, -.53, .03, .46, .86].map(x => x * FAR), hood = hand(FAR, steps5.map(x => x / FAR), [[.50, 1.50, -1.15], [1.5, 2.5, -1.9], [2.9, 3.9, -3.0]]), mid = -.25 * FAR; steps5.forEach((x, i) => hood.push([box(13.4, 3.4, 40, x, -1.9, 4), 30 + i]));
  prop(w, { shape: kit(hood), loop: 0, double: true, fog: [560, 900], items: [{ at: [-mid, 0, 0, 0], size: [1, 1, 1, 0], r: [0, 1, 2].map(i => (stays[i] || stays[stays.length - 1]).to + 20).concat(.3) }], vertex: `
    s=(uVisit<.5?R.x:uVisit<1.5?R.y:R.z)-uCam;s=s<-40.?-99.:min(s,238.);float k=mod(part,10.),off=step(1.5,uVisit)*smoothstep(.1,2.6,uStay),e=uBar*8.,i=floor(e),on=step(.5,abs(mod(i+k*3.,5.)-2.)-1.),was=step(.5,abs(mod(i-1.+k*3.,5.)-2.)-1.),up=mix(was,on,smoothstep(.0,.42,fract(e)))*(.6+.6*uLife)*(1.-uTension)*(1.-off)+uTension*1.4+off*.5;
    float wt=part>29.5?0.:part>19.5?1.:part>9.5?smoothstep(${FAR.toFixed(1)},${(FAR * .2).toFixed(1)},position.y):0.;q.y+=up*8.*wt;q.z+=up*5.*wt;if(part>29.5)q.y-=(1.-sat(up))*1.5*(1.-off);
    else{vec3 o=vec3(4.,46.,-26.),m=q-o;float tip=-off*.80;m.yz=rot(tip)*m.yz;n.yz=rot(tip)*n.yz;q=o+m;q.y+=off*(18.+3.*sin(uTime*1.1))+uTension*6.+.7*sin(uBar*TAU)*(1.-wt);q.z-=off*26.;}`, paint: ROCK(FAR, 'vU.y*.2') + `
    if(vPart>29.5){float kx=mod(vPart,10.),x=vU.x-(kx<.5?${steps5[0].toFixed(1)}:kx<1.5?${steps5[1].toFixed(1)}:kx<2.5?${steps5[2].toFixed(1)}:kx<3.5?${steps5[3].toFixed(1)}:${steps5[4].toFixed(1)});col=lit(uP[6]*(.85+.2*noise(vU.xz*vec2(.3,2.)))*(1.-.5*smoothstep(5.9,6.5,abs(x))),F,1.);if(F.z>.5)col=mix(lit(uP[7]*1.3,F,1.),gild(F,V,2.),smoothstep(.5,.3,abs(length(vec2(x,vU.y+3.))-2.6)));}
    col=mix(col,haze(normalize(uSky*-V)),.26*smoothstep(60.,230.,vS));` });

  // Wooden songbirds, and pages of the score in the draft.
  const flock = []; for (let i = 0; i < 46; i++) { const s = i % 2 ? 1 : -1; flock.push({ at: [s * (7.5 + r() * 15), 5.5 + r() * 10, r() * 300, 0], size: [1, 1, 1, 0], r: [r(), 9 + r() * 14, r(), r()] }); }
  prop(w, { shape: bird(), items: flock, double: true, vertex: `float up=smoothstep(.30,.75,uLife);s=mod(A.z-uCam+uTime*R.y,uLoop)-26.;q*=mix(.0,1.,up)*1.15;A.y=mix(.5,A.y,up)+sin(uTime*1.1+R.x*20.)*1.1;A.x+=sin(uTime*.7+R.w*20.)*1.6;A.xy=aside(A.xy,s,8.);yaw=0.;` + FLAP, paint: FEATHERS });
  const score = []; for (let i = 0; i < 54; i++) score.push({ at: [(r() - .5) * 46, 5 + r() * 15, r() * 300, 0], size: [1.25, 1.25, 1, 0], r: [r(), r(), r(), r()] });
  prop(w, { shape: page(), items: score, double: true, vertex: `float k=smoothstep(.10,.5,uLife);A.y+=sin(uTime*.9+R.x*30.)*1.2;A.x+=sin(uTime*.5+R.y*30.)*2.5;q*=k;if(abs(A.x)<8.)A.y=max(A.y,13.5);A.xy=aside(A.xy,s,9.);s=mod(A.z-uCam*.9,uLoop)-26.;float a1=uTime*(.5+R.z)+R.x*20.;q.yz=rot(a1*.7)*q.yz;n.yz=rot(a1*.7)*n.yz;q.xz=rot(a1)*q.xz;n.xz=rot(a1)*n.xz;`, paint: `
    vec3 F=dot(N,V)<0.?-N:N,c=mix(uP[6],vec3(.92,.86,.70),.5);float st=fract(vU.y*2.6+.1),ln=step(st,.62)*smoothstep(.022,.012,abs(fract(st*8.)-.5)*.125),nx=floor(vU.x*9.),hh=hash(nx+floor(vU.y*2.6+.1)*13.+vR.x*50.);vec2 h=vec2(fract(vU.x*9.)-.5,(st-.08-.42*hh)*3.4);float nt=smoothstep(.24,.18,length(h*vec2(1.,1.5)))+step(abs(h.x-.17),.04)*step(0.,h.y)*step(h.y,1.1);c=mix(c,vec3(.13,.07,.05),sat(ln*.6+nt*step(st,.62)*step(.25,hh)*step(abs(vU.x),.64)));col=lit(c,F,5.)*1.05;` });
  // One little bird pecks its way out of the cabinet and leads the way through the rest of the song.
  leader(w, r, { shows: 'uVisit<.5?uStay-5.64:uStay+4.' });
  const dust = []; for (let i = 0; i < 240; i++) dust.push({ at: [(r() - .5) * 44, r() * 20, r() * 150, 0], size: [.04 + r() * .06, 0, 0, 0], r: [r(), r(), r(), r()] });
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), items: dust, loop: 150, glow: true, order: 7, fog: [60, 120], vertex: `q=vec3(position.xy*B.x*2.,0.);A.x+=sin(uTime*.4+R.x*40.)*1.2;A.y+=sin(uTime*.3+R.y*40.)*1.2;`, paint: `col=mix(uP[4],uP[5],vR.z)*smoothstep(1.,.0,length(vU.xy)*2.)*(.45+.7*uLife);` });
  // ---- the rides
  const between = (lo, hi) => lo + r() * (hi - lo), K = SPEED / 28, nowhere = [{ at: [0, -99, -9999, 0], size: [1, 1, 1, 0], r: [-9999, 0, 0, 0] }], some = list => list.length ? list : nowhere, jumps = fly.list.filter(m => !m.track && !m.dive && m.up > 5);
  // The barrel of strings: where it lies, and for every string where it is, and when and where the board plucks it.
  const barrels = fly.list.filter(m => m.ride === 'corkscrew').map(m => {
    const L = m.to - m.from, y0 = m.track.high / 2, wide = 9.7, high = y0 + 3.9, from = m.from + .05 * L, long = .9 * L, strings = Array.from({ length: 18 }, (_, j) => { const a = (-32 + j * 14.35) * Math.PI / 180; let best = 9, d = from; for (let u = .06; u < .94; u += .004) { const q = m.from + L * u, [x, y] = fly.meet(q), off = Math.abs(Math.atan2(Math.sin(Math.atan2((y - y0) / high, x / wide) - a), Math.cos(Math.atan2((y - y0) / high, x / wide) - a))); if (off < best) { best = off; d = q; } } return { a, x: wide * Math.cos(a), y: y0 + high * Math.sin(a), d, t: d / SPEED }; });
    return { m, y0, wide, high, from, long, strings };
  });
  prop(w, { shape: sheet((u, v) => [u - .5, v, 0], 1, 150), loop: 0, glow: true, order: 5, items: some(barrels.flatMap(b => b.strings.map((q, j) => ({ at: [q.x, q.y, b.from, b.long], size: [q.t, q.d - b.from, q.a, 1], r: [r(), j, 0, 0] })))), vertex: `{float a0=max(A.z,uCam-22.),a1=min(A.z+A.w,uCam+285.);if(a1<a0+2.||B.w<.5)s=-99.;else{
    float D=mix(a0,a1,position.y),S=D-uCam,t=uCam/uSpeed-B.x,z=D-A.z,ends=smoothstep(0.,6.,z)*smoothstep(0.,6.,A.w-z),t2=(uCam-A.z)/uSpeed,hit=(t>0.?struck(z,B.y,A.w,t):smoothstep(-.30,0.,t)*exp(-S*S*.012))+(t2>0.?.75*struck(z,2.,A.w,t2):0.),glow1=t>0.?exp(-t*.75):0.,hum=(.10+.40*glow1)*ends*sin(z*.16+R.y*2.)*sin(uTime*31.+R.y*3.);
    vec3 c,r,u;roadFrame(S,c,r,u);vec2 out1=normalize(vec2(cos(B.z),sin(B.z))),p=A.xy+out1*(hit*1.9*ends+hum*.5)+vec2(-out1.y,out1.x)*hum*.35;vec3 P=c+r*p.x+u*p.y,sd=normalize(cross(cross(u,r),uEye-P));q=vec3(position.x,glow1,abs(hit)*ends);vec3 W=P+sd*position.x*2.*(.11+.0028*abs(S)+.16*glow1+.30*q.z);vQ=q;vW=W;vN=u;vS=abs(S);vR=R;gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);return;}}`, paint: `float e=abs(vQ.x)*2.;col=mix(uP[4],uP[5],hash(vR.y)*.5)*(.55+1.0*vQ.y*(.6+.4*uLife)+2.4*vQ.z)*smoothstep(1.,.25,e)*mix(.30,1.,passing(vS));` });
  // The frames that hold the strings: gilded hoops with a peg for every string.
  prop(w, { shape: kit([[sheet((u, v) => { const a = u * TAU, k = [[1.06, -.7], [1.21, -.5], [1.24, 0], [1.21, .5], [1.06, .7], [1.06, -.7]], i = Math.min(4, Math.floor(v * 5)), f = v * 5 - i, [R, z] = k[i].map((q, n) => q + (k[i + 1][n] - q) * f); return [Math.cos(a) * R, Math.sin(a) * R, z]; }, 72, 5), 0], ...Array.from({ length: 18 }, (_, j) => { const a = (-32 + j * 14.35) * Math.PI / 180; return [[stalk([Math.cos(a) * 1.0, Math.sin(a) * 1.0, .0], [Math.cos(a) * 1.10, Math.sin(a) * 1.10, 0], .016, .022, 6), 1], [pearl(.034, Math.cos(a) * 1.25, Math.sin(a) * 1.25, .0).scale(1, 1, 12), 1]]; }).flat()]), loop: 0, double: true, items: some(barrels.flatMap(b => [0, .5, 1].map(k => ({ at: [0, b.y0, b.from + b.long * k, 0], size: [b.wide, b.high, 1, 0], r: [r(), k, 0, 0] })))), paint: `
    vec3 F=dot(N,V)<0.?-N:N;float a=atan(vU.y,vU.x)*${(18 / TAU * 2).toFixed(4)},l=length(vU.xy),i=floor(a),sg=mod(i,2.)*2.-1.;vec3 c=uP[3]*(.55+.3*noise(vec2(a*3.,l*40.)));col=is(vPart,1.)?gild(F,V,3.):lit(c,F,3.)*1.1;if(is(vPart,0.)){float o=curl(vec2((fract(a)-.5)*sg,(l-1.15)*6.2)*2.0);col=mix(col,gild(F,V,3.),max(o,step(.065,abs(l-1.15))));}col*=mix(.45,1.,smoothstep(0.,26.,vS));` });
  // Couples waltz on the strings at the sides. When a blow comes by it throws them up, and the string catches them again: first the one that runs through all strings when the board
  // flies through the first hoop, and then the one on their own string. They stand where the player can see them from the other side of the barrel.
  const rope = barrels.flatMap(b => [2, 3, 4, 13, 14, 15].flatMap((j, n) => { const q = b.strings[j], early = q.d < b.m.mid, lo = early ? q.d + 48 * K : b.from + .26 * b.long, hi = b.from + b.long * (early ? .97 : .82); return Array.from({ length: 5 }, (_, k) => { const d = lo + (hi - lo) * (k + n % 3 / 3) / 5; return { at: [q.x, q.y, d, r() * 6], size: [1.35, 1.35, 1.35, b.from / SPEED + (d - b.from) / 150], r: [q.t + (d - q.d) / 150, between(9, 12.5), n + k, r()] }; }); }));
  prop(w, { shape: couple(), loop: 0, fixed: true, double: true, items: some(rope), vertex: `float T=uCam/uSpeed-R.x,T2=uCam/uSpeed-B.w,f=R.y/4.9,up9=max(T>0.?bounces(0.,R.y,T):0.,T2>0.?bounces(0.,R.y*.68,T2):0.);if(T<0.)T=T2;yaw+=uBar*TAU*.5*(mod(R.z,2.)<.5?1.:-1.)+(T>0.?TAU*2.*smoothstep(0.,f,T):0.);q.xy=rot((T>0.?.34*sin(T*6.+R.w*6.)*exp(-T*.55):0.)+.05*sin(uTime*2.+R.w*9.))*q.xy;q.y+=up9+.34+.05*sin(uBar*TAU*2.+R.w*6.);`, paint: `
    vec3 F=dot(N,V)<0.?-N:N,a1=hash(vR.w*71.)<.5?uP[3]*1.2:uP[4]*.8,a2=hash(vR.w*37.)<.5?uP[6]:uP[2];float fold=.75+.25*sin(atan(vU.x,vU.z+(vU.z<0.?.58:-.58))*13.);vec3 c=is(vPart,1.)?a1*fold:is(vPart,4.)?a2*.8*fold:is(vPart,2.)?vec3(.92,.70,.52):is(vPart,3.)?vec3(.84,.81,.76)*(.7+.3*sin(vU.y*40.)):vec3(.85,.82,.76);col=(is(vPart,5.)?gild(F,V,2.):lit(c,F,2.)*1.15)*mix(.5,1.,smoothstep(0.,24.,vS));` });

  // The giant reaches over the wall for the board. His hand waits above the road, comes down on the keys, and the board is already under it and away. The arm comes from the other side every time.
  const BIG = 22, traps = jumps.filter(m => m.n > 0).map((m, i) => ({ t: m.mid / SPEED, side: i % 2 ? -1 : 1 }));
  prop(w, { shape: kit(hand(BIG, [-.66, -.36, -.06, .24, .52], [[.20, 1.36, -1.15], [.55, 2.2, -1.75], [1.1, 3.6, -2.7]])), loop: 0, fixed: true, double: true, items: some(traps.map(h => ({ at: [-h.side * 8.2, .2, h.t * SPEED, -h.side * Math.PI / 2], size: [1, 1, 1, 0], r: [h.t, h.side, 0, r()] }))), vertex: `
    float T=uCam/uSpeed-R.x,k=mod(part,10.),wt=part>19.5?1.:part>9.5?smoothstep(${BIG.toFixed(1)},${(BIG * .2).toFixed(1)},position.y):0.,fall=sat((T+1.15)/.80),high=T<-.35?15.*(1.-fall*fall):0.;if(T>-.35){float e=T+.35;high=max(0.,e-.9)*max(0.,e-.9)*16.+1.1*abs(sin(e*13.))*exp(-e*6.);}high+=42.*smoothstep(-2.3,-3.6,T);
    float open=smoothstep(-3.2,-2.2,T)*(1.-smoothstep(-.9,-.38,T)),play=.5+.5*sin(uTime*7.+k*1.3);q.y+=wt*open*(2.5+2.6*play)+high;q.z+=wt*(open*(3.+1.5*play)-smoothstep(-.35,-.1,T)*2.6);if(T>1.2)s=-99.;`, paint: ROCK(BIG, 'vQ.y*.5') + `col*=mix(.55,1.,smoothstep(2.,30.,vS));` });

  // The page of the score. It unrolls in front of the board, and the board flies through the tear in the middle. The notes are real ink: the wind shakes them off, and they bounce on the keys.
  const leafs = jumps.filter(m => m.n === 0).slice(0, 1).map(m => ({ t: m.mid / SPEED, d: m.mid, t0: Math.max(stays[0].t + .7, m.mid / SPEED - 3.6) })), TALL = 25, TOP = 26.5, IN = 7.2, OUTER = 17.5;
  prop(w, { shape: sheet((u, v) => [u, v, 0], 9, 54), loop: 0, double: true, items: some(leafs.flatMap(p => both.map(sd => ({ at: [0, TOP, p.d, 0], size: [1, 1, 1, 0], r: [p.t, sd, p.t0, r()] })))), vertex: `
    float T=uCam/uSpeed-R.x,t0=uCam/uSpeed-R.z,x=mix(${IN.toFixed(1)},${OUTER.toFixed(1)},position.x),len=${TALL.toFixed(1)}*sat(t0<1.1?t0*t0/1.21:1.-.05*abs(sin((t0-1.1)*7.))*exp(-(t0-1.1)*3.)),v=position.y*${TALL.toFixed(1)},roll=.35+.045*(${TALL.toFixed(1)}-len),over=max(v-len,0.)/roll;vec3 f=flaps(min(v,len)/${TALL.toFixed(1)},1.-position.x,T);float rr=roll*(1.-.012*over);
    q=vec3(R.y*(x+f.x),-min(v,len)-(over>0.?sin(over)*rr:0.)+f.y,over>0.?rr*(1.-cos(over)):0.);n=over>0.?vec3(0.,-sin(over),cos(over)):normalize(vec3(-R.y*.3*f.z/12.,.35*f.z/12.,1.));s+=f.z;if(T>2.||t0<0.)s=-99.;`, paint: `
    vec3 F=dot(N,V)<0.?-N:N;float y=vU.y*${TALL.toFixed(1)},x=vU.x*${(OUTER - IN).toFixed(1)},tear=.35+.55*noise(vec2(y*.8,vR.y))+.35*noise(vec2(y*3.1,4.));if(x<tear)discard;vec3 c=mix(uP[6],vec3(.90,.80,.60),.6)*(.60+.16*noise(vec2(x,y)*.7)+.06*noise(vec2(x,y)*7.));c=mix(c*1.15,c,smoothstep(tear,tear+.35,x));c*=1.-.30*smoothstep(1.1,.0,min(y,${TALL.toFixed(1)}-y))-.22*smoothstep(1.3,.1,${(OUTER - IN).toFixed(1)}-x);
    float sy=mod(y-2.6,4.6),st=step(0.,y-2.4)*step(y,${(TALL - 1.6).toFixed(1)})*step(.9,x)*step(x,${(OUTER - IN - .8).toFixed(1)});float w1=fwidth(y),ln=0.;for(int i=0;i<5;i++)ln=max(ln,smoothstep(.055+w1,.02,abs(sy-.3-.5*float(i))));c=mix(c,uP[7]*.35,ln*st*.8);vec2 o=vec2(x-${((OUTER - IN) / 2).toFixed(2)},y-1.35);c=mix(c,uP[3]*.8,max(curl(vec2(abs(o.x)-1.0,o.y)/.95),curl(vec2(abs(o.x)-2.8,-o.y)/.8))*.85);col=lit(c,F,8.)*mix(.55,1.,smoothstep(0.,30.,vS));` });
  const ink = leafs.flatMap(p => Array.from({ length: 150 }, (_, i) => { const sd = both[i % 2], x = between(IN + 1.6, OUTER - 1.2), row = Math.floor(r() * 5), y = 2.6 + row * 4.6 + .3 + .25 * Math.floor(r() * 9); return { at: [sd * x, TOP - y, p.d, y / TALL], size: [sd * between(-1.5, 3.2) * K, between(0, 7), between(16, 34) * K, between(.85, 1.25)], r: [p.t - between(.55, 1.35), (x - IN) / (OUTER - IN), r(), p.t] }; }));
  prop(w, { shape: new THREE.PlaneGeometry(1.5, 3, 1, 1), loop: 0, fixed: true, double: true, order: 1, items: some(ink), vertex: `float T=uCam/uSpeed-R.x,tp=uCam/uSpeed-R.w,low=A.w;yaw=0.;q=vec3(position.xy*.62*B.w*(1.+.75*smoothstep(0.,.35,T)),.12);n=vec3(0.,0.,1.);if(R.z>.5)q.y=-q.y;vec3 f=flaps(low,1.-R.y,min(tp,tp-T));if(T<0.)f=flaps(low,1.-R.y,tp);A.x+=sign(A.x)*f.x;A.y+=f.y;s+=f.z;
    if(T>0.){float e=max(T,0.);A.x+=B.x*(1.-exp(-e*.6))/.6;A.y=bounces(A.y-1.0,B.y,e)+1.0;s+=B.z*(1.-exp(-e*.22))/.22;tumble(q,n,(R.z-.5)*9.*(1.-exp(-e*.7)),sin(e*(4.+5.*R.z))*.8*exp(-e*.3));}R.w=smoothstep(.25,.0,A.y-1.0)*step(.2,T);if(T>5.5||tp<${(leafs[0] ? leafs[0].t0 - leafs[0].t : 0).toFixed(2)}+1.1*sqrt(low)+.06)s=-99.;`, paint: `
    vec2 p=vU.xy*vec2(vR.z>.5?-1.:1.,1.);vec2 h=rot(.45)*(p-vec2(-.22,-1.12));float k=min(length(h*vec2(1.,1.55))-.42,max(abs(p.x-.16)-.055,abs(p.y-.05)-1.2));if(fract(vR.z*7.)>.45){float u1=sat((1.25-p.y)/1.1);k=min(k,max(abs(p.x-.16-.55*sin(u1*2.2)*u1)-.10*(1.1-u1),max(p.y-1.25,.15-p.y)));}if(k>0.)discard;vec3 F=dot(N,V)<0.?-N:N;col=lit(vec3(.045,.03,.05),F,3.)+uP[5]*.28*smoothstep(-.10,.0,k)+uP[4]*vR.w*.8;` });
  // Above it all, the painted inside of the lid: clouds with golden edges, and rays from the far end.
  sky(w, `float h=d.y/max(.05,length(d.xz)),an=atan(d.x,-d.z);vec2 p=vec2(an*3.2,h*6.5);float n=noise(p+vec2(uTime*.02,0.))*.55+noise(p*2.3+5.)*.30+noise(p*5.1+2.)*.15,cl=smoothstep(.44,.62,n),edge=smoothstep(.10,.0,abs(n-.49));float ray=.5+.5*sin(an*46.+sin(an*17.)*2.);
    col=mix(uP[2]*.95,uP[7]*.9+uP[0]*.5,smoothstep(.0,.30,h));col+=uP[4]*.10*ray*exp(-abs(h)*7.)*(.5+.6*uLife);col=mix(col,mix(uP[2],uP[1],.35)*.62,cl*.75*smoothstep(.02,.12,h));col+=uP[5]*edge*.32*smoothstep(.03,.10,h);` );
  return w;
}
