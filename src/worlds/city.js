// Night city after rain. The street is a mirror, and the towers are an equalizer.
import * as THREE from 'three';
import { world, prop, strip, sky, rand, frameShape, SPEED } from '../shaders.js';

const PALETTES = [
  // top, middle, horizon, neon A, neon B, warm window, cool window, walls
  ['#050a1f', '#2a1a55', '#c8453c', '#1fe5d6', '#ffcf3a', '#ff9a3d', '#3fb4ff', '#0b0f2c'],
  ['#5b9be0', '#ffb59a', '#ffedc2', '#ff5d6c', '#ffffff', '#fff0c8', '#ffd0a6', '#5a4f86'],
];

const WINDOWS = /* glsl */`
 bool side=abs(vU.x)>.4995; vec2 w=vec2(side?vQ.z:vQ.x,vQ.y),g=w/vec2(1.5,2.1),id=floor(g),f=abs(fract(g)-.5);
 float px=fwidth(g.x)+fwidth(g.y),win=(1.-smoothstep(.27,.28+px,f.x))*(1.-smoothstep(.29,.30+px,f.y));
 win=mix(win,.3,smoothstep(.4,1.,px));
 float on=step(.70-.22*uLife,hash2(id+floor(vR.x*90.)+(side?7.:0.)));
 float band=vR.y>.86?uMusic.z:vR.y>.72?uMusic.y:uMusic.x,eq=vR.y>.58?step(vU.y,.1+.85*band*(.6+.4*hash(id.x+vR.x*40.))):0.;
 vec3 wc=vR.x<.52?uP[5]:vR.x<.80?uP[6]:mix(uP[3],uP[2],step(.9,vR.x));wc=mix(wc,uP[5],step(.86,hash2(id+3.)));
 float lamp=max(on*.30,eq*.75*smoothstep(.25,.7,uLife))*(.55+.35*uLife+.45*uPulse.x*vR.w);
 col=uP[7]*(.55+.6*vU.y)*(.4+.6*sat(dot(N,normalize(vec3(.5,.4,.7)))));
 col+=wc*win*lamp;
 float e=(.5-abs(side?vU.z:vU.x))*(side?abs(vQ.z/max(abs(vU.z),.001)):abs(vQ.x/max(abs(vU.x),.001)));
 if(vR.z>.55)col+=mix(uP[3],uP[4],step(.8,vR.z))*smoothstep(.24,.04,e)*(.2+.95*uLife+.6*uPulse.x*uLife);
 vec3 hl=hitLight(0.,vS,1.);col+=hl*(win*1.7+.08);
 if(vU.y>.9995)col=uP[7]*.6;
`;

