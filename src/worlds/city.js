// Night city after rain. The street is a mirror, and the towers are an equalizer.
//
// This file is the pattern for every world. Each one has:
//   a landmark far ahead, near, middle and far scenery, living things, a big event every few bars,
//   something in the air, its own road, and a look for gray, color (uLife up to 1) and chaos.
// Useful inputs: uLife 0 to 1 (the streak), uPulse.x (kick), uBar (bar of the song, with its fraction),
// uMusic (bass, mid, high, loud), passing(vS) to dim lights close to the camera, hitLight for the player's hits.
// The rides: pigeons burst off a rope over the street, a helicopter gets out of the way at the top of the looping, two teams play football from
// roof to roof, the board's wind takes the umbrellas, and where it comes down the puddles splash and the cars hop.
import * as THREE from 'three';
import { world, prop, strip, sky, rand, frameShape, SPEED } from '../shaders.js';
import { kit, box, tube, ball, hoop, taper, spin, put, sheet, stalk, turned } from '../kit.js';
import { moves, along, spots } from '../rides.js';

const PALETTES = [
  // top, middle, horizon, neon A, neon B, warm window, cool window, walls
  ['#050a1f', '#2a1a55', '#c8453c', '#1fe5d6', '#ffcf3a', '#ff9a3d', '#3fb4ff', '#0b0f2c'],
  ['#3560b8', '#6a4296', '#b04a86', '#ff4f8b', '#2fd0e8', '#ffc27a', '#8fb4ff', '#37306a'],     // the last light of the day. Nothing in it is white, so the notes stand out
];
const WALL = 9.6;            // where the buildings start, sideways from the middle of the road

// Light on solid things: cool from the sky, warm from the street, and neon from both sides.
const LIGHT = /* glsl */`
bool night(){return length(uP[0])<.35;}
// uSky turns a direction to how the world lies, so that the roofs are lit from above too, when the player hangs upside down.
vec3 lit(vec3 base,vec3 N){N=uSky*N;return base*(uP[1]*1.5*(.55+.45*N.y)+uP[2]*.55*(.5-.5*N.y)+uP[3]*.5*pow(sat(.5+.5*N.x),2.)+uP[4]*.35*pow(sat(.5-.5*N.x),2.)+.04);}
// What is up on the roofs, for the view from above: pools, landing pads, dance floors, gardens and skylights. p counts from the middle, h is half as wide.
vec3 roof(vec2 p,vec2 h,float k,vec3 base){
 float m=min(h.x,h.y),px=fwidth(p.x)+fwidth(p.y),kind=floor(k*5.);vec2 t=abs(fract(p*.7)-.5);vec3 c=base*(.75+.3*hash2(floor(p*.7)))*(1.-.35*smoothstep(.44,.5,max(t.x,t.y)));
 if(kind<1.){float d=length(max(abs(p)-vec2(m*.40,m*.60),0.))-.6,w=.5+.5*sin(p.x*2.6+uTime*1.3+2.*sin(p.y*1.5-uTime));c=mix(c,base*2.4,smoothstep(1.,.8,d));c=mix(c,mix(uP[6],uP[3],.45)*(.30+.14*w),smoothstep(.1+px,-.1,d));
  for(int i=0;i<3;i++){float f=float(i);vec2 o=vec2(sin(uTime*.5+f*2.3+k*50.)*m*.30,cos(uTime*.37+f*1.7+k*50.)*m*.50);c=mix(c,vec3(.50,.30,.20),smoothstep(.42,.28,length(p-o)));}}
 else if(kind<2.){float r=length(p),R=m*.70;c=mix(c,uP[7]*1.1,smoothstep(R+.6,R+.4,r));c=mix(c,mix(uP[4],uP[5],.4)*.55,max(smoothstep(.4+px,.2,abs(r-R)),max(step(abs(abs(p.x)-R*.30),.34)*step(abs(p.y),R*.5),step(abs(p.y),.34)*step(abs(p.x),R*.30))));}
 else if(kind<3.){vec2 g=p/1.6,i=floor(g),f=abs(fract(g)-.5);c=mix(c,mix(uP[3],mix(uP[2],uP[4],step(.5,hash2(i*1.3+k))),step(.4,hash2(i+3.)))*(.08+.34*hash2(i+floor(uBar*4.)*7.)*(.35+.65*uLife)),step(max(abs(p.x)/h.x,abs(p.y)/h.y),.74)*smoothstep(.49,.42,max(f.x,f.y)));}
 else if(kind<4.){c=mix(c,vec3(.045,.13,.065)*(.6+1.1*noise(p*2.3)),smoothstep(.40,.5,noise(p*.5+k*40.)));c=mix(c,vec3(.24,.19,.16),smoothstep(.6,.4,abs(p.x-sin(p.y*.5+k*9.)*m*.3)));c+=uP[5]*.55*exp(-dot(fract(p*.22)-.5,fract(p*.22)-.5)*60.);}
 else{vec2 g=p/vec2(2.6,3.4),f=abs(fract(g)-.5);c=mix(c,uP[5]*(.22+.30*hash2(floor(g)+k*9.)),smoothstep(.36,.32,max(f.x,f.y))*step(.45,hash2(floor(g)+k*17.)));}
 return mix(c,base*1.9,smoothstep(.5,.3,min(h.x-abs(p.x),h.y-abs(p.y))));}
// A football pitch. The street runs right through the middle of it: x counts from there.
vec3 pitch(vec2 p){float px=fwidth(p.x)+fwidth(p.y),x=abs(p.x),y=abs(p.y),l=min(abs(length(p)-13.),min(max(abs(y-15.),x-32.),max(abs(x-32.),y-15.)));l=min(l,min(max(abs(x-23.),y-9.),max(abs(y-9.),23.-x)));l=min(l,min(max(abs(x-28.5),y-5.),max(abs(y-5.),28.5-x)));
 return mix(mix(vec3(.030,.120,.050),vec3(.045,.165,.070),step(.5,fract(x/7.)))*(.9+.2*noise(p*3.)),vec3(.42,.50,.44),smoothstep(.30+px,.12,l)*.8)*1.3;}
`;

// Five kinds of building. The ones along the street have shops on the ground floor.
const WINDOWS = /* glsl */`
 vec2 wide=vec2(length(vec2(dFdx(vQ.x),dFdy(vQ.x))),length(vec2(dFdx(vQ.z),dFdy(vQ.z))))/max(vec2(length(vec2(dFdx(vU.x),dFdy(vU.x))),length(vec2(dFdx(vU.z),dFdy(vU.z)))),vec2(1e-6));
 bool side=abs(vU.x)>.4995; float along=side?vQ.z:vQ.x,high=abs(vQ.y),street=step(5.,vR.x),pick=fract(vR.x),kind=floor(pick*5.);
 vec2 cell=kind<1.?vec2(1.5,2.1):kind<2.?vec2(5.2,2.3):kind<3.?vec2(.95,3.4):kind<4.?vec2(2.3,2.7):vec2(1.25,1.7),
      pane=kind<1.?vec2(.27,.29):kind<2.?vec2(.46,.20):kind<3.?vec2(.30,.44):kind<4.?vec2(.19,.27):vec2(.43,.41);
 vec2 w=vec2(along,high),g=w/cell,id=floor(g),in2=fract(g),f=abs(in2-.5); float px=fwidth(g.x)+fwidth(g.y);
 float win=(1.-smoothstep(pane.x,pane.x+.01+px,f.x))*(1.-smoothstep(pane.y,pane.y+.01+px,f.y));win=mix(win,pane.x*pane.y*3.4,smoothstep(.4,1.,px));
 float h1=hash2(id+floor(pick*90.)+(side?7.:0.)),h2=hash2(id*1.7+floor(pick*51.)+3.);
 float on=step(.68-.22*uLife,h1);
 float band=vR.y>.86?uMusic.z:vR.y>.72?uMusic.y:uMusic.x,eq=vR.y>.58?step(vU.y,.1+.85*band*(.6+.4*hash(id.x+pick*40.))):0.;
 vec3 wc=pick<.52?uP[5]:pick<.80?uP[6]:mix(uP[3],uP[2],step(.9,pick));wc=mix(wc,uP[5],step(.84,h2));
 // Behind the glass: light from the ceiling, curtains, and now and then somebody at the window.
 float room=.62+.55*in2.y,curtain=mix(1.,.45,step(.62,h2)*step(.5-pane.x*(.35+.5*h1),f.x+.5-pane.x)),person=step(.93,h2)*step(length((in2-vec2(.5,.36))*cell/vec2(.34,.5)),1.);
 room*=mix(1.,.5,step(.5,fract(in2.y*9.))*step(.3,h2)*step(h2,.42))*(1.-.75*person)*curtain;room=mix(room,.8,smoothstep(.1,.35,px));
 float lamp=max(on*.34,eq*.75*smoothstep(.25,.7,uLife))*(.6+.4*uLife+.16*uPulse.x*vR.w)*passing(vS);
 // Walls: bricks, panels or bare concrete, with a ledge at every floor.
 float brick=kind>2.5&&kind<3.5?mix(1.,.72,step(.86,fract(high*3.))+step(.92,fract(along*1.5+.5*floor(high*3.)))*.8):mix(1.,.8,step(.97,fract(along/cell.x)));
 float ledge=smoothstep(.05+px,.0,abs(in2.y-.02)),wall=mix(1.,brick,smoothstep(.5,.1,px))*(.82+.36*noise(w*.55+pick*30.));
 col=lit(uP[7]*(night()?2.4:1.2),N)*wall*(.55+.6*vU.y)+uP[7]*.16;col*=1.+.5*ledge*(1.-smoothstep(.2,.6,px));
 col+=wc*win*lamp*room*1.5+uP[7]*win*(1.-on)*.1;
 float e=(.5-abs(side?vU.z:vU.x))*(side?abs(vQ.z/max(abs(vU.z),.001)):abs(vQ.x/max(abs(vU.x),.001)));
 if(vR.z>.55)col+=mix(uP[3],uP[4],step(.8,vR.z))*smoothstep(.24,.04,e)*(.2+.95*uLife+.25*uPulse.x*uLife)*passing(vS);
 if(street>.5&&side&&high<4.5){
  float u=along/4.6,bay=floor(u),x=(fract(u)-.5)*4.6,k=hash(bay*3.7+vR.y*50.),near=passing(vS),soft=smoothstep(.5,.12,px); vec3 tint=k<.35?uP[5]:k<.6?uP[6]:k<.8?uP[3]:uP[4];
  float glass=step(abs(x),1.9)*step(.6,high)*step(high,3.1)*step(.045,abs(x+.55)),door=step(abs(x-1.25),.52)*step(high,2.5); vec2 q=vec2(x*2.3,high*2.4); float shelf=step(.5,hash2(floor(q)+bay*7.))*step(.16,fract(q.x))*step(.26,fract(q.y))*step(x,.6);
  vec3 inside=mix(tint,uP[5],.35)*(.30+.22*high)*(1.-.62*shelf*soft);col=lit(uP[7]*2.,N)*.5;col=mix(col,inside*(.6+.5*uLife)*mix(.5,1.,near),max(glass,door));
  float bar=floor((x+2.)*3.4),sign=step(3.45,high)*step(high,4.2)*step(abs(x),2.05),text=step(.28,fract((x+2.)*3.4))*step(hash(bar+bay*13.),.86)*step(3.6,high)*step(high,4.05-.2*step(.6,hash(bar*3.+bay)));
  col=mix(col,tint*(.10+1.5*text*soft+.35*text*(1.-soft))*(.5+.8*uLife)*near,sign);
 }
 vec3 hl=hitLight(0.,vS,1.)*mix(1.,.3,smoothstep(3.,16.,uRide.y));col+=hl*(win*.30+.03);
 if(vU.y>.9995)col=vR.y>5.?pitch(vec2(PITCH+(vR.y-8.5)*2.*vQ.x,vQ.z)/SCALE):roof(vU.xz*wide,wide*.5,fract(pick*7.3+vR.y*3.1),lit(uP[7]*1.7,N)*.8);
`;

