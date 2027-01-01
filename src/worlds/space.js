// Outer space. The road is broken slabs that fly together just before you reach them.
import * as THREE from 'three';
import { world, prop, strip, sky, rand, SPEED } from '../shaders.js';
import { LANES, WIDE, laneX } from '../lanes.js';

const PALETTES = [
  // empty, dust, far glow, edge A, edge B, planet light, planet dark, rock
  ['#07031a', '#4a1470', '#150a3a', '#ffb43c', '#ff4d8d', '#ffb469', '#b8325c', '#4b3a66'],
  ['#020b18', '#0d5a63', '#062030', '#ff5a3c', '#7df9ff', '#c9f4ff', '#2b6fb0', '#31485c'],
];
const SUN = 'normalize(vec3(-.86,.50,.10))';

export function space(song) {
  const r = rand(1969), w = world({
    palettes: PALETTES, fog: [150, 300], reach: 165,
    haze: `return mix(uP[0],uP[2],.5+.5*sin(d.y*2.+d.x));`,
    turn: d => .5 * Math.sin(d * .0049) + .2 * Math.sin(d * .0127),
    climb: d => .34 * Math.sin(d * .0062) + .1 * Math.sin(d * .019),
    bank: d => .8 * Math.sin(d * .0046) + 1.1 * Math.sin(d * .0021),
  });
  const slab = new THREE.BoxGeometry(1, 1, 1), tiles = [];
  for (let row = 0; row < 86; row++) for (let lane = 0; lane < LANES; lane++) tiles.push({ at: [laneX(lane), -.2, row * 3.5, 0], size: [WIDE * .94, .34, 3.3, 0], r: [r(), r(), r(), lane] });
  prop(w, { shape: slab, items: tiles, loop: 301, vertex: `
    float away=smoothstep(74.,205.,s);away*=away*(1.15-.45*uLife);
    A.x+=(R.x-.5)*64.*away;A.y+=(R.y-.5)*46.*away;q.xy=rot((R.z-.5)*14.*away)*q.xy;n.xy=rot((R.z-.5)*14.*away)*n.xy;yaw+=(R.x-.5)*9.*away;
    A.y+=.55*uPulse.x*uLife*smoothstep(14.,46.,s)*R.z;`,
    paint: `bool top=vU.y>.495;vec2 e=.5-abs(vU.xz);e*=vec2(LW*.94,3.3);float line=smoothstep(.10,.02,min(e.x,e.y)),L=sat(dot(N,${SUN}*uSky));
    col=mix(uP[2],uP[7],.35)*(.35+.65*L);if(top){col=uP[2]*.8+uP[7]*.22*L;col+=mix(uP[3],uP[4],sat(vS/150.))*line*(.22+.55*uLife);
     vec3 h=hitLight(laneX(vR.w)+vU.x*LW,vS,0.);col+=h*(.7+line);}
    else col+=mix(uP[3],uP[4],vR.x)*(.3+1.3*uLife*uPulse.x)*.8;` });
  strip(w, { left: -4.95, right: 4.95, y: .02, glow: true, order: 3, paint: `
    float e=abs(x),lit=step(s,uMeter*150.);col=mix(uP[4],uP[3],lit)*smoothstep(.34,.0,abs(e-4.5))*(.35+1.6*lit)*smoothstep(150.,40.,s);` });
  const rocks = [];
  for (let i = 0; i < 190; i++) { const a = r() * 6.283, R = 15 + r() ** 1.2 * 66, k = .6 + r() ** 4 * 9; rocks.push({ at: [Math.cos(a) * (R + k), Math.sin(a) * (R * .75 + k) + 3, i * 1.3, 0], size: [k, k, k, 0], r: [r(), r(), r(), r()] }); }
  prop(w, { shape: new THREE.IcosahedronGeometry(1, 2), items: rocks, vertex: `
    float b=noise3(position*1.7+R.x*60.);q*=.55+.8*b;float sp=uTime*(R.y-.5)*1.4;q.xz=rot(sp)*q.xz;q.yz=rot(sp*.7+R.z*6.)*q.yz;A.xy*=1.+.05*uPulse.x*uLife;`,
    paint: `N=normalize(cross(dFdx(vW),dFdy(vW)));if(dot(N,V)<0.)N=-N;float L=sat(dot(N,${SUN}*uSky)),rim=pow(1.-sat(dot(N,V)),3.);
    col=uP[7]*(.10+1.25*L)+mix(uP[1],uP[4],.3)*rim*.5;float vein=smoothstep(.055,.0,abs(noise3(vU*2.6+vR.x*9.)-.5));
    col+=mix(uP[3],uP[4],step(.5,vR.w))*vein*(.1+2.3*uLife*(.35+.65*uPulse.x));col+=hitLight(0.,vS,1.)*.5;` });
  const beats = song.beats.filter((_, i) => i % 2 === 0);
  prop(w, { shape: new THREE.TorusGeometry(1, .022, 6, 6), loop: 0, glow: true, order: 5, items: beats.map((t, i) => ({ at: [0, 2.5, t * SPEED, 0], size: [10.5, 10.5, 9, 0], r: [i % 2, r(), 0, 0] })),
    vertex: `q.xy=rot(s*.012+uTime*.25*(R.x*2.-1.))*q.xy;q.xy*=1.+.06*uPulse.x*uLife;`, paint: `col=mix(uP[3],uP[4],vR.x)*(.35+1.05*uLife+.3*uPulse.x)*passing(vS);` });
  const dust = [];
  for (let i = 0; i < 420; i++) { const a = r() * 6.283, R = 6.5 + r() * 46; dust.push({ at: [Math.cos(a) * R, Math.sin(a) * R + 2, r() * 300, 0], size: [.035 + r() * .05, .035 + r() * .05, 2 + r() * 7, 0], r: [r(), r(), r(), r()] }); }
  prop(w, { shape: slab, items: dust, glow: true, order: 6, vertex: `s=mod(A.z-uCam*(1.3+R.x)-uTime*14.,uLoop)-26.;q.z*=1.+2.2*uLife+1.8*exp(-uPulse.w*1.4);`,
    paint: `col=mix(vec3(.8,.85,1.),mix(uP[3],uP[4],vR.y),.25+.6*uLife)*(.5+.5*uLife)*sat(vU.z+.6);` });
  sky(w, `
    vec3 p=d*2.1;float n=0.,am=.5;for(int i=0;i<5;i++){n+=am*noise3(p+uTime*.008);p=p*2.07+vec3(3.1,1.7,.4);am*=.5;}
    float m=noise3(d*3.3+n*2.4);col=uP[0];col+=uP[1]*pow(n*1.3,4.)*1.5;col+=mix(uP[4],uP[3],m*m)*pow(sat(n*m*2.1-.42),2.)*1.9*(.5+.6*uLife);
    for(int i=0;i<2;i++){vec3 g=d*(70.+80.*float(i));vec3 c=floor(g),f=fract(g)-.5;float h=hash3(c);if(h>.93){float tw=.6+.4*sin(uTime*(2.+h*4.)+h*90.);col+=mix(vec3(1.),mix(uP[3],uP[4],hash(h*71.)),.35)*smoothstep(.16,.0,length(f-.3*(vec3(hash(h),hash(h*3.),hash(h*7.))-.5)))*tw*(1.3-.4*float(i));}}
    vec3 S=${SUN};float su=dot(d,S);col+=uP[3]*(exp((su-1.)*900.)*6.+exp((su-1.)*60.)*.9+exp((su-1.)*9.)*.22);
    vec3 C=normalize(vec3(.40,.27,-1.));float R=.27,b=dot(d,C),q=b*b-1.+R*R;vec3 U=normalize(vec3(.28,1.,.22));
    float tr=dot(C,U)/dot(d,U);vec3 rp=d*tr-C;float rr=length(rp)/R;bool ring=tr>0.&&rr>1.32&&rr<2.2;
    float bands=.55+.45*sin(rr*46.)*sin(rr*17.+1.),ra=ring?smoothstep(1.32,1.4,rr)*smoothstep(2.2,2.0,rr)*(.35+.55*bands):0.;
    vec3 rc=mix(uP[6],uP[5],bands*.8+.1*sin(rr*160.))*.62;bool back=tr>b;
    float shade=ring?smoothstep(.95,1.06,length(rp-S*dot(rp,S))/R+step(0.,dot(rp,S))*2.):1.;
    if(back)col=mix(col,rc*(.12+.88*shade),ra);
    if(q>0.){float t=b-sqrt(q);vec3 n3=(d*t-C)/R;float la=dot(n3,U),wv=noise3(n3*4.+vec3(0.,la*6.,0.)),L=sat(dot(n3,S)*1.15+.08);
     vec3 pc=mix(uP[6],uP[5],smoothstep(.25,.75,.5+.5*sin(la*17.+wv*3.6)));pc=mix(pc,uP[3],smoothstep(.62,.8,wv)*.35);
     float fr=pow(1.-sat(dot(n3,-d)),3.);col=pc*(.015+1.15*L)+mix(uP[5],uP[4],.4)*fr*(.25+1.3*L);}
    else col+=mix(uP[5],uP[4],.4)*exp(-(sqrt(max(0.,1.-b*b))-R)*26.)*.35*sat(dot(normalize(d-C*b),S)+.35)*step(0.,b);
    if(!back)col=mix(col,rc*(.12+.88*shade),ra);` );
  return w;
}
