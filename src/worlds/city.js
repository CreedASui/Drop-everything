// Night city after rain. The street is a mirror, and the towers are an equalizer.
//
// This file is the pattern for every world. Each one has:
//   a landmark far ahead, near, middle and far scenery, living things, a big event every few bars,
//   something in the air, its own road, and a look for gray, color (uLife up to 1) and chaos.
// Useful inputs: uLife 0 to 1 (the streak), uPulse.x (kick), uBar (bar of the song, with its fraction),
// uMusic (bass, mid, high, loud), passing(vS) to dim lights close to the camera, hitLight for the player's hits.
import * as THREE from 'three';
import { world, prop, strip, sky, rand, frameShape, SPEED } from '../shaders.js';
import { kit, box, tube, ball, hoop, taper, spin, put, sheet } from '../kit.js';
import { moves, along } from '../rides.js';

const PALETTES = [
  // top, middle, horizon, neon A, neon B, warm window, cool window, walls
  ['#050a1f', '#2a1a55', '#c8453c', '#1fe5d6', '#ffcf3a', '#ff9a3d', '#3fb4ff', '#0b0f2c'],
  ['#3560b8', '#6a4296', '#b04a86', '#ff4f8b', '#2fd0e8', '#ffc27a', '#8fb4ff', '#37306a'],     // the last light of the day. Nothing in it is white, so the notes stand out
];
const WALL = 9.6;            // where the buildings start, sideways from the middle of the road

// Light on solid things: cool from the sky, warm from the street, and neon from both sides.
const LIGHT = /* glsl */`
bool night(){return length(uP[0])<.35;}
vec3 lit(vec3 base,vec3 N){return base*(uP[1]*1.5*(.55+.45*N.y)+uP[2]*.55*(.5-.5*N.y)+uP[3]*.5*pow(sat(.5+.5*N.x),2.)+uP[4]*.35*pow(sat(.5-.5*N.x),2.)+.04);}
`;

// Five kinds of building. The ones along the street have shops on the ground floor.
const WINDOWS = /* glsl */`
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
 vec3 hl=hitLight(0.,vS,1.);col+=hl*(win*.30+.03);
 if(vU.y>.9995)col=lit(uP[7]*1.6,N)*.8;
`;

