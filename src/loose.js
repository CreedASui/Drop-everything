// Chaos switches gravity off. Everything beside the road lifts off and floats, and when chaos is over it all comes down again.
// This file knows how things rise and fall, and which things take part. It doesn't draw.
import * as THREE from 'three';

export const PULL = 52;                // how hard gravity pulls, in road units per second per second
export const REST = 1.35;              // this long after gravity came back, everything lies still again
export const LANDED = .40;             // and this long after it came back, most of it hits the ground
export const WAVE = 165;               // how fast a shock wave runs down the road. The light of the player's hits runs just as fast
const HIGHEST = PULL / 8;              // from up here it takes exactly half a second to come down

// How high something still is, `t` seconds after it was let go at height `h`: a free fall and two bounces. `e` says how much speed each bounce keeps.
export function fall(h, t, e) {
  let T = Math.sqrt(2 * h / PULL); if (t < T) return h - PULL * t * t / 2; t -= T;
  for (let i = 0; i < 2; i++) { T *= e; if (t < 2 * T) return PULL * t * (T - t / 2); t -= 2 * T; } return 0;
}

// The way up, from 0 to 1: slow at first, and then as if through water.
export const lifted = (t, slow) => t > 0 ? 1 - (1 + t / slow) * Math.exp(-t / slow) : 0;

// Both for the graphics card. `w` is the weight of a thing, from 0 to 1.
export const MOTION = /* glsl */`
float slow_(float w){return .24+.60*w;}
float keeps_(float w){return .56-.38*w;}
float lifted_(float t,float slow){t=max(t,0.)/slow;return 1.-(1.+t)*exp(-t);}
float fall_(float h,float t,float e){float T=sqrt(2.*h/${PULL.toFixed(1)});if(t<T)return h-${(PULL / 2).toFixed(1)}*t*t;t-=T;for(int i=0;i<2;i++){T*=e;if(t<2.*T)return ${PULL.toFixed(1)}*t*(T-.5*t);t-=2.*T;}return 0.;}
`;

// Moves one copy of something. It changes A, its place, and turns q and n around its middle.
// iD: its middle, seen from its place, and how far it turns (more than 6: it tumbles all the way around).
// iE: how high it floats (below 0: it's a reflection and does everything upside down, 0: it never moves), a random number plus how freely it may turn
// (0: only along the road, 31: any way it likes), how far it has to get out of the way of the road, and its weight. uGravity: is anything loose, seconds since gravity went away, and since it came back (below 0 before that).
// uShocks: how long ago the last four shock waves left.
export const WEIGHTLESS = MOTION + /* glsl */`
attribute vec4 iD,iE; uniform vec4 uGravity,uShocks;
void weightless_(inout vec4 A,inout vec3 q,inout vec3 n,float s){
 float high=abs(iE.x)*(1.-smoothstep(170.,250.,s)); if(uGravity.x<=0.||high<.01)return; float was=A.x+q.x;
 float flip=sign(iE.x),r=fract(iE.y),free_=floor(iE.y)/31.,w=iE.w,light=1.-w,back=uGravity.z,slow=slow_(w),
  t=max(0.,uGravity.y-max(back,0.)-max(s,0.)/${WAVE.toFixed(1)}-.35*fract(r*7.31)),up=lifted_(t,slow),h=high*up,T=sqrt(2.*h/${PULL.toFixed(1)}),
  k=back>0.?max(0.,1.-back/max(T,.001)):1.,free=up*k;      // k: 1 while it floats, and from 1 to 0 while it falls
 // It tumbles, or it sways when it's big. While it falls it turns on, until it is upright just when it lands.
 float a=iD.w>6.?(.75+.85*fract(r*3.77))*(t-slow*(1.-exp(-t/slow)))*(r<.5?-1.:1.):iD.w*sin(t*(.9+.5*fract(r*5.3))+r*40.)*up;a=mix(6.2831853*floor(a/6.2831853+.5),a,k);
 if(back>T)a+=.20*light*exp(-(back-T)*6.)*sin((back-T)*19.)*(r<.5?-1.:1.);
 // Shock waves throw it up as they pass, it bobs on the beat, and the board drags it along when it rushes by.
 float kick=0.,wake=smoothstep(20.,-8.,s)*free*light,side=A.x<0.?-1.:1.;for(int i=0;i<4;i++){float x=(uShocks[i]-s/${WAVE.toFixed(1)})/.17;if(x>0.)kick+=x*exp(1.-x);}
 h=(back>0.?fall_(h,back,keeps_(w)):h)+free*k*(kick*(.25+2.1*light*light)+(.12+.38*light)*sin(6.2831853*(uBar*2.+floor(r*2.)*.5)));a+=(kick*.35*free+wake*1.7)*light*light*(r<.5?-1.:1.);
 vec3 o=iD.xyz;float y=free_*sin(r*40.);vec3 x=normalize(vec3(sqrt(1.-y*y),.40*free_*sin(r*91.),y));float c=cos(a),z=sin(a);vec3 m=x*(1.-c);mat3 M=mat3(m.x*x.x+c,m.x*x.y+x.z*z,m.x*x.z-x.y*z,m.y*x.x-x.z*z,m.y*x.y+c,m.y*x.z+x.x*z,m.z*x.x+x.y*z,m.z*x.y-x.x*z,m.z*x.z+c);
 q.y*=flip;n.y*=flip;q=M*(q-o)+o;n=M*n;q.y*=flip;n.y*=flip;
 A.x+=iE.z*free+side*wake*1.8+.5*light*free_*sin(t*.8+r*30.)*free;A.y+=flip*h;q.z+=(.4+.5*light)*sin(t*.63+r*50.)*free;
 // Whatever happens, no point of it comes over the board: never closer to the middle of the road than 5.2, or than it was before.
 float in_=was<0.?-1.:1.;q.x=in_*max(in_*(A.x+q.x),min(5.2,abs(was)))-A.x;
}
`;

