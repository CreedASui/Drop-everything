// Chaos makes the board electric. Lightning jumps from note to note, crawls along the rails and over the line, every hit sends a bolt up its
// lane, and shock waves run away down the road, where they throw up whatever floats there (see loose.js). When chaos is ready, the rails shimmer.
import * as THREE from 'three';
import { LANES, laneX } from './lanes.js';
import { WAVE, LANDED } from './loose.js';

export const BOLTS = 72;
const RAIL = 4.62, PIECE = 21, HIT = .26, FAR = 120, frac = x => x - Math.floor(x);

// Every bolt at this moment: { kind, from: [x, distance], to, power, seed: its shape, lanes: its colors (-1: ice), jag: how wild, wide, high: how far it bows up }.
// A bolt keeps its shape for a moment, fades, and strikes again somewhere else.
export function strikes({ now, notes, from = 0, bursts, volt, ready, speed, calm }) {
  const list = [], rate = calm ? 3 : 11, strong = (calm ? .32 : 1) * volt, n = key => now * rate + key * .618034, roll = (key, k = 0) => frac(Math.sin(Math.floor(n(key)) * 12.9898 + key * 78.233 + k * 37.719) * 43758.5453), fade = key => calm ? .8 : (1 - .65 * frac(n(key)));
  if (volt > .01) {
    for (const [lane, t, power, r] of bursts) { const age = now - t; if (age < 0 || age > HIT || power < .4 || list.length > 15) continue; for (const k of calm ? [0] : [0, 1]) list.push({ kind: 'hit', from: [laneX(lane), .5], to: [laneX(lane), Math.min(FAR * .8, 16 + age * WAVE * 1.7)], power: 1.5 * power * (1 - age / HIT) ** 1.5 * strong, seed: frac(r + k * .37 + (calm ? 0 : Math.floor(age * 22) * .71)), lanes: [lane, lane], jag: .75 + .5 * k, wide: .34, high: .2 }); }
    for (const [k, y] of [[0, 0], [1, .5]]) list.push({ kind: 'line', from: [-RAIL, y], to: [RAIL, -y], power: .9 * fade(k) * strong, seed: roll(k), lanes: [-1, -1], jag: .8, wide: .24, high: .1 });
    for (const side of [-1, 1]) for (let i = 0; i < 6; i++) { const key = 10 + i * 2 + side, at = -7 + i * PIECE; list.push({ kind: 'rail', from: [side * RAIL, at], to: [side * RAIL, at + PIECE], power: (1 - i * .09) * fade(key) * strong, seed: roll(key), lanes: [-1, -1], jag: .55, wide: .26, high: .12 }); }
    let was = null, k = 0; for (let i = from; i < notes.length && list.length < BOLTS; i++) {
      const q = notes[i], s = (q.t - now) * speed; if (s > FAR) break; if (q.state !== 0 || s < 0) continue;
      // Not every gap all the time: one strikes here, then one there.
      if (was && roll(40 + k, 1) > (calm ? 0 : .30)) list.push({ kind: 'note', from: [laneX(was.lane), (was.t - now) * speed], to: [laneX(q.lane), s], power: fade(40 + k) * strong, seed: roll(40 + k), lanes: [was.lane, q.lane], jag: .9, wide: .24, high: Math.min(1.1, .25 + .035 * (q.t - was.t) * speed) }); was = q; k++;
    }
  } else if (ready > .01) for (const side of [-1, 1]) for (let i = 0; i < 7; i++) list.push({ kind: 'shimmer', from: [side * RAIL, -7 + i * PIECE], to: [side * RAIL, -7 + (i + 1) * PIECE], power: ready * (calm ? .5 : 1), seed: .5, lanes: [-1, -1], jag: 0, wide: .42, high: 0 });
  return list;
}

export const ICE = `const vec3 ICE=vec3(.36,.80,1.),DEEP=vec3(.13,.30,1.);`;      // cold light. White belongs to the notes

