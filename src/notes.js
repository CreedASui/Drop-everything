// Notes, held notes, the targets, the gate, and everything that bursts out of them.
// Drawn after the world and its color grade, so notes stay bright in a gray world.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { shared, glsl, SPEED, frameShape, rand } from './shaders.js';
import { LANES, ROWS } from './lanes.js';
import { ribbon as board, rings, wind } from './ribbon.js';
import { Bolts, ICE } from './bolts.js';

const MAX = 240, HOLDS = 64, BURSTS = 20, SPARKS = 18;

function copies(base, count, sizes) {
  const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, base.attributes[k]);
  const data = {}; for (const [k, n] of Object.entries(sizes)) { const a = new THREE.InstancedBufferAttribute(new Float32Array(count * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); data[k] = a; }
  g.instanceCount = 0; return { g, data };
}

// How far away something really is where the board winds through the sky, and how well notes at the far end can be seen.
const SIGHT = `float away(vec3 c,float s){return uWind.z>0.?mix(s,min(s,max(0.,length(c-uEye)-8.6)),uWind.z):s;}float seen(float s,float from){return smoothstep(uReach,mix(uReach*from,uReach-40.,uWind.z),s);}`;

export class Notes {
  constructor() {
    this.scene = new THREE.Scene();
    this.u = { uNow: { value: 0 }, uKeys: { value: new Array(LANES).fill(0) }, uPop: { value: new Array(LANES).fill(0) }, uFire: { value: new Array(LANES).fill(0) }, uBuild: { value: new THREE.Vector4(-1, -1, 0, 0) }, uGate: { value: -999 }, uDrop: { value: 99 }, uGood: { value: 0 }, uFlat: { value: 1 }, uReach: { value: 275 }, uWave: { value: 0 }, uVolt: { value: 0 }, tWorld: { value: null }, tNext: { value: null }, uTurn: { value: 0 }, uPx: { value: new THREE.Vector2(1, 1) }, uUp: { value: new THREE.Vector3(0, 1, 0) } };
    // Where the board winds through the sky, it hides the notes behind it. Everything else here is drawn on top of the picture of the world.
    this.sky = board(this.scene); this.hoops = rings(this.scene); this.wind = wind(this.scene); this.deep = []; this.behind = false;
    const make = (g, vertex, fragment, extra = {}) => {
      const m = new THREE.ShaderMaterial({ uniforms: { ...shared, ...this.u }, vertexShader: glsl + `uniform float uNow,uGate,uDrop,uGood,uFlat,uReach,uWave,uKeys[${LANES}],uPop[${LANES}],uFire[${LANES}];uniform vec4 uBuild;uniform vec3 uUp;` + SIGHT + vertex, fragmentShader: glsl + `uniform float uNow,uGate,uDrop,uGood,uFlat,uReach,uWave,uKeys[${LANES}],uPop[${LANES}],uFire[${LANES}];uniform vec4 uBuild;` + SIGHT + fragment, side: THREE.DoubleSide, ...extra });
      const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; this.scene.add(mesh); if (!m.depthTest) this.deep.push(m); return mesh;
    };
    const glow = { transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }, clear = { transparent: true, depthWrite: false, depthTest: false };
    const quad = new THREE.PlaneGeometry(1, 1);

    // A runway that keeps the road dark enough for the notes. It looks at the world behind it and only dims what is too bright,
    // most of all far away, where the notes are small. Each lane shows its color close to the line.
    make(new THREE.PlaneGeometry(1, 1, 2, 130), `varying vec2 vC;void main(){float s=mix(-30.,mix(uReach,uWind.x+8.,smoothstep(0.,.2,uWind.z)),uv.y*uv.y);vC=vec2((uv.x-.5)*(uRows*LW+1.3),s);gl_Position=projectionMatrix*viewMatrix*vec4(bend(vec3(vC.x,.05,s)),1.);}`,
      ICE + `varying vec2 vC;uniform float uVolt;uniform sampler2D tWorld,tNext;uniform float uTurn;uniform vec2 uPx;void main(){float s=vC.y,x=vC.x/LW+uRows*.5,l=clamp(floor(x),0.,uRows-1.),e=abs(fract(x)-.5)*2.,w=fwidth(x)*2.;vec3 c=uTrue[int(l)];float near=exp(-max(s,0.)*.045)*exp(min(s,0.)*.05);
       vec3 seen_=texture2D(tWorld,gl_FragCoord.xy*uPx).rgb;if(uTurn>.001)seen_=mix(seen_,texture2D(tNext,gl_FragCoord.xy*uPx).rgb,uTurn);float bright=dot(seen_,vec3(.25,.6,.15)),most=mix(.13,.038,smoothstep(3.,45.,s)),end=mix(uReach,uWind.x+8.,smoothstep(0.,.2,uWind.z)),a=max(.34,1.-most/max(bright,most))*smoothstep(end,end*.84,s)+.1*near;
       float sep=smoothstep(.985-w,1.,e)*.35*smoothstep(160.,20.,s);gl_FragColor=vec4((c*near*(.10+.14*e*e)+vec3(sep*.5))*.52/max(a,.3),a);
       // The rails beside it belong to the world. In chaos they turn cold, as far as the time that is left reaches.
       float r=abs(vC.x)-uRows*LW*.5;if(r>0.){float q=abs(r-.16),t=step(s,uMeter*150.),cover=smoothstep(.50,.24,q)*uVolt*smoothstep(end,end*.84,s);gl_FragColor=vec4(DEEP*exp(-q*9.)*(.30+.50*t)+ICE*smoothstep(.13,.05,q)*(.14+.80*t),cover);}}`, clear);

    // The carpet of light you hold on to during a build-up.
    const carpet = new THREE.PlaneGeometry(1, 1, 2, 90);
    this.carpet = make(carpet, `varying vec2 vC;varying float vS;void main(){float a=(uBuild.x-uNow)*uSpeed,b=(uBuild.y-uNow)*uSpeed;float s=mix(max(a,0.),max(b,0.),uv.y);vC=vec2(uv.x*2.-1.,(s-b));vS=s;gl_Position=projectionMatrix*viewMatrix*vec4(bend(vec3((uv.x-.5)*9.1,.07,s)),1.);}`,
      `varying vec2 vC;varying float vS;void main(){if(uBuild.y<uNow||uBuild.x-uNow>5.)discard;float e=abs(vC.x),ch=fract(vC.y*.085+e*.55+uTime*(1.+uBuild.w*2.)),p=smoothstep(.0,.12,ch)*smoothstep(.55,.3,ch);
       vec3 c=mix(uLane[laneOf(vC.x*.5+.5)],vec3(1.),.25+.55*uBuild.w);float on=mix(.16,.75,uBuild.z);
       gl_FragColor=vec4(c*(p*on*(.5+1.6*uBuild.w)+on*.14+smoothstep(.93,1.,e)*(.5+on))*smoothstep(260.,120.,vS),1.);}`, glow);

    // The gate. Let go when it reaches you.
    this.gate = make(frameShape(1, 1, .2, .034, 1.4), `varying vec3 vL;void main(){vL=position;vec3 c,r,u;float s=uGate-position.z;roadFrame(s,c,r,u);float k=1.+.04*sin(uTime*30.)*uBuild.w;vec3 w=c+r*position.x*11.6*k+u*(position.y*9.6*k+4.2);gl_Position=uGate<-20.||uGate>300.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(w,1.);}`,
      `varying vec3 vL;void main(){float a=atan(vL.y,vL.x)/TAU+.5;vec3 c=uLane[int(mod(a*uRows*4.+uTime*6.,uRows))];gl_FragColor=vec4(mix(c,vec3(1.),.35+.5*uBuild.z)*(1.1+1.5*uBuild.z+.6*uBuild.w)*mix(.42,1.,smoothstep(2.,46.,uGate)),1.);}`, glow);

    // Long notes.
    const ribbon = new THREE.PlaneGeometry(1, 1, 1, 96);
    this.holds = copies(ribbon, HOLDS, { iH: 4 });
    make(this.holds.g, `attribute vec4 iH;varying vec2 vC;varying float vL,vA,vS;void main(){float a=(iH.y-uNow)*uSpeed,b=(iH.z-uNow)*uSpeed;float s=mix(a,b,uv.y);vC=vec2(uv.x*2.-1.,s-a);vL=iH.x;vA=iH.w;vS=s;float wave=uWave*step(.5,iH.w);gl_Position=projectionMatrix*viewMatrix*vec4(bend(vec3(laneX(iH.x)+(uv.x-.5)*(.92+.5*wave)*BIG+sin(s*.62-uTime*17.)*.62*wave*smoothstep(0.,5.,s),.16+.45*wave*(.5+.5*sin(s*.62-uTime*17.+1.6)),s)),1.);}`,
      `varying vec2 vC;varying float vL,vA,vS;void main(){vec3 c=uLane[int(vL+.5)];float e=abs(vC.x),f=fract(vC.y*.12-uTime*2.*step(.5,vA)),p=smoothstep(.1,.0,abs(f-.5)-.1);if(vA<0.)c=vec3(.25);
       gl_FragColor=vec4(c*(.55+.5*p*max(vA,0.)+max(vA,0.)*(.6+1.1*uWave))+vec3(1.)*smoothstep(.72,.95,e)*.55*(vA<0.?.2:1.),.92*seen(vS,.74));}`, clear);

    // Chaos: lightning and shock waves. The notes are drawn over them.
    this.bolts = new Bolts(make, copies, glow); const volt = 'uniform float uVolt;' + ICE;

    // Targets on the line.
    const targets = copies(quad, LANES, { iL: 1 }); for (let i = 0; i < LANES; i++) targets.data.iL.array[i] = i; this.targets = targets.g;
    make(targets.g, `attribute float iL;varying vec2 vC;varying float vI;void main(){vC=position.xy*vec2(2.1,1.75);vI=iL;float p=uPop[int(iL+.5)];gl_Position=projectionMatrix*viewMatrix*vec4(bend(vec3(laneX(iL)+vC.x*BIG*(1.+.26*p),.1+.30*p,vC.y*(1.+.34*p))),1.);}`,
      volt + `varying vec2 vC;varying float vI;float box(vec2 p,vec2 b,float r){p=abs(p)-b+r;return length(max(p,0.))+min(max(p.x,p.y),0.)-r;}
       void main(){int i=int(vI+.5);float p=uPop[i],k=max(uKeys[i],.7*p),d=box(vC,vec2(.79,.56),.3),w=fwidth(d);vec3 c=uTrue[i];
       float ring=smoothstep(.085+w,.07,abs(d+.08)),fill=smoothstep(w,-w,d+.14);vec3 o=mix(c,vec3(1.),.08+.4*k)*ring*(1.25+k*1.2+.6*p)+mix(c,vec3(1.),.45*p*p*p)*fill*(k*1.1+.5*p)+ICE*ring*uVolt*(.10+.50*hash(floor(uTime*11.+vI*.4)+vI*9.));float a=max(ring,fill*(.62+.3*k))*step(d,.08);gl_FragColor=vec4(o+vec3(.01,.01,.03)*fill,a);}`, clear);

    // The line that fills outwards as the drop comes closer.
    make(quad.clone(), `varying vec2 vC;void main(){vC=position.xy*2.;gl_Position=uBuild.y<uNow-.02||uNow<uBuild.x?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(bend(vec3(position.x*9.4,.14,position.y*2.6)),1.);}`,
      `varying vec2 vC;void main(){float e=abs(vC.x),y=abs(vC.y),full=step(e,uBuild.w);float core=smoothstep(.16,.04,y),halo=exp(-y*4.5);gl_FragColor=vec4(mix(uLane[laneOf(vC.x*.5+.5)],vec3(1.),.6)*(core*1.9+halo*.7)*full*(.35+.65*uBuild.z),1.);}`, glow);

    // Notes: a dark edge first so they read on any background, then the note.
    const pill = new RoundedBoxGeometry(1.54, .6, 1.3, 4, .26);
    this.notes = copies(pill, MAX, { iN: 4 });
    // On a guitar, notes that need no strum wear a white halo.
    this.glow = false; this.wave = 0; this.halos = copies(quad, MAX, {}).g; this.halos.setAttribute('iN', this.notes.data.iN);
    make(this.halos, `attribute vec4 iN;varying vec2 vC;varying float vS;void main(){float s=(iN.y-uNow)*uSpeed;vec3 c,r,u;roadFrame(s,c,r,u);float far=1.+1.3*smoothstep(16.,210.,away(c,s));vS=s;vC=position.xy*vec2(3.5,3.5);roadFrame(s+vC.y*far,c,r,u);
       gl_Position=iN.w<.5?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(c+r*(laneX(iN.x)+vC.x*far*BIG)+u*.17,1.);}`,
      `varying vec2 vC;varying float vS;void main(){vec2 p=abs(vC)-vec2(.90,.80)+.36;float d=length(max(p,0.))+min(max(p.x,p.y),0.)-.36;gl_FragColor=vec4(vec3(1.)*(smoothstep(.16,.05,abs(d))*2.2+exp(-max(d,0.)*3.6)*.7)*seen(vS,.78),1.);}`, glow);
    const place = `attribute vec4 iN;varying vec3 vL,vN;varying float vI,vG,vS,vR;void main(){float s=(iN.y-uNow)*uSpeed;vL=position;vI=iN.x;vG=iN.z;vS=s;vR=fract(iN.y*7.31);vec3 c,r,u;roadFrame(s,c,r,u);float far=1.+1.3*smoothstep(16.,210.,away(c,s));`;
    make(this.notes.g, place + `vec3 q=position*far*vec3(1.13*BIG,1.,1.24);roadFrame(s-q.z,c,r,u);vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(c+r*(laneX(iN.x)+q.x)+u*(.12+q.y*.4),1.);}`,
      volt + `varying vec3 vL,vN;varying float vI,vG,vS,vR;void main(){gl_FragColor=vec4(mix(vec3(.004,.004,.02),ICE*.8,uVolt*(vG<-.5?0.:.20+.45*hash(floor(uTime*11.+vR)+vR*50.))*smoothstep(120.,50.,vS)),.8*seen(vS,.78));}`, clear);
    make(this.notes.g, place + `vec3 q=position*far*vec3(BIG,1.,1.);roadFrame(s-q.z,c,r,u);vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(c+r*(laneX(iN.x)+q.x)+u*(.42+q.y),1.);}`,
      volt + `varying vec3 vL,vN;varying float vI,vG,vS,vR;void main(){vec3 c=uLane[int(vI+.5)];float top=sat(vN.y),bar=smoothstep(.17,.11,abs(vL.z))*smoothstep(.48,.40,abs(vL.x))*top;
       vec3 o=c*(.55+1.5*top)+vec3(1.)*bar*1.1+c*pow(sat(1.-abs(vN.y)),2.)*.6;
       // In chaos sparks crawl over it.
       if(uVolt>0.){float k=floor(uTime*13.+vR*3.),z=abs(noise(vL.xz*vec2(2.3,3.1)+vec2(k*3.7+vR*40.,k*1.9))-.5);o+=ICE*uVolt*smoothstep(95.,30.,vS)*smoothstep(.060,.0,z)*(.15+.60*top);}
       if(vG<-.5)o=vec3(.16)*(.5+top);gl_FragColor=vec4(o,seen(vS,.78));}`, { transparent: true });

    // What happens when a note lands. Its target kicks (see above), the note itself bursts open, a ring runs over the road, a flame
    // shoots up and sparks fly. A perfect hit also flashes like a star. iB: lane, time, strength, a random number.
    const r = rand(33), bits = [];
    this.rings = copies(quad, BURSTS, { iB: 4 }); this.pops = copies(pill, BURSTS, {}).g; this.pops.setAttribute('iB', this.rings.data.iB);
    make(this.pops, `attribute vec4 iB;varying vec3 vN,vL;varying vec4 vB;void main(){float g=uNow-iB.y,k=g/.13,e=1.-exp(-g*20.);vB=vec4(iB.x,k,iB.zw);vN=normal;vL=position;vec3 q=position*vec3(BIG*(1.+.42*e),1.-.6*min(k,1.),1.+.65*e)*(.55+.45*iB.z),c,r,u;roadFrame(-q.z,c,r,u);
       gl_Position=g<0.||k>1.||iB.z<.4?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(c+r*(laneX(iB.x)+q.x)+u*(.42+q.y+.35*e),1.);}`,
      `varying vec3 vN,vL;varying vec4 vB;void main(){float f=(1.-vB.y)*(1.-vB.y),edge=pow(1.-abs(vN.y),1.5);vec3 c=uLane[int(vB.x+.5)];gl_FragColor=vec4(mix(c,vec3(1.),.5*f*edge)*(.10+1.25*edge)*f*mix(.6,1.,uFlat),1.);}`, glow);
    make(this.rings.g, `attribute vec4 iB;varying vec2 vC;varying vec4 vB;void main(){float g=(uNow-iB.y);vC=position.xy*2.;vB=vec4(iB.x,g,iB.zw);float k=mix(1.8,3.2+2.2*iB.z,1.-exp(-g*12.));gl_Position=g<0.||g>.36||iB.z<.4?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(bend(vec3(laneX(iB.x)+position.x*k*BIG,.2,position.y*k*.9)),1.);}`,
      `varying vec2 vC;varying vec4 vB;void main(){float l=length(vC),f=1.-vB.y/.36,ring=smoothstep(.035+.07*f,.0,abs(l-.86))+.35*smoothstep(.04,.0,abs(l-.60))*step(.9,vB.z);vec3 c=uLane[int(vB.x+.5)];gl_FragColor=vec4((mix(c,vec3(1.),.15)*ring*1.25+c*exp(-l*l*5.)*.9*f)*f*f*(.50+.50*vB.z),1.);}`, glow);
    // The flame: bright at the target and thin above it, so the next notes stay visible behind it. The better the player does, the higher it goes.
    make(this.rings.g, `attribute vec4 iB;varying vec2 vC;varying vec4 vB;void main(){float g=uNow-iB.y,life=.20+.14*iB.z;vC=vec2(position.x*2.,position.y+.5);vB=vec4(iB.x,g/life,iB.zw);vec3 p=bend(vec3(laneX(iB.x),.1,0.));float tall=(1.1+3.1*iB.z)*(1.-exp(-g*26.))*(.85+.5*uLife);p+=vec3(position.x*(1.7+.7*iB.z)*BIG,0.,0.)+uUp*(position.y+.5)*tall;gl_Position=g<0.||g>life||iB.z<.4?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);}`,
      `varying vec2 vC;varying vec4 vB;void main(){float y=vC.y,f=1.-vB.y,n=noise(vec2(vC.x*2.3+vB.w*31.,y*2.6-vB.y*5.+vB.w*17.))*.65+noise(vec2(vC.x*5.+vB.w*9.,y*6.-vB.y*9.))*.35,w=(1.-y)*.85+.05,b=smoothstep(1.,.05,abs(vC.x+(n-.5)*1.3*y)/w)*(1.-y)*smoothstep(.15,.55,n+.55-y*.7);vec3 c=uLane[int(vB.x+.5)];gl_FragColor=vec4(mix(c,vec3(1.),smoothstep(.45,1.,b)*.8)*b*f*(1.1+1.2*vB.z)*uFlat,1.);}`, glow);
    make(this.rings.g, `attribute vec4 iB;varying vec2 vC;varying vec4 vB;void main(){float g=uNow-iB.y,k=g/.12;vC=position.xy*2.;vB=vec4(iB.x,k,iB.zw);vec3 p=bend(vec3(laneX(iB.x),.55,0.));vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),U=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);p+=(R*position.x+U*position.y)*6.4*(.55+.45*min(1.,k*3.));gl_Position=g<0.||k>1.||iB.z<.9?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);}`,
      `varying vec2 vC;varying vec4 vB;void main(){vec2 a=abs(vC);float f=(1.-vB.y)*(1.-vB.y),s=exp(-a.y*42.)*exp(-a.x*3.6)+exp(-a.x*42.)*exp(-a.y*4.4)+.35*exp(-dot(vC,vC)*40.);vec3 c=uLane[int(vB.x+.5)];gl_FragColor=vec4(mix(c,vec3(1.),.55)*s*f*1.5*uFlat,1.);}`, glow);
    // While a long note is held, its target burns and throws sparks.
    make(targets.g, `attribute float iL;varying vec2 vC;varying float vI,vF;void main(){vF=uFire[int(iL+.5)];vI=iL;vC=vec2(position.x*2.,position.y+.5);vec3 p=bend(vec3(laneX(iL),.1,0.));float tall=(2.2+.5*sin(uNow*23.+iL*2.)+1.2*uWave)*vF*(.85+.5*uLife);p+=vec3(position.x*2.5*BIG,0.,0.)+uUp*(position.y+.5)*tall;gl_Position=vF<.02?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);}`,
      `varying vec2 vC;varying float vI,vF;void main(){float y=vC.y,t=uNow,n=noise(vec2(vC.x*2.1+vI*7.,y*2.4-t*7.))*.65+noise(vec2(vC.x*4.6-vI*5.,y*5.-t*12.))*.35,w=(1.-y)*.8+.05,b=smoothstep(1.,.05,abs(vC.x+(n-.5)*1.2*y)/w)*(1.-y)*smoothstep(.2,.6,n+.5-y*.7),base=exp(-dot(vec2(vC.x*1.5,y*5.),vec2(vC.x*1.5,y*5.)));vec3 c=uLane[int(vI+.5)];gl_FragColor=vec4(mix(c,vec3(1.),smoothstep(.45,1.,b)*.7+.12*base)*(b*1.35+base*.7)*vF*mix(.5,1.,uFlat),1.);}`, glow);
    for (let i = 0; i < SPARKS; i++) bits.push(r(), r(), r(), r());
    const spark = new THREE.PlaneGeometry(1, 1); this.sparks = copies(spark, BURSTS * SPARKS, { iB: 4, iR: 4 }); this.sparks.data.iR.array.forEach((_, i, a) => a[i] = bits[i % bits.length]);
    make(this.sparks.g, `attribute vec4 iB,iR;varying vec2 vC;varying vec4 vB;void main(){float g=uNow-iB.y,life=(.30+.45*iR.w)*(.45+.55*iB.z);vC=position.xy*2.;vB=vec4(iB.x,g/life,iB.zw);float rr=fract(iR.x+iB.w*7.13),ry=fract(iR.y+iB.w*3.71);vec3 v=vec3((rr-.5)*17.,5.+ry*14.,(iR.z-.3)*-11.)*(.35+.65*iB.z);vec3 p=vec3(laneX(iB.x),.4,0.)+v*g+vec3(0.,-22.*g*g,0.);
       vec2 dir=normalize(v.xy+vec2(0.,-44.*g));vec2 q=position.x*dir*(.5+.3*iR.y)+position.y*vec2(-dir.y,dir.x)*.11;gl_Position=g<0.||g>life||(iB.z<.4&&iR.w>.4)?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p+vec3(q,0.),1.);}`,
      `varying vec2 vC;varying vec4 vB;void main(){float f=1.-vB.y;gl_FragColor=vec4(mix(uLane[int(vB.x+.5)],vec3(1.),.5)*smoothstep(1.,.2,length(vC))*f*2.6,1.);}`, glow);

    // The drop itself: a low wave of light leaving down the road, and a storm of sparks.
    make(new THREE.PlaneGeometry(1, 1, 24, 4), `varying vec2 vC;void main(){vC=vec2(position.x*2.,position.y*2.);float s=uDrop*230.+position.y*16.;gl_Position=uDrop>1.1||uGood<.5?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(bend(vec3(position.x*(30.+uDrop*60.),.3,s)),1.);}`,
      `varying vec2 vC;void main(){float f=exp(-uDrop*2.6),e=exp(-vC.y*vC.y*9.)*(1.-vC.x*vC.x);vec3 c=uLane[laneOf(vC.x*.5+.5)];gl_FragColor=vec4(mix(c,vec3(1.),.4)*e*f*1.5*uFlat,1.);}`, glow);
    const storm = copies(spark, 260, { iR: 4 }); storm.data.iR.array.forEach((_, i, a) => a[i] = r()); storm.g.instanceCount = 260;
    make(storm.g, `attribute vec4 iR;varying vec2 vC;varying float vF,vL;void main(){float life=.7+iR.w*1.1,g=uDrop;vC=position.xy*2.;vF=1.-g/life;vL=floor(iR.x*(uRows-.01));float a=(iR.x-.5)*3.5;vec3 v=vec3(sin(a)*(14.+iR.y*26.),9.+iR.z*24.,-cos(a)*iR.y*34.);vec3 p=vec3((iR.x-.5)*8.,.4,0.)+v*(1.-exp(-g*2.2))/2.2*1.5+vec3(0.,-9.*g*g,0.);
       vec2 dir=normalize(v.xy*exp(-g*2.2)+vec2(0.,-12.*g));vec2 q=position.x*dir*(.45+1.1*exp(-g*4.))+position.y*vec2(-dir.y,dir.x)*.13;gl_Position=g>life||uGood<.5?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p+vec3(q,0.),1.);}`,
      `varying vec2 vC;varying float vF,vL;void main(){gl_FragColor=vec4(mix(uLane[int(vL+.5)],vec3(1.),.12)*smoothstep(1.,.15,length(vC))*vF*2.3*uFlat,1.);}`, glow);
    this.bursts = []; this.key = new Array(LANES).fill(0); this.fire = new Array(LANES).fill(0); this.spat = new Array(LANES).fill(-9);
  }