// The road lies straight under a looping. If it turned there, the way out of the looping would swing right in front of the player.
const straight = (ride, f) => { const long = 30, S = x => x <= 0 ? 0 : x >= 1 ? x - .5 : x ** 3 - x ** 4 / 2, all = ride.list.filter(m => m.ride === 'loop' || m.ride === 'spring'); return d => f(all.reduce((x, m) => x - long * (S((d - m.from) / long + 1) - S((d - m.to) / long)), d)); };
// Somebody with both arms in the air, and a little light in one hand.
const kid = () => kit([...[-1, 1].map(s => [stalk([s * .13, 0, 0], [s * .11, .62, 0], .11, .12, 5), 2]), [turned([[.2, .55], [.28, .85], [.26, 1.15], [.1, 1.3]], 8), 0], [ball(.2, 0, 1.5, 0, 8), 1], ...[-1, 1].flatMap(s => [[stalk([s * .24, 1.15, 0], [s * .52, 1.5, .05], .09, .07, 4), 0], [stalk([s * .52, 1.5, .05], [s * .48, 1.95, .05], .07, .055, 4), 1]]), [stalk([.48, 1.95, .05], [.5, 2.5, .05], .06, .06, 4), 3]]);
// A pigeon, with its beak towards -z.
const pigeon = () => kit([[ball(1, 0, 0, 0, 8).scale(.27, .25, .58), 0], [ball(.19, 0, .22, -.5, 7), 0], [taper(.1, .22, .1, .02, .02).rotateX(-Math.PI / 2).translate(0, .2, -.74), 2], [sheet((u, v) => [(u - .5) * (.3 + .3 * v), .02, .45 + v * .55], 1, 1), 1], ...[-1, 1].map(s => [sheet((u, v) => { const wide = .66 * Math.sqrt(1 - (v * .93) ** 2) + .03; return [s * (.14 + v * .98), .08 - .10 * v * v, -.34 + v * .10 + u * wide]; }, 3, 6), 3])]);
// A helicopter with its nose towards -x. In the open door sits somebody with a camera.
const copter = () => kit([[ball(1, 0, 0, 0, 16).scale(2.5, 1.65, 1.55).translate(-.5, 0, 0), 0], [ball(1, 0, 0, 0, 14).scale(1.75, 1.3, 1.42).translate(-1.55, .12, 0), 1], [stalk([1.2, .45, 0], [7.6, 1, 0], .75, .26, 8), 0], [taper(1.5, 2.1, .16, .7, .1, 7.7, 1.9, 0, 0), 2], [box(1.5, .1, 2.4, 6.6, 1, 0), 2], ...[-1, 1].flatMap(s => [[stalk([-2.3, -2.25, s * 1.35], [1.9, -2.25, s * 1.35], .1, .1, 5), 3], [stalk([-1.3, -1.2, s * .9], [-1.4, -2.25, s * 1.35], .08, .08, 4), 3], [stalk([.9, -1.1, s * .9], [1, -2.25, s * 1.35], .08, .08, 4), 3]]), [stalk([-.2, 1.5, 0], [-.2, 2.3, 0], .2, .16, 6), 3], [box(13.5, .09, .5, 0, 2.35, 0), 6], [box(.5, .09, 13.5, 0, 2.35, 0), 6], [spin(tube(.42, .5, .4, 0, 0, 0, 10), 'z', .2).translate(-1.7, -1.6, 0), 7],
  [turned([[.3, -.2], [.34, .3], [.26, .6], [.1, .7]], 8).translate(.3, -.5, 1.55), 4], [ball(.24, .3, .45, 1.6, 8), 5], ...[-.16, .16].map(x => [stalk([.3 + x, -.65, 1.6], [.3 + x, -1.35, 1.95], .12, .1, 5), 3]), [box(.34, .34, .7, .05, .4, 2.05), 3]]);

