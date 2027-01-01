// Deep sea. Light from above, a river of fish around the road, and a whale.
import * as THREE from 'three';
import { world, prop, strip, sky, rand, join, SPEED } from '../shaders.js';

const PALETTES = [
  // surface, middle, deep, glow A, glow B, coral, sand, whale
  ['#58f0dc', '#0a62a6', '#04143f', '#ff5fb8', '#5ffbe8', '#ff6b5a', '#2f8fa8', '#0c2b5e'],
  ['#ffc46b', '#c03a63', '#2a0b45', '#3dffb0', '#ffe26a', '#ff8a3d', '#b5527a', '#3a1250'],
];

const CAUSTIC = /* glsl */`float caustic(vec2 p,float t){float v=0.;for(int i=0;i<3;i++){p=rot(.9)*p*1.18+vec2(t*.5,-t*.37);p+=sin(p.yx*1.7+t*vec2(.8,-.6))*.55;v+=1.-abs(sin(p.x)*cos(p.y));}v/=3.;return pow(v,7.)*2.6;}`;

function whaleShape() {
  const N = 40, M = 20, pos = [], idx = [], L = 46;
  const body = [[0, .5], [.04, 2.1], [.12, 3.9], [.26, 5.2], [.42, 5.1], [.58, 3.9], [.74, 2.2], [.88, 1], [1, .45]];
  const radius = t => { let k = 1; while (k < body.length - 1 && body[k][0] < t) k++; const [a, x] = body[k - 1], [b, y] = body[k], f = (t - a) / (b - a), s = f * f * (3 - 2 * f); return x + (y - x) * s; };
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) {
    const t = i / N, a = j / M * Math.PI * 2, R = radius(t), low = Math.sin(a) < 0;
    pos.push(Math.cos(a) * R * 1.05, Math.sin(a) * R * (low ? .95 : .78) - (low ? .6 * Math.sin(t * 3.1) : 0), L / 2 - t * L);
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j; idx.push(a, a + 1, a + M + 1, a + 1, a + M + 2, a + M + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  // A fin is a thin curved sheet given by its leading and trailing edges.
  const fin = (lead, trail) => {
    const p = [], ix = [], n = lead.length;
    lead.forEach((a, i) => p.push(...a, ...trail[i]));
    for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); f.setIndex(ix); f.computeVertexNormals(); return f;
  };
  const parts = [g];
  for (const s of [-1, 1]) {
    parts.push(fin([[0, 0, -21], [s * 3, .2, -21.6], [s * 6, .5, -23.6], [s * 8.6, .9, -26.6]], [[0, 0, -24.4], [s * 2.6, .2, -25.2], [s * 5.4, .5, -26.4], [s * 8.6, .9, -27.2]]));
    parts.push(fin([[s * 4, -2, 9], [s * 7.5, -4, 7.4], [s * 11, -6.4, 4], [s * 14, -8.4, -.6]], [[s * 4, -2.6, 4.6], [s * 7, -4.6, 3.2], [s * 10.4, -6.9, 1], [s * 14, -8.6, -1.6]]));
  }
  return join(parts);
}

function jellyShape() {
  const dome = new THREE.SphereGeometry(1, 26, 10, 0, Math.PI * 2, 0, Math.PI * .54), parts = [dome];
  for (let k = 0; k < 9; k++) {
    const a = k / 9 * Math.PI * 2, R = .35 + .5 * (k % 2), p = [], ix = [];
    for (let i = 0; i <= 14; i++) for (const s of [-1, 1]) { const y = -i / 14 * (k % 2 ? 3.4 : 2.4) - .02, wide = .05 * (1 - i / 15); p.push(Math.cos(a) * R + s * wide * -Math.sin(a), y, Math.sin(a) * R + s * wide * Math.cos(a)); }
    for (let i = 0; i < 14; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); parts.push(g);
  }
  return join(parts);
}

