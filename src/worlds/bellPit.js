// Giant bells swing on black gallows over a salt lake that mirrors everything. Nobody rings them, or so it seems: in the mirror,
// and only there, a horned giant stands in the water and pulls the ropes. Every stroke sends rings over the lake. At the far end
// hangs the ninth bell in front of the moon. In the end it comes down on the giant's head.
import * as THREE from 'three';
import { world, prop, strip, sky, rand, visits, SPEED } from '../shaders.js';
import { moves } from '../rides.js';
import { kit, box, tube, ball, bead, hoop, taper, sheet, stalk, pearl, turned, loft, ramp } from '../kit.js';
import { TAU, both, LIGHT, MOVE, DEVIL, devil, imp, IMP_MOVE, IMP, bat, FLUTTER, BAT, FLAME } from './the-ninth-toll-parts.js';

const PALETTES = [
  // shadow, moonlight, haze, garnet, candlelight, metal, dark iron, the deep
  ['#1a2456', '#d3e0ff', '#24447e', '#c01c38', '#ffc27a', '#9c7038', '#232836', '#040819'],     // indigo, dull gold and salt blue
  ['#30122c', '#c8f2ff', '#611626', '#ff3030', '#63dcf2', '#8c5a48', '#2b1a24', '#0b0209'],     // oxblood and glacial cyan
];
const LAKE = -2.2, FAR = 236, XB = 21, EVERY = 50, TOP = 21.5, TALL = 13, GIANT = 4.6;      // the water, where the ninth bell waits, the bells beside the road, and how high the giant's waist is

// Third part of the song, last two seconds: time stands still. Everything here counts with these, so bells, drops and flames hang in the air.
const CLOCK = at => `#define HELD (uVisit>.5&&uVisit<1.5?clamp(uStay-${at.toFixed(3)},0.,2.55):0.)
#define uTime (uTime-HELD)
#define uBar (uBar-HELD*.4)
#define uPulse (uPulse*(HELD>0.&&HELD<2.5?0.:1.))
#define uMusic (uMusic*(HELD>0.&&HELD<2.5?.0:1.))
`;
// Bell number k strikes every second beat, left and right in turn. struck(k) is how long ago that was, from 0 to 1.
const TOLL = /* glsl */`float phase(float k){return uBar*2.+mod(k,2.)*.5+floor(mod(k,4.)*.5)*.25;}
float struck(float k){return fract(phase(k));}
float swung(float k,float late){return cos(3.14159*(phase(k)-late));}
float wallUp(){return smoothstep(.62,.94,uLife)*(1.-uTension)*step(uVisit,1.5);}
`;
// The same thing upside down in the water. Ripples bend it.
const MIRROR = `A.y=${(2 * LAKE).toFixed(1)}-A.y;q.y=-q.y;n.y=-n.y;{float dp=max(0.,${LAKE.toFixed(1)}-(A.y+q.y));q.x+=(sin(dp*.55+uTime*1.9+A.z*.3)*.16+sin(dp*1.4-uTime*3.1)*.07)*min(1.,dp*.25)*(1.+uMusic.x);}`, DIMMER = `col*=mix(vec3(1.),uP[2]*.9+uP[1]*.12,.45)*.80;`;

// A bell that is 1 high. Its lip is at 0 and it hangs from 1.16. Parts: 0 outside, 1 inside, 2 wood, 3 iron, 4 clapper.
const OUTLINE = [[0, .985], [.15, .975], [.30, .945], [.385, .88], [.42, .78], [.44, .62], [.475, .44], [.54, .27], [.635, .135], [.735, .055], [.80, .02], [.80, 0]], INNER = [[.74, .0], [.66, .06], [.57, .16], [.49, .30], [.43, .46], [.40, .64], [.37, .80], [.28, .90], [0, .93]];
function bell(wheel = true) {
  const P = [[turned([...OUTLINE].reverse(), 44), 0], [turned(INNER, 34), 1]];
  for (const [R, y, t] of [[.805, .028, .020], [.66, .125, .012], [.47, .47, .010], [.455, .52, .010], [.425, .80, .013]]) P.push([hoop(R, t, 0, 0, 0, 44, 5).rotateX(Math.PI / 2).translate(0, y, 0), 0.3]);
  P.push([box(1.05, .17, .22, 0, 1.10, 0), 2], ...both.flatMap(s => [[box(.05, .20, .25, s * .30, 1.10, 0), 3], [loft([[s * .10, .97, 0], [s * .16, 1.06, .03], [s * .12, 1.16, .03]], () => .035, { sides: 6, steps: 5 }), 3], [tube(.045, .045, .18, 0, 0, 0, 8).rotateZ(Math.PI / 2).translate(s * .60, 1.12, 0), 3]]));
  if (wheel) { P.push([hoop(.62, .035, 0, 1.10, -.20, 40, 6), 2]); for (let i = 0; i < 4; i++) P.push([box(1.22, .045, .05).rotateZ(i * Math.PI / 4).translate(0, 1.10, -.20), 2]); }
  P.push([stalk([0, .93, 0], [0, .16, 0], .022, .030, 7), 4], [turned([[0, -.10], [.045, -.09], [.050, -.02], [.095, .03], [.105, .09], [.06, .16], [.03, .20]], 12), 4]); return kit(P);
}
// The gallows a bell hangs from: two posts in the lake, a beam, and braces. Parts: 2 wood, 3 iron.
function gallows() {
  const P = []; for (const s of both) { P.push([box(1.5, 34, 1.5, s * 9.8, TOP - 15.2, 0), 2], [box(1.9, .5, 1.9, s * 9.8, 2.2, 0), 3], [box(1.9, .5, 1.9, s * 9.8, 13, 0), 3]); P.push([loft([[s * 9.4, TOP - 7.5, 0], [s * 7.4, TOP - 3.4, 0], [s * 4.6, TOP + .6, 0]], () => .55, { sides: 5, steps: 7 }), 2]); for (const z of both) P.push([stalk([s * 9.8, TOP - 6, 0], [s * 11.4, LAKE - 3, z * 5.5], .5, .6, 5), 2]); }
  P.push([box(23.5, 1.7, 1.9, 0, TOP + 1.3, 0), 2], [taper(25, .9, 3.4, 23, .3, 0, TOP + 3.0, 0), 2]); for (const s of both) P.push([loft([[s * 11.7, TOP + 1.6, 0], [s * 13.4, TOP + 2.4, 0], [s * 14.2, TOP + 4.6, 0], [s * 13.2, TOP + 6.2, 0]], t => .62 * (1 - t) ** .7 + .04, { sides: 7, steps: 10 }), 3]); return kit(P);
}
// A rope, as one thin sheet with a braid painted on it: 1 long and hanging down.
const rope = () => sheet((u, v) => [u - .5, -v, 0], 1, 26);
// A paper boat with a candle in it.
const boat = () => kit([[sheet((u, v) => { const k = Math.sin(Math.PI * Math.min(1, v * .96 + .02)) ** .6, a = (u - .5) * 2; return [a * .62 * k, .46 * Math.abs(a) ** 1.4 * k + .55 * (2 * v - 1) ** 2 * (1 - Math.abs(a) * .5), (v - .5) * 2.6]; }, 6, 8), 0], [taper(.5, .95, .06, .02, .02, 0, .5, 0), 0], [tube(.15, .14, .62, 0, .38, .45, 8), 1]]);