// The shapes of the lightning and the shock waves. `make` is the one in notes.js, and `copies` too.
export class Bolts {
  constructor(make, copies, glow) {
    const line = this.line = copies(new THREE.PlaneGeometry(1, 1, 1, 20), BOLTS, { iP: 4, iQ: 4, iR: 4 });
    make(line.g, ICE + `attribute vec4 iP,iQ,iR;varying vec2 vC;varying vec3 vA,vB;varying vec4 vQ;varying float vS;
      // A line with corners in random places, big ones and small ones.
      float jag(float t,float r){float v=0.,a=1.,f=4.;for(int i=0;i<3;i++){float k=t*f+r*13.,n=floor(k);v+=a*(mix(hash(n+r*91.),hash(n+1.+r*91.),fract(k))-.5);f*=2.3;a*=.55;}return v;}
      vec3 spot(float t){vec2 d=iP.zw-iP.xy,o=normalize(vec2(-d.y,d.x)+1e-5);float e=4.*t*(1.-t),pin=iR.w>.5?.35+.65*min(1.,e*2.):min(1.,e*2.2);vec2 p=mix(iP.xy,iP.zw,t)+o*jag(t,iQ.y)*iR.x*pin;return bend(vec3(p.x,.46+iR.z*e+.55*abs(jag(t+5.,iQ.y))*iR.x*pin,p.y));}
      void main(){float t=uv.y,e=t<.95?.03:-.03;vec3 a=(viewMatrix*vec4(spot(t),1.)).xyz,b=(viewMatrix*vec4(spot(t+e),1.)).xyz;vec2 d=normalize((b.xy/max(-b.z,.1)-a.xy/max(-a.z,.1))*sign(e)+1e-6);
       a.xy+=vec2(-d.y,d.x)*position.x*2.*max(iR.y,-a.z*.0060);vC=vec2(position.x*2.,t);vQ=iQ;vS=mix(iP.y,iP.w,t);vA=iQ.z<-.5?DEEP:uLane[int(iQ.z+.5)];vB=iQ.w<-.5?DEEP:uLane[int(iQ.w+.5)];gl_Position=iQ.x<.01||-a.z<.2?vec4(2.,2.,2.,1.):projectionMatrix*vec4(a,1.);}`,
      ICE + `varying vec2 vC;varying vec3 vA,vB;varying vec4 vQ;varying float vS;void main(){float x=abs(vC.x),core=smoothstep(.26,.05,x),halo=exp(-x*x*7.)*(1.-x);vec3 c=mix(vA,vB,vC.y);float shine=1.;
       if(vQ.y>.4999&&vQ.y<.5001&&vQ.z<-.5){float run=exp(-fract(-vS*.016+uBar*2.)*4.5),spark=step(.90,hash(floor(vS*1.7)+floor(uTime*7.)*3.1));shine=.16+1.5*run+.5*spark*(1.-x);}
       gl_FragColor=vec4((mix(c,ICE,.20)*halo*.70+mix(ICE,c,.22)*core*1.15)*vQ.x*shine*smoothstep(150.,70.,vS),1.);}`, glow);
    // Shock waves. Number 4 is the big one that switches gravity off, and number 5 the one when everything hits the ground.
    const wave = this.wave = copies(new THREE.PlaneGeometry(1, 1, 44, 6), 6, { iW: 1 }); for (let i = 0; i < 6; i++) wave.data.iW.array[i] = i;
    make(wave.g, `attribute float iW;uniform vec4 uGravity,uShocks;varying vec2 vC;varying vec2 vF;void main(){float age=iW<3.5?uShocks[int(iW+.5)]:iW<4.5?uGravity.y:uGravity.z-${LANDED.toFixed(2)},big=iW<3.5?0.:1.,half_=mix(7.,13.,big)+age*mix(24.,60.,big),x=position.x*2.*half_,s=age*${WAVE.toFixed(1)}+(position.y-.5)*mix(5.,11.,big)-x*x*.9/half_;
       vC=position.xy*2.;vF=vec2(exp(-age*mix(2.6,1.7,big))*(iW>4.5?.45:mix(.62,1.15,big)),iW);bool on=uGravity.x>0.&&age>0.&&age<1.3&&(iW>4.5||uGravity.z<0.);float crest=exp(-pow((position.y-.18)*4.5,2.));
       gl_Position=!on||s<-4.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(bend(vec3(x,.2+crest*mix(.7,1.7,big)*exp(-age*1.5),s)),1.);}`,
      ICE + `varying vec2 vC;varying vec2 vF;void main(){float y=vC.y*.5+.5,front=smoothstep(.50,.70,y)*smoothstep(.76,.70,y),tail=pow(y/.72,3.)*step(y,.72),side=1.-vC.x*vC.x;vec3 c=vF.y>4.5?vec3(.55,.60,.72):mix(DEEP,ICE,.45);gl_FragColor=vec4((mix(c,ICE,step(vF.y,4.5)*.6)*front*1.25+c*tail*.34)*side*side*vF.x*uFlat,1.);}`, glow); wave.g.instanceCount = 6;
    this.volt = this.ready = 0;
  }

  update({ now, dt, judge, calm, speed, from, bursts }) {
    const c = judge.chaos, full = judge.state.meter >= .5 && !judge.onFire(now) && !judge.state.build ? 1 : 0; this.volt = !c || now < c.from ? 0 : now < c.until ? Math.min(1, (now - c.from) * 9) : Math.max(0, 1 - (now - c.until) * 5); this.ready = dt ? this.ready + (full - this.ready) * Math.min(1, dt * 5) : full;
    const list = strikes({ now, notes: judge.notes, from, bursts, volt: this.volt, ready: this.ready, speed, calm }), { iP, iQ, iR } = this.line.data; list.forEach((b, i) => { iP.array.set([...b.from, ...b.to], i * 4); iQ.array.set([b.power, b.seed, ...b.lanes], i * 4); iR.array.set([b.jag, b.wide, b.high, b.kind === 'rail' ? 1 : 0], i * 4); }); this.line.g.instanceCount = Math.max(1, list.length); if (!list.length) iQ.array[0] = 0; iP.needsUpdate = iQ.needsUpdate = iR.needsUpdate = true;
  }
}