  burst(lane, t, strength) { this.bursts.push([lane, t, strength, Math.random()]); if (this.bursts.length > BURSTS) this.bursts.shift(); }

  // Copy what the judge knows into the buffers the shaders read.
  update({ now, dt, judge, drop, gateAt, calm }) {
    const u = this.u; u.uNow.value = now; if (this.behind !== this.sky.visible) { this.behind = this.sky.visible; for (const m of this.deep) m.depthTest = this.behind; } this.targets.instanceCount = ROWS; u.uWave.value = this.wave; u.uFlat.value = calm ? .35 : 1; u.uDrop.value = drop.age; u.uGood.value = drop.good ? 1 : 0;
    this.key = this.key.map((k, i) => judge.keys[i] !== null ? 1 : Math.max(0, k - dt * 7)); u.uKeys.value = this.key;
    u.uPop.value.fill(0); for (const [lane, t, power] of this.bursts) if (now >= t && power > .4) u.uPop.value[lane] = Math.max(u.uPop.value[lane], power * Math.exp(-(now - t) * 11));
    u.uFire.value = this.fire = this.fire.map((v, i) => { const on = judge.holding?.[i] ? 1 : 0; if (on && Math.abs(now - this.spat[i]) > .075) { this.spat[i] = now; this.burst(i, now, .36); } return v + (on - v) * Math.min(1, dt * (on ? 20 : 10)); });
    const d = judge.showing;
    if (d) { const held = judge.state.build?.held ? 1 : 0; u.uBuild.value.set(d.start, d.t, u.uBuild.value.z + (held - u.uBuild.value.z) * Math.min(1, dt * 16), Math.min(1, Math.max(0, (now - d.start) / (d.t - d.start)))); } else u.uBuild.value.set(-9, -9, 0, 0);
    u.uGate.value = gateAt === null ? -999 : (gateAt - now) * SPEED;
    this.bolts.update({ now, dt, judge, calm, speed: SPEED, from: Math.max(0, judge.next - 12), bursts: this.bursts }); u.uVolt.value = this.bolts.volt * (calm ? .3 : 1);
    const N = this.notes.data.iN.array, H = this.holds.data.iH.array, far = now + u.uReach.value / SPEED; let n = 0, h = 0;
    for (let i = Math.max(0, judge.next - 12); i < judge.notes.length; i++) {
      const q = judge.notes[i]; if (q.t > far) break;
      if (q.hold && q.state !== 1 && q.t + q.hold > now - .3 && h < HOLDS) { const on = q.state === 2; H.set([q.lane, on ? Math.max(now, q.t) : q.t, q.t + q.hold, on ? 1 : q.state === -1 ? -1 : 0], h++ * 4); }
      if (q.state === 0 || (q.state === -1 && q.t > now - .5)) { if (n < MAX) N.set([q.lane, q.t, q.state, this.glow && q.white ? 1 : 0], n++ * 4); }
    }
    this.notes.g.instanceCount = this.halos.instanceCount = n; this.notes.data.iN.needsUpdate = true; this.holds.g.instanceCount = h; this.holds.data.iH.needsUpdate = true;
    const R = this.rings.data.iB.array, S = this.sparks.data.iB.array; this.bursts.forEach((b, i) => { R.set(b, i * 4); for (let k = 0; k < SPARKS; k++) S.set(b, (i * SPARKS + k) * 4); });
    this.rings.g.instanceCount = this.pops.instanceCount = this.bursts.length; this.sparks.g.instanceCount = this.bursts.length * SPARKS; this.rings.data.iB.needsUpdate = this.sparks.data.iB.needsUpdate = true;
  }
}
