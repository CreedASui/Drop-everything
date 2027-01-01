// A dark hall of black porcelain, where little devils build an iron angel. The road is a causeway high above the floor. It runs along a
// copper coil, between insulators as tall as towers, straight through the open chest of the angel. In the end she stands up and flies away.
import * as THREE from 'three';
import { world, prop, strip, sky, rand, visits, beatPlaces, SPEED } from '../shaders.js';
import { kit, box, tube, ball, hoop, taper, sheet, stalk, finger, pearl, turned, loft, curve, ramp } from '../kit.js';
import { angel, feather, chain, devil, hook, ladle, HEAD, HEADSIZE, WRIST, PALM, GRIP, METAL, WING, DEVIL, DEVILS, LEAP, PUFF } from './furnace-saints-parts.js';

const PALETTES = [
  // shadow, second light, haze, melt dark, melt bright, copper, iron, porcelain
  ['#131a2c', '#c2d2ee', '#1a2743', '#e2400e', '#ff9a3c', '#c9794a', '#565c66', '#0e1118'],     // midnight blue and hot copper
  ['#221a1c', '#b9e6de', '#3a2220', '#d63a12', '#ff8f3a', '#b9735a', '#5a5c5e', '#110d0e'],     // oxide red and pale turquoise
];
const TAU = Math.PI * 2, both = [-1, 1], FLOOR = -42, FAR = 165;      // the floor deep below, and where the angel waits