export function bellPit(song) {
  const ride = moves(song, 'bellPit', [
    { bar: 0, from: 14 },                                           // down from the gallows to the lake
    { bar: 2, shake: .75, visit: 0 },                               // a bell tears loose and falls into the lake
    { bar: 5, beats: 5, up: 8, visit: 0 },                          // over the wave it made
    { bar: 1, beats: 5, side: -7.5, visit: 1 },                     // around the tip of a horn that sticks out of the water
    { bar: 3, beats: 12, up: 13, spin: 1, visit: 1 },               // the eye blinks, and the lake throws the board into the air
    { bar: 1, beats: 5, up: 8, visit: 2 }, { bar: 4, shake: 1, visit: 2 },      // the giant pulls, and the ninth bell comes down on him
  ]), moment = (i, n) => ride.list.find(m => m.i === i && m.n === n);
  const stays = visits(song, 'bellPit'), r = rand(2609), freeze = stays[1] ? 17.49 : 99, tunnel = stays[0] ? stays[0].from + 9.05 * SPEED : -999;
  const w = world({
    palettes: PALETTES, fog: [95, 290], ride, passes: [tunnel, moment(4, 1)?.mid].filter(Boolean), board: 'mix(uP[4],uP[1],.3)',
    haze: `float h=abs(d.y);return mix(uP[2]*.95,uP[7]*1.2+uP[0]*.32,smoothstep(.0,.36,h));`,
    turn: d => .13 * Math.sin(d * .0049 + 2) + .04 * Math.sin(d * .0143), climb: d => .03 * Math.sin(d * .0067 + 1), bank: d => .07 * Math.sin(d * .0059),
  });
  w.glsl = w.glsl.replace(/^/, CLOCK(freeze)) + LIGHT + TOLL + FLAME; w.move = CLOCK(freeze) + TOLL + MOVE + IMP_MOVE; const HIT = k => `hitLight(0.,vS,1.)*${k}`, EDGE = `uP[1]*.34*pow(1.-sat(dot(F,V)),3.)`;
  const RINGS = `float rings(vec2 p,out float push){float sum=0.;push=0.;float sd=p.x<0.?0.:1.;for(int j=-1;j<=1;j++){float i=floor((p.y-12.5-sd*25.)/${EVERY}.+.5)+float(j),k=i*2.+sd,l=length(vec2(abs(p.x)-${XB}.,p.y-12.5-sd*25.-i*${EVERY}.)),t=struck(mod(k,12.));for(int m=0;m<3;m++){float R=(t+float(m))*13.,w2=.55+R*.018,o=(l-R)/w2;float a2=exp(-o*o)*exp(-R*.050);sum+=a2;push+=a2*o;}}return sum;}`;
  w.glsl += RINGS;

  // The lake. It is black glass, and what you see in it is real geometry below. Here are only its rings, its glitter, and what the water does.
  const eyes = `float Hc=max(4.,uEye.y+2.2),v2=Hc/(s+7.5);vec2 f=vec2(abs(x)/(s+7.5),v2);`;      // as seen from the board, so that a face in the water is never out of shape
  strip(w, { left: -170, right: 170, y: LAKE, across: 14, clear: true, order: 1, paint: `
    float e=abs(x),push,ring=rings(vec2(x,d),push),far=smoothstep(10.,190.,s),rip=noise(vec2(x*.22+push*.5,d*.55+uTime*.8))*.6+noise(vec2(x*.7-uTime*.3,d*1.5))*.4;col=uP[7]*.55+uP[2]*.05;a=mix(.40,.30,far);
    float glade=exp(-pow(x*.030,2.)*mix(2.2,.35,far))*smoothstep(.60,.78,rip)*smoothstep(8.,60.,s);col+=mix(uP[1],uP[4],.35)*glade*.55;a+=glade*.5;
    vec3 rc=mix(uP[1],uP[4],.45);col+=rc*ring*(.26+.34*uLife)*mix(.5,1.,passing(s));a=sat(a+ring*.35);
    // the drop: one huge ring runs out over the lake
    float T=uStay,o0=(length(vec2(x,s-20.))-T*46.)/(2.+T*3.);col+=rc*exp(-o0*o0)*.8*exp(-T*.9);a=sat(a+exp(-o0*o0)*.4*exp(-T*.9));
    // second visit: the salt on the lake breaks open over two giant eyes
    if(uVisit>.5&&uVisit<1.5){${eyes}vec2 g=vec2(x,d)*.105;vec2 i=floor(g),q=fract(g);float d1=9.,d2=9.,id=0.;for(int yy=-1;yy<=1;yy++)for(int xx=-1;xx<=1;xx++){vec2 b=vec2(xx,yy),oo=.5+.38*sin(uTime*.25+6.28*vec2(hash2(i+b),hash2(i+b+17.)));float r2=length(b+oo-q);if(r2<d1){d2=d1;d1=r2;id=hash2(i+b+5.);}else d2=min(d2,r2);}
     vec2 ep=(f-vec2(.53,.235))/vec2(.245,.245);ep=vec2(ep.x*.97+ep.y*.20,ep.y*.97-ep.x*.20);float blinkT=uStay-7.46,bl=1.-.97*smoothstep(-.16,.0,blinkT)*smoothstep(.42,.14,blinkT),open=smoothstep(.15,1.9,uStay)*bl*(.80+.20*uLife)*(1.+.25*step(17.49,uStay));
     float sd=sign(x),sac=floor(uBar+.02);vec2 lk=vec2(sd*(hash(sac*1.7)-.5)*1.5,hash(sac*3.1)-.5)*step(uStay,17.49);vec4 ey=eyeball(vec2(ep.x,-ep.y)*1.03,lk,open,sat(.18+.5*uMusic.y+.5*step(17.49,uStay)));
     float away=smoothstep(1.9,1.0,length(ep*vec2(1.,1.25)))*smoothstep(.0,1.6,uStay),crack=smoothstep(.02+.10*away,.0+.05*away,d2-d1);float crust=(1.-crack)*step(id,1.-.75*away)*smoothstep(260.,90.,s);vec3 salt=mix(uP[1]*.30,uP[2]*.55,.45+.35*noise(vec2(x,d)*.8))*(.55+.5*id)*(.7+.3*noise(vec2(x,d)*3.));
     col=mix(col,salt*.62,crust*.80);a=mix(a,.90,crust*.80);col+=mix(uP[4],uP[3],.25)*crack*(.10+.30*uPulse.y+.25*away)*(1.-far);
     // brows, and the corners of a grin
     float brow=smoothstep(.030,.012,abs(f.y-.085-.14*pow(abs(f.x-.47)*2.2,1.5)-.035*(f.x-.47))-.010*smoothstep(.85,.3,f.x))*smoothstep(.22,.30,f.x)*smoothstep(.98,.80,f.x);col=mix(col,uP[7]*.5,brow*.85);a=max(a,brow*.9);
     col=mix(col,ey.rgb*(1.15+.4*uPulse.y),ey.a);a=max(a,ey.a*.97);float lid=smoothstep(1.32,1.02,length(ep*vec2(1.,1.45)))*(1.-ey.a);col=mix(col,mix(uP[7],uP[3],.16),lid*.72);a=max(a,lid*.8);
     float gy=f.y-.86+.95*(f.x-.62),hg=.085*smoothstep(1.28,.95,f.x)*(.7+.6*uMusic.y),gm=smoothstep(hg,hg-.02,abs(gy))*step(.55,f.x);float tt=abs(fract(f.x*13.)-.5);col=mix(col,mix(uP[7]*.4+uP[3]*.15,mix(uP[1],uP[4],.3)*.55*(1.1-tt),step(.018+.02*tt,abs(gy))),gm);a=max(a,gm*.95);}
    col+=hitLight(0.,s,1.)*exp(-max(0.,e-5.)*.10)*(.05+.10*rip);` });
  // The road: an old iron walkway. Plates with rivets, and the lake glints between them.
  strip(w, { left: -6.9, right: 6.9, y: -.14, across: 4, paint: `
    float e=abs(x),pl=d/6.25,fp=abs(fract(pl)-.5)*6.25,id=hash2(vec2(floor(pl),sign(x))),n=noise(vec2(x,d)*1.4);vec3 N=normalize(vec3((n-.5)*.25,1.,0.)),c=mix(uP[6],uP[5],.14)*(.45+.45*n)*(.8+.3*id);c=mix(c,uP[5]*.35+uP[3]*.05,.5*smoothstep(.55,.75,noise(vec2(x*.7,d*.5)+9.)));col=metal(c,N,V);
    vec2 rv=vec2(mod(d,1.25)-.625,min(abs(e-5.15),abs(e-6.5)));float rr=length(rv);col=mix(col,metal(mix(uP[6],uP[5],.45),normalize(vec3(rv.y,.8,rv.x)),V)*1.1,smoothstep(.17,.11,rr));col*=mix(.25,1.,smoothstep(.02,.09,3.125-fp));col=mix(col,metal(uP[5],normalize(vec3(sign(x)*.6,.8,0.)),V)*.9,smoothstep(.12,.05,abs(e-6.8)));
    col+=uP[4]*.5*smoothstep(.05,.0,abs(noise(vec2(x*.9,d*.28)+3.)-.5)-.004)*smoothstep(.55,.7,noise(vec2(x*.3,d*.1)))*(.3+.7*uPulse.y)*step(4.6,e);col+=hitLight(0.,s,1.)*.05*step(4.5,e);` });
  strip(w, { left: -4.7, right: 4.7, y: 0, clear: true, order: 3, paint: `
    float e=abs(x),ln=fwidth(x),fp=abs(fract(d/6.25)-.5)*6.25;col=mix(uP[7]*1.2,uP[6]*.6,.45)*(.55+.45*noise(vec2(x*3.,d*.9)));a=.90;col*=mix(.55,1.,smoothstep(.02,.10,3.125-fp));col+=mix(uP[5],uP[4],.3)*.42*laneLines(x,ln);
    float on=step(s,uMeter*150.);col+=mix(mix(uP[4],uP[1],.3),uP[4],on)*smoothstep(.2+ln,.05,abs(e-4.5))*(.95+1.7*on);col+=hitLight(x,s,0.);` });

  // ---- The bells, their gallows and their ropes, and all of it once more in the water ----
  const hung = []; for (let i = 0; i < 6; i++) for (const n of [0, 1]) { const s = n ? 1 : -1, k = TALL * (.84 + r() * .30); hung.push({ at: [s * XB, TOP, 12.5 + n * 25 + i * EVERY, 0], size: [k, k, k, 0], r: [r(), i * 2 + n, s, r()] }); }
  const BRONZE = /* glsl */`vec3 F=dot(N,V)<0.?-N:N;float an=atan(vU.x,vU.z)/TAU,y=vU.y,hot=exp(-struck(vR.y)*5.);if(vPart<.5){float n=noise(vec2(an*40.+vR.x*30.,y*12.)),verd=smoothstep(.50,.74,noise(vec2(an*22.+vR.x*9.,y*2.6+vR.x*5.))*.7+noise(vec2(an*60.,y*9.))*.3);vec3 c=uP[5]*(.72+.40*n);c=mix(c,mix(uP[2],uP[6],.4)*.75,verd*.65);col=metal(c,F,V)*1.10;
     // a garland, and a ring of moons, horned masks and keys cast into the bronze
     vec2 g=vec2(fract(an*9.)-.5,(y-.62)/.13);float id=mod(floor(an*9.)+9.,3.),rl=0.;if(abs(g.y)<1.){vec2 p=vec2(g.x*2.7,g.y);rl=id<.5?smoothstep(.06,.0,max(length(p)-.62,-(length(p-vec2(.26,.12))-.50))):id<1.5?smoothstep(.06,.0,min(length(p*vec2(1.2,.95)+vec2(0.,.12))-.46,max(abs(abs(p.x)-.48-.10*p.y)-.10,abs(p.y-.52)-.34)))*(1.-smoothstep(.13,.08,length(vec2(abs(p.x)-.19,p.y+.05)))):smoothstep(.06,.0,min(abs(length(p-vec2(0.,.42))-.26)-.09,max(abs(p.x)-.08-.15*step(p.y,-.45)*step(-.75,p.y),abs(p.y+.25)-.55)));}
     rl=max(rl,curl(vec2(fract(an*24.)*2.-1.,(y-.235)*17.))*.8);col=mix(col,metal(uP[5]*1.25,normalize(F+vec3(0.,.35,0.)),V)*1.15+uP[4]*.06,rl*.75);col=mix(col,col*.55,smoothstep(.03,.0,abs(y-.735))*.6);col+=uP[4]*hot*(.22+.5*uLife)*smoothstep(.40,.0,y)+${EDGE};}
    else if(is(vPart,1.))col=metal(uP[5]*.35,F,V)*.6+uP[4]*hot*.35*smoothstep(.7,.0,y);if(is(vPart,2.)){float gr=noise(vec2(vU.x*9.+vU.z*9.,vU.y*3.)*vec2(1.,6.)+vR.x*9.);col=lit(mix(vec3(.13,.085,.055),uP[6],.35)*(.6+.7*gr),F,2.)+${EDGE}*.6;}if(is(vPart,3.))col=metal(mix(uP[6],uP[5],.2),F,V)+${EDGE}*.5;if(is(vPart,4.))col=metal(mix(uP[6],uP[5],.5),F,V)*1.1+uP[4]*hot*.4;if(vPart>.2&&vPart<.4)col=gild(F,V,2.)*.95;`;
  const SWING = late => `float a=(.50+.16*uLife)*swung(R.y,${late});if(is(part,4.)){a=(.50+.16*uLife)*swung(R.y,${late}+.16)*1.34;}q.y-=1.12*B.y;q.xy=rot(a)*q.xy;n.xy=rot(a)*n.xy;q.y-=.02*B.y*exp(-struck(R.y)*6.)*sin(uTime*60.);`, SOON = `(uVisit<.5?-.5*smoothstep(9.9,10.1,uStay):0.)`;      // after ten seconds the mirror is a beat ahead
  prop(w, { shape: bell(), items: hung, double: true, vertex: SWING('0.'), paint: BRONZE + `col+=${HIT('.16')};` });
  prop(w, { shape: bell(), items: hung, double: true, vertex: SWING(SOON) + MIRROR, paint: BRONZE + DIMMER });
  const frames = hung.map(b => ({ at: [b.at[0], 0, b.at[2], 0], size: [1, 1, 1, 0], r: b.r })), CREAK = `q.x+=.010*sin(uTime*2.2+R.x*20.)*max(0.,q.y)+.006*q.y*swung(R.y,.1);`;
  prop(w, { shape: gallows(), items: frames, vertex: CREAK, paint: BRONZE + `col+=${HIT('.12')};` }); prop(w, { shape: gallows(), items: frames, double: true, vertex: CREAK + MIRROR, paint: BRONZE + DIMMER });
  // Ropes hang from every wheel, and whip after each stroke. Nobody holds them.
  const lines = hung.map(b => ({ at: [b.at[0] + b.r[2] * -.62 * b.size[0], TOP, b.at[2] - .2 * b.size[0], 0], size: [.62, 22.5, 1, 0], r: b.r }));
  const WHIP = `float t=-position.y,a=(.50+.16*uLife)*swung(R.y,t*.35),st=struck(R.y);A.y+=R.z*a*4.6;q.x+=(sin(t*9.-st*16.)*exp(-st*2.2)*1.5+sin(uTime*1.7+R.x*20.+t*2.)*.6)*t;q.z+=sin(uTime*1.3+R.x*9.+t*3.)*.5*t;`, BRAID = `vec3 F=vec3(0.,0.,1.);float y=vU.y*${(22.5 / .62).toFixed(1)},br=abs(fract(y*.55+vU.x*.8)-.5)*2.,rd=sqrt(1.-vU.x*vU.x*3.9);F=normalize(vec3(vU.x*2.,.3*(br-.5),rd));vec3 c=mix(vec3(.34,.26,.17),uP[1],.18)*(.35+.65*br);col=lit(c,F,2.)*(.6+.4*rd)+uP[1]*.10*pow(abs(vU.x)*2.,3.);if(vU.y<-.965)col=lit(uP[3]*.7,F,1.);`;
  prop(w, { shape: rope(), items: lines, double: true, vertex: WHIP, paint: BRAID + `col+=${HIT('.16')};` }); prop(w, { shape: rope(), items: lines, double: true, vertex: WHIP + MIRROR, paint: BRAID + DIMMER });

  // Imps sit on the posts next to the road and hold their ears. Every stroke makes them jump.
  const sitters = hung.map(b => ({ at: [b.r[2] * (XB - 9.8 - .2), 2.5, b.at[2] + 1.35, -b.r[2] * .45], size: [1.75, 1.75, 1.75, 0], r: b.r })), SIT = `float st=struck(R.y),jump=exp(-st*6.);reach=vec2(2.72+.15*jump,2.72+.15*jump);stepping=vec2(-1.45+.35*sin(uTime*5.+R.x*9.),-1.45-.35*sin(uTime*5.+R.x*9.));wag=sin(uTime*3.+R.x*9.);look_=.35*sin(uTime*1.1+R.x*20.)+jump*.25*sin(uTime*50.);imp(part,position,q,n);q.y*=1.-.10*jump;q*=B.x;q.y+=jump*.7-.9;q.x+=jump*.10*sin(uTime*70.);`;
  prop(w, { shape: imp(), items: sitters, double: true, vertex: SIT, paint: IMP + `col+=${HIT('.18')};col*=mix(.6,1.,smoothstep(-4.,26.,vS));` }); prop(w, { shape: imp(), items: sitters, double: true, vertex: SIT + MIRROR, paint: IMP + DIMMER });
  // Lanterns on iron posts, with braided ropes between them, along the walkway.
  const posts = []; for (let i = 0; i < 16; i++) for (const s of both) posts.push({ at: [s * 6.75, -.1, i * 18.75 + 6, s > 0 ? 0 : Math.PI], size: [1, 1, 1, 0], r: [r(), s, i, 0] });
  const post = () => kit([[turned([[.28, -2.4], [.16, -2.0], [.12, 1.5], [.20, 1.6], [.10, 1.75]], 7), 0], [loft([[0, 1.7, 0], [.10, 2.3, 0], [.45, 2.5, 0], [.62, 2.2, 0]], () => .06, { sides: 5, steps: 8, cap: true }), 0], [turned([[.10, 1.28], [.26, 1.36], [.24, 1.44], [.24, 1.96], [.28, 2.02], [.08, 2.2]], 6).translate(.62, -.05, 0), 1], [pearl(.11, 0, 0, 0).scale(1, 1.9, 1).translate(.62, 1.62, 0), 2]]);
  prop(w, { shape: post(), items: posts, vertex: `if(part>.5){vec2 o=vec2(.62,2.2);float a=.22*sin(uTime*2.1+R.x*30.)+.25*sin(uTime*21.)*uPulse.x*uLife*.3;q.xy=o+rot(a)*(q.xy-o);}`, paint: `float fl=.85+.15*noise(vec2(uTime*6.+vR.x*50.,1.));col=is(vPart,2.)?mix(uP[4],vec3(1.,.85,.55),.5)*1.7*fl:is(vPart,1.)?metal(uP[5]*.6,N,V)+mix(uP[4],uP[3],.1)*.55*fl*(1.-.8*step(.32,abs(fract(atan(vU.x-.62,vU.z)/TAU*6.)-.5))):metal(mix(uP[6],uP[5],.2),N,V)+uP[4]*.2*smoothstep(1.,2.4,vU.y);col*=mix(.55,1.,passing(vS));` });
  prop(w, { shape: sheet((u, v) => [u, v - .5, 0], 14, 1), items: posts.flatMap(p => [0, 1].map(k => ({ ...p, at: [p.at[0], 1.45 - k * .75, p.at[2], 0], size: [1, .22, 1, 0], r: [p.r[0], p.r[1], k, 0] }))), double: true, vertex: `float t=position.x,sg=sin(t*3.14159);q=vec3(0.,(position.y)*.22-sg*(.55+.10*sin(uTime*2.+R.x*30.+R.z))-.10*sg*uPulse.x,0.);q.x+=sg*.25*sin(uTime*1.5+R.x*20.)*R.y;q.z=-t*18.75;yaw=0.;`, paint: `float br=abs(fract(vU.x*26.+vU.y*.8)-.5)*2.;col=lit(mix(vec3(.32,.25,.17),uP[1],.15)*(.4+.6*br),normalize(vec3(0.,vU.y*2.,.7)),1.)*mix(.6,1.,passing(vS));` });
  // Paper boats with candles drift on the lake, and every ring lifts them.
  const fleet = []; for (let i = 0; i < 54; i++) { const s = i % 2 ? 1 : -1; fleet.push({ at: [s * (9.5 + r() ** 1.5 * 58), LAKE, i * 300 / 54 + r() * 3, r() * 6], size: [1, 1, 1, 0], r: [r(), s, r(), r()] }); }
  const BOB = `float st=uBar*2.+A.x*.05+R.x;A.y+=.12+.14*sin(uTime*1.4+R.x*30.)+.16*sin(st*TAU)*uLife;A.x+=sin(uTime*.3+R.z*20.)*1.6;q.xy=rot(.14*sin(uTime*1.3+R.x*30.+1.))*q.xy;`;
  prop(w, { shape: boat(), items: fleet, double: true, vertex: BOB, paint: `vec3 F=dot(N,V)<0.?-N:N;col=is(vPart,1.)?lit(vec3(.7,.66,.56),F,1.)+uP[4]*.35:lit(mix(vec3(.52,.50,.47),uP[4],.2)*(.85+.2*noise(vU.xz*5.)),F,1.)+uP[4]*.55*exp(-length(vU-vec3(0.,.8,.45))*1.5);` });
  const WICK = `float k0=1.15;q=vec3(position.x*.62*k0,position.y*1.35*k0,0.);vec3 o=vec3(0.,.70,.45);o.xz=rot(yaw)*o.xz;yaw=0.;A.x+=o.x;A.z-=o.z;s-=o.z;A.y+=o.y;`, pane = new THREE.PlaneGeometry(2, 1).translate(0, .5, 0), GLOWS = `float f=flame(vU.xy*vec2(1.15,1.),vR.x),l=length((vU.xy-vec2(0.,.35))*vec2(1.,1.4));col=(mix(uP[4],vec3(1.,.9,.6),.45*f)*f*1.25+uP[4]*exp(-l*4.2)*.40)*mix(.45,1.,passing(vS));`;
  prop(w, { shape: pane, items: fleet, glow: true, order: 6, vertex: BOB + WICK + 'q*=1.7;', paint: GLOWS }); prop(w, { shape: pane, items: fleet, glow: true, order: 2, vertex: BOB + WICK + 'q*=1.7;q.y*=1.5;' + MIRROR, paint: GLOWS + 'col*=.45;' });

  // ---- The giant. He stands up to his waist in the mirror. When the crowd goes wild, the lake rises as one curved wall, and he is in it. ----
  const giant = (at, k, q = [0, 0, 0, 0]) => [{ at, size: [k, k, k, 0], r: q }], RING = `float pR=.5+.5*cos(3.14159*phase(0.)),pL=.5+.5*cos(3.14159*phase(1.));reachFor(1.,vec3(2.5,mix(8.3,12.3,pR),0.));reachFor(-1.,vec3(-2.5,mix(8.3,12.3,pL),0.));armR.z=armL.z=3.14159;leanR=leanL=vec3(.25,.35,.0);curlR=curlL=1.25;drum=.04;sway=.24*(pL-pR);lag=-.18*(pL-pR);tilt=.14*(pR-pL);turned_=.35*sin(uTime*.5);nod=.14*sin(uBar*TAU*2.);brow=.35+.5*uPulse.y;jaw=.10+.34*uMusic.y;`;
  // Above the water he is upside down in the calm, and upright in the wall.
  const FLIP = `float k0=uVisit<1.5?mix(-1.,1.,smoothstep(.1,.9,wallUp())):1.;q.y=(q.y-${GIANT.toFixed(1)});q*=B.x;q.y*=k0;n.y*=k0;q.x+=(sin(q.y*.22+uTime*1.9)*.5+sin(q.y*.5-uTime*2.7)*.2)*(k0<0.?1.:.5);`;
  const DROWNED = `float wl=wallUp();if(vQ.y*(uVisit>1.5?1.:mix(-1.,1.,step(.5,smoothstep(.1,.9,wl))))<0.)discard;`, lurk = `float awake=uVisit<.5?smoothstep(9.9,10.5,uStay):1.;if(is(vPart,5.)||is(vPart,7.))col*=mix(.03,1.35,awake);else col=mix(col*.16+uP[2]*.07,col,.25+.75*awake);col=mix(col,mix(uP[2],uP[4],.25)*.8,.20);col+=mix(uP[1],uP[4],.4)*.30*pow(1.-sat(dot(F,V)),3.);`;
  prop(w, { shape: devil({ wand: false }), loop: 0, double: true, fog: [200, 420], items: giant([0, LAKE, 0, 0], 4.5), vertex: `${RING}devil(part,position,q,n);${FLIP}s=uVisit>1.5?-99.:mix(100.,122.,smoothstep(.0,1.,wallUp()));A.x=mix(-75.,-66.,wallUp());yaw=.22;`, paint: DROWNED + DEVIL + lurk });
  prop(w, { shape: sheet((u, v) => [u - .5, v * 2 - 1, 0], 1, 30), loop: 0, double: true, fog: [200, 420], items: [1, -1].map(s => giant([0, LAKE, 0, 0], 4.5, [s, 0, 0, 0])[0]), vertex: `${RING}vec3 S,E,W;limb(R.x,S,E,W);vec3 g=W+swing(vec3(0.,-.85,0.),R.x*3.14159,.1);float t=position.y;q=vec3(g.x+position.x*.16,g.y+(t>0.?t*26.:t*3.2),g.z-.05);q.x+=.10*sin(t*9.-uTime*5.)*abs(t);n=vec3(0.,0.,1.);${FLIP}s=uVisit>1.5?-99.:mix(100.,122.,smoothstep(.0,1.,wallUp()));A.x=mix(-75.,-66.,wallUp());yaw=.22;`, paint: DROWNED + `float br=abs(fract(vU.y*40.+vU.x*.8)-.5)*2.;col=mix(vec3(.34,.26,.17),uP[1],.2)*(.35+.65*br)*(uP[0]+uP[1]*.6)+uP[4]*.06;` });
  // The wall of water on the left.
  const WALLC = `float k=wallUp(),v=position.x,z=position.y;float aa=v*2.55,R1=25.+2.2*sin(z*6.28*2.+uTime*.9+R.x),flat_=${(-12).toFixed(1)}-v*64.;vec2 arc=vec2(-31.-R1*sin(aa),${LAKE.toFixed(1)}+R1*(1.-cos(aa)));if(v<.18){arc=mix(vec2(-14.,${LAKE.toFixed(1)}),arc,smoothstep(.0,.18,v));}vec2 pp=mix(vec2(flat_,${(LAKE - .4).toFixed(1)}),arc,k);`;
  const wave = []; for (let i = 0; i < 10; i++) wave.push({ at: [0, 0, i * 30, 0], size: [1, 1, 1, 0], r: [r() * 6, i, 0, 0] });
  prop(w, { shape: sheet((u, v) => [u, v, 0], 26, 6), items: wave, clear: true, double: true, order: 2, vertex: WALLC + `q=vec3(pp,-z*30.);n=normalize(vec3(cos(aa),sin(aa),.0));if(k<.01)s=-99.;`, paint: `
    vec3 F=dot(N,V)<0.?-N:N;float v=vU.x,z=(vU.y+vR.y)*30.,k=wallUp(),flow=noise(vec2(z*.16,v*9.-uTime*1.5))*.6+noise(vec2(z*.5,v*24.-uTime*3.))*.4,crest=smoothstep(.80,1.,v+.10*(flow-.5)),sh=pow(1.-sat(dot(F,V)),2.);col=mix(uP[7]*.8,uP[2]*.55,v*.8)+mix(uP[1],uP[4],.3)*(.16*smoothstep(.55,.9,flow)+.20*sh);col+=mix(uP[1],uP[4],.25)*crest*(.25+.45*smoothstep(.4,.8,noise(vec2(z*.9,uTime*2.+v*30.))));a=(.34+.30*sh+.45*crest+.15*flow)*smoothstep(.0,.06,v)*smoothstep(1.02,.97,v)*k;col+=hitLight(0.,vS,1.)*.06;` });

  // ---- The far end: the moon, and in front of it the ninth bell on its own gate. The player flies into its mouth on the drop. ----
  const ends = [0, 1, 2].map(i => { const v = stays[i] || stays[stays.length - 1]; return v.to + (v.last ? 190 : 12); }), at = `s=(uVisit<.5?R.x:uVisit<1.5?R.y:R.z)-uCam;s=s<-40.?-99.:min(s,${FAR}.);`, here = (size = [1, 1, 1], more = 0, y = 0) => ({ at: [0, y, 0, 0], size: [...size, 0], r: [...ends, more] }), last = `step(1.5,uVisit)`;
  const MOON = `vec2 p=vU.xy*2.;float l=length(p);if(l>1.)discard;float z=sqrt(1.-l*l),m=fbm(p*2.3+4.),cr=smoothstep(.05,.0,abs(noise(p*5.+9.)-.5));vec3 c=mix(mix(uP[1],uP[4],uP[4].r>uP[4].g?.45:.10),uP[2],smoothstep(.42,.66,m)*.62);col=c*(.55+.30*z-.10*cr)*(.92+.14*uPulse.z);col=mix(col,uP[2],.35*smoothstep(.0,-.9,p.y));`;
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), loop: 0, fog: [700, 900], order: -2, items: [here([104, 104, 1], 0, 24)], vertex: at + 's+=40.;', paint: MOON });
  prop(w, { shape: new THREE.PlaneGeometry(1, 1, 1, 24), loop: 0, double: true, fog: [700, 900], order: -2, items: [here([104, 104, 1], 0, 24)], vertex: at + 's+=40.;' + MIRROR, paint: MOON + 'col*=.62;' });
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), loop: 0, glow: true, order: 1, fog: [700, 900], items: [here([330, 260, 1], 0, 20)], vertex: at + 's+=46.;', paint: `vec2 p=vU.xy*vec2(330.,260.);float l=length(p),f=max(0.,l-50.);col=mix(uP[1],uP[4],uP[4].r>uP[4].g?.4:.1)*(exp(-f*.055)*.34+exp(-f*.018)*.14)*(1.+.8*uTension)*smoothstep(1.,.6,max(abs(vU.x),abs(vU.y))*2.);` });
  // Its gate: two towers, and a bridge with a horned crest.
  const gate = () => { const P = []; for (const s of both) { P.push([box(15, 84, 15, s * 50, 16, 0), 2], [box(18, 3, 18, s * 50, 46, 0), 3], [box(18, 3, 18, s * 50, 20, 0), 3], [taper(17, 24, 17, .6, .6, s * 50, 70, 0), 2], [loft([[s * 56, 58, 0], [s * 66, 63, 0], [s * 70, 74, 0], [s * 63, 84, 0]], t => 3.2 * (1 - t) ** .7 + .1, { sides: 8, steps: 12 }), 2]); } P.push([box(90, 5, 9, 0, 52, 0), 2], [box(92, 1.4, 11, 0, 55.5, 0), 3]); for (let i = -4; i <= 4; i++) P.push([tube(.8, .8, 7, i * 9, 59, 0, 6), 3], [pearl(1.5, i * 9, 63.5, 0), 3]); return kit(P); };
  const TOWER = `vec3 F=dot(N,V)<0.?-N:N;vec2 wn=vec2(abs(vU.x)-50.,mod(vU.y,13.)-6.5);float win=smoothstep(.2,-.2,wn.y<1.5?max(abs(wn.x)-1.9,-wn.y-3.):length(wn-vec2(0.,1.5))-1.9)*step(vU.y,58.)*step(.8,abs(N.z));col=mix(uP[7]*1.1,uP[0]*.30,.35)*(.8+.3*noise(vU.xy*.4))+uP[1]*.22*pow(1.-sat(dot(F,V)),3.);col=mix(col,uP[4]*(.5+.25*sin(uTime*3.+floor(vU.y/13.)*2.)),win*step(.35,hash(floor(vU.y/13.)+sign(vU.x)*3.)));`;
  prop(w, { shape: gate(), loop: 0, double: true, fog: [600, 860], items: [here()], vertex: at + `q.y*=uVisit>1.5?1.-.0:1.;`, paint: TOWER }); prop(w, { shape: gate(), loop: 0, double: true, fog: [600, 860], items: [here()], vertex: at + MIRROR, paint: TOWER + 'col*=.7;' });
  // The ninth bell swings towards the player and away. In the build-up it comes down and opens its mouth. On the last visit it falls on the giant.
  const NINTH = 40, CAP = 10.0, NINE = at + `float T=uStay,sw=.20*sin(uBar*TAU*.5)*(1.+uLife)*(1.-uTension);float a=sw+uTension*1.42;if(is(part,4.))a+=.16*sin(uBar*TAU*.5-.7)*(1.+uLife)*(1.-uTension);q.y-=1.12*B.y;`;
  const NINTH_B = `${NINE}if(uVisit<1.5){q.yz=rot(a)*q.yz;n.yz=rot(a)*n.yz;A.y=mix(51.,13.5,smoothstep(.0,.9,uTension));q.z+=uTension*24.;}`;
  const NINE_PAINT = BRONZE.replace('exp(-struck(vR.y)*5.)', 'exp(-fract(uBar)*4.)') + `col=mix(col,uP[7]*.9,.30*(1.-uTension));col+=uP[1]*.30*pow(1.-sat(dot(F,V)),2.5);if(is(vPart,1.))col=mix(uP[7]*.5,uP[3]*.5,uTension*smoothstep(.9,.0,vU.y))+uP[4]*uTension*.9*smoothstep(.10,.0,vU.y);`;
  prop(w, { shape: bell(false), loop: 0, double: true, fog: [600, 860], items: [here([NINTH, NINTH, NINTH])], vertex: NINTH_B + `if(uVisit>1.5)s=-99.;`, paint: NINE_PAINT }); prop(w, { shape: bell(false), loop: 0, double: true, fog: [600, 860], items: [here([NINTH, NINTH, NINTH])], vertex: NINTH_B + `if(uVisit>1.5)s=-99.;` + MIRROR, paint: NINE_PAINT + 'col*=.7;' });

  // ---- Where the board meets the bells ----
  // First visit: a bell tears loose and lies in the lake, across the road. The board drives in through its mouth and out where its crown was.
  const wreck = sheet((u, v) => { const a = (u - .5) * 4.3, t = v, R = 23 - 9.6 * Math.min(1, t * 2.4) ** .6 - 2.2 * t; return [Math.sin(a) * R, 1.5 + Math.cos(a) * R, 26 - t * 52]; }, 54, 26), inside = sheet((u, v) => { const a = (.5 - u) * 4.3, R = 21.4 - 9.0 * Math.min(1, v * 2.4) ** .6 - 2.0 * v; return [Math.sin(a) * R, 1.5 + Math.cos(a) * R, 26 - v * 52]; }, 54, 26), lip = sheet((u, v) => { const a = (u - .5) * 4.3, R = 21.4 + 1.6 * v; return [Math.sin(a) * R, 1.5 + Math.cos(a) * R, 26]; }, 54, 1);
  prop(w, { shape: kit([[wreck, 0], [inside, 1], [lip, 2], ...[[23.1, 25.2, .8], [14.0, 8, .5], [13.4, 2, .5], [12.4, -16, .5]].map(([R, z, t]) => [loft(Array.from({ length: 25 }, (_, i) => { const a = (i / 24 - .5) * 4.3; return [Math.sin(a) * R, 1.5 + Math.cos(a) * R, z]; }), () => t, { sides: 5, steps: 50 }), 2]), [stalk([0, 13.5, -14], [1.5, 15.2, 12], .55, .7, 8), 2], [ball(2.1, 1.7, 15.6, 15, 12), 2]]), loop: 0, double: true, fog: [170, 300], items: [{ at: [0, LAKE + .6, tunnel, 0], size: [1, 1, 1, 0], r: [r(), 0, 0, 0] }], vertex: `if(uVisit>.5)s=-99.;q.y+=.25*sin(uTime*1.2+position.z*.1);`, paint: `
    vec3 F=dot(N,V)<0.?-N:N;float an=atan(vU.x,vU.y-1.5),z=vU.z;vec3 c=uP[5]*(.60+.45*noise(vec2(an*12.,z*.5)));c=mix(c,mix(uP[2],uP[6],.4)*.7,.6*smoothstep(.5,.75,noise(vec2(an*5.,z*.16)+4.)));float wave=pow(sat(.5+.5*sin(z*.24+uBar*TAU*2.)),8.);if(is(vPart,0.))col=metal(c,F,V)+${EDGE};else if(is(vPart,2.))col=gild(F,V,2.)+uP[4]*.25;else{float crk=smoothstep(.07,.0,abs(noise(vec2(an*2.6,z*.11)+7.)-.5))*smoothstep(.40,.62,noise(vec2(an*1.3,z*.06)+2.));vec2 g=vec2(fract(an*3.6)*2.-1.,fract(z/5.8)*2.-1.);col=metal(c*.75,F,V)*.9+lit(c*.5,F,2.);col=mix(col,metal(uP[5]*1.2,F,V),curl(g*1.05)*.55);col+=uP[1]*1.1*crk+uP[4]*wave*(.16+.35*uLife)*mix(.5,1.,passing(vS));}col+=${HIT('.20')};` });
  // The bell that falls into the lake beside the road. Its splash makes a wave.
  const drop1 = moment(1, 0); if (drop1) prop(w, { shape: bell(false), loop: 0, double: true, items: [{ at: [14.5, 0, drop1.mid, 0], size: [15, 15, 15, 0], r: [r(), 1, 1, r()] }], vertex: `float T=(uCam-${drop1.from.toFixed(1)})/uSpeed;if(uVisit>.5||T<-.8||T>4.)s=-99.;q.y-=.4*B.y;float a=-.35-.22*exp(-max(T,0.)*1.2)*cos(max(T,0.)*6.);q.xy=rot(a)*q.xy;n.xy=rot(a)*n.xy;A.y=T<0.?3.+95.*T*T:3.-1.1*(1.-exp(-T*2.))+.8*sin(T*5.)*exp(-T);`, paint: BRONZE + `col+=${HIT('.16')};` });
  const spray = []; for (let i = 0; i < 260; i++) spray.push({ at: [0, 0, 0, 0], size: [.20 + r() * .42, 0, 0, 0], r: [r(), r(), r(), r()] });
  if (drop1) prop(w, { shape: new THREE.PlaneGeometry(1, 1), loop: 0, glow: true, order: 6, items: spray.map(p => ({ ...p, at: [14.5, LAKE, drop1.mid, 0] })), vertex: `float T=(uCam-${drop1.from.toFixed(1)})/uSpeed-R.w*.12,a=R.x*TAU,v=5.+R.y*15.;if(uVisit>.5||T<0.)s=-99.;A.x+=cos(a)*(5.+v*.6*T);if(A.x<6.)A.x=6.+(6.-A.x)*.2;s-=sin(a)*(5.+v*.6*T);A.y+=(13.+22.*R.z)*T-19.*T*T;if(A.y<${LAKE.toFixed(1)})s=-99.;q=vec3(position.xy*B.x*vec2(1.,1.5),0.);`, paint: `col=mix(uP[1],uP[4],.25)*smoothstep(1.,.2,length(vU.xy)*2.)*.8;` });
  const over = moment(2, 0); if (over) prop(w, { shape: sheet((u, v) => [u - .5, v, 0], 60, 12), loop: 0, double: true, items: [{ at: [0, LAKE, over.mid, 0], size: [150, 1, 1, 0], r: [0, 0, 0, 0] }], vertex: `float up_=smoothstep(150.,70.,s)*(.85+.15*sin(uTime*2.+position.x*9.)),hh=7.2*exp(-position.x*position.x*7.)*up_,a=position.y*3.14159;q.z=-cos(a)*(8.+hh*.6);q.y=sin(a)*hh*(1.+.12*sin(position.x*40.+uTime*3.));n=normalize(vec3(0.,sin(a)+.2,cos(a)*-1.));if(uVisit>.5||up_<.01)s=-99.;`, paint: `vec3 F=dot(N,V)<0.?-N:N;float fl=noise(vec2(vU.x*60.,vU.y*9.-uTime*2.)),cr=smoothstep(.25,.0,abs(vU.y-.42+.10*(fl-.5)));col=mix(uP[7]*.9,uP[2]*.7,fl*.6+.2)+mix(uP[1],uP[4],.2)*(.16*smoothstep(.6,.9,fl)+.42*cr*fl+.20*pow(1.-sat(dot(F,V)),2.));col+=${HIT('.10')};` });
  // Second visit: the tip of a horn stands in the middle of the road.
  const round = moment(3, 1); if (round) prop(w, { shape: kit([[loft([[1, -9, 0], [1.4, 0, 0], [3.2, 9, 0], [3.0, 18, 0], [.2, 25, 0], [-4.5, 29, 0]], t => 4.3 * (1 - t) ** .75 * (1 + .07 * Math.sin(t * 75)) + .05, { sides: 18, steps: 90 }), 0], ...[3.5, 5.0].map(y => [hoop(4.1 - y * .1, .42, 1.9 + y * .06, y, 0, 30, 8).rotateX(0), 1])]), loop: 0, double: true, items: [{ at: [2.2, 0, round.mid, 0], size: [1, 1, 1, 0], r: [r(), 0, 0, 0] }], vertex: `if(is(part,1.)){vec3 o=vec3(1.9+.06*(position.y),0.,0.);}float up_=smoothstep(190.,110.,s);if(uVisit<.5||uVisit>1.5)s=-99.;q.y-=(1.-up_)*36.;float a=.05*sin(uTime*1.6)+.05*uPulse.x;q.xy=rot(a)*q.xy;`, paint: `vec3 F=dot(N,V)<0.?-N:N;col=is(vPart,1.)?gild(F,V,2.):lit(mix(vec3(.06,.045,.055),mix(uP[5],vec3(.5,.42,.34),.5)*.6,smoothstep(4.,26.,vU.y))*(.8+.35*noise(vec2(vU.y*3.,atan(vU.x,vU.z)*3.))),F,2.)*1.3+uP[1]*.55*pow(sat(dot(reflect(-V,F),normalize(vec3(-.5,.6,.6)))),10.);col+=uP[4]*.45*exp(-max(0.,vU.y+2.)*.35)+${EDGE}+${HIT('.16')};` });

  // ---- Last visit: he is out. The giant wades behind the far gate, hauls at the ropes, and the ninth bell comes down on his head. ----
  const big = 6.4, WADE = at + `s=uVisit<1.5?-99.:min(s,176.);float T=uStay,cap=smoothstep(${(CAP - .28).toFixed(2)},${CAP.toFixed(2)},T),rise=smoothstep(.1,2.4,T);`;
  const HAUL = `float pR=.5+.5*cos(3.14159*phase(0.)),pL=.5+.5*cos(3.14159*phase(1.)),d0=exp(-max(0.,T-${CAP.toFixed(1)})*1.4)*cap;reachFor(1.,vec3(mix(3.0,2.9+.5*sin(uTime*9.)*d0,cap),mix(mix(8.0,12.3,pR),9.4+1.6*sin(uTime*7.)*d0,cap),0.));reachFor(-1.,vec3(mix(-3.0,-2.9-.5*sin(uTime*8.)*d0,cap),mix(mix(8.0,12.3,pL),9.4+1.6*cos(uTime*7.)*d0,cap),0.));armR.z=mix(3.14159,2.4,cap);armL.z=armR.z;leanR=leanL=vec3(.2,.3,0.);curlR=curlL=mix(1.25,.2,cap);drum=.12;sway=mix(.24*(pL-pR),.30*sin(uTime*6.)*d0,cap);lag=-sway*.8;tilt=mix(.14*(pR-pL),.20*sin(uTime*5.)*d0+.06*sin(uBar*TAU*.5),cap);nod=mix(.12*sin(uBar*TAU*2.),.12+.25*d0,cap);brow=mix(.6,1.1,cap);jaw=mix(.12+.34*uMusic.y,.42*d0+.05,cap);`;
  prop(w, { shape: devil({ wand: false }), loop: 0, double: true, fog: [600, 860], items: [here([big, big, big], 0, LAKE)], vertex: WADE + HAUL + `devil(part,position,q,n);q.y=(q.y-${GIANT.toFixed(1)})*B.x-(1.-rise)*70.;q.xz*=B.x;`, paint: `if(vQ.y<0.)discard;` + DEVIL + `col+=uP[1]*.30*pow(1.-sat(dot(F,V)),3.);` });
  prop(w, { shape: devil({ wand: false }), loop: 0, double: true, fog: [600, 860], items: [here([big, big, big], 0, LAKE)], vertex: WADE + HAUL.replace('pR=.5+.5*cos(3.14159*phase(0.))', 'pR=.5+.5*cos(3.14159*phase(0.)-.9)') + `if(T>12.){sway=.35*sin(uTime*2.5);tilt=.25*sin(uTime*2.5-.6);}devil(part,position,q,n);q.y=(q.y-${GIANT.toFixed(1)})*B.x-(1.-rise)*70.;q.xz*=B.x;` + MIRROR, paint: `if(vQ.y>0.)discard;` + DEVIL + DIMMER });
  // The ninth bell hangs over him on two ropes, sinks a little with every pull, and falls.
  const HAT = WADE + `float pR=.5+.5*cos(3.14159*phase(0.)),fall=T<${CAP.toFixed(1)}?smoothstep(${(CAP - .42).toFixed(2)},${CAP.toFixed(2)},T):1.,bounce=exp(-max(0.,T-${CAP.toFixed(1)})*3.)*abs(sin(max(0.,T-${CAP.toFixed(1)})*9.))*4.,tl=(.20*sin(uTime*5.)*exp(-max(0.,T-${CAP.toFixed(1)})*1.4)+.06*sin(uBar*TAU*.5))*step(${CAP.toFixed(1)},T)+.06*sin(uBar*TAU)*(1.-fall)+.5*sin((T-17.5)*2.6)*exp(-abs(T-18.2)*1.6);`;
  for (const mirrored of [false, true]) {
    prop(w, { shape: bell(false), loop: 0, double: true, fog: [600, 860], items: [here([39, 39, 39])], vertex: HAT + `q.y-=.9*B.y;if(is(part,4.)){q.y+=.15*B.y*fall;q*=1.-fall;}q.xy=rot(tl${mirrored ? '+.28*sin(uTime*2.5)*smoothstep(18.,18.6,T)' : ''})*q.xy;n.xy=rot(tl)*n.xy;q.y+=.9*B.y;A.y=mix(56.+3.*pR,${(LAKE + (9.52 - GIANT) * big).toFixed(1)},fall*fall)+bounce+(1.-rise)*40.;` + (mirrored ? MIRROR : ''), paint: BRONZE.replace('exp(-struck(vR.y)*5.)', `exp(-abs(uStay-${CAP.toFixed(1)})*2.)*step(${CAP.toFixed(1)},uStay)*2.`) + `col+=uP[1]*.25*pow(1.-sat(dot(F,V)),2.5);` + (mirrored ? DIMMER : '') });
  }
  // The ropes: first he pulls them, then they wind around him and make a knot.
  prop(w, { shape: sheet((u, v) => [u - .5, v, 0], 1, 90), loop: 0, double: true, fog: [600, 860], items: [1, -1].map(k => here([1, 1, 1], k)), vertex: WADE + HAUL + `vec3 S,E,W;limb(R.w,S,E,W);vec3 g=W+swing(vec3(0.,-.85,0.),R.w*armR.z,.1);float t=position.y,tie=smoothstep(.0,1.,(T-${(CAP + .5).toFixed(1)})*.7-t*.9);vec3 up=vec3(g.x,g.y+t*24.,g.z),an=vec3(0.);float ph=R.w*(t*4.2*TAU)+uTime*.25;vec3 knot=vec3(cos(ph)*(1.75+.12*sin(ph*3.)),5.2+t*3.1+.18*sin(ph*2.),sin(ph)*1.35+.1);q=mix(up,knot,tie);q.y=(q.y-${GIANT.toFixed(1)});vec2 wide=abs(dFdx_(t))>9.?vec2(0.):vec2(position.x*.24,0.);q.xy+=mix(wide,vec2(0.,position.x*.24),tie);q*=${big.toFixed(1)};q.y-=(1.-rise)*70.;n=vec3(0.,0.,1.);`.replace('abs(dFdx_(t))>9.?vec2(0.):', ''), paint: `float br=abs(fract(vU.y*110.+vU.x*.8)-.5)*2.;col=lit(mix(vec3(.46,.35,.22),uP[1],.12)*(.35+.65*br),normalize(vec3(vU.x*1.6,.2,.8)),3.)*1.2;` });

  // Bats, drops that jump from every ring, and mist.
  const swarm = []; for (let i = 0; i < 28; i++) swarm.push({ at: [(r() - .5) * 80, 9 + r() * 24, r() * 300, 0], size: [1.7, 1.7, 1.7, 0], r: [r(), r() < .6 ? -22 - r() * 20 : 14 + r() * 18, r(), r()] });
  prop(w, { shape: bat(), items: swarm, double: true, vertex: `s=mod(A.z-uCam+uTime*R.y,uLoop)-26.;q*=step(R.w,.4+.6*smoothstep(.35,.8,uLife));if(abs(A.x)<9.)A.y=max(A.y,13.5);` + FLUTTER + `yaw=R.y<0.?0.:3.14159;`, paint: BAT });
  const drops = []; for (const b of hung) for (let i = 0; i < 22; i++) drops.push({ at: [b.at[0], LAKE, b.at[2], 0], size: [.10 + r() * .16, r(), 0, 0], r: [r(), b.r[1], r(), r()] });
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), items: drops, glow: true, order: 6, vertex: `float t=struck(R.y)*1.25-R.x*.15,a=R.z*TAU,v=4.+9.*R.w,big=1.+1.6*step(17.,uStay)*step(.5,uVisit)*step(uVisit,1.5);if(t<0.)s=-99.;A.x+=cos(a)*(3.+v*t);s-=sin(a)*(3.+v*t);if(abs(A.x)<7.)A.x=sign(A.x)*7.;A.y+=max(0.,(6.+9.*B.y)*big*t-13.*t*t);if(A.y<${(LAKE + .05).toFixed(2)})s=-99.;q=vec3(position.xy*B.x*2.,0.);`, paint: `col=mix(uP[1],uP[4],.3)*smoothstep(1.,.1,length(vU.xy)*2.)*(.45+.7*uLife)*mix(.5,1.,passing(vS));` });
  strip(w, { left: -90, right: 90, y: LAKE + 1.2, glow: true, order: 5, across: 8, paint: `float n=noise(vec2(x*.07+uTime*.10,d*.035))*noise(vec2(x*.17-uTime*.13,d*.09+4.));col=mix(uP[2],uP[1],.35)*n*n*smoothstep(7.,26.,abs(x))*smoothstep(90.,60.,abs(x))*(.28+.20*uLife)*smoothstep(10.,60.,s);` });
  // The night: clouds with bright edges, stars, and a ring of drowned towers. It is the same above and below.
  sky(w, `float up=sign(d.y),h=abs(d.y)/max(.05,length(d.xz)),an=atan(d.x,-d.z);if(up<0.){an+=.006*sin(h*160.+uTime*2.)*min(1.,h*20.);}vec2 p=vec2(an*2.6,h*6.5);float n=fbm(p+vec2(uTime*.02,-uTime*.008)),cl=smoothstep(.44,.70,n);col=mix(uP[2]*.90,uP[7]*1.1+uP[0]*.34,smoothstep(.0,.27,h));col+=mix(uP[1],uP[4],.2)*.30*exp(-abs(an)*2.2)*exp(-h*4.);
    vec2 g=vec2(an*60.,h*66.),i=floor(g);vec2 o=g-i-.5-.3*(vec2(hash2(i),hash2(i+7.))-.5);col+=uP[1]*step(.90,hash2(i+3.))*exp(-dot(o,o)*60.)*(.7+.4*sin(uTime*2.+hash2(i)*40.))*(1.-cl)*smoothstep(.03,.10,h);col=mix(col,mix(uP[2]*.75,uP[0]*.5,smoothstep(.02,.28,h)),cl*.75);col+=mix(uP[1],uP[4],.25)*.16*smoothstep(.09,.0,abs(n-.46))*exp(-h*5.);
    float tx=an*11.+sin(an*3.)*.6,id=floor(tx),f=fract(tx)-.5,tall=(.025+.085*hash(id*1.7))*step(.30,hash(id*3.3)),lean=(hash(id*4.1)-.5)*.10,wd=.13+.17*hash(id*5.1);f-=lean*h*40.*.12;float tw=step(abs(f),wd)*step(h,tall)+step(abs(f),(wd+.05)*(1.-(h-tall)/.026))*step(tall,h)*step(h,tall+.026);if(tw>.5){col=mix(uP[7],uP[0]*.5,.45)*(1.+.3*h*10.)+uP[2]*.10;vec2 wn=vec2(f*9.,h*110.+id*.3),wf=fract(wn)-.5;col+=uP[4]*step(.68,hash2(floor(wn)+id))*step(length(vec2(wf.x*.6,wf.y)),.26)*.55*(.8+.2*sin(uTime*2.+id));}
    if(up<0.)col*=.72;` );
  return w;
}