export function city(song) {
  // The board jumps over a tram that crosses the street, flies above the traffic, and rolls at the top.
  const fly = moves(song, 'city', [{ bar: 1, beats: 5, up: 8, visit: 0 }, { bar: 7, beats: 5, up: 8, visit: 1 }, { bar: 5, beats: 14, up: 14, spin: 1, visit: 1 }, { bar: 0, from: 14, visit: 2 }, { bar: 3, beats: 10, up: 14, spin: -1, visit: 2 }, { bar: 2, loop: 1, visit: 1 }], 'tall');
  const r = rand(4711), w = world({
    palettes: PALETTES, fog: [70, 285], ride: fly, board: 'mix(uP[3],uP[4],step(0.,x))',
    haze: `float y=abs(d.y);vec3 c=mix(uP[2],uP[1],smoothstep(.0,.26,y));c=mix(c,uP[0],smoothstep(.16,.75,y));return c+uP[2]*exp(-y*11.)*.3;`,
    turn: straight(fly, d => .42 * Math.sin(d * .0061) + .2 * Math.sin(d * .0143 + 1)),
    climb: straight(fly, d => .085 * Math.sin(d * .0112 + 2) + .04 * Math.sin(d * .031)),
    bank: straight(fly, d => -.1 * Math.cos(d * .0061) - .06 * Math.cos(d * .0143 + 1)),
  });
  // Where the rides go, and what waits for the player there. Everything up there grows with the speed of the board, `K` says how much. What isn't there lies far behind.
  const K = SPEED / 28, r2 = rand(815), more = () => [r2(), r2(), r2(), r2()], num = x => x.toFixed(4), first = (kind, part) => spots(fly, [kind], part)[0] || { at: [0, 0, -9999, 0], t: -999 };
  // Two roofs with half a football pitch on each, the street between them. The ball flies from one to the other just below the board at the top of the looping.
  const under = first('loop', .58), field = { x: (10.3 + 12) * K - 10.3 * (K - 1), wide: 24 * K, deep: 34 * K, high: 21 * K, d: under.at[2] - 23 * K, t: first('loop', .548).t }, kick = { from: 21 * K, up: field.high + 2.3 * K, top: under.at[1] - 15 * K }; kick.v = Math.sqrt(19.6 * Math.max(4, kick.top - kick.up)); kick.time = kick.v / 9.8;
  const lands = fly.list.filter(m => m.track || m.dive).map(m => m.to);
  w.move += `
  // The houses make room for the two football roofs.
  bool built(float x,float d){return abs(abs(x)-${num(field.x)})<${num(field.wide / 2 + 5)}&&abs(d-(${num(field.d)}))<${num(field.deep / 2 + 7)};}
  // Turn a flat picture towards the eye, also where the player looks up or hangs upside down.
  vec3 facing(vec2 p,float s){vec3 c,r,u;roadFrame(s,c,r,u);vec3 d=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*p.x+vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])*p.y;return vec3(dot(d,r),dot(d,u),dot(d,cross(r,u)));}
  // The road drifts along under a looping (see tracks.js). Something that should stay at its place in the looping has to drift the same way: how far it is ahead of where the player meets it, at the part 'at' of the ride.
  float even(float x){x=clamp(x,0.,1.);float y=min(x,1.-x),u=min(1.,y/.3),v=(.3*(u*u*u-.5*u*u*u*u)+max(0.,y-.3))/.7;return x>.5?1.-v:v;}
  float drift(float from,float long_,float end,float at){return (long_-end)*(even((uCam-from)/long_)-even(at));}
  // Something heavy that is thrown up and bounces twice, and how high a car hops at distance d, when the board has come down somewhere on the street.
  float bounce(float t,float v){if(t<=0.)return 0.;float a=v/4.9;for(int i=0;i<3;i++){if(t<a)return v*t-4.9*t*t;t-=a;v*=.42;a=v/4.9;}return 0.;}
  float shaken(float d,float D,float at){return uCam/uSpeed-at-abs(d-D)/120.;}
  float hop(float d){float y=0.;${lands.map(d => `y+=bounce(shaken(d,${num(d)},${num(d / SPEED)}),5.8*exp(-abs(d-${num(d)})*.008));`).join('')}return y;}
  float alarm(float d){float on=0.;${lands.map(d => `{float t=shaken(d,${num(d)},${num(d / SPEED)});if(t>.1&&t<5.&&abs(d-${num(d)})<80.)on=1.;}`).join('')}return on;}
  // The rope over the street, at x from the middle: it hangs low under the pigeons, and swings when they have left.
  float rope(float x,float T){float t=max(T+.95,0.);return .0092*x*x-(1.-x*x/240.)*.7*exp(-1.1*t)*cos(7.*t);}
  // The football, t seconds after the highest point of its flight. It flies, bounces, and rolls into the net.
  vec3 football(float t){float g=t+${num(kick.time)},f=2.*${num(kick.time)};vec3 p=vec3(${num(kick.from)},${num(kick.up)},0.);if(g<=0.)return p;if(g<f)return p+thrown(vec3(${num(-kick.from / kick.time)},${num(kick.v)},0.),g);return vec3(-p.x-${num(9 * K)}*(1.-exp(-(g-f)*1.6)),p.y+bounce(g-f,${num(kick.v * .4)}),0.);}
  `;
  w.glsl += LIGHT + `
  const float PITCH=${num(field.x)},SCALE=${num(field.x / 22.3)};
  `;

  // -------------------------------------------------------------- buildings
  const cube = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), towers = [], awnings = [], roofs = [[], [], []], boards = [];
  [[WALL, 0, 18, 9, 30, 9], [21, 6, 17, 22, 56, 12], [38, 16, 15, 36, 96, 15]].forEach(([x, spread, count, low, high, fat], row) => {
    const gap = 300 / count; for (const side of [-1, 1]) for (let i = 0; i < count; i++) {
      const d = i * gap, wide = fat * (.8 + r() * .35), tall = low + (high - low) * r() ** 1.5, deep = gap * (row ? .8 + r() * .15 : .96), R = [r() + (row ? 0 : 10), r(), r(), r()], at = side * (x + wide / 2 + r() * spread); towers.push({ at: [at, 0, d, 0], size: [wide, tall, deep, 0], r: R });
      if (row < 2) for (let k = 0; k < 2; k++) { const kind = Math.floor(r() * 3); roofs[kind].push({ at: [at + (r() - .5) * wide * .6, 0, d + (r() - .5) * deep * .6, r() * 6], size: [1, 1, 1, tall], r: [R[0], r(), at, R[3]] }); }
      if (!row && tall < 17 && boards.length < 14) boards.push({ at: [side * (WALL + 2.2), 0, d, side * .42], size: [1, 1, 1, tall], r: [R[0], r(), at, R[3]] });
      if (!row) for (let b = Math.ceil(-deep / 9.2); (b + .5) * 4.6 < deep / 2 - 1.6; b++) if ((b + .5) * 4.6 > -deep / 2 + 1.6 && r() < .62) awnings.push({ at: [side * WALL, 3.28, d - (b + .5) * 4.6, 0], size: [-side, 1, 1, 0], r: [r(), r(), 0, 0] });
    }
  });
  const grow = `float up=1.+.3*uLife*uLife*uPulse.x*R.w;`, sway = `sin(uTime*1.9+R.x*19.)`;
  prop(w, { shape: cube, items: towers, vertex: `if(built(A.x,s+uCam))s=-99.;${grow}B.y*=up;q=position*B.xyz;q.x+=${sway}*q.y*.05*uLife*uLife;`, paint: WINDOWS });
  // The same towers upside down, seen through wet asphalt. Their heights run below the street, so the paint counts them from it.
  prop(w, { shape: cube, items: towers, vertex: `if(built(A.x,s+uCam))s=-99.;${grow}B.y*=up;q=position*B.xyz;q.x+=${sway}*q.y*.05*uLife*uLife;q.y=-q.y;q.x+=sin(q.y*1.3+uTime*2.5)*.16;`, paint: WINDOWS + 'col*=.62;', double: true });
  // On the roofs: water tanks, antennas with a red light, and machines. They ride along when a tower dances.
  const ride = `if(built(A.x,s+uCam))s=-99.;${grow}A.y=B.w*up;q.x+=${sway}*(A.y+q.y)*.05*uLife*uLife;`, leg = (x, z) => [box(.14, 1.5, .14, x, .75, z), 0];
  const tank = kit([leg(-.7, -.7), leg(.7, -.7), leg(-.7, .7), leg(.7, .7), [tube(1.15, 1.15, 2, 0, 2.5, 0, 14), 1], [tube(1.3, .05, .9, 0, 3.95, 0, 14), 0], [hoop(1.17, .05, 0, 0, 0, 14, 5).rotateX(Math.PI / 2).translate(0, 2.1, 0), 0], [hoop(1.17, .05, 0, 0, 0, 14, 5).rotateX(Math.PI / 2).translate(0, 2.9, 0), 0]]);
  const mast = kit([[tube(.11, .04, 8, 0, 4, 0, 6), 0], [box(1.5, .07, .07, 0, 5.4, 0), 0], [box(1, .07, .07, 0, 6.3, 0), 0], [spin(tube(.62, .1, .3, 0, 0, 0, 14), 'x', 1.2).translate(.35, 3, .3), 0], [ball(.2, 0, 8.05, 0, 8), 2]]);
  const plant = kit([[box(2.6, 1.1, 1.8, 0, .55, 0), 0], [tube(.5, .5, .25, -.6, 1.2, 0, 12), 1], [tube(.5, .5, .25, .6, 1.2, 0, 12), 1], [box(.5, 1.9, .5, 1.8, .95, .9), 0], [box(1.2, .5, .5, 1.5, 1.7, .9), 0]]);
  const METAL = `col=lit((is(vPart,1.)?mix(uP[7],uP[2],.45):uP[7])*2.6,N)*(.8+.3*noise(vQ.xy*4.));if(is(vPart,2.))col=vec3(2.2,.12,.08)*(.25+.75*step(.5,fract(uTime*.5+vR.y)))*passing(vS);col+=hitLight(0.,vS,1.)*.12;`;
  [tank, mast, plant].forEach((shape, i) => prop(w, { shape, items: roofs[i], vertex: ride, paint: METAL }));

  // -------------------------------------------------------------- street level
  strip(w, { left: -130, right: 130, across: 8, clear: true, order: 1, paint: `
    float pud=noise(vec2(x,d)*.16)*.6+noise(vec2(x,d)*.7)*.4,e=abs(x),ln=fwidth(x);
    col=uP[7]*.35;a=mix(.86,.5,smoothstep(.38,.62,pud));
    vec2 rp=vec2(x,d)*.9,ri=floor(rp);float age=fract(uTime*1.3+hash2(ri)),ring=smoothstep(.06,.0,abs(length(fract(rp)-.5)-age*.45))*(1.-age)*step(.7,hash2(ri+9.));col+=uP[6]*ring*.35*(night()?1.:0.)*smoothstep(60.,20.,s);
    col+=vec3(.5,.55,.7)*smoothstep(.06+ln,.03,abs(e-6.85))*step(.5,fract(d/6.))*.25;
    float z=mod(d+4.,75.);col+=vec3(.6,.62,.75)*step(z,5.)*step(.45,fract(x*.8))*step(4.9,e)*step(e,8.)*.4;
    vec2 pool=vec2(e-6.7,mod(d+1.+12.5,25.)-12.5);col+=uP[5]*exp(-dot(pool,pool)*.10)*.32*mix(.4,1.,passing(s));a=min(1.,a+exp(-dot(pool,pool)*.10)*.12);
    col+=hitLight(0.,s,1.)*exp(-e*.11)*.5;` });
  for (const side of [-1, 1]) strip(w, { left: side < 0 ? -WALL - .2 : 8, right: side < 0 ? -8 : WALL + .2, y: .16, order: 2, paint: `
    vec2 t=vec2(x,d)*.9;float gap=max(step(.94,fract(t.x)),step(.94,fract(t.y)));col=lit(uP[7]*2.2,vec3(0.,1.,0.))*(.75+.35*hash2(floor(t)))*(1.-.35*gap);
    vec2 pool=vec2(abs(x)-7.,mod(d+1.+12.5,25.)-12.5);col+=uP[5]*exp(-dot(pool,pool)*.10)*.42*mix(.4,1.,passing(s));col+=hitLight(0.,s,1.)*.2;col+=uP[5]*.35*step(abs(x),8.12);` });
  strip(w, { left: -4.7, right: 4.7, y: .03, clear: true, order: 2, paint: `
    float e=abs(x),ln=fwidth(x);col=uP[7]*.22;a=.84;
    col+=vec3(.55,.6,.8)*laneLines(x,ln)*step(.35,fract(d/5.))*.5;
    float lit2=step(s,uMeter*150.);col+=mix(uP[3],uP[4],lit2)*smoothstep(.16+ln,.05,abs(e-4.5))*(.8+2.2*lit2);
    col+=hitLight(x,s,0.);` });
  // Striped awnings over the shops.
  prop(w, { shape: sheet((u, v) => [v * 1.5, -v * .62 - (v > .9 ? .22 : 0), (u - .5) * 3.9], 8, 5), items: awnings, double: true, vertex: `if(built(A.x*1.6,s+uCam))s=-99.;q.y+=.35*gust(A.x,4.,s)*sin(uTime*21.+position.z*4.)*abs(position.x)/1.5;`, paint: `float st=step(.5,fract(vQ.z*1.03+.25));vec3 c=vR.x<.4?uP[3]:vR.x<.7?uP[2]:uP[4];col=lit(mix(c,vec3(.95,.92,.9),st),vec3(0.,1.,0.))*(.55+.3*uLife)+mix(c,vec3(1.),st)*.05;` });
  const lamp = kit([[tube(.11, .07, 6.6, 0, 3.3, 0, 8), 0], [tube(.2, .14, .5, 0, .25, 0, 8), 0], [box(1.8, .08, .1, -.85, 6.55, 0), 0], [box(1, .12, .38, -1.55, 6.48, 0), 0], [box(.86, .05, .3, -1.55, 6.4, 0), 1]]), lamps = [];
  for (let i = 0; i < 12; i++) for (const side of [-1, 1]) lamps.push({ at: [side * 8.25, .1, i * 25, 0], size: [side, 1, 1, 0], r: [0, 0, 0, 0] });
  prop(w, { shape: lamp, items: lamps, double: true, paint: `col=is(vPart,1.)?uP[5]*2.6*mix(.35,1.,passing(vS)):lit(uP[7]*2.4,N);` });
  prop(w, { shape: tube(2.1, .2, 6.3, -1.55, 3.2, 0, 18), items: lamps, glow: true, double: true, order: 5, paint: `float fade=pow(sat(1.-abs(dot(N,V))),.0)*abs(dot(N,V));col=uP[5]*.085*fade*fade*(.25+.75*sat(vQ.y/6.3))*(night()?1.:0.)*passing(vS);` });
  // People with umbrellas, out for a walk.
  const PERSON = `vec3 coat=mix(uP[7]*2.5,mix(uP[1],uP[2],vR.y),.55),um=vR.w<.3?uP[3]:vR.w<.55?uP[4]:vR.w<.8?uP[2]:uP[6];col=is(vPart,3.)?lit(um,N)*1.3+um*.10*(.5+uLife):is(vPart,1.)?lit(vec3(.8,.55,.42),N):lit(is(vPart,2.)?uP[7]*1.6:coat,N);col+=hitLight(0.,vS,1.)*.25;`;
  const walker = kit([[box(.13, .42, .16, -.1, .21, 0), 2], [box(.13, .42, .16, .1, .21, 0), 2], [tube(.3, .17, 1, 0, .86, 0, 9), 0], [ball(.15, 0, 1.5, 0, 8), 1], [tube(.02, .02, .8, .16, 1.75, 0, 5), 4], [tube(.78, .04, .34, .16, 2.12, 0, 9), 3]]), walkers = [];
  for (let i = 0; i < 110; i++) { const side = i % 2 ? 1 : -1; walkers.push({ at: [side * (8.45 + r() * .85), .17, r() * 300, 0], size: [1, .9 + r() * .2, 1, 0], r: [(r() < .5 ? -1 : 1) * (1 + r()), r(), r(), r()] }); }
  // Where the board comes by close to them, its wind turns their umbrellas inside out and takes them along. They come down slowly, like parachutes. Along the corkscrew everybody has come to watch.
  const GONE = `if(part>2.5){vec2 b=boardAt(s);float near=smoothstep(18.,9.,length(vec2(A.x,A.y+3.)-b)),g=max((34.-s)/uSpeed-R.y*.3,0.);if(R.w<near*(.16+.84*smoothstep(.4,3.5,b.y+abs(b.x)))){float dr=(1.-exp(-1.5*g))/1.5,lag=smoothstep(0.,.4,g),in_=smoothstep(.02,.16,g)*smoothstep(1.3,.7,g);vec3 o=vec3(.16,2.25,0.)*B.xyz;q-=o;if(is(part,3.))q.y*=1.-2.*in_;float sw=lag*.55*sin(g*2.3+R.y*9.);q.xy=rot(sw)*q.xy;q.yz=rot(lag*.3*cos(g*1.9+R.y*20.))*q.yz;q+=o;A.x+=sign(A.x)*(1.5+4.*R.z)*dr+sw*1.2;A.y+=(13.+9.*R.y)*dr-1.35*g;s+=.5*uSpeed*dr;vec2 w1=A.xy-vec2(0.,7.5);A.xy=mix(A.xy,vec2(0.,7.5)+w1*max(1.,12./max(length(w1),.1)),lag);}}`;      // never closer than 12 to the middle of the corkscrew, where the player looks along
  const crowd = fly.list.filter(m => m.ride === 'corkscrew').flatMap(m => Array.from({ length: Math.floor((m.to - m.from + 10) / 1.15) }, (_, i) => ({ at: [(i % 2 ? 1 : -1) * (8.5 + r2() * .9), .17, m.from + i * 1.15, 0], size: [1.3, 1.3, 1.3, 0], r: [0, r2(), r2(), r2()] })));
  const WALK = `float st=uTime*5.+R.y*20.;A.y+=abs(sin(st))*.06;q.x+=sin(st)*.03*q.y;if(is(part,2.)&&q.y<.5)q.z+=sin(st+(q.x>0.?3.14:0.))*.16;A.y+=.5*uLife*uLife*uPulse.x*R.z;`;
  prop(w, { shape: walker, items: walkers, double: true, vertex: `s=mod(A.z-uCam+uTime*R.x,uLoop)-26.;` + WALK + GONE, paint: PERSON }); prop(w, { shape: walker, loop: 0, items: crowd, double: true, vertex: `yaw=atan(boardAt(s).x-A.x,s);A.y+=abs(sin(uBar*TAU*2.+R.y*20.))*.35*(.3+.7*uLife);if(part>2.5){q.x-=.2;q.xz*=1.75;q.x+=.2;q.y=2.1+(q.y-2.1)*1.5;}` + GONE, paint: PERSON });
  // Cars, with their own trails of light.
  const wheel = (x, z) => [spin(tube(.34, .34, .24, 0, 0, 0, 12), 'z', Math.PI / 2).translate(x, .34, z), 4];
  const car = kit([[taper(1.8, .6, 4.4, 1.68, 4.1, 0, .64, 0), 0], [taper(1.58, .55, 2.5, 1.22, 1.5, 0, 1.2, .1, .1), 1], [box(.46, .15, .08, -.58, .74, -2.14), 2], [box(.46, .15, .08, .58, .74, -2.14), 2], [box(1.5, .1, .08, 0, .8, 2.14), 3], wheel(-.84, -1.35), wheel(.84, -1.35), wheel(-.84, 1.35), wheel(.84, 1.35)]), cars = [];
  for (let i = 0; i < 24; i++) { const back = i % 2; cars.push({ at: [(back ? 1 : -1) * (6.05 + (i % 4 > 1 ? 1.5 : 0)), .02, i * 12.5, back ? 0 : Math.PI], size: [1, 1, 1, 0], r: [back ? 17 : -15, back, r(), r()] }); }
  const drive = `s=mod(A.z-uCam+uTime*R.x,uLoop)-26.;{float h=hop(s+uCam);A.y+=h;q.xy=rot(.12*min(h,1.)*sin(uTime*9.+R.z*20.))*q.xy;}`;      // where the board comes down, they all jump
  prop(w, { shape: car, items: cars, vertex: drive + `R.w=alarm(s+uCam);`, paint: `
    vec3 paintc=vR.z<.3?vec3(.9,.9,.95):vR.z<.5?uP[3]:vR.z<.7?uP[2]:vR.z<.85?uP[4]:vec3(.06,.07,.12);float gloss=pow(1.-sat(dot(N,V)),3.);
    col=is(vPart,1.)?uP[7]*.6+(uP[1]+uP[6])*.5*gloss:is(vPart,4.)?vec3(.015)+uP[6]*.06*step(abs(vU.y-.34),.14):lit(paintc,N)*.9+mix(uP[3],uP[4],step(0.,N.x))*gloss*(.25+.5*uLife);
    float n2=mix(.45,1.,passing(vS));if(is(vPart,2.))col=vec3(1.,.93,.78)*3.2*n2;if(is(vPart,3.))col=vec3(2.6,.10,.07)*n2;if((is(vPart,2.)||is(vPart,3.))&&vR.w>.5)col=mix(col*.25,vec3(2.2,.75,.05)*n2,smoothstep(-.3,.3,sin(uTime*8.+vR.z*40.)));col+=hitLight(0.,vS,1.)*.3*(.3+gloss);` });
  prop(w, { shape: new THREE.BoxGeometry(1, 1, 1), items: cars.map(c => ({ ...c, at: [c.at[0], .72, c.at[2], 0], size: [1.5, .1, 7 + r() * 6, 0] })), glow: true, order: 4, vertex: drive + `q.z+=B.z*.5+2.1;`,
    paint: `float t=sat(vU.z+.5),two=smoothstep(.1,.32,abs(vU.x));col=mix(vec3(1.,.85,.6),vec3(1.9,.08,.05),vR.y)*pow(1.-t,2.)*two*(.25+.75*uLife)*(.35+.65*passing(vS));` });
  // Steam from the street.
  const steam = []; for (let i = 0; i < 16; i++) steam.push({ at: [(i % 2 ? 1 : -1) * (5.3 + r() * 2.4), 0, i * 18.75 + r() * 8, 0], size: [3.4, 7 + r() * 4, 1, 0], r: [r(), r(), r(), r()] });
  prop(w, { shape: new THREE.PlaneGeometry(1, 1, 1, 6).translate(0, .5, 0), items: steam, clear: true, double: true, order: 6, vertex: `q.x*=.35+position.y;q.x+=sin(uTime*.9+position.y*3.+R.x*20.)*position.y*1.1;`, paint: `
    float n=noise(vec2(vU.x*2.5+vR.x*30.,vU.y*3.5-uTime*.8))*.6+noise(vec2(vU.x*6.,vU.y*8.-uTime*1.7+vR.y*9.))*.4;col=mix(uP[1],mix(uP[5],uP[3],vR.z),.35)*.9+hitLight(0.,vS,1.)*.5;a=smoothstep(.34,.8,n)*smoothstep(.5,.1,abs(vU.x))*smoothstep(0.,.08,vU.y)*smoothstep(1.,.3,vU.y)*.5*smoothstep(6.,26.,vS);` });

  // -------------------------------------------------------------- overhead
  // The elevated line along the left side, and a train that roars past every six bars.
  const beam = (x0, y0, x1, y1, z) => { const dx = x1 - x0, dy = y1 - y0, g = box(Math.hypot(dx, dy), .13, .13); g.rotateZ(Math.atan2(dy, dx)); return [g.translate((x0 + x1) / 2, (y0 + y1) / 2, z), 0]; };
  const sleepers = []; for (let z = -5.6; z < 6; z += 1.25) sleepers.push([box(2.5, .12, .34, 0, .2, z), 2]);
  const track = kit([[box(.2, 1, 12.5, -1.55, -.2, 0), 0], [box(.2, 1, 12.5, 1.55, -.2, 0), 0], ...sleepers, [box(.12, .18, 12.5, -.72, .36, 0), 1], [box(.12, .18, 12.5, .72, .36, 0), 1], [box(.5, 9, .5, -1.5, -5.1, 0), 0], [box(.5, 9, .5, 1.5, -5.1, 0), 0], [box(3.5, .45, .5, 0, -.9, 0), 0], beam(-1.4, -5.6, 1.4, -1.2, 0), beam(-1.4, -1.2, 1.4, -5.6, 0), [box(3.7, .1, .1, 0, 1.25, 6), 0], [box(.07, 1.1, .07, -1.75, .7, 6), 0], [box(.07, 1.1, .07, 1.75, .7, 6), 0], [box(.07, .07, 12.5, -1.75, 1.25, 0), 0], [box(.07, .07, 12.5, 1.75, 1.25, 0), 0]]), tracks = [];
  for (let i = 0; i < 24; i++) tracks.push({ at: [-7.1, 9.4, i * 12.5, 0], size: [1, 1, 1, 0], r: [r(), 0, 0, 0] });
  prop(w, { shape: track, items: tracks, paint: `col=lit(is(vPart,1.)?vec3(.5,.55,.7):is(vPart,2.)?uP[7]*1.5+vec3(.03,.015,.0):mix(uP[7]*2.4,uP[2]*.5,.25),N)*(.75+.35*noise(vQ.zy*2.));float rv=step(.8,fract(vQ.z*2.))*step(abs(abs(vQ.x)-1.66),.05);col+=uP[7]*rv*.5;col+=hitLight(0.,vS,1.)*.2+vec3(1.,.8,.5)*.10*sat(-N.y)*(.4+uLife);` });
  const coach = kit([[box(2.5, 2.5, 13.4, 0, 2, 0), 1], [taper(2.5, .35, 13.4, 2, 13, 0, 3.42, 0), 0], [box(1.2, .25, 3, 0, 3.7, 3), 0], [box(1.2, .25, 3, 0, 3.7, -3), 0], [box(2, .5, 11, 0, .62, 0), 0]]), coaches = Array.from({ length: 7 }, (_, i) => ({ at: [-7.1, 9.4, 0, 0], size: [1, 1, 1, 0], r: [i, r(), 0, 0] }));
  prop(w, { shape: coach, items: coaches, loop: 0, vertex: `float go=fract((uBar+1.)/6.)*2.6;s=go>1.?-99.:mix(-140.,440.,go)-R.x*14.2;A.y+=sin(s*.5+uTime*30.)*.03;`, paint: `
    bool wall=abs(N.y)<.5&&is(vPart,1.);float z=vQ.z+6.7,c=fract(z/1.9),win=step(1.9,vQ.y)*step(vQ.y,2.85)*step(.12,c)*step(c,.88),head=step(.999,abs(vQ.z)/6.7);
    col=lit(mix(vec3(.55,.58,.68),uP[3],step(abs(vQ.y-1.35),.16)),N)*1.1;vec3 glow=mix(uP[5],vec3(1.),.35);float who=step(.55,hash(floor(z/1.9)+vR.x*9.))*step(length(vec2(c-.5,(vQ.y-2.1)*.7)),.24);
    if(wall)col=mix(col,glow*(1.5-1.25*who)*mix(.3,1.,passing(vS)),win*(1.-head));if(head>.5&&is(vPart,1.))col+=vec3(1.,.95,.8)*smoothstep(.3,.1,length(vec2(abs(vQ.x)-.7,vQ.y-1.3)))*3.;` });
  // A bridge to drive under, with its own traffic. There's none where the board is in the air.
  const bridges = Array.from({ length: Math.ceil(song.seconds * SPEED / 300) }, (_, i) => 120 + i * 300).filter(d => fly(d)[1] < .5);
  const bridge = kit([[box(64, 1.5, 9, 0, 13, 0), 0], [box(64, .9, .3, 0, 14.1, 4.4), 0], [box(64, .9, .3, 0, 14.1, -4.4), 0], [box(2, 12.4, 2.6, -13.4, 6.2, 0), 0], [box(2, 12.4, 2.6, 12, 6.2, 0), 0], [box(64, .1, .3, 0, 12.22, 3.6), 1], [box(64, .1, .3, 0, 12.22, -3.6), 1], ...[-20, -7, 7, 20].map(x => [box(1.6, 3, .2, x, 15.6, 4.3), 2])]);
  prop(w, { shape: bridge, items: bridges.map(d => ({ at: [0, 0, d, 0], size: [1, 1, 1, 0], r: [0, 0, 0, 0] })), loop: 0, paint: `col=lit(uP[7]*2.6,N)*(.7+.4*noise(vQ.xy*.9))*(1.-.3*step(.95,fract(vQ.x*.25)));if(is(vPart,1.))col=uP[3]*(.5+1.1*uLife)*mix(.25,1.,passing(vS));
    if(is(vPart,2.)&&abs(N.z)>.5)col=uP[4]*(.15+1.2*step(abs(fract(vQ.y*1.2-uTime)-.5)+abs(vU.x-floor(vU.x+.5)),.3)*(.4+.6*uLife))*passing(vS);col+=hitLight(0.,vS,1.)*.3;` });
  const over = []; for (const d of bridges) for (let i = 0; i < 14; i++) over.push({ at: [0, 14.35, d + (i % 2 ? 2 : -2), 0], size: [2.2, .5, .5, 0], r: [i % 2 ? 1 : -1, r(), r(), 0] });
  prop(w, { shape: new THREE.BoxGeometry(1, 1, 1), items: over, loop: 0, glow: true, order: 5, vertex: `A.x=mod(R.y*64.+uTime*(9.+R.z*5.)*R.x,64.)-32.;`, paint: `col=mix(vec3(2.,.1,.06),vec3(1.,.9,.7),step(0.,vU.x*vR.x))*.9*passing(vS);` });
  // A tram crosses the street, right where the board jumps.
  const tram = kit([-22.5, -7.5, 7.5, 22.5].flatMap(x => [[box(14.2, 2.9, 3.1, x, 2.15, 0), 0], [box(13.6, .4, 2.5, x, 3.8, 0), 2], [box(13, .5, 2.3, x, .45, 0), 2], ...[-4.4, 4.4].map(k => [box(1.7, .8, 2.7, x + k, .4, 0), 2])]).concat([-1, 1].flatMap(k => [[box(.3, .55, 1.9, k * 29.7, 1.5, 0), 1], [box(1.2, .8, .2, k * 24, 4.3, 0), 2]])));
  const jumps = fly.list.filter(m => m.up > 5 && m.up < 9).map((m, i) => ({ at: [0, 0, m.mid, 0], size: [i % 2 ? -1 : 1, 1, 1, 0], r: [m.mid / SPEED, i % 2 ? -1 : 1, r(), 0] }));
  prop(w, { shape: tram, loop: 0, items: jumps, double: true, vertex: `n.x*=R.y;A.x+=R.y*(uCam/uSpeed-R.x)*13.;A.y+=.05*sin(uTime*23.);`, paint: `vec3 F=dot(N,V)<0.?-N:N;vec2 p=vec2(vU.x,vU.y);float win=step(2.1,p.y)*step(p.y,3.25)*step(.14,fract(p.x*.62))*step(abs(N.y),.5)*step(.5,abs(N.z)),who=step(.45,hash(floor(p.x*1.9)+vR.z*9.))*smoothstep(.34,.26,length(vec2(fract(p.x*1.9)-.5,(p.y-2.55)*1.1)));
    col=lit(mix(uP[3],uP[7],step(1.75,p.y))*(is(vPart,2.)?.25:.9),F);col+=uP[3]*smoothstep(.07,.03,abs(p.y-1.72))*(.3+.9*uLife);col=mix(col,uP[5]*(1.05+.4*uLife)*(1.-.8*who),win*mix(.4,1.,passing(vS)));if(is(vPart,1.))col=vec3(1.,.92,.75)*1.8;col+=hitLight(0.,vS,1.)*.3;` });
  // Neon frames on every second beat.
  const beats = song.beats.filter((_, i) => i % 2 === 0);
  prop(w, { shape: frameShape(1, 1, .16, .02, 1), loop: 0, items: along(fly, beats.map((t, i) => ({ at: [0, 5.2, t * SPEED, 0], size: [10.2, 12.2, .5, 0], r: [i % 4 === 0 ? 1 : 0, r(), r(), 0] }))), glow: true, order: 5,
    vertex: `float k=1.+.05*uPulse.x*uLife;q.xy*=k;`, paint: `if(vQ.y<-5.)discard;col=mix(uP[3],uP[4],vR.x)*(.3+1.1*uLife+.3*uPulse.x)*passing(vS);` });

  // -------------------------------------------------------------- signs and screens
  const plate = new THREE.PlaneGeometry(1, 1), signs = [];
  for (let i = 0; i < 30; i++) { const side = i % 2 ? 1 : -1; signs.push({ at: [side * (WALL - 1.3 - r() * .5), 6.4 + r() * 13 + (side < 0 ? 6 : 0), i * 10, 0], size: [2.2 + r() * 1.2, 2.8 + r() * 3.4, 1, 0], r: [r(), r(), r(), r()] }); }
  const DRAW = `vec2 p=vU.xy*2.;float k=floor(vR.x*6.),D;
    if(k<1.)D=abs(length(p)-.62);else if(k<2.)D=abs(max(abs(p.x)*.866+p.y*.5,-p.y)-.42);
    else if(k<3.){p.y=fract(p.y*1.3-uTime*.9)-.5;D=max(abs(p.y-abs(p.x)*.5+.12),abs(p.x)-.62);}
    else if(k<4.)D=min(abs(max(abs(p.x),abs(p.y))-.66),abs(max(abs(p.x),abs(p.y))-.3));
    else if(k<5.)D=max(abs(p.x-(abs(fract(p.y*.9+.5)-.5)-.25)*1.5),abs(p.y)-.8);
    else{float c=floor((p.x+1.)*3.5);D=max(abs(fract((p.x+1.)*3.5)-.5)-.22,p.y+.75-1.5*mix(uMusic.x,uMusic.z,hash(c)));D=max(D,-p.y-.8);D=max(D,0.)*.5;}
    vec3 tint=vR.y<.4?uP[3]:vR.y<.7?uP[4]:mix(uP[2],vec3(1.,.2,.5),.5);`;
  prop(w, { shape: plate, items: signs, glow: true, double: true, order: 6, paint: DRAW + `float buzz=.85+.15*sin(uTime*2.+vR.z*50.),edge=sat((1.-max(abs(p.x),abs(p.y)))*5.);
    col=tint*(smoothstep(.12,.05,D)*2.1+exp(-D*6.)*.4)*buzz*(.35+.9*uLife+.25*uPulse.x*vR.w)*edge*passing(vS);` });
  prop(w, { shape: box(.14, .14, .5, 0, 0, 0), items: signs.map(s => ({ ...s, at: [Math.sign(s.at[0]) * (WALL - .5), s.at[1], s.at[2], 0], size: [9, 1, 1, 0] })), paint: `col=lit(uP[7]*2.2,N);` });
  // Screens on the lower roofs that face the road.
  const screen = kit([[box(8.4, 5, .5, 0, 4.4, -.1), 0], [box(7.8, 4.4, .1, 0, 4.4, .2), 1], [box(.3, 2.2, .3, -2.8, 1.1, -.2), 0], [box(.3, 2.2, .3, 2.8, 1.1, -.2), 0], beam(-2.8, .2, 2.8, 1.9, -.2)]);
  prop(w, { shape: screen, items: boards, vertex: ride, paint: `
    col=lit(uP[7]*2.,N);if(is(vPart,1.)&&N.z>-2.&&abs(vU.z-.25)<.02){vec2 p=vec2(vU.x/3.9,(vU.y-4.4)/2.2);float k=floor(vR.y*5.),v=0.;vec3 A=mix(uP[3],uP[2],.2),Bc=uP[4];
     vec2 cell=fract(vU.xy*6.)-.5;
     if(k<1.){float c=floor((p.x+1.)*7.);v=step(p.y,-.9+1.7*mix(uMusic.x,uMusic.z,hash(c+3.)))*step(.15,fract((p.x+1.)*7.));}
     else if(k<2.){float y=p.y/(1.+.0*p.x),lid=.62*(1.-p.x*p.x)*(1.-.95*smoothstep(.94,.97,fract(uTime*.23)));v=smoothstep(.06,.0,abs(abs(p.y)-lid))+step(length(vec2(p.x*1.7-.25*sin(uTime*.7),p.y)),.34)*step(abs(p.y),lid)*.9-step(length(vec2(p.x*1.7-.25*sin(uTime*.7),p.y)),.14);}
     else if(k<3.){v=step(.5,fract(p.x*2.2-abs(p.y)*.7-uTime*.8));}
     else if(k<4.){v=smoothstep(.10,.0,abs(p.y-.55*sin(p.x*7.+uTime*3.)*uMusic.w*(1.-p.x*p.x)));}
     else{vec2 b=p*vec2(1.77,1.)-vec2(sin(uTime*1.1)*1.2,abs(sin(uTime*2.3))*1.1-.6);v=step(length(b),.26)+.5*step(abs(p.y+.85),.04);}
     col=(mix(A*.12,Bc,sat(v))*(1.1+.7*uLife)+A*.05)*(1.-.5*smoothstep(.3,.5,max(abs(cell.x),abs(cell.y))))*mix(.3,1.,passing(vS));}` });

  // -------------------------------------------------------------- on the rides
  // People on the roofs. They dance and wave, and turn to the board.
  const roofers = towers.filter(t => t.size[1] < 46).flatMap(t => r2() < .5 ? [] : Array.from({ length: 3 }, () => ({ at: [t.at[0] - Math.sign(t.at[0]) * (t.size[0] / 2 - 1 - r2() * 2.5), 0, t.at[2] + (r2() - .5) * t.size[2] * .8, 0], size: [1.35, 1.35, 1.35, t.size[1]], r: [t.r[0], r2(), r2(), t.r[3]] })));
  const SHIRT = `vec3 shirt=vR.z<.25?uP[3]*.6:vR.z<.5?uP[2]*.8:vR.z<.75?uP[5]*.6:uP[6]*.5;`, KID = `col=is(vPart,3.)?mix(uP[3],uP[4],step(.5,vR.z))*(.7+.6*uLife)*passing(vS):lit(is(vPart,0.)?shirt:is(vPart,1.)?mix(vec3(.75,.50,.36),vec3(.34,.20,.13),step(.5,fract(vR.y*7.))):uP[7]*1.8,N)*1.25;`;
  prop(w, { shape: kid(), items: roofers, vertex: ride + `yaw=atan(boardAt(s).x-A.x,s);A.y+=abs(sin(uBar*TAU*2.+R.y*20.))*(.15+.65*uLife);q.x+=sin(uTime*6.+R.y*30.)*.12*max(position.y-1.,0.);`, paint: SHIRT + KID });

  // Two roofs, two teams, and the street between them. When the player hangs upside down over it, the ball comes up, crosses just below the board, and it's a goal.
  const halves = field.d < -999 ? [] : [-1, 1].map(m => ({ at: [m * field.x, 0, field.d, 0], size: [field.wide, field.high, field.deep, 0], r: [10.3, 8.5 + m * .5, .9, 0] })), pitch = halves.map(h => ({ at: [h.at[0], field.high, field.d, 0], size: [Math.sign(h.at[0]) * K, K, K, 0], r: [field.t, 0, 0, 0] }));
  prop(w, { shape: cube, loop: 0, items: halves, paint: WINDOWS }); prop(w, { shape: cube, loop: 0, items: halves, vertex: `q.y=-q.y;q.x+=sin(q.y*1.3+uTime*2.5)*.16;`, paint: WINDOWS + 'col*=.62;', double: true });
  prop(w, { shape: kit([...[-4.6, 4.6].map(z => [stalk([9.8, 0, z], [9.8, 4.6, z], .22, .22, 5), 0]), [stalk([9.8, 4.6, -4.8], [9.8, 4.6, 4.8], .22, .22, 5), 0], [sheet((u, v) => [9.8 + (v < .5 ? v * 3 : 1.5), v < .5 ? 4.6 : 4.6 * (2 - v * 2), (u - .5) * 9.2], 1, 2), 1], ...[-1, 1].flatMap(z => [[stalk([10.6, 0, z * 15.8], [10.6, 13, z * 15.8], .3, .2, 6), 2], [box(.5, 2.2, 4.4, 10.3, 13.6, z * 14.8).rotateZ(.0), 2], ...[-1.4, 0, 1.4].flatMap(k => [-.55, .55].map(y => [box(.2, .8, 1, 9.98, 13.6 + y, z * 14.8 + k), 3]))])]), loop: 0, items: pitch, double: true, paint: `N=dot(N,V)<0.?-N:N;if(is(vPart,1.)){vec2 g=abs(fract(vU.zy*1.6+vU.x)-.5);if(max(g.x,g.y)<.42)discard;}col=is(vPart,3.)?mix(uP[5],uP[6],.5)*1.5:lit(is(vPart,2.)?uP[7]*2.6:vec3(.55),N)*1.4;` });
  const team = pitch.flatMap((h, n) => Array.from({ length: 7 }, (_, i) => ({ at: [h.at[0] + Math.sign(h.at[0]) * K * (i ? -9 + 16 * r2() : 9), field.high, field.d + K * (i ? (r2() - .5) * 26 : 0), 0], size: [2.7 * K, 2.7 * K, 2.7 * K, 0], r: [field.t, r2(), n, i] })));
  prop(w, { shape: kid(), loop: 0, items: team, vertex: `float T=uCam/uSpeed-R.x;vec3 b=football(T);float run=R.w>.5?1.:0.;A.x+=run*2.2*B.x*.5*sin(uTime*1.1+R.y*40.);s+=run*2.*B.x*.5*sin(uTime*.9+R.y*70.);yaw=atan(b.x-A.x,s-(${num(field.d)}-uCam));
    float win=R.z<.5?0.:step(${num(kick.time)},T);A.y+=abs(sin(uTime*7.+R.y*20.))*B.x*(.12+1.1*win);if(is(part,3.))q*=0.;if(win<.5&&part<1.5&&abs(position.x)>.3)q.y-=1.1*B.x*(position.y-1.15);`, paint: `vec3 shirt=vR.z<.5?mix(uP[3],uP[7],.25):mix(uP[2],uP[5],.3);` + KID });
  prop(w, { shape: new THREE.IcosahedronGeometry(1, 3), loop: 0, items: halves.slice(0, 1).map(h => ({ at: [0, 0, field.d, 0], size: [2.3 * K, 2.3 * K, 2.3 * K, 0], r: [field.t, 0, 0, 0] })), fixed: true, vertex: `float T=uCam/uSpeed-R.x,g=clamp(T+${num(kick.time)},0.,${num(kick.time * 2 + 1.5)});vec3 b=football(T);A.xy=b.xy;q.xy=rot(-5.*g)*q.xy;n.xy=rot(-5.*g)*n.xy;q.yz=rot(1.3)*q.yz;n.yz=rot(1.3)*n.yz;`, paint: `vec3 v=normalize(vU);const float a=.5257,b=.8507;float m=max(max(max(abs(dot(v,vec3(0.,a,b))),abs(dot(v,vec3(0.,-a,b)))),max(abs(dot(v,vec3(a,b,0.))),abs(dot(v,vec3(-a,b,0.))))),max(abs(dot(v,vec3(b,0.,a))),abs(dot(v,vec3(-b,0.,a)))));col=mix(vec3(.50,.50,.54),vec3(.03),smoothstep(.925,.94,m))*(.55+.6*sat(.5+.5*(uSky*N).y))+uP[5]*.06;` });

  // A helicopter of the evening news films the player from the top of the looping. Its pilot sees too late that the board is coming, and gets out of the way.
  const news = [first('loop', .42)].filter(p => p.m).map(({ at, t, m }) => ({ m, at: [at[0], at[1] + 1, at[2], 0], size: [1.45 * K, 1.45 * K, 1.45 * K, 0], r: [t, 0, 0, 0] })), FLEE = news.map(({ m }) => `float T=uCam/uSpeed-R.x,go=smoothstep(-1.7,.2,T),w1=max(T+.15,0.),lean=-.55*sin(3.14159*clamp((T+1.95)/1.6,0.,1.))+.42*exp(-.7*w1)*sin(3.2*w1);A.x-=${num(18 * K)}*go;A.y+=.5*sin(uTime*1.2)-2.*sin(go*3.14159);s+=drift(${num(m.from)},${num(m.to - m.from)},${num(m.track.end[1])},.42);`).join('') || 'float T=0.,go=0.,lean=0.;';
  prop(w, { shape: copter(), loop: 0, items: news, double: true, fixed: true, fog: [300, 400], vertex: FLEE + `if(is(part,6.)){q.x+=.2*B.x;q.xz=rot(uTime*17.)*q.xz;q.x-=.2*B.x;}q.xz=rot(.5-.35*go)*q.xz;n.xz=rot(.5-.35*go)*n.xz;q.xy=rot(lean)*q.xy;n.xy=rot(lean)*n.xy;`, paint: `N=dot(N,V)<0.?-N:N;vec3 c=is(vPart,0.)?mix(vec3(.16,.20,.32),mix(uP[4],uP[5],.3)*.8,smoothstep(.20,.12,abs(vU.y+.25-.12*vU.x))):is(vPart,2.)?mix(uP[4],uP[5],.3)*.7:is(vPart,4.)?uP[2]:is(vPart,5.)?vec3(.7,.46,.33):vec3(.07,.08,.12);col=lit(c,N)*1.5+c*.12;if(is(vPart,1.))col=uP[7]*.8+mix(uP[6],uP[1],.5)*(.15+.9*pow(1.-sat(dot(N,V)),2.));if(is(vPart,6.))col=vec3(.05,.06,.09);if(is(vPart,7.))col=mix(uP[5],uP[6],.4)*2.;col*=mix(.45,1.,smoothstep(6.,30.,length(vW-uEye)));` });
  prop(w, { shape: kit([[tube(5.2, .4, 30, 0, -15, 0, 20), 0], [turned([[.6, 0], [6.7, .02]], 28), 1]]), loop: 0, items: news, glow: true, double: true, order: 5, fog: [300, 400], vertex: FLEE + `if(part<.5){q.xy=rot(-.9*go)*q.xy;q.xy+=vec2(-1.7,-1.7)*B.x;}else q.y+=2.35*B.x;q.xz=rot(.5-.35*go)*q.xz;q.xy=rot(lean)*q.xy;`, paint: `float c=abs(dot(N,V)),d1=smoothstep(8.,40.,length(vW-uEye));col=is(vPart,0.)?mix(uP[5],uP[6],.5)*.16*c*c*pow(1.-sat(-vU.y/30.),1.3)*d1:uP[6]*.045*(.6+.4*sin(atan(vU.z,vU.x)*4.-uTime*9.))*d1;` });

  // At the top of the hill a rope with lanterns hangs over the street, full of pigeons. The board scares them up, and for a moment they fly along on both sides.
  const line = [first('hill', .48)].filter(p => p.m).map(({ at, t }) => ({ at: [0, at[1] - 3.4, at[2], 0], size: [1, 1, 1, 0], r: [t, 0, 0, 0] })), hook = i => -13.75 + 2.75 * i, hang = x => .0092 * x * x;
  prop(w, { shape: kit([...Array.from({ length: 24 }, (_, i) => { const a = -15.6 + 1.3 * i, b = a + 1.3; return [stalk([a, hang(a), 0], [b, hang(b), 0], .05, .05, 3), 0]; }), ...[-1, 1].map(m => [stalk([m * 15.6, -70, 0], [m * 15.6, 4, 0], .3, .2, 6), 1]), ...Array.from({ length: 11 }, (_, i) => [turned([[0, -1.75], [.3, -1.7], [.62, -1.2], [.56, -.6], [.2, -.3], [.03, 0]], 9).translate(hook(i), hang(hook(i)), 0), 2])]), loop: 0, items: line, fixed: true, vertex: `float T=uCam/uSpeed-R.x,t=max(T+.5,0.);if(is(part,2.)){float x=floor((position.x+15.125)/2.75)*2.75-13.75;vec2 v=vec2(position.y-.0092*x*x,position.z),w1=rot(.95*exp(-.5*t)*sin(2.9*t+.1*abs(x))*smoothstep(0.,.3,t))*v;q.y=rope(x,T)+w1.x;q.z=w1.y;}else if(is(part,0.))q.y+=rope(position.x,T)-.0092*position.x*position.x;`, paint: `col=is(vPart,2.)?mix(mix(uP[5],uP[2],step(.5,fract(floor((vU.x+15.125)/2.75)*.5+.1))),uP[3],step(.9,fract(floor((vU.x+15.125)/2.75)*.25+.2)))*(.35+.55*smoothstep(-.2,-1.3,vU.y))*mix(.5,1.,passing(vS)):lit(uP[7]*2.4,N);` });
  prop(w, { shape: pigeon(), loop: 0, items: line.flatMap(l => Array.from({ length: 88 }, (_, i) => ({ at: [-14.6 + i / 87 * 29.2, l.at[1] + .3, l.at[2], 0], size: [1.1, 1.3, 1.1, 0], r: [l.r[0], r2(), r2(), r2()] }))), double: true, fixed: true, vertex: `float T=uCam/uSpeed-R.x,g=max(T+1.05-.35*R.y-.012*abs(A.x),0.),e1=g-(1.-exp(-3.*g))/3.,up=smoothstep(0.,.2,g),m=abs(A.x)<1.5?(R.z<.5?-1.:1.):sign(A.x);A.y+=rope(A.x,T)+(5.+9.*R.w)*e1-1.1*e1*e1;A.x+=m*(2.+8.*R.z)*e1;s+=uSpeed*(.25+.4*R.y)*e1;A.xy=aside(A.xy,s,8.5);
    if(is(part,3.)){q.x*=mix(.2,1.,up);q.y+=abs(position.x)*B.x*(up*.95*sin(g*(31.+8.*R.w)+R.y*9.)-(1.-up)*.3);}q.y+=.04*sin(uTime*3.+R.y*40.)*step(position.z,-.35)*(1.-up);yaw=mix(R.w<.6?0.:3.14159,-m*.35,up)+.3*sin(uTime*.7+R.y*30.)*(1.-up);`, paint: `N=dot(N,V)<0.?-N:N;vec3 c=mix(vec3(.22,.24,.30),vec3(.42,.42,.46),fract(vR.y*7.3))*(is(vPart,3.)?.85-.5*smoothstep(.62,.9,abs(vU.x))-.3*step(abs(vU.z-.12),.045):is(vPart,1.)?.5:1.);if(is(vPart,2.))c=vec3(.6,.35,.2);col=(lit(c,N)*1.4+c*.28)*mix(.6,1.,smoothstep(5.,24.,vS));` });

  // Water from the puddles: where the board flies low after a ride, it throws up a wave on both sides, like the bow of a boat. Every drop flies its own arc.
  const waves = fly.list.filter(m => m.track || m.dive).flatMap(m => m.track ? [m.from + 8 * K, m.to - 8 * K] : [m.to - 8 * K]).flatMap(d => [-1, 1].map(m => ({ at: [m, 0, d, 0], size: [1, 1, 1, 0], r: [26 * K, r2(), 0, 0] })));
  prop(w, { shape: sheet((u, v) => [u, v, 0], 44, 8), loop: 0, items: waves, double: true, clear: true, order: 5, fixed: true, vertex: `float D=A.z,m=A.x,a1=24.-position.x*40.,d=a1+uCam,t=(24.-a1)/uSpeed,power=smoothstep(1.,.3,abs(d-D)/R.x)*(.8+.35*noise(vec2(d*.2,R.y*40.))),high=position.y*power;q=vec3(0.);s=a1;A.x=m*(5.2+(3.+7.*position.y)*t);A.y=.12+max(0.,11.5*high*t-4.9*t*t*(.45+.55*position.y));yaw=0.;R=vec4(t,power,d,0.);n=vec3(-m*.6,.6,.5);if(power<.01)s=-99.;`, paint: `float v=vU.y,t=vR.x,d=vR.z,st=noise(vec2(d*2.3+v*3.,v*3.5-t*8.)),drops=smoothstep(.60,.80,noise(vec2(d*6.+v*6.,v*10.-t*21.)))*smoothstep(1.,.55,v);col=mix(uP[6],uP[1],.45)*(.12+.26*st)+mix(uP[5],uP[3],.5+.5*sin(d*.35))*.09*st+vec3(.20,.23,.30)*drops;a=(smoothstep(.9,.05,v+.7*(st-.5))*(.16+.34*st)+.5*drops)*smoothstep(0.,.1,t)*smoothstep(1.15,.45,t)*smoothstep(.05,.5,vR.y);` });

  // -------------------------------------------------------------- the landmark, and the air
  // The Needle stands at the end of every street, turning its crown to the beat.
  const needle = kit([[taper(15, 52, 15, 7, 7, 0, 26, 0), 0], [taper(7, 44, 7, 3.4, 3.4, 0, 74, 0), 0], [tube(8.5, 6, 4, 0, 52, 0, 24), 0], [hoop(8.6, .5, 0, 0, 0, 40, 6).rotateX(Math.PI / 2).translate(0, 54, 0), 1], [tube(5, 9, 5, 0, 97, 0, 28), 0], [tube(9, 9, 2.4, 0, 100.6, 0, 28), 2], [tube(9, 1.5, 5, 0, 104, 0, 28), 0], [tube(.8, .12, 34, 0, 122, 0, 8), 0], [ball(1, 0, 139, 0, 10), 1]]);
  const ahead = [{ at: [7, -2, 0, .6], size: [1.05, 1, 1.05, 0], r: [0, 0, 0, 0] }], hold = `s=286.;A.y+=0.;`;
  prop(w, { shape: needle, items: ahead, loop: 0, fog: [500, 900], vertex: hold, paint: `
    float y=vQ.y,a2=atan(vQ.z,vQ.x),lines=step(.5,fract(y*.45)),cols=step(.34,fract(a2*9.));vec3 h=haze(normalize(uSky*-V));
    col=mix(lit(uP[7]*2.4,N)+uP[5]*step(.62,hash2(floor(vec2(vQ.x+vQ.z,y)*vec2(.9,.45))))*lines*.5*(night()?1.:.15),h,.42);
    if(is(vPart,1.))col=mix(uP[3],vec3(1.),.3)*(1.+1.6*uPulse.x*uLife);if(is(vPart,2.))col=mix(uP[4],uP[3],step(.5,fract(a2/TAU*6.+uBar*.5)))*(1.+1.2*uLife)*cols;` });
  prop(w, { shape: tube(.5, 9, 150, 0, 75, 0, 20), items: [0, 1, 2, 3].map(i => ({ at: [7, 98, 0, 0], size: [1, 1, 1, 0], r: [i, 0, 0, 0] })), loop: 0, glow: true, order: 3, fog: [500, 900], vertex: `${hold}float an=R.x*1.5708+uBar*.785+uTime*.12,lean=.95+.25*sin(uTime*.3+R.x);q.xy=rot(-lean*sin(an))*q.xy;q.yz=rot(lean*cos(an)*.6)*q.yz;`, paint: `float c=abs(dot(N,V));col=mix(uP[3],vec3(1.),.4)*.16*c*c*pow(1.-sat(vU.y/150.),1.4)*(night()?1.:.35)*(.5+uLife);` });
  const rain = [];
  for (let i = 0; i < 640; i++) rain.push({ at: [(r() - .5) * 62, 0, r() * 130, 0], size: [.022, 1.5 + r() * 1.6, .022, 0], r: [r() * 42, 34 + r() * 12, 0, 0] });
  prop(w, { shape: new THREE.BoxGeometry(1, 1, 1), items: rain, loop: 130, glow: true, order: 7, fog: [60, 104], vertex: `A.y=mod(R.x-uTime*R.y,42.);`, paint: `col=mix(vec3(.5,.6,.9),uP[3],uLife*.6)*.22*(night()?1.:0.);` });

  sky(w, `
    float az=atan(d.x,-d.z),up=d.y;
    vec3 M=normalize(vec3(-.36,.40,-1.));float m=dot(d,M),disc=smoothstep(.9905,.9912,m);
    float dark=night()?1.:0.,crater=noise(d.xy*38.)*.5+noise(d.xy*80.)*.25;
    float cl=noise(vec2(az*3.+uTime*.01,up*9.))*.6+noise(vec2(az*8.-uTime*.02,up*22.))*.4;col=mix(col,mix(uP[2],uP[1],.45)*1.05,smoothstep(.45,.8,cl)*smoothstep(.02,.2,up)*smoothstep(.8,.3,up)*.55);
    col+=uP[5]*exp((m-1.)*46.)*.45;col=mix(col,mix(uP[5]*1.9,vec3(1.)*(.95-.35*crater),dark),disc);
    col=mix(col,uP[1]*1.1,disc*smoothstep(.45,.7,noise(vec2(d.x*5.+uTime*.02,d.y*26.)))*.8);
    col+=dark*step(.9975,hash2(floor(vec2(az*260.,up*260.))))*sat(up*3.)*.8;
    for(int i=0;i<2;i++){float q=float(i),n=34.-q*12.,c=floor(az*n),h=(.05+.17*hash(c+q*71.)*hash(c*1.7+q))*(1.-q*.3)+.02;
     float b=step(abs(up),h)*step(.06,fract(az*n));vec2 v=vec2(az*n*6.,abs(up)*190.);
     float lt=step(.72-.3*uLife,hash2(floor(v)))*step(.3,fract(v.x))*step(.35,fract(v.y));
     col=mix(col,mix(uP[2],uP[7],.55+.2*q)+uP[5]*lt*.5*dark,b*(.75+.2*q));}` );
  w.passes = [...bridges, ...jumps.map(j => j.at[2]), ...[...news.map(h => h.r[0]), ...line.map(l => l.r[0] - .3), ...halves.slice(0, 1).map(() => field.t)].map(t => t * SPEED)]; return w;
}