export function haloWorks(song) {
  const stays = visits(song, 'haloWorks'), r = rand(1871), ends = [0, 1, 2].map(i => { const v = stays[i] || stays[stays.length - 1]; return v.to + (v.last ? 400 : 16); }), w = world({
    palettes: PALETTES, fog: [90, 292], reach: 250,
    haze: `return mix(uP[2],uP[0]*.55,smoothstep(.0,.34,d.y))*(1.-.35*smoothstep(.0,-.5,d.y));`,
    turn: d => .16 * Math.sin(d * .0052) + .04 * Math.sin(d * .015), climb: d => .05 * Math.sin(d * .0069) + .02 * Math.sin(d * .019), bank: d => .07 * Math.sin(d * .0081 + 1),
  });
  const SHARED = `
float gone(){return uVisit>1.5?max(0.,uStay-16.73):0.;}      // seconds since she broke free
float melt(){return uVisit>1.5?mix(1.-.96*smoothstep(13.35,13.9,uStay),.8,smoothstep(16.2,17.0,uStay)):1.;}
float angelAt(){float e=(uVisit<.5?${ends[0].toFixed(1)}:uVisit<1.5?${ends[1].toFixed(1)}:${ends[2].toFixed(1)})-uCam;return e<-40.?-99.:min(e,${FAR}.);}
float pull(float side){float b=uBar+(side>0.?.5:0.);return 9.*(floor(b)+smoothstep(.0,.42,fract(b)));}      // the trolleys go on with a jerk, right and left in turn
float spread(){return uVisit>1.5?smoothstep(.5,3.5,uStay):smoothstep(.60,.94,uLife)*.85;}`;
  w.move = SHARED + GRIP + WING + DEVIL + LEAP; w.glsl += SHARED + METAL + PUFF + `vec3 c0(float p){return is(p,4.)||is(p,6.)?vec3(0.):vec3(.16);}`; const HIT = k => `hitLight(0.,vS,1.)*${k}`, far = [560, 900], AIR = `col=mix(col,haze(normalize(uSky*-V)),.16*smoothstep(50.,160.,vS));`;

  // The floor of the hall: black tiles, mended with copper where they broke. Around the angel it is a lake of melt.
  strip(w, { left: -96, right: 96, y: FLOOR, across: 12, paint: `
    vec2 g=vec2(x,d)/11.,i=floor(g),f=fract(g)-.5;float ed=smoothstep(.5,.455,max(abs(f.x),abs(f.y))),n=noise(vec2(x,d)*.21),vein=smoothstep(.030,.0,abs(noise(vec2(x,d)*.085+4.)*.7+noise(vec2(x,d)*.27)*.3-.5));vec3 N=normalize(vec3((hash2(i)-.5)*.05+(noise(vec2(x,d)*.9)-.5)*.03,1.,(hash2(i+7.)-.5)*.05)),R=reflect(-V,N);
    float A=angelAt(),lake=smoothstep(A-62.,A-30.,s+9.*noise(vec2(x*.07,d*.05)));col=uP[7]*(.5+.5*ed)+works(R)*(.10+.35*pow(1.-sat(V.y),4.))*ed;col+=mix(uP[3],uP[4],.35)*melt()*exp(-abs(x)*.018)*smoothstep(A-175.,A-20.,s)*(.20+.25*n)*ed;col=mix(col,uP[5]*(.35+.5*uP[1])+hot(.55)*(.25+.5*uMusic.x),vein*.8*ed);
    float crust=smoothstep(.40,.62,noise(vec2(x,d)*.16+vec2(uTime*.05,0.))*.6+noise(vec2(x,d)*.42-uTime*.06)*.4);col=mix(col,mix(hot(.86)*1.05,uP[3]*.22,crust)*(.06+.94*melt()),lake);` });
  // The causeway: tiles with cracks that glow, and a copper edge.
  strip(w, { left: -7, right: 7, y: -.3, across: 4, paint: `
    float e=abs(x);vec2 g=vec2(x/3.5,d/5.),f=fract(g)-.5;float ed=smoothstep(.5,.46,max(abs(f.x),abs(f.y)*1.02)),vein=smoothstep(.028,.0,abs(noise(vec2(x,d)*.42+4.)-.5))*step(4.6,e);vec3 N=normalize(vec3((hash2(floor(g))-.5)*.08,1.,.0));col=uP[7]*(.7+.5*ed)+works(reflect(-V,N))*.22*ed;col=mix(col,hot(.6)*(.35+.6*uLife*uMusic.x),vein);if(e>6.45)col=steel(uP[6]*.8,normalize(vec3(sign(x)*.45,.9,.0)),V);col+=hitLight(0.,s,1.)*.16*step(4.5,e);` });
  strip(w, { left: -4.7, right: 4.7, y: 0, clear: true, order: 3, paint: `
    float e=abs(x),ln=fwidth(x),f=abs(fract(d/5.)-.5);col=uP[7]*1.5*(.7+.3*noise(vec2(x*3.,d*.6)));a=.90;col+=uP[5]*.16*smoothstep(.48,.495,f)*smoothstep(120.,30.,s)+uP[5]*.42*laneLines(x,ln);
    float on=step(s,uMeter*150.);col+=mix(uP[3],uP[4],on)*smoothstep(.2+ln,.05,abs(e-4.5))*(1.0+1.1*on);col+=hitLight(x,s,0.);` });

  // The coil: copper pipes that pass under the causeway and come up on both sides. Heat runs along them in waves, with the bars.
  const turns = []; for (let i = 0; i < 24; i++) turns.push({ at: [0, 0, i * 12.5 + 3, 0], size: [1, 1, 1, 0], r: [r(), i, r(), r()] });
  prop(w, { shape: kit([[loft([[-9.0, .7, 0], [-9.3, -.7, 0], [-7.9, -3.9, 0], [-3, -5.5, 0], [3, -5.5, 0], [7.9, -3.9, 0], [9.3, -.7, 0], [9.0, .7, 0]], () => .50, { sides: 8, steps: 26 }), 0], ...both.flatMap(s => [[turned([[.55, .55], [.95, .75], [.98, .9], [.58, 1.1], [.58, 1.3], [.86, 1.5], [.88, 1.64], [.5, 1.85], [.3, 2.2], [0, 2.25]], 9).translate(s * 9.0, 0, 0), 1], [hoop(.54, .13, 0, 0, 0, 10, 4).rotateX(Math.PI / 2).translate(s * 9.22, -.3, 0), 2], [box(.5, 1.6, 12.55, s * 7.2, -1.0, 0), 3], [taper(.5, 2.4, .8, .5, 2.2, s * 7.25, -2.8, 0), 3]])]), items: turns, double: true, vertex: `q.y+=.08*sin(uTime*34.+R.y)*uMusic.x*uLife*step(abs(part),.5);`, paint: `
    vec3 F=dot(N,V)<0.?-N:N;float run=fract(vR.y*.0833-uBar),wave=smoothstep(.70,.96,run)*smoothstep(1.,.97,run);if(is(vPart,0.)){col=steel(uP[5]*(.34+.34*noise(vQ.xy*1.4+vR.x*30.)),F,V);col=mix(col,hot(.35+.50*wave)*(.3+.8*uLife),wave*.8*melt())*mix(.45,1.,passing(vS));}
    if(is(vPart,1.))col=uP[7]*1.1+works(reflect(-V,F))*(.10+.5*pow(1.-sat(dot(F,V)),3.))+uP[1]*.8*pow(sat(dot(reflect(-V,F),normalize(vec3(-.5,.6,.6)))),40.);if(is(vPart,2.))col=brass(F,V);if(is(vPart,3.)){vec3 k=plates(vec2(vU.z+vR.y*2.,vU.y),vec2(3.1,1.7),.06);col=steel(uP[6]*.55*(.7+.5*noise(vU.zy*2.)),F,V)*(1.-.5*k.x)+uP[6]*k.y*.3;}col+=${HIT('.16')};` });

  // Rails above both sides, and trolleys that carry finished feathers to her. They go on with a jerk on every bar, and the feathers swing after them.
  const lines = [], trolleys = []; for (let i = 0; i < 12; i++) for (const s of both) lines.push({ at: [s * 27, 19, i * 25 + 12, 0], size: [1, 1, 1, 0], r: [r(), s, i, 0] }); for (let i = 0; i < 4; i++) for (const s of both) trolleys.push({ at: [s * 27, 19, i * 75 + (s > 0 ? 37 : 0), 0], size: [1.25, 1.25, 1.25, 0], r: [r(), s, i, r()] });
  prop(w, { shape: kit([[box(1.0, .28, 25.1, 0, .7, 0), 0], [box(.28, 1.2, 25.1, 0, 0, 0), 0], [box(1.0, .28, 25.1, 0, -.7, 0), 0], [box(.5, 34, .5, 0, 17.6, 0), 0], [stalk([0, 9, 0], [0, .8, 7.5], .2, .2, 5), 0], [stalk([0, 9, 0], [0, .8, -7.5], .2, .2, 5), 0], [tube(1.1, 1.1, .5, 0, 9, 0, 10), 1]]), items: lines, paint: `vec3 k=plates(vec2(vU.z,vU.y*.9),vec2(2.5,1.2),.05);col=is(vPart,1.)?brass(N,V):steel(uP[6]*.6*(.6+.6*worn(vQ)),N,V)*(1.-.5*k.x)+uP[6]*k.y*.25;col+=${HIT('.14')};` });
  const hung = [-1, 0, 1].flatMap(i => { const g = () => feather(9).scale(2.3, 10.5 - Math.abs(i) * 1.6, 1.9).rotateX(Math.PI).translate(i * 2.35, -2.6, .1 * i); const f = g(), part = f.attributes.part.array; for (let k = 0; k < part.length; k++) part[k] = 10 + (i + 1) * 3 + Math.min(2, part[k]); return [f]; });
  const carry = kit([[box(1.5, .9, 4.4, 0, -1.35, 0), 0], ...[-1.5, 1.5].flatMap(z => both.map(x => [tube(.52, .52, .24, 0, 0, 0, 11).rotateZ(Math.PI / 2).translate(x * .55, -.16, z), x > 0 ? 1 : 1.01])), [box(6.6, .34, .5, 0, -2.3, 0), 0], [stalk([0, -1.8, 0], [0, -2.3, 0], .3, .3, 6), 2], [tube(.34, .34, .9, .0, -.9, 2.0, 8), 2]]), fused = new THREE.BufferGeometry();
  { const all = [carry, ...hung], pos = [], nor = [], part = [], idx = []; let base = 0; for (const g of all) { pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); part.push(...g.attributes.part.array); for (const i of g.index.array) idx.push(i + base); base += g.attributes.position.count; } fused.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); fused.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); fused.setAttribute('part', new THREE.Float32BufferAttribute(part, 1)); fused.setIndex(idx); }
  prop(w, { shape: fused, items: trolleys, double: true, vertex: `s=mod(A.z-uCam+pull(R.y)*(R.y>0.?1.:-1.),uLoop)-26.;float b=uBar+(R.y>0.?.5:0.),k=fract(b),kick=exp(-k*3.2)*sin(k*19.)*(R.y>0.?-1.:1.);
    if(is(part,1.)){vec3 o=vec3(position.x,-.16,sign(position.z)*1.5)*B.xyz,m=q-o;m.yz=rot(pull(R.y)*1.5*(R.y>0.?1.:-1.))*m.yz;n.yz=rot(pull(R.y)*1.9)*n.yz;q=o+m;}if(part>9.){float i=floor((part-10.)/3.+.01);vec2 o=vec2(-2.6*B.y,0.),m=q.yz-o;float a=.42*kick*(1.-.08*i)+.06*sin(uTime*1.7+R.x*30.+i*1.7)+.10*uMusic.z*sin(uTime*7.+i*2.+R.x*9.)*sat(-m.x*.1);m=rot(a)*m;n.yz=rot(a)*n.yz;q.yz=o+m;q.x+=.25*sin(uTime*1.3+R.w*30.+i)*sat(-m.x*.1);}`, paint: `
    vec3 F=dot(N,V)<0.?-N:N;if(vPart<9.){col=is(vPart,1.)?brass(F,V)*(.7+.5*step(.5,fract(atan(vU.y+.16,vU.z-sign(vU.z)*1.5)/TAU*5.))):is(vPart,2.)?brass(F,V):steel(uP[6]*.7*(.6+.6*worn(vU*1.5+vR.x*20.)),F,V);}
    else{float k=mod(vPart-10.,3.),v=sat((-2.6-vU.y)/10.);vec2 p=vec2(vU.x,v);col=steel(mix(uP[6],uP[1],.20)*(.5+.35*noise(vec2(vU.x*4.,v*9.)+vR.x*40.)+.10*sin(v*120.-abs(fract(vU.x/2.35+.5)-.5)*16.))*mix(vec3(1.),temper(1.25-v*1.1),.45),F,V);if(k>.5)col=steel(uP[6]*.9,F,V)+uP[1]*.3*smoothstep(.25,.1,abs(fract(v*9.)-.5))*step(k,1.5);if(k>1.5)col=brass(F,V);}col+=edge(F,V)*.6+${HIT('.20')};col*=mix(.6,1.,smoothstep(-4.,26.,vS));` });

  // Platforms beside the causeway, where the devils work: an anvil with something hot on it, a lamp, a railing, and a chain to pull.
  const decks = [], crew = []; for (let i = 0; i < 9; i++) for (const s of both) { const d = i * 33.3 + (s > 0 ? 17 : 3), a = r(); decks.push({ at: [s * 14.2, -4.4, d, s > 0 ? 0 : Math.PI], size: [1, 1, 1, 0], r: [a, s, i, r()] }); crew.push({ at: [s * 12.6, -4.25, d + 2.6 * s, -s * .74], size: [1.7, 1.7, 1.7, 0], r: [r(), s, 0, a] }, { at: [s * 15.2, -4.25, d - 3.5 * s, -s * .6], size: [1.6, 1.75, 1.6, 0], r: [r(), s, [1, 2, 3, 4][Math.floor(r() * 4)], r()] }); }
  prop(w, { shape: kit([[box(7.6, .3, 13, 0, 0, 0), 0], [box(7.9, .5, .4, 0, -.1, 6.5), 1], [box(7.9, .5, .4, 0, -.1, -6.5), 1], [box(.4, .5, 13, 3.8, -.1, 0), 1], [stalk([-3.6, -.2, 5], [-8.6, 2.0, 5], .25, .25, 6), 1], [stalk([-3.6, -.2, -5], [-8.6, 2.0, -5], .25, .25, 6), 1], ...[-6.3, -2.1, 2.1, 6.3].map(z => [stalk([3.7, 0, z], [3.7, 2.5, z], .1, .1, 5), 1]), [box(.16, .16, 12.8, 3.7, 2.5, 0), 2], [box(.1, .1, 12.8, 3.7, 1.4, 0), 1],
    [taper(1.1, .8, 1.3, .8, .9, -1.1, .55, 3.4), 3], [taper(.9, .7, 1.0, 1.5, 2.3, -1.1, 1.3, 3.4), 3], [stalk([-1.1, 1.52, 4.5], [-1.1, 1.58, 5.6], .30, .05, 7), 3], [box(.42, .22, 1.7, -1.1, 1.76, 3.3), 4], [tube(.62, .72, 1.5, 2.4, .9, 4.6, 10), 5], [hoop(.70, .07, 0, 0, 0, 12, 4).rotateX(Math.PI / 2).translate(2.4, 1.2, 4.6), 2], [stalk([2.3, 1.5, 4.5], [2.0, 2.7, 4.2], .05, .05, 4), 1], [stalk([2.6, 1.5, 4.7], [2.9, 2.6, 4.9], .05, .05, 4), 1],
    [stalk([3.4, 0, -6], [3.4, 4.6, -6], .13, .1, 6), 1], [stalk([3.4, 4.5, -6], [2.2, 4.9, -6], .09, .07, 5), 1], [turned([[0, 3.75], [.34, 3.85], [.42, 4.2], [.2, 4.65], [0, 4.75]], 9).translate(2.1, 0, -6), 6], [turned([[.5, 4.6], [.3, 4.85], [0, 4.95]], 9).translate(2.1, 0, -6), 2]]), items: decks, double: true, vertex: `if(is(part,6.)||is(part,2.)&&position.y>4.){vec2 o=vec2(4.9,-6.),m=q.yz-o;float a=.16*sin(uTime*2.3+R.x*40.);m=rot(a)*m;q.yz=o+m;}`, paint: `
    vec3 F=dot(N,V)<0.?-N:N;if(is(vPart,0.)){vec2 f=abs(fract(vU.xz*1.25)-.5);col=steel(uP[6]*.55*(.6+.6*noise(vU.xz+vR.x*30.)),F,V)*mix(.25,1.,smoothstep(.30,.36,max(f.x,f.y)));}if(is(vPart,1.)||is(vPart,3.))col=steel(uP[6]*(is(vPart,3.)?.9:.6)*(.6+.6*worn(vU*2.)),F,V);if(is(vPart,2.))col=brass(F,V);if(is(vPart,4.)){float k=fract(uBar*4.+floor(vR.w*0.)*.5);col=hot(.66+.30*exp(-k*4.))*1.05;}if(is(vPart,5.))col=lit(vec3(.20,.12,.08)*(.7+.5*noise(vec2(atan(vU.x-2.4,vU.z-4.6)*6.,vU.y))),F);if(is(vPart,6.))col=hot(.84)*(.9+.15*sin(uTime*9.+vR.x*40.));
    vec3 bar=vec3(-1.1,1.9,3.3)-vU,lamp=vec3(2.1,4.2,-6.)-vU;col+=(c0(vPart)*mix(uP[3],uP[4],.55))*(exp(-length(bar)*.55)*1.5+exp(-length(lamp)*.42)*1.2)+${HIT('.18')};col*=mix(.6,1.,smoothstep(-6.,20.,vS));` });
  const LOOK = `float look=clamp(atan(-A.x,max(4.,s+7.))-yaw,-1.1,1.1)*smoothstep(70.,40.,s);`;
  prop(w, { shape: devil(), items: crew, double: true, vertex: LOOK + `vec3 m=position,k=normal;devil(m,k,part,R.z,R.x,R.z<.5?0.:look);q=m*B.xyz;n=k;`, paint: DEVILS + `col+=${HIT('.22')};col*=mix(.6,1.,smoothstep(-6.,20.,vS));` });

  // Insulators as tall as towers: stacks of black porcelain with copper between them. Rings of heat climb them, one pair after the other.
  const stack = []; stack.push([3.6, 0], [3.9, 2], [2.6, 3.4]); for (let i = 0; i < 19; i++) { const y = 5 + i * 5.2; stack.push([1.9, y], [1.95, y + 1.3], [3.5 - (i % 2) * .55, y + 2.1], [3.55 - (i % 2) * .55, y + 2.6], [2.1, y + 3.3]); }
  const posts = []; for (let i = 0; i < 6; i++) for (const s of both) posts.push({ at: [s * 66, FLOOR, i * 50 + (s > 0 ? 9 : 34), 0], size: [2.1, 1.25, 2.1, 0], r: [r(), s, i, r()] });
  prop(w, { shape: turned(stack, 18), items: posts, paint: `
    float y=vU.y-5.,k=fract(y/5.2)*5.2;vec3 R=reflect(-V,N);col=uP[7]*1.5+works(R)*(.07+.55*pow(1.-sat(dot(N,V)),3.))+uP[1]*.9*pow(sat(dot(R,normalize(vec3(-.5,.35,.75)))),60.);if(k>3.45||k<.25)col=steel(uP[5]*.5,N,V);
    float run=fract(vU.y*.010-uBar*.5-vR.z*.1667),ring=smoothstep(.90,.985,run)*smoothstep(1.,.985,run);col+=hot(.72)*ring*step(3.,k)*(.35+.9*uLife)*passing(vS)*melt()+${HIT('.16')};` });

  // The angel.
  const her = [{ at: [0, 0, 0, 0], size: [1, 1, 1, 0], r: [0, 0, 0, 0] }], RISE = `float rise=uVisit>1.5?17.*smoothstep(.2,4.2,uStay):0.;`, H = HEAD, K = HEADSIZE;
  const BODY = RISE + `s=angelAt();float p=floor(part+.05),sd=position.x<0.?-1.:1.,breath=sin(uBar*TAU*.5);
    if(p>9.&&p<25.||p==52.||p==53.){vec3 o=vec3(${WRIST[0].toFixed(2)},${(WRIST[1] + 4.6).toFixed(2)},${WRIST[2].toFixed(2)}),m=vec3(q.x*sd,q.yz)-o,k=vec3(n.x*sd,n.yz);m.xy=rot(-.16)*m.xy;k.xy=rot(-.16)*k.xy;float f=mod(p,10.);if(p<25.)grip(m,k,f,.16+.14*sin(uTime*1.1-f*.55+sd)+.10*uPulse.z*uLife,${PALM.toFixed(2)},.06);float sway=.16+.05*sin(uTime*.7+sd);m.xy=rot(sway)*m.xy;k.xy=rot(sway)*k.xy;m+=o;q=vec3(m.x*sd,m.yz);n=vec3(k.x*sd,k.yz);}
    if(p>=30.&&p<=34.){vec3 o=vec3(0.,${(H[1] - K * 1.15).toFixed(2)},-.5),m=q-o;if(p==32.)m.x+=sin(uTime*.9+q.y*.35)*.5*smoothstep(${(H[1] + 2).toFixed(1)},${(H[1] - 12).toFixed(1)},position.y);float w2=p==34.?smoothstep(-3.,6.,m.y):1.,tip=(.05*breath+(uVisit>.5&&uVisit<1.5?.16*smoothstep(1.5,4.,uStay):0.)+.10*uTension)*w2,roll=.05*sin(uTime*.45)*w2;m.yz=rot(-tip)*m.yz;n.yz=rot(-tip)*n.yz;m.xy=rot(roll)*m.xy;n.xy=rot(roll)*n.xy;q=o+m;}
    if(p==30.||p==33.){float k=uVisit<.5?0.:uVisit<1.5?smoothstep(.0,1.54,uStay):1.;q.y+=(1.-k)*(1.-k)*62.;q.z+=(1.-k)*6.;if(uVisit<.5)q=vec3(0.);}
    if(p>=40.&&p<=44.){float t0=uVisit<.5?p<40.5?7.70:p<41.5?10.80:p<42.5?13.85:99.:-9.,k=smoothstep(t0-2.3,t0,uStay);q.y+=(1.-k)*(1.-k)*70.;q.z+=(1.-k)*5.;q.x*=1.+.5*(1.-k);if(uStay<t0-2.3)q=vec3(0.);}
    if(p==70.){float k=smoothstep(.15,1.9,uStay),up=smoothstep(1.9,4.2,uStay);vec3 o=vec3(13.4*sd,0.,3.),m=q-o;float a=-sd*2.25*k;m.xz=rot(a)*m.xz;n.xz=rot(a)*n.xz;q=o+m;q.y+=up*up*80.;if(uVisit>.5||up>.99)q=vec3(0.);}
    float low=part>60.5&&p<61.5||part>62.1?1.:0.;q.y+=rise*(low>.5?.55*smoothstep(-42.,-18.,position.y):1.)+(p<60.?.35*breath*smoothstep(-12.,10.,position.y):0.);`;
  prop(w, { shape: kit(angel()), loop: 0, double: true, fog: far, items: her, vertex: BODY, paint: `
    vec3 F=dot(N,V)<0.?-N:N,P=vU*.5,heart=vec3(0.,12.4,3.)-vU;float p=floor(vPart+.05),w1=worn(P),near1=exp(-length(heart)*.085);vec3 c=uP[6]*(.55+.75*w1);col=steel(c,F,V);
    if(p==0.||p==50.||p==51.||p==70.){vec3 k=plates(p==70.?vec2(vU.x,vU.y):p==0.?vec2(vU.x+40.,atan(F.y,F.z)*5.):vec2(length(vU.xy-vec2(15.*sign(vU.x),14.))*1.,atan(F.x,F.z)*4.),vec2(4.6,4.2),.10);col*=(1.-.65*k.x)*(.85+.3*k.z);col+=c*k.y*.55;}
    if(p==1.||p==53.||p==33.||p==63.)col=brass(F,V);
    if(p==30.){vec2 f=(vU.xy-vec2(${H[0].toFixed(1)},${H[1].toFixed(2)}))/${K.toFixed(2)};float eye=uVisit>1.5?smoothstep(14.,16.4,uStay):uVisit>.5?.55:0.;c=mix(uP[6],vec3(.80,.77,.74),.55)*(.74+.34*w1);col=lit(c,F)*1.15+mix(c,uP[1],.5)*.55*pow(sat(dot(reflect(-V,F),normalize(vec3(-.48,.55,.68)))),11.);vec3 l=features(f,eye),pl=vec3(smoothstep(.014,.004,abs(abs(f.x)-.50-.10*f.y))*step(f.y,.50),0.,0.);col*=(1.-.80*l.x-.35*l.z)*(1.-.45*pl.x);
     vec3 sand=vec3(.86,.62,.34)*(.55+.45*noise(f*90.+vec2(0.,uTime*3.)));col=mix(col,uVisit>1.5?mix(hot(1.)*1.2,uP[1]*1.6,.45):lit(sand,F)*1.5,l.y);}
    if(p==35.){vec2 f=(vU.xy-vec2(0.,${H[1].toFixed(2)}))/${K.toFixed(2)};float l=length(f*vec2(1.25,1.)),ring=abs(fract(l*5.-uTime*.25)-.5);col=steel(uP[6]*.3,F,V);if(uVisit<.5&&F.z>.2)col=mix(hot(.62*smoothstep(.18,.0,ring)*(.6+.5*uPulse.y)+.35*(1.-l)),col,smoothstep(.62,.80,l));}
    if(p==32.){float a2=sin(vU.y*1.4+vU.x*3.+vU.z*3.);col=steel(uP[6]*(.34+.30*w1)*(.75+.35*a2),F,V)+uP[1]*.10*pow(sat(a2),3.);}
    if(p==34.||p==52.||p>9.&&p<25.){c=mix(uP[6],uP[1],.25)*(.65+.4*w1);col=steel(c,F,V);}
    if(p>=40.&&p<=44.){float t0=uVisit<.5?p<40.5?7.70:p<41.5?10.80:13.85:-9.,k=exp(-max(0.,uStay-t0)*.45)*step(.0,20.-uStay);col=mix(col,hot(.68+.30*k+.12*uPulse.x*uLife)*(.15+.85*melt()),.80);}
    if(p==60.||p==61.){float up=vPart<60.5?sat((vU.y+26.)/16.):sat((vU.y+42.)/24.);c=uP[6]*(.55+.55*w1)*mix(temper(1.-up*1.3),vec3(1.),.35);col=steel(c,F,V);}
    if(p==62.){float i=floor(atan(vU.x,vU.z+1.)*5.);float e=sat(mix(uMusic.y,uMusic.z,hash(i*1.3))*1.3-.35+.5*sin(uBar*TAU*2.+i*1.9));col=mix(vec3(.004),hot(.45+.5*e)*(.35+.9*e),.9)*(.3+.7*melt());}
    if(p==3.)col=hot(.95+.10*uPulse.x)*1.25;if(p==70.)col+=hot(.95)*(smoothstep(.45,.0,abs(vU.x))*.9+step(F.z,0.)*.25);
    col+=mix(uP[3],uP[4],.5)*(c*1.5+.06)*near1*sat(dot(F,normalize(heart))*.6+.4)*1.6*step(.5,abs(p-3.));col+=edge(F,V)+mix(uP[3],uP[4],.3)*melt()*pow(1.-abs(dot(F,V)),3.)*.35*smoothstep(10.,-42.,vU.y);${AIR}` });
  // Her wings.
  const quills = []; for (const s of both) [22, 18, 15].forEach((n, row) => { for (let i = 0; i < n; i++) quills.push({ at: [s, 0, 0, 0], size: [1, 1, 1, 0], r: [(i + .5) / n, row, i, r()] }); });
  const BEAT = `float open=spread(),beat=sin(uBar*TAU*.5),late=sin(uBar*TAU*.5-.6),later=sin(uBar*TAU*.5-1.2);vec3 flap=vec3(beat,late,later)*mix(1.5,7.,open);`, HUB = `vec3(8.*A.x,14.+rise,-4.)`;
  prop(w, { shape: feather(), loop: 0, double: true, fog: far, items: quills, vertex: RISE + BEAT + `float side=A.x;s=angelAt();A.x=0.;plume(q,n,R.x,R.y,side,open,flap,(1.2+2.5*uMusic.z)*sin(uTime*2.2-R.x*9.+R.y));q+=vec3(8.*side,14.+rise,-4.);`, paint: `
    vec3 F=dot(N,V)<0.?-N:N;float v=vU.y,w1=noise(vec2(vU.x*9.+vR.w*40.,v*5.)),barb=.5+.5*sin((v*34.-abs(vU.x)*9.)*3.);vec3 c=mix(uP[6],uP[1],.12+.10*vR.y)*(.48+.30*w1+.10*barb*smoothstep(110.,60.,vS))*mix(vec3(1.),temper(1.15-v),.35);col=steel(c,F,V)*1.25;if(is(vPart,1.))col=steel(uP[6]*.8,F,V);if(is(vPart,2.))col=brass(F,V);col*=.62+.38*smoothstep(.0,.35,v);float g=floor(vR.z*.25),b=uBar*2.-g*.5+vR.y,on=step(fract(floor(b)*.5+g*.37),.55)*step(vR.y,.5),k=fract(b),run=smoothstep(k*1.5,k*1.5-.5,v)*smoothstep(k*1.5-1.,k*1.5-.3,v)*on*(uVisit>.5?1.:smoothstep(.5,.9,uLife));col+=hot(.95)*run*melt()*(is(vPart,1.)?1.4:.75*exp(-abs(vU.x-.10*sin(v*2.6))*7.));col+=edge(F,V)*1.5;${AIR}` });
  prop(w, { shape: kit([[stalk([0, 0, 0], [0, 1, 0], 1, .72, 10), 0], [ball(1, 0, 0, 0, 10).scale(1.25, .11, 1.25), 1], [hoop(1.0, .18, 0, 0, 0, 16, 5).rotateX(Math.PI / 2).scale(1, .2, 1).translate(0, .5, 0), 1]]), loop: 0, double: true, fog: far, items: both.flatMap(s => [0, 1, 2].map(i => ({ at: [s, 0, 0, 0], size: [1, 1, 1, 0], r: [i, 0, 0, r()] }))), vertex: RISE + BEAT + `
    float side=A.x;s=angelAt();A.x=0.;vec3 a=bones(open,flap);vec2 p0=along(a,R.x/3.),p1=along(a,(R.x+1.)/3.);float L=length(p1-p0),W=2.1-R.x*.45,an=atan(p1.x-p0.x,p1.y-p0.y);q=position*vec3(W,L,W);n=normalize(normal/vec3(W,L,W));q.xy=rot(an)*q.xy;n.xy=rot(an)*n.xy;q.xy+=p0;q.x*=side;n.x*=side;q+=vec3(8.*side,14.+rise,-.6+open*9.*pow((R.x+.5)/3.,2.));`, paint: `vec3 F=dot(N,V)<0.?-N:N;col=is(vPart,1.)?brass(F,V):steel(uP[6]*(.6+.5*worn(vQ*.5)),F,V);col+=edge(F,V);${AIR}` });
  // Her halo: a gear of light.
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), loop: 0, glow: true, order: 2, fog: far, items: [{ at: [0, 0, 0, 0], size: [46, 46, 1, 0], r: [0, 0, 0, 0] }], vertex: RISE + `s=angelAt()+5.;q.y+=${(H[1] + 2.5).toFixed(1)}+rise;`, paint: `
    vec2 p=vU.xy*2.;float l=length(p),an0=atan(p.y,p.x)/TAU,an=an0+uBar*.0625+.02*uPulse.z,t=abs(fract(an*18.)-.5)*2.,outer=mix(.590,.672,smoothstep(.40,.56,t)),band=smoothstep(.0,.014,outer-l)*smoothstep(.0,.014,l-.485),hole=smoothstep(.030,.018,length(vec2((fract(an*18.+.5)-.5)*l*TAU/18.,l-.540)));float line=smoothstep(.011,.003,abs(l-.452))+smoothstep(.009,.002,abs(l-.735))*.7,ray=smoothstep(.40,.0,abs(fract(-an0*36.-uBar*.03)-.5)*l*2.)*smoothstep(.70,.76,l)*smoothstep(.98,.76,l)*(.35+.65*step(.5,fract(-an0*18.-uBar*.015)));
    vec3 c=mix(uP[4],vec3(1.,.86,.58),.45);float lit2=(uVisit<.5?.55:1.)*mix(.12,1.,melt());col=c*(band*(1.-hole)*(.50+.25*smoothstep(.49,.60,l))+line*.55+ray*.42)+mix(uP[4],uP[3],.4)*(exp(-abs(l-.55)*9.)*.20+exp(-l*3.5)*.10);col*=lit2*(.85+.35*uPulse.y*uLife)*smoothstep(1.,.9,l);` });
  // The light of the furnace behind her.
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), loop: 0, glow: true, order: 1, fog: far, items: [{ at: [0, -14, 0, 0], size: [330, 130, 1, 0], r: [0, 0, 0, 0] }], vertex: `s=angelAt()+34.;`, paint: `vec2 p=vU.xy*vec2(330.,130.);float h=p.y+28.;col=mix(uP[3],uP[4],.30)*exp(-max(h,0.)*.040)*smoothstep(-34.,-16.,h)*exp(-abs(p.x)*.013)*.62*melt();col*=smoothstep(.5,.40,abs(vU.x))*smoothstep(.5,.42,abs(vU.y));` });
  sky(w, `float h=d.y/max(.05,length(d.xz)),an=atan(d.x,-d.z);float n=noise(vec2(an*3.,h*6.-uTime*.03))*.6+noise(vec2(an*7.,h*13.))*.4;col=mix(uP[2],uP[0]*.5,smoothstep(.0,.25,h))*(.8+.35*n);` );
  return w;
}