export function city(song) {
  const r = rand(4711), w = world({
    palettes: PALETTES, fog: [70, 285],
    haze: `float y=abs(d.y);vec3 c=mix(uP[2],uP[1],smoothstep(.0,.26,y));c=mix(c,uP[0],smoothstep(.16,.75,y));return c+uP[2]*exp(-y*11.)*.3;`,
    turn: d => .42 * Math.sin(d * .0061) + .2 * Math.sin(d * .0143 + 1),
    climb: d => .085 * Math.sin(d * .0112 + 2) + .04 * Math.sin(d * .031),
    bank: d => -.1 * Math.cos(d * .0061) - .06 * Math.cos(d * .0143 + 1),
  });
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), towers = [];
  for (const [x, spread, gap, low, high, fat] of [[9.5, 2, 9, 8, 30, 7], [19, 6, 11, 20, 52, 9], [36, 16, 15, 34, 92, 13]])
    for (const side of [-1, 1]) for (let d = 0; d < 300; d += gap)
      towers.push({ at: [side * (x + fat / 2 + r() * spread), 0, d + r() * 3, 0], size: [fat * (.75 + r() * .4), low + (high - low) * r() ** 1.5, fat * (.7 + r() * .35), 0], r: [r(), r(), r(), r()] });
  const dance = `B.y*=1.+.3*uLife*uLife*uPulse.x*R.w;q=position*B.xyz;q.x+=sin(uTime*1.9+R.x*19.)*q.y*.05*uLife*uLife;`;
  prop(w, { shape: box, items: towers, vertex: dance, paint: WINDOWS });
  // The same towers upside down, seen through wet asphalt.
  prop(w, { shape: box, items: towers, vertex: dance + `q.y=-q.y;q.x+=sin(q.y*1.3+uTime*2.5)*.16;`, paint: WINDOWS + 'col*=.62;', double: true });
  strip(w, { left: -130, right: 130, across: 8, clear: true, order: 1, paint: `
    float pud=noise(vec2(x,d)*.16)*.6+noise(vec2(x,d)*.7)*.4;
    col=uP[7]*.35;a=mix(.86,.5,smoothstep(.38,.62,pud));
    col+=hitLight(0.,s,1.)*exp(-abs(x)*.11)*.5;` });
  strip(w, { left: -4.7, right: 4.7, y: .03, clear: true, order: 2, paint: `
    float e=abs(x),ln=fwidth(x);col=uP[7]*.22;a=.84;
    float mark=max(smoothstep(.05+ln,.03,abs(e-2.)),smoothstep(.05+ln,.03,e))*step(.35,fract(d/5.));
    col+=vec3(.55,.6,.8)*mark*.5;
    float lit=step(s,uMeter*150.);col+=mix(uP[3],uP[4],lit)*smoothstep(.16+ln,.05,abs(e-4.5))*(.8+2.2*lit);
    col+=hitLight(x,s,0.);` });
  // Neon frames that pass overhead on every second beat.
  const beats = song.beats.filter((_, i) => i % 2 === 0);
  prop(w, { shape: frameShape(1, 1, .16, .02, 1), loop: 0, items: beats.map((t, i) => ({ at: [0, 6, t * SPEED, 0], size: [15.5, 15, .5, 0], r: [i % 4 === 0 ? 1 : 0, r(), r(), 0] })), glow: true, order: 5,
    vertex: `float k=1.+.05*uPulse.x*uLife;q.xy*=k;`, paint: `if(vQ.y<-5.6)discard;col=mix(uP[3],uP[4],R_BAR)*(.25+1.05*uLife+.6*uPulse.x)*mix(.35,1.,smoothstep(4.,60.,vS));`.replace('R_BAR', 'vR.x') });
  const plate = new THREE.PlaneGeometry(1, 1), signs = [];
  for (let i = 0; i < 54; i++) { const side = i % 2 ? 1 : -1; signs.push({ at: [side * (7.6 + r() * 2.4), 4 + r() * 15, i * 5.55, 0], size: [2.6 + r() * 2.2, 2.6 + r() * 3.4, 1, 0], r: [r(), r(), r(), r()] }); }
  prop(w, { shape: plate, items: signs, glow: true, double: true, order: 6, paint: `
    vec2 p=vU.xy*2.;float k=floor(vR.x*6.),D;
    if(k<1.)D=abs(length(p)-.62);else if(k<2.)D=abs(max(abs(p.x)*.866+p.y*.5,-p.y)-.42);
    else if(k<3.){p.y=fract(p.y*1.3-uTime*.9)-.5;D=max(abs(p.y-abs(p.x)*.5+.12),abs(p.x)-.62);}
    else if(k<4.)D=min(abs(max(abs(p.x),abs(p.y))-.66),abs(max(abs(p.x),abs(p.y))-.3));
    else if(k<5.)D=max(abs(p.x-(abs(fract(p.y*.9+.5)-.5)-.25)*1.5),abs(p.y)-.8);
    else{float c=floor((p.x+1.)*3.5);D=max(abs(fract((p.x+1.)*3.5)-.5)-.22,p.y+.75-1.5*mix(uMusic.x,uMusic.z,hash(c)));D=max(D,-p.y-.8);D=max(D,0.)*.5;}
    vec3 tint=vR.y<.4?uP[3]:vR.y<.7?uP[4]:mix(uP[2],vec3(1.,.2,.5),.5);
    float buzz=.75+.25*step(.12,hash(floor(uTime*9.)+vR.z*50.)),edge=sat((1.-max(abs(p.x),abs(p.y)))*5.);
    col=tint*(smoothstep(.12,.05,D)*2.1+exp(-D*6.)*.4)*buzz*(.3+.85*uLife+.5*uPulse.x*vR.w)*edge*mix(.4,1.,smoothstep(0.,45.,vS));` });
  const cars = [];
  for (let i = 0; i < 46; i++) { const back = i % 2; cars.push({ at: [(back ? 1 : -1) * (6.1 + (i % 4 > 1 ? 1.5 : 0)), .55, r() * 300, 0], size: [.34, .16, 5 + r() * 6, 0], r: [back ? -34 - r() * 14 : 15 + r() * 9, back, r(), 0] }); }
  prop(w, { shape: new THREE.BoxGeometry(1, 1, 1), items: cars, glow: true, order: 4, vertex: `s=mod(A.z-uCam+uTime*R.x,uLoop)-26.;`,
    paint: `float t=vU.z+.5;col=mix(vec3(1.9,.08,.05)*(1.-t),vec3(1.,.9,.7)*t,vR.y)*(.5+.6*uLife);` });
  const rain = [];
  for (let i = 0; i < 520; i++) rain.push({ at: [(r() - .5) * 62, 0, r() * 130, 0], size: [.022, 1.5 + r() * 1.6, .022, 0], r: [r() * 42, 34 + r() * 12, 0, 0] });
  prop(w, { shape: new THREE.BoxGeometry(1, 1, 1), items: rain, loop: 130, glow: true, order: 7, fog: [60, 104], vertex: `A.y=mod(R.x-uTime*R.y,42.);`,
    paint: `col=mix(vec3(.5,.6,.9),uP[3],uLife*.6)*.22*step(length(uP[0]),.35);` });
  sky(w, `
    float az=atan(d.x,-d.z),up=d.y;
    vec3 M=normalize(vec3(.34,.36,-1.));float m=dot(d,M),disc=smoothstep(.9905,.9912,m);
    float night=step(length(uP[0]),.35),crater=noise(d.xy*38.)*.5+noise(d.xy*80.)*.25;
    col+=uP[5]*exp((m-1.)*46.)*.45;col=mix(col,mix(uP[5]*1.9,vec3(1.)*(.95-.35*crater),night),disc);
    col=mix(col,uP[1]*1.1,disc*smoothstep(.45,.7,noise(vec2(d.x*5.+uTime*.02,d.y*26.)))*.8);
    col+=night*step(.9975,hash2(floor(vec2(az*260.,up*260.))))*sat(up*3.)*.8;
    for(int i=0;i<2;i++){float q=float(i),n=34.-q*12.,c=floor(az*n),h=(.05+.17*hash(c+q*71.)*hash(c*1.7+q))*(1.-q*.3)+.02;
     float b=step(abs(up),h)*step(.06,fract(az*n));vec2 v=vec2(az*n*6.,abs(up)*190.);
     float lt=step(.72-.3*uLife,hash2(floor(v)))*step(.3,fract(v.x))*step(.35,fract(v.y));
     col=mix(col,mix(uP[2],uP[7],.55+.2*q)+uP[5]*lt*.5*night,b*(.75+.2*q));}` );
  return w;
}