export function sea() {
  const r = rand(90210), w = world({
    palettes: PALETTES, fog: [45, 235],
    haze: `float y=d.y;vec3 c=mix(uP[2],uP[1],smoothstep(-.5,.16,y));return mix(c,uP[0],smoothstep(.1,.85,y)*.85);`,
    turn: d => .5 * Math.sin(d * .0052) + .16 * Math.sin(d * .017),
    climb: d => .16 * Math.sin(d * .0083) + .05 * Math.sin(d * .021 + 1),
    bank: d => .26 * Math.sin(d * .0096 + .6) + .08 * Math.sin(d * .027),
  });
  w.glsl += CAUSTIC;
  strip(w, { left: -120, right: 120, y: -7, across: 24, paint: `
    float n=noise(vec2(x,d)*.09),c=caustic(vec2(x,d)*.19,uTime*.55);
    col=uP[6]*(.25+.5*n)*(.8+.2*sin(d*.5+n*9.+x*.3));col+=uP[0]*c*(.35+.5*uLife);
    col+=hitLight(0.,s,1.)*exp(-abs(x)*.07)*.9;` });
  strip(w, { left: -4.7, right: 4.7, y: .0, clear: true, order: 3, paint: `
    float e=abs(x),ln=fwidth(x),c=caustic(vec2(x*.7,d*.35),uTime*.9);
    col=mix(uP[2],uP[1],.35)*.5+uP[4]*c*.22*(.4+uLife);a=.74;
    col+=uP[4]*.5*max(smoothstep(.05+ln,.02,abs(e-2.)),smoothstep(.05+ln,.02,e));
    float lit=step(s,uMeter*150.);col+=mix(uP[4],uP[3],lit)*smoothstep(.2+ln,.05,abs(e-4.5))*(1.+1.8*lit);
    col+=hitLight(x,s,0.);` });
  const rocks = [];
  for (let i = 0; i < 120; i++) { const side = i % 2 ? 1 : -1, k = 1.4 + r() * 4.4; rocks.push({ at: [side * (8 + r() ** 1.6 * 46), -7.4, i * 2.5 + r() * 2, r() * 6], size: [k, k * (.6 + r() * 1.1), k, 0], r: [r(), r(), r(), r()] }); }
  prop(w, { shape: new THREE.IcosahedronGeometry(1, 3), items: rocks, vertex: `float b=noise3(position*2.3+R.x*40.);q*=.66+.62*b;`, paint: `
    N=normalize(cross(dFdx(vW),dFdy(vW)));if(dot(N,V)<0.)N=-N;float up=sat(N.y*.5+.5),pol=smoothstep(.62,.8,noise3(vQ*3.1+vR.y*9.));
    vec3 c=mix(uP[5],uP[3],step(.55,vR.z));col=mix(uP[2],c,.35+.45*up)*(.35+.75*up);
    col+=mix(uP[4],uP[3],vR.w)*pol*(.2+1.5*uLife*(.4+.6*uPulse.x));col+=hitLight(0.,vS,1.)*(.25+pol);col+=uP[0]*caustic(vW.xz*.3,uTime*.6)*up*.16;` });
  const kelpShape = new THREE.PlaneGeometry(1, 1, 2, 16).translate(0, .5, 0), kelp = [];
  for (let i = 0; i < 112; i++) { const side = i % 2 ? 1 : -1; kelp.push({ at: [side * (10.5 + r() ** 1.3 * 36), -7.5, i * 2.68 + r() * 2, r() * 3], size: [.7 + r() * 1.1, 9 + r() * 24, 1, 0], r: [r(), r(), r(), r()] }); }
  prop(w, { shape: kelpShape, items: kelp, double: true, vertex: `float h=position.y;q.x+=(sin(uTime*1.1+h*4.5+R.x*20.)*1.5+uPulse.x*uLife*1.2*sin(h*9.))*h*(1.+uLife);q.z+=cos(uTime*.9+h*5.+R.y*20.)*1.1*h;q.x+=position.x*B.x*.5*sin(h*26.+R.z*9.);`,
    paint: `float h=vU.y,e=abs(vU.x)*2.;col=mix(uP[2],mix(uP[1],uP[4],.35),h)*(.55+.6*h);col+=mix(uP[4],uP[3],vR.w)*smoothstep(.72,1.,e)*(.15+1.1*uLife)*(.3+h);col+=hitLight(0.,vS,1.)*.7;` });
  const fish = new THREE.OctahedronGeometry(1, 0).scale(.34, .46, 1), tail = new THREE.ConeGeometry(.5, .75, 4).rotateX(-Math.PI / 2).scale(.22, 1, 1).translate(0, 0, 1.15), school = [];
  for (let i = 0; i < 640; i++) school.push({ at: [0, 0, r() * 300, 0], size: [.5 + r() * .5, .5 + r() * .5, .55 + r() * .5, 0], r: [r(), r(), r(), r()] });
  prop(w, { shape: join([fish, tail]), items: school, vertex: `
    s=mod(A.z-uCam*.45-uTime*2.,uLoop)-26.;float an=R.x*TAU+s*.045+uTime*(.5+.5*uLife),rad=9.+R.y*R.y*15.-2.2*uPulse.x*uLife;
    A.x=cos(an)*rad*1.3;A.y=5.+sin(an)*rad*.75;q.x+=sin(uTime*13.+R.z*30.-position.z*1.6)*.16*(position.z+.4);q.xy=rot(-.5*cos(an))*q.xy;q*=smoothstep(10.,34.,s);`,
    paint: `float sh=pow(sat(dot(reflect(-V,N),normalize(vec3(.2,1.,.3)))),4.);vec3 c=mix(uP[6],mix(uP[3],uP[4],step(.5,vR.w)),.25+.75*uLife);
    col=c*(.3+.5*sat(N.y*.5+.5))+vec3(1.)*sh*.9+c*uPulse.x*uLife*.7;` });
  const jelly = [];
  for (let i = 0; i < 30; i++) { const side = i % 2 ? 1 : -1, k = 1.7 + r() ** 2 * 5; jelly.push({ at: [side * (9 + k + r() * 22), 5 + r() * 22, i * 10 + r() * 5, r() * 6], size: [k, k, k, 0], r: [r(), r(), r(), r()] }); }
  prop(w, { shape: jellyShape(), items: jelly, glow: true, order: 6, vertex: `
    float ph=uTime*1.3+R.x*TAU,sq=.5+.5*sin(ph),hang=max(0.,-position.y),puls=mix(sq,uPulse.y,uLife*.7);
    float wide=1.+.2*(puls-.5)*(1.-step(.02,hang))*(1.2-position.y);q.xz*=wide*(hang>.02?1.:1.+.05*sin(atan(position.z,position.x)*12.)*(1.-sat(position.y*3.)));q.y*=1.-.16*(puls-.5);
    q.x+=sin(uTime*1.8+position.y*2.1+R.y*9.)*hang*.22*B.x;q.z+=cos(uTime*1.5+position.y*1.9+R.z*9.)*hang*.2*B.x;A.y+=sin(ph)*1.4;`,
    paint: `float hang=max(0.,-vU.y),fr=pow(1.-abs(dot(N,V)),1.6);vec3 c=mix(uP[3],uP[4],step(.5,vR.w));
    float an=atan(vU.z,vU.x),rib=.5+.5*cos(an*16.);col=hang>.03?c*.34*exp(-hang*.5):c*(.10+fr*1.05+rib*.10*sat(vU.y*2.))+vec3(1.,.9,1.)*pow(fr,5.)*.5;
    col*=.45+1.1*uLife+.6*uPulse.x;col+=hitLight(0.,vS,1.)*(.15+.5*fr);` });
  prop(w, { shape: whaleShape(), loop: 0, double: true, items: [{ at: [0, 0, 0, 0], size: [1, 1, 1, 0], r: [0, 0, 0, 0] }], vertex: `
    float go=fract(uStay/17.+.16),k=sat((2.-position.z)/24.);s=mix(128.,66.,go);A.x=mix(-92.,104.,go);A.y=10.+4.*sin(go*5.-.6);q*=1.25;
    q.y+=sin(uTime*1.5-position.z*.09)*(.5+5.*k*k);q.x+=sin(uTime*.5+position.z*.05)*2.*k;float flap=max(0.,abs(position.x)-4.)*step(position.z,12.)*step(-5.,position.z);q.y+=sin(uTime*1.5+1.)*flap*.32;yaw=1.22+.16*cos(go*6.);q.y+=q.z*.10*cos(go*5.-.6);`,
    paint: `float belly=smoothstep(.15,-.5,N.y)*step(-14.,vU.z),gro=.5+.5*sin(vU.x*6.5);float rim=pow(1.-abs(dot(N,V)),2.5);
    col=mix(uP[7]*(.9+1.5*sat(N.y*.5+.5)),mix(uP[6],vec3(1.),.35)*(.35+.35*gro),belly*.75*step(-2.,vU.z));
    col+=uP[0]*rim*1.0+uP[0]*caustic(vW.xz*.16,uTime*.6)*sat(N.y)*.35;
    float dots=smoothstep(.82,.9,noise3(vU*vec3(1.1,1.1,.8)))*(1.-belly);col+=mix(uP[3],uP[4],step(0.,sin(vU.z*.6)))*dots*(.3+2.2*uLife*(.35+.65*uPulse.x));col+=hitLight(0.,vS,1.)*.35;` });
  const bubbles = [];
  for (let i = 0; i < 260; i++) bubbles.push({ at: [(r() - .5) * 60, 0, r() * 150, 0], size: [.06 + r() ** 3 * .34, 0, 0, 0], r: [r() * 44, 2 + r() * 5, r(), 0] });
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), items: bubbles, loop: 150, glow: true, order: 7, fog: [70, 122], vertex: `q=vec3(position.xy*B.x*2.,0.);A.y=mod(R.x+uTime*R.y*(1.+2.*uPulse.x*uLife),44.)-8.;A.x+=sin(uTime*2.+R.z*30.)*.4;`,
    paint: `float l=length(vU.xy)*2.;col=uP[4]*(smoothstep(1.,.9,l)*smoothstep(.62,.95,l)*.8+smoothstep(.3,.1,length(vU.xy-vec2(-.16,.18))*2.)*.8)*.8;` });
  sky(w, `
    float up=d.y,a=atan(d.x,-d.z+.35);
    float ray=pow(noise(vec2(a*7.+uTime*.07,uTime*.06))*.6+noise(vec2(a*19.-uTime*.11,3.))*.5,3.)*smoothstep(-.35,.75,up)*(1.-smoothstep(.55,1.,up)*.3);
    col+=mix(uP[0],vec3(1.),.25)*ray*(.9+.6*uLife);
    if(up>.25){vec2 p=d.xz/up;col+=mix(uP[0],vec3(1.),.5)*caustic(p*2.2,uTime*.5)*smoothstep(.25,.8,up)*.9;}` );
  return w;
}