export function city(song) {
  // The board jumps over a tram that crosses the street, flies above the traffic, and rolls at the top.
  const fly = moves(song, 'city', [{ bar: 1, beats: 5, up: 8, visit: 0 }, { bar: 2, beats: 4, up: 8, visit: 1 }, { bar: 5, beats: 14, up: 14, spin: 1, visit: 1 }, { bar: 0, from: 14, visit: 2 }, { bar: 3, beats: 10, up: 14, spin: -1, visit: 2 }, { bar: 2, loop: 1, visit: 1 }], 'tall');
  const r = rand(4711), w = world({
    palettes: PALETTES, fog: [70, 285], ride: fly, board: 'mix(uP[3],uP[4],step(0.,x))',
    haze: `float y=abs(d.y);vec3 c=mix(uP[2],uP[1],smoothstep(.0,.26,y));c=mix(c,uP[0],smoothstep(.16,.75,y));return c+uP[2]*exp(-y*11.)*.3;`,
    turn: d => .42 * Math.sin(d * .0061) + .2 * Math.sin(d * .0143 + 1),
    climb: d => .085 * Math.sin(d * .0112 + 2) + .04 * Math.sin(d * .031),
    bank: d => -.1 * Math.cos(d * .0061) - .06 * Math.cos(d * .0143 + 1),
  });
  w.glsl += LIGHT;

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
  prop(w, { shape: cube, items: towers, vertex: `${grow}B.y*=up;q=position*B.xyz;q.x+=${sway}*q.y*.05*uLife*uLife;`, paint: WINDOWS });
  // The same towers upside down, seen through wet asphalt. Their heights run below the street, so the paint counts them from it.
  prop(w, { shape: cube, items: towers, vertex: `${grow}B.y*=up;q=position*B.xyz;q.x+=${sway}*q.y*.05*uLife*uLife;q.y=-q.y;q.x+=sin(q.y*1.3+uTime*2.5)*.16;`, paint: WINDOWS + 'col*=.62;', double: true });
  // On the roofs: water tanks, antennas with a red light, and machines. They ride along when a tower dances.
  const ride = `${grow}A.y=B.w*up;q.x+=${sway}*(A.y+q.y)*.05*uLife*uLife;`, leg = (x, z) => [box(.14, 1.5, .14, x, .75, z), 0];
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
  prop(w, { shape: sheet((u, v) => [v * 1.5, -v * .62 - (v > .9 ? .22 : 0), (u - .5) * 3.9], 8, 5), items: awnings, double: true, paint: `float st=step(.5,fract(vQ.z*1.03+.25));vec3 c=vR.x<.4?uP[3]:vR.x<.7?uP[2]:uP[4];col=lit(mix(c,vec3(.95,.92,.9),st),vec3(0.,1.,0.))*(.55+.3*uLife)+mix(c,vec3(1.),st)*.05;` });
  const lamp = kit([[tube(.11, .07, 6.6, 0, 3.3, 0, 8), 0], [tube(.2, .14, .5, 0, .25, 0, 8), 0], [box(1.8, .08, .1, -.85, 6.55, 0), 0], [box(1, .12, .38, -1.55, 6.48, 0), 0], [box(.86, .05, .3, -1.55, 6.4, 0), 1]]), lamps = [];
  for (let i = 0; i < 12; i++) for (const side of [-1, 1]) lamps.push({ at: [side * 8.25, .1, i * 25, 0], size: [side, 1, 1, 0], r: [0, 0, 0, 0] });
  prop(w, { shape: lamp, items: lamps, double: true, paint: `col=is(vPart,1.)?uP[5]*2.6*mix(.35,1.,passing(vS)):lit(uP[7]*2.4,N);` });
  prop(w, { shape: tube(2.1, .2, 6.3, -1.55, 3.2, 0, 18), items: lamps, glow: true, double: true, order: 5, paint: `float fade=pow(sat(1.-abs(dot(N,V))),.0)*abs(dot(N,V));col=uP[5]*.085*fade*fade*(.25+.75*sat(vQ.y/6.3))*(night()?1.:0.)*passing(vS);` });
  // People with umbrellas, out for a walk.
  const walker = kit([[box(.13, .42, .16, -.1, .21, 0), 2], [box(.13, .42, .16, .1, .21, 0), 2], [tube(.3, .17, 1, 0, .86, 0, 9), 0], [ball(.15, 0, 1.5, 0, 8), 1], [tube(.02, .02, .8, .16, 1.75, 0, 5), 2], [tube(.78, .04, .34, .16, 2.12, 0, 9), 3]]), walkers = [];
  for (let i = 0; i < 110; i++) { const side = i % 2 ? 1 : -1; walkers.push({ at: [side * (8.45 + r() * .85), .17, r() * 300, 0], size: [1, .9 + r() * .2, 1, 0], r: [(r() < .5 ? -1 : 1) * (1 + r()), r(), r(), r()] }); }
  prop(w, { shape: walker, items: walkers, double: true, vertex: `s=mod(A.z-uCam+uTime*R.x,uLoop)-26.;float st=uTime*5.+R.y*20.;A.y+=abs(sin(st))*.06;q.x+=sin(st)*.03*q.y;if(is(part,2.)&&q.y<.5)q.z+=sin(st+(q.x>0.?3.14:0.))*.16;A.y+=.5*uLife*uLife*uPulse.x*R.z;`,
    paint: `vec3 coat=mix(uP[7]*2.5,mix(uP[1],uP[2],vR.y),.55),um=vR.w<.3?uP[3]:vR.w<.55?uP[4]:vR.w<.8?uP[2]:uP[6];col=is(vPart,3.)?lit(um,N)*1.3+um*.10*(.5+uLife):is(vPart,1.)?lit(vec3(.8,.55,.42),N):lit(is(vPart,2.)?uP[7]*1.6:coat,N);col+=hitLight(0.,vS,1.)*.25;` });
  // Cars, with their own trails of light.
  const wheel = (x, z) => [spin(tube(.34, .34, .24, 0, 0, 0, 12), 'z', Math.PI / 2).translate(x, .34, z), 4];
  const car = kit([[taper(1.8, .6, 4.4, 1.68, 4.1, 0, .64, 0), 0], [taper(1.58, .55, 2.5, 1.22, 1.5, 0, 1.2, .1, .1), 1], [box(.46, .15, .08, -.58, .74, -2.14), 2], [box(.46, .15, .08, .58, .74, -2.14), 2], [box(1.5, .1, .08, 0, .8, 2.14), 3], wheel(-.84, -1.35), wheel(.84, -1.35), wheel(-.84, 1.35), wheel(.84, 1.35)]), cars = [];
  for (let i = 0; i < 24; i++) { const back = i % 2; cars.push({ at: [(back ? 1 : -1) * (6.05 + (i % 4 > 1 ? 1.5 : 0)), .02, i * 12.5, back ? 0 : Math.PI], size: [1, 1, 1, 0], r: [back ? 17 : -15, back, r(), r()] }); }
  const drive = `s=mod(A.z-uCam+uTime*R.x,uLoop)-26.;`;
  prop(w, { shape: car, items: cars, vertex: drive, paint: `
    vec3 paintc=vR.z<.3?vec3(.9,.9,.95):vR.z<.5?uP[3]:vR.z<.7?uP[2]:vR.z<.85?uP[4]:vec3(.06,.07,.12);float gloss=pow(1.-sat(dot(N,V)),3.);
    col=is(vPart,1.)?uP[7]*.6+(uP[1]+uP[6])*.5*gloss:is(vPart,4.)?vec3(.015)+uP[6]*.06*step(abs(vU.y-.34),.14):lit(paintc,N)*.9+mix(uP[3],uP[4],step(0.,N.x))*gloss*(.25+.5*uLife);
    float n2=mix(.45,1.,passing(vS));if(is(vPart,2.))col=vec3(1.,.93,.78)*3.2*n2;if(is(vPart,3.))col=vec3(2.6,.10,.07)*n2;col+=hitLight(0.,vS,1.)*.3*(.3+gloss);` });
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
  w.passes = [...bridges, ...jumps.map(j => j.at[2])]; return w;
}