// Where gravity is at the moment: [is anything loose, seconds since it went away, seconds since it came back]. Whoever starts chaos again while
// everything is still falling has to wait until it has landed.
export function gravity(chaos, now) {
  if (!chaos || now < chaos.from) return [0, 0, 0]; const last = chaos.last, free = last ? last.until + REST : chaos.from; if (last && now < free) return [1, now - last.from, now - last.until];
  const from = Math.max(chaos.from, free), until = Math.max(chaos.until, from); return now > until + REST ? [0, 0, 0] : [1, now - from, now - until];
}

// What a thing does depends on its size, which is the side of a cube with as much room in it. Small things fly high and tumble. Big ones are slow and only sway.
export const nature = size => ({ weight: size / (size + 6), high: HIGHEST * (1 - .5 * size / (size + 12)), turn: size < 4.5 ? 9 : Math.min(.55, 2.6 / size) });

// Decide for every copy of everything in a world whether it floats. What reaches over the road stays where it is, so nothing ever comes down on the notes.
// What stands in one and the same place moves as one piece, and light goes along with the solid thing it shines on, if it isn't much bigger than that.
// Shadows, smoke and everything else you can see through stays. tests/browser/loose.mjs looks at the result with the real shaders.
const EDGE = 4.9, BESIDE = 5.8, ASIDE = 2.6;      // how far the board reaches to the side, how far from the middle of the road something has to be, and how far it may move away from it
export function loosen(world) {
  const things = [], places = new Map(), key = (x, z) => `${x.toFixed(2)} ${z.toFixed(2)}`;
  for (const mesh of world.scene.children) {
    const g = mesh.geometry, A = g.attributes.iA?.array; if (!A) continue; g.boundingBox || g.computeBoundingBox(); const B = g.attributes.iB.array, { min, max } = g.boundingBox, code = mesh.material.vertexShader, clear = mesh.material.transparent, own = mesh.userData.fixed || /\bq=position(?!\*B\.xyz)/.test(code.split('float yaw=A.w;')[1]);      // own: what a world throws by itself, or makes up as it goes, keeps its own way
    const flips = code.split('q.y=-q.y').length - 1, list = Array.from({ length: A.length / 4 }, (_, i) => {
      const [x, y, z, yaw] = A.slice(i * 4, i * 4 + 4), [bx, by, bz] = B.slice(i * 4, i * 4 + 3), c = Math.cos(yaw), s = Math.sin(yaw), mx = (min.x + max.x) / 2 * bx, mz = (min.z + max.z) / 2 * bz, ex = Math.abs((max.x - min.x) / 2 * bx), ey = Math.abs((max.y - min.y) / 2 * by), ez = Math.abs((max.z - min.z) / 2 * bz);
      const wide = Math.abs(c) * ex + Math.abs(s) * ez, deep = Math.abs(s) * ex + Math.abs(c) * ez, middle = [x + c * mx + s * mz, y + (min.y + max.y) / 2 * by, z + s * mx - c * mz];
      return { i, x, y, z, flips, middle, half: [wide, ey, deep], size: Math.cbrt(Math.max(.1, ex) * Math.max(.1, ey) * Math.max(.1, ez)) * 2, own: null };
    });
    things.push([mesh, clear, list, own]); if (!clear && !own) for (const t of list) { const k = key(t.x, t.z), all = places.get(k); all ? all.push(t) : places.set(k, [t]); }
  }
  // The biggest thing in a place leads. If that one reaches over the road, everything there stays. `long` and `wide`: how far its pieces reach from its middle.
  const loose = [], reach = (own, t, more = 1) => { const [x, y, z] = [0, 1, 2].map(k => Math.abs(t.middle[k] - own.middle[k]) + t.half[k] * more); own.wide = Math.max(own.wide || 0, x); own.long = Math.max(own.long || 0, Math.hypot(y, z)); };
  for (const all of places.values()) {
    for (const t of all) t.mirror = all.some(o => o.flips < t.flips && o.size === t.size); const lead = all.reduce((a, t) => t.size > a.size || t.size === a.size && t.flips < a.flips ? t : a), [wide, tall] = lead.half, x = Math.abs(lead.middle[0]);
    if (x < BESIDE || x - wide < EDGE || tall > 60) continue; loose.push(lead); for (const t of all) { t.own = lead; if (!t.mirror) reach(lead, t); }
  }
  // Light: first from the thing in the very same place, then from the nearest one.
  const near = new Map(), far = t => Math.hypot(...t.half), gap = (t, p) => Math.hypot(...[0, 1, 2].map(k => Math.max(0, Math.abs(t.middle[k] - p.middle[k]) - p.half[k]))); for (const t of loose) { const k = Math.floor(t.z / 12); near.has(k) ? near.get(k).push(t) : near.set(k, [t]); }
  for (const [mesh, clear, list, stay] of things) if (clear && mesh.material.defines.GLOW && !stay) for (const t of list) {
    let own = places.get(key(t.x, t.z))?.find(p => p.own)?.own; if (!own) { let best = 1; const k = Math.floor(t.z / 12); for (const n of [k - 1, k, k + 1]) for (const p of near.get(n) || []) { const d = gap(t, p); if (d < best) { best = d; own = p; } } }
    if (own && far(t) < 2 + 3.2 * far(own)) { t.own = own; reach(own, t, 2.3); }      // worlds often stretch their lights, so leave them more room
  }
  for (const [mesh, , list] of things) {
    const D = new Float32Array(list.length * 4), E = new Float32Array(list.length * 4);
    for (const t of list) {
      const own = t.own; if (!own) continue; const { weight, high, turn } = nature(own.size), r = (Math.abs(Math.sin(own.x * 12.9898 + own.z * 78.233) * 43758.5453)) % 1, x = own.middle[0];
      // Close to the road there is little room to the side. So there it turns head over heels along the road, and not across it.
      const aside = Math.min(ASIDE, Math.max(0, EDGE + .5 + (turn > 6 ? own.long : own.wide) - Math.abs(x))), room = Math.max(0, Math.abs(x) + aside - EDGE - own.wide - .5), free = Math.min(1, room / (own.long * (turn > 6 ? 2.2 : 1.5 * turn) + .5));
      D.set([x - t.x, own.middle[1] - t.y, t.z - own.middle[2], turn], t.i * 4); E.set([high * (.5 + .5 * (r * 17.3 % 1)) * (t.mirror ? -1 : 1), Math.floor(free * 31) + r * .999, Math.sign(x) * aside, weight], t.i * 4);
    }
    mesh.geometry.setAttribute('iD', new THREE.InstancedBufferAttribute(D, 4)); mesh.geometry.setAttribute('iE', new THREE.InstancedBufferAttribute(E, 4));
  }
}
