// Draws one frame: the worlds, the flip between them, the notes, and the final look.
import * as THREE from 'three';
import { mount, resonate, showTurn } from '../kinetic/lanes.js';
import { COUNT, STEP, BEHIND, SIGHT, makePath, samplePath, pointAt, tilt, below } from './path.js';
import { shared, glsl, SPEED, setSpeed, rgb } from './shaders.js';
import { laneX, ROWS, setRows } from './lanes.js';
import { Notes } from './notes.js';
import { WORLDS } from './worlds/index.js';
import { FLIPS } from './flips.js';
import { crossed } from './rides.js';
import { TWIST } from './tracks.js';
import { shows, parts, wind } from './figures.js';
import { gravity, loosen, LANDED } from './loose.js';

const FLIP = .72, LEVELS = 6, SETTLE = 1.25, FALL_IN = 15;      // a change takes FLIP seconds. The new world comes to rest within SETTLE seconds, and begins FALL_IN units further back
const mix = (a, b, k) => a + (b - a) * k, sat = x => Math.min(1, Math.max(0, x)), ease = x => { x = sat(x); return x * x * (3 - 2 * x); };

const PASS = `varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;

const PICTURES = /* glsl */`
uniform sampler2D tA,tB; uniform float uFlip,uAspect,uColor,uCalm,uGlow,uSoft; uniform vec2 uHands,uFar,uRace;      // uFar: where the road leads to on the screen. uRace: how fast the old and the new world rush past just now, from 0 to 1
// Only real colors get through. One pixel below black or one that isn't a number would spread into a blazing white cloud.
vec3 real(vec3 c){return vec3(c.r>0.?min(c.r,40.):0.,c.g>0.?min(c.g,40.):0.,c.b>0.?min(c.b,40.):0.);}
// While one world turns into another, both of them rush past: everything smears away from the place that the road leads to.
vec3 race(sampler2D t,vec2 uv,float k){if(k<.004)return real(texture2D(t,uv).rgb);vec2 o=uv-uFar;float j=hash2(uv*vec2(1933.,1097.)+fract(uTime)*57.);vec3 c=vec3(0.);for(int i=0;i<7;i++)c+=min(real(texture2D(t,uFar+o*(1.-k*(float(i)+j)/7.)).rgb),vec3(9.));return c/7.;}
vec3 was(vec2 uv){return race(tA,uv,uRace.x);} vec3 next(vec2 uv){return race(tB,uv,uRace.y);}
// The color comes and goes with the player's streak. A world that just arrived starts in full color.
vec3 finish(vec3 col,float fresh){
 float lum=dot(col,vec3(.25,.6,.15)),k=mix(uColor,1.,fresh)*(1.-.94*uTension);
 vec3 gray=pow(vec3(lum),vec3(.92))*vec3(.72,.82,1.)*.78;
 return mix(gray,mix(vec3(lum),col,mix(1.06+.14*uLife,.84,uSoft)),k)*(1.+uGlow)*(1.-.32*uTension);
}`;
const GRADE = cover => glsl + PICTURES + cover + /* glsl */`
varying vec2 vUv;
// Streaks of light in the colors of the lanes shoot out of the distance, beside the board, and the light of the new world shines ahead.
vec3 streaks(vec2 uv,float t){
 vec2 o=(uv-uFar)*vec2(uAspect,1.); float r=length(o),beside=o.y<0.?smoothstep(.88,1.10,abs(o.x)/max(-o.y,.001)):1.; vec3 c=vec3(0.);
 for(int k=0;k<2;k++){ float K=float(k),n=150.+46.*K,a=(atan(o.y,o.x)/TAU+.5)*n,i=floor(a),h=hash(i*1.37+3.+K*40.),g=hash(i*2.91+11.+K*17.),z=fract(g+t*(.8+.9*h)),head=.03+1.6*z*z,tail=(.06+.34*z)*(.5+h),w=.0014+.0042*z;
  c+=uLane[int(mod(i,uRows))]*step(.50,h)*smoothstep(w,w*.25,abs(a-i-.5)*r*TAU/n)*smoothstep(head-tail,head,r)*step(r,head)*(.35+z); }
 return (c*beside*1.25+min(real(texture2D(tB,uFar).rgb),vec3(1.1))*exp(-r*5.)*.5*beside)*sin(3.14159*sat(t*1.06));
}
void main(){
 vec3 col; float fresh=0.;
 if(uFlip<0.){col=was(vUv);if(uShut.x>=0.&&uShut.x<3.)fresh=sat(1.-texture2D(tA,vUv).a);} else if(uCalm>.5)col=mix(was(vUv),next(vUv),smoothstep(0.,1.,uFlip)); else col=flip(vUv,uFlip,fresh);
 if(uFlip>=0.&&uCalm<.5)col+=streaks(vUv,uFlip);
 gl_FragColor=vec4(finish(col,fresh),1.);
}`;
// Pieces of the old picture, seen from 2.2 half-screens away.
const PIECES = move => glsl + PICTURES + /* glsl */`
attribute vec4 home; attribute vec3 corner; varying vec2 vAt; varying vec3 vN,vCorner; flat varying vec4 vHome; varying float vGo;
void main(){ vec3 p=position,n=vec3(0.,0.,1.); float go=0.; vec2 hands=(uHands*2.-1.)*vec2(uAspect,1.); vAt=(p.xy+hands)/vec2(uAspect,1.)*.5+.5; {${move}}
 vN=n; vCorner=corner; vHome=home; vGo=go; float w=2.2-p.z; gl_Position=vec4((p.x+hands.x)/uAspect*2.2,(p.y+hands.y)*2.2,-p.z*.1*w,w); }`;
const PIECE_PAINT = paint => glsl + PICTURES + /* glsl */`varying vec2 vAt; varying vec3 vN,vCorner; flat varying vec4 vHome; varying float vGo;
void main(){vec3 col=was(vAt);{${paint}} gl_FragColor=vec4(finish(col,0.),1.);}`;

const FINAL = glsl + /* glsl */`
varying vec2 vUv; uniform sampler2D tMain,tBloom; uniform float uSplit,uBloom,uVeil,uAspect; 
void main(){
 vec2 c=vUv-.5,o=c*dot(c,c)*uSplit; vec3 m=vec3(texture2D(tMain,vUv-o).r,texture2D(tMain,vUv).g,texture2D(tMain,vUv+o).b),b=texture2D(tBloom,vUv).rgb;
 vec3 x=(m+b*uBloom)*.92; x*=1.-uVeil*smoothstep(.15,.95,length(c*vec2(mix(1.,uAspect,.35),1.))*1.25);
 x=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);
 x=mix(x*12.92,1.055*pow(x,vec3(1./2.4))-.055,step(.0031308,x));
 gl_FragColor=vec4(x+(hash2(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.018,1.);
}`;

// What shines spreads its light: the bright parts get half as big, six times, and are added up again on the way back. So a lamp has a small bright halo and a
// wide soft one. The limit is soft, so nothing starts to glow suddenly. In the first step a single blazing pixel counts little, or it would flicker as it moves.
const DOWN = `varying vec2 vUv;uniform sampler2D tIn;uniform vec2 uPx;uniform float uCut;float most(vec3 c){return max(c.r,max(c.g,c.b));}vec3 at(vec2 o){vec3 c=texture2D(tIn,vUv+o*uPx).rgb;return vec3(c.r>0.?min(c.r,24.):0.,c.g>0.?min(c.g,24.):0.,c.b>0.?min(c.b,24.):0.);}
void main(){vec3 a=at(vec2(0.)),b=at(vec2(1.,1.)),c=at(vec2(-1.,1.)),d=at(vec2(1.,-1.)),e=at(vec2(-1.,-1.)),o;
 if(uCut>0.){float w=4./(1.+most(a)),x=1./(1.+most(b)),y=1./(1.+most(c)),z=1./(1.+most(d)),v=1./(1.+most(e));o=(a*w+b*x+c*y+d*z+e*v)/(w+x+y+z+v);float m=most(o),k=clamp(m-uCut+.24,0.,.48);o*=max(k*k/.96,m-uCut)/max(m,.001);}
 else o=(a*4.+b+c+d+e)*.125;
 gl_FragColor=vec4(min(o,vec3(9.)),1.);}`;
const UP = `varying vec2 vUv;uniform sampler2D tIn;uniform vec2 uPx;uniform float uGain;void main(){vec3 c=vec3(0.);
 c+=texture2D(tIn,vUv+vec2(uPx.x*2.,0.)).rgb+texture2D(tIn,vUv-vec2(uPx.x*2.,0.)).rgb+texture2D(tIn,vUv+vec2(0.,uPx.y*2.)).rgb+texture2D(tIn,vUv-vec2(0.,uPx.y*2.)).rgb;
 c+=2.*(texture2D(tIn,vUv+uPx).rgb+texture2D(tIn,vUv-uPx).rgb+texture2D(tIn,vUv+vec2(uPx.x,-uPx.y)).rgb+texture2D(tIn,vUv-vec2(uPx.x,-uPx.y)).rgb);gl_FragColor=vec4(c/12.*uGain,1.);}`;

export class Stage {
  constructor(canvas, song, { phone = false } = {}) {
    this.phone = phone; this.canvas = canvas;
    const gl = this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    gl.outputColorSpace = THREE.LinearSRGBColorSpace; gl.autoClear = false; gl.info.autoReset = false;
    // The board has its own path, because it can leave the road. The scenery of each world follows the road: one path for the world
    // that is showing, and one for the world that is arriving.
    const road = () => { const path = makePath(); return { path, map: new THREE.DataTexture(path.data, COUNT, 3, THREE.RGBAFormat, THREE.FloatType) }; }; this.air = road(); this.ground = [road(), road()]; shared.uPath.value = this.air.map;
    this.notes = new Notes();
    this.camera = new THREE.PerspectiveCamera(60, 1, .1, 1200); this.shaky = this.camera.clone(); this.flying = this.camera.clone();
    this.full = new THREE.Scene(); this.quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))); this.quad.frustumCulled = false; this.full.add(this.quad);
    const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: PASS, fragmentShader, uniforms, depthTest: false, depthWrite: false });
    const v = value => ({ value });
    // One set of values for every flip. `flipTo` makes the materials for the song's own flip.
    const G = this.G = { ...shared, tA: v(null), tB: v(null), uFlip: v(-1), uAspect: v(1), uColor: v(0), uCalm: v(0), uGlow: v(0), uSoft: v(0), uHands: v(new THREE.Vector2(.5, .17)), uFar: v(new THREE.Vector2(.5, .75)), uRace: v(new THREE.Vector2()), uShut: v(new THREE.Vector4(-1, 0, 1, 0)) }; this.flips = {};
    this.flipTo = name => {
      const f = this.flips[name] ||= (({ cover, pieces }) => { const made = { grade: pass(GRADE(cover), G) }; if (pieces) { const m = new THREE.Mesh(pieces.shape(), new THREE.ShaderMaterial({ uniforms: G, vertexShader: PIECES(pieces.move), fragmentShader: PIECE_PAINT(pieces.paint), side: THREE.DoubleSide })); m.frustumCulled = false; made.pieces = new THREE.Scene(); made.pieces.add(m); } return made; })(FLIPS[name]); this.grade = f.grade; this.pieces = f.pieces;
    };
    this.final = pass(FINAL, { ...shared, tMain: v(null), tBloom: v(null), uSplit: v(0), uBloom: v(.7), uVeil: v(.5), uAspect: v(1) });
    this.down = pass(DOWN, { tIn: v(null), uPx: v(new THREE.Vector2()), uCut: v(0) });
    this.up = pass(UP, { tIn: v(null), uPx: v(new THREE.Vector2()), uGain: v(1) }); this.up.blending = THREE.AdditiveBlending; this.up.transparent = true;
    this.scale = phone ? 1.1 : 1.35; this.most = Math.min(window.devicePixelRatio || 1, phone ? 1.6 : 2); this.scale = Math.min(this.scale, this.most);
    this.levels = [0, 0, 0, 0]; this.slow = []; this.hits = []; this.felt = [];      // what happened to the board since anybody asked
     this.change(song); this.resize();
  }

  // Get another song's worlds, and let go of the ones from before. Call `prepare` next.
  change(song) {
    const old = Object.values(this.worlds || {}); if (old.length) Promise.resolve(this.prepared).then(() => { for (const w of old) for (const scene of [w.scene, w.kinetic?.turn]) scene?.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); });      // not while they're still being built
    this.song = song; this.flipTo(song.flip || 'hex'); this.worlds = Object.fromEntries([...new Set(song.stops.map(s => s.world))].map(k => [k, WORLDS[k].make(song)]));
    for (const [name, world] of Object.entries(this.worlds)) mount(world, name);
    Object.values(this.worlds).forEach(loosen);
    this.shows = shows(song, (name, n) => { const f = this.worlds[name].figures; return f ? Array.isArray(f[0]) ? f[n % f.length] : f : []; }, (name, n) => Math.max(0, ...(this.worlds[name].ride?.list || []).filter(m => m.track && m.n === n).map(m => m.to / SPEED)));      // when the road ahead winds itself into spirals and loops
    { const beats = song.beats, loops = Object.values(this.worlds).flatMap(w => (w.ride?.list || []).filter(m => m.track)); let was = -9; this.notes.hoops.set(loops.flatMap(m => beats.map(t => t * SPEED).filter(d => d > m.from + .03 * (m.to - m.from) && d < m.to - 6)).sort((a, b) => a - b).filter(d => d - was > .7 * SPEED && (was = d))); }
    this.prepared = null; this.ready = false; this.done = 0; this.turn = {};
    // Never more than three pulses a second, so strong beats can light up the scenery safely.
    this.kicks = song.kicks.reduce((a, t) => (!a.length || t - a[a.length - 1] >= .36 ? a.push(t) : 0, a), []); this.reset();
  }

  // Another speed for the road, or another number of lanes. The worlds are made again, because columns, gates and flags stand on
  // the beat, and some roads have a stone for every lane. Call `prepare` next.
  board(speed, rows = ROWS) { if (speed === SPEED && rows === ROWS) return false; setSpeed(speed); setRows(rows); shared.uRows.value = rows; this.change(this.song); return true; }

  reset() {
    this.at = 0; this.next = -1; this.flipAt = this.cameAt = -99; this.life = 0; this.color = 0; this.tension = 0; this.drop = { age: 99, good: false }; this.fade = 1; this.hits.length = this.felt.length = 0; this.notes.bursts.length = 0; this.lastWave = -9; this.was = null; this.bump = { at: -9, size: 0 };
    this.show(0);
  }

  // Give a stop's world its colors, and tell it which visit this is.
  show(stop) { const S = this.song.stops, s = S[stop]; this.worlds[s.world].paint(s.palette, S.slice(0, stop).filter(x => x.world === s.world).length); }

  resize() {
    const w = Math.max(2, this.canvas.clientWidth), h = Math.max(2, this.canvas.clientHeight), W = Math.round(w * this.scale), H = Math.round(h * this.scale);
    if (W === this.W && H === this.H) return; this.W = W; this.H = H; this.gl.setSize(W, H, false);
    for (const t of [this.a, this.b, this.main, ...(this.chain || [])]) t?.dispose();
    const make = (w, h, depth, samples) => new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type: THREE.HalfFloatType, depthBuffer: depth, samples, generateMipmaps: false });
    const aa = this.phone ? 2 : 4; this.a = make(W, H, true, aa); this.b = make(W, H, true, aa); this.main = make(W, H, true, aa);
    this.chain = Array.from({ length: LEVELS }, (_, i) => make(W >> i + 1, H >> i + 1, false, 0));
  }

  // Build every material ahead of time, on as many threads as the browser allows. `done` goes from 0 to 1.
  prepare() {
    if (this.prepared) return this.prepared; const scenes = [...Object.values(this.worlds).flatMap(w => w.kinetic?.turn ? [w.scene, w.kinetic.turn] : [w.scene]), this.notes.scene]; this.done = 0;
    for (const m of [this.grade, this.final, this.down, this.up]) { this.quad.material = m; this.gl.compile(this.full, this.camera); } if (this.pieces) this.gl.compile(this.pieces, this.camera);
    const turn = this.turn, mine = () => this.turn === turn;      // the player may already have moved on to another song or speed
    return this.prepared = Promise.all(scenes.map(s => this.gl.compileAsync(s, this.camera).then(() => { if (mine()) this.done += 1 / scenes.length; }))).then(() => { if (mine()) this.ready = true; });
  }

  // Wait until the graphics card has really finished.
  settle() { const t = this.chain[LEVELS - 1]; this.gl.readRenderTargetPixels(t, 0, 0, 1, 1, this.speck ||= new Uint16Array(4)); }

  // The song jumped back. Forget lights and sparks from the future.
  rewind() { this.was = null; this.hits.length = this.felt.length = 0; this.notes.bursts.length = 0; this.lastWave = -9; }

  // Leave for another world. The flip starts at song time `t`.
  go(stop, t) { this.show(stop); this.next = stop; this.cameAt = this.flipAt; this.flipAt = t; }
  // Be somewhere at once, with no flip.
  jump(stop) { this.at = stop; this.next = -1; this.show(stop); }

  blit(material, target) { this.quad.material = material; this.gl.setRenderTarget(target); this.gl.render(this.full, this.camera); }

  aim(now, calm) {
    const u = this.camera, aspect = this.W / this.H, tall = aspect < 1, line = tall ? -.52 : -.66, sky = (tall ? .58 : .50) + .42 * ease(this.edge * 110) * (1 - .55 * this.wound) - .44 * this.wound - .66 * this.looping;
    const K = Math.max(4.75, 4.75 / (.97 * aspect)), burst = this.drop.good ? Math.exp(-this.drop.age * 3.1) * Math.min(1, this.drop.age * 30) : 0;
    const reach = calm ? .35 : 1; let fov = mix(58, 27, ease(this.tension) * reach) + 50 * burst * reach + 5 * this.life * reach + 6 * sat((this.high - 1) / 11) * reach + 16 * this.wound + 21 * this.looping + reach * (11 * Math.max(0, -this.steep) - 4 * Math.max(0, this.steep)) * (1 - .6 * this.looping);      // faster on the way down
    this.wide_ = this.wide_ === undefined || calm || Math.abs(now - this.sawAt) > .2 || now <= this.sawAt ? fov : this.wide_ + (fov - this.wide_) * (1 - Math.exp(-(now - this.sawAt) * 19)); this.sawAt = now; fov = this.wide_;      // the view never jumps, not even on the drop
    const half = Math.tan(fov * Math.PI / 360), th = Math.atan(sky * half), d = K / half, h = -line * K;
    u.fov = fov; u.aspect = aspect; u.position.set(0, Math.sin(th) * d + Math.cos(th) * h, Math.cos(th) * d - Math.sin(th) * h); u.rotation.set(-th, 0, Math.max(-.17, Math.min(.17, this.late || 0))); u.updateProjectionMatrix(); u.updateMatrixWorld();
    const s = this.shaky; s.copy(u, false); if (!calm) { const k = .008 * burst + TWIST * (.0035 * this.life * shared.uPulse.value.x + .0045 * this.tension ** 3); s.rotation.x += Math.sin(now * 61) * k; s.rotation.z += Math.sin(now * 47 + 1) * k * .8; s.position.x += Math.sin(now * 53 + 2) * k * 6; const hit = now - this.bump.at; if (hit >= 0 && hit < 1) { const k = TWIST * this.bump.size * Math.exp(-hit * 7); s.position.y -= .55 * k * Math.cos(hit * 26); s.rotation.z += .012 * k * Math.sin(hit * 31); } } s.updateMatrixWorld();
    shared.uEye.value.copy(s.position); this.G.uHands.value.set(.5, .5 + line * .5); this.half = half; this.K = K; this.line = line; this.G.uFar.value.set(.5, .5 + .5 * sky);
  }

  // The camera for a world that rushes past: `along` units further down its road than the player, or that far behind.
  fly({ path }, along) {
    const cam = this.flying; cam.copy(this.shaky, false); if (!along) return cam; const frame = s => { const c = pointAt(path, 0, 0, s), v = k => new THREE.Vector3(...pointAt(path, k === 0 ? 1 : 0, k === 1 ? 1 : 0, s).map((x, i) => x - c[i])).normalize(), r = v(0), u = v(1); return new THREE.Matrix4().makeBasis(r, u, r.clone().cross(u)).setPosition(...c); };
    frame(along).multiply(frame(0).invert()).multiply(this.shaky.matrixWorld).decompose(cam.position, cam.quaternion, cam.scale); cam.updateMatrixWorld(); return cam;
  }

  // The last gate behind the player, for a world that is showing while `now` runs: how long ago it was, and whether the player made it. What stands behind it opens.
  shut(at, now, made) {
    const D = this.song.drops; let k = -1; while (k + 1 < D.length && D[k + 1].t <= now) k++; return k < 0 || at === k + 1 || now - D[k].t > 6 ? [-1, 0, 1, 0] : [now - D[k].t, D[k].t * SPEED, made ? 120 : 75, made ? 1 : 0];
  }

  // Where a place on the line sits across the screen, from 0 to 1, counted in road units from the middle. The board ends at 4.5.
  acrossAt(x) { return .5 + x / (this.K * this.W / this.H) * .5; }
  laneAt(lane) { return this.acrossAt(laneX(lane)); }
  lineAt() { return .5 - this.line * .5; }

  // Bend the road, and the board above it. `k` goes from 0 to 1 while one world turns into another.
  bendRoad(d, k, from, to, calm, now) {
    const L = BEHIND * STEP + 2, N = SIGHT * STEP + 4, out = this.rates || (this.rates = [0, 0, 0]), slope = (w, d) => { const a = w.angles; return [a.turn(d + .5) - a.turn(d - .5), a.climb(d + .5) - a.climb(d - .5), a.bank(d + .5) - a.bank(d - .5)]; };
    // A big ride ahead, or under the player. Turned around up there, the player looks back over the road, so the scenery moves behind.
    const own = (to || from).ride, ring = calm || !own?.ahead ? null : own.ahead(d), over = ring && own.over(d), facing = over ? -over.lie[2][2] : 1;
    const all = !!over, back = all ? BEHIND : 18;      // what lies far behind is only seen from up there
    // Where the board is above the road, at every unit from behind the player to the far end.
    const rides = [from, to].map((w, n) => { if (!w) return null; const r = (this.tracks ||= [0, 1].map(() => ({ side: new Float32Array(N), up: new Float32Array(N), whip: new Float32Array(N) })))[n]; for (let i = all ? 0 : L - 40; i < N; i++) { const p = w.ride?.flat(d + i - L, d, calm); r.side[i] = p ? p[0] : 0; r.up[i] = p ? p[1] : 0; r.whip[i] = p ? p[2] : 0; } r.roll = 0; return r; }), at = (key, i) => to ? mix(rides[0][key][i], rides[1][key][i], k) : rides[0][key][i];
    const bow = (key, i) => i > 0 && i < N - 1 ? at(key, i + 1) - 2 * at(key, i) + at(key, i - 1) : 0;
    const tall = this.tall ||= new Float32Array(N), wide = this.wide ||= new Float32Array(N); if (ring) for (let i = 0; i < N; i++) { const x = d + i - L, o = x > ring.from && x < ring.to ? own.spot(x) : null; tall[i] = o ? o[1] : 0; wide[i] = o ? o[0] : 0; } else if (this.ring) { tall.fill(0); wide.fill(0); } this.ring = ring; shared.uBack.value = 240 * ease(sat((.93 - facing) / 1.5));
    const road = x => { const a = slope(from, x); if (to) { const b = slope(to, x); for (let i = 0; i < 3; i++) out[i] = mix(a[i], b[i], k); } else for (let i = 0; i < 3; i++) out[i] = a[i]; out[1] += bow('whip', Math.round(x - d) + L); return out; };
    samplePath(x => { const r = road(x), i = Math.round(x - d) + L; r[0] += bow('side', i); r[1] += bow('up', i); const b = ring && own.bend(x); if (b) { r[0] = b[0]; r[1] = b[1] + bow('whip', i); r[2] = b[2]; } return r; }      /* in a ride the bends of the road don't count, or the way out could swing in front of the camera */, d, this.air.path, undefined, ring ? COUNT : SIGHT, back);
    [from, to].forEach((w, n) => {
      if (!w) return; const r = rides[n], in_ = over && w === (to || from), lie = in_ ? over.lie : tilt(Math.atan((r.side[L + 1] - r.side[L - 1]) / 2), Math.atan((r.up[L + 1] - r.up[L - 1]) / 2), r.roll), { path, map } = this.ground[n]; samplePath(road, d, path, (in_ ? below(lie, over.side, over.up, over.along) : below(lie, r.side[L], r.up[L])), SIGHT, back);
      for (let i = 0; i < COUNT; i++) { const j = Math.min(N - 1, i * STEP + 2); path.data[i * 4 + 3] = r.up[j] + tall[j]; path.data[(COUNT + i) * 4 + 3] = r.side[j] + wide[j]; } map.needsUpdate = true; w.uniforms.uPath.value = map; w.uniforms.uRide.value.set(r.side[L] + wide[L], r.up[L] + tall[L], 0); this.face(w, d, lie);
    });
    // How much the board bends down just ahead. The camera rises then, to see over the edge.
    { let most = 0; for (let i = L; i < L + 56; i += 4) most = Math.max(most, (at('up', i) * 2 - at('up', i - 9) - at('up', i + 9)) / 81); this.edge = most; }
    // Where a big ride goes up, the camera looks up into it, and where it goes over the top, it rises too. It needs a moment to follow a roll.
    { let up = 0, fall = 0; if (ring) for (let i = 0; i < 6; i++) { const c = own.bend(d + SPEED * (.15 + i * .36)); if (c) { up += Math.max(0, c[1]) * SPEED / 6; fall = Math.max(fall, -c[1]); } } this.edge = Math.max(this.edge, fall); this.looping = ease(Math.min(1, up / .92)); this.steep = over ? over.lie[2][1] : (at('up', L + 1) - at('up', L - 1)) / 2; this.late = over ? -.10 * SPEED * own.bend(d)[2] : 0; }
    for (let i = 0; i < COUNT; i++) { const j = Math.min(N - 1, i * STEP + 2); this.air.path.data[i * 4 + 3] = at('up', j) + tall[j]; this.air.path.data[(COUNT + i) * 4 + 3] = at('side', j) + wide[j]; }
    // Too far ahead to be read yet, the board leaves the ground and winds up.
    const now_ = parts(this.shows, now), first = BEHIND + Math.round(Math.max(30, SPEED * 1.2) / STEP), much = now_.reduce((a, p) => a + p.k, 0), W = shared.uWind.value, end = much ? wind(this.air.path, first, now_, calm ? 0 : shared.uBar.value) : 0;
    this.wound = much; W.set((first - BEHIND) * STEP, end, much, much ? Math.max(...now_.map(p => p.age)) : 0); this.notes.sky.visible = much > 0; this.notes.wind.visible = !calm; this.notes.hoops.visible = false; this.end = end; this.air.map.needsUpdate = true; this.high = at('up', L) + tall[L];
    // A ride puts itself together when the world arrives. Near its end the road beyond it shows again, and then the board is back on the ground.
    if (ring) { const near = (first - BEHIND) * STEP, age = Math.max(0, now - Math.max(0, this.flipAt)), start = ring.from - d, stop = ring.to - d, k = ease(sat((stop - near - 8) / 46)) * sat(age * 2), a = Math.max(near, start + 2);
      if (k > 0) { this.end = a + 8 + (Math.max(a, stop) + 190 * ease(sat((230 - stop) / 130)) - a - 8) * ease(sat(age / 1.8)); W.set(a, this.end, k, age); this.notes.sky.visible = this.notes.hoops.visible = true; } }
    shared.uRush.value.set(Math.max(0, -this.steep), over ? Math.min(1, Math.hypot(...own.bend(d).slice(0, 2)) * SPEED) : 0);
  }

  // Turn the sky to where the player is looking.
  face(world, d, [r, u, f]) { const e = this.euler || (this.euler = new THREE.Euler(0, 0, 0, 'YXZ')), a = world.angles, M = this.turner || (this.turner = new THREE.Matrix4()), B = this.leaner || (this.leaner = new THREE.Matrix4()); e.set(a.climb(d), -a.turn(d), a.bank(d)); B.set(r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, 0, 0, 0, 1); M.makeRotationFromEuler(e); world.uniforms.uLook.value.setFromMatrix4(M); world.uniforms.uLean.value.setFromMatrix4(B); world.uniforms.uSky.value.setFromMatrix4(M.multiply(B)); }

  sense(now, dt, judge, live, calm) {
    const S = this.song, t = Math.max(0, now), e = S.env, i = Math.min(e.bass.length - 2, t * e.rate), k = Math.floor(i), f = i - k, at = a => mix(a[k], a[k + 1], f);
    [e.bass, e.mid, e.high, e.loud].forEach((a, n) => { const v = at(a), was = this.levels[n]; this.levels[n] += (v - was) * Math.min(1, dt * (v > was ? 9 : 2.2)); }); shared.uMusic.value.set(...this.levels);
    const since = list => { let lo = 0, hi = list.length; while (lo < hi) { const m = lo + hi >> 1; list[m] <= t ? lo = m + 1 : hi = m; } return lo ? t - list[lo - 1] : 9; };
    shared.uPulse.value.set(Math.exp(-since(this.kicks) * 5.5) * (calm ? .2 : 1), Math.exp(-since(S.beats) * 5), Math.exp(-since(S.bars) * 2.5), this.drop.age);
    { const B = S.bars; let k = 0; while (k < B.length - 2 && B[k + 1] <= t) k++; shared.uBar.value = k + Math.max(0, (t - B[k]) / (B[k + 1] - B[k])); }      // which bar of the song this is, for events that happen on the music
    const tier = [0, .2, .48, .74, 1][judge.state.mult], want = live ? Math.max(judge.onFire(now) ? 1 : 0, judge.opened && judge.state.color > .2 ? tier : tier * .4) : .5;
    this.life += (want - this.life) * Math.min(1, dt * (want > this.life ? 2.4 : 4)); this.color += ((live ? judge.state.color : 1) - this.color) * Math.min(1, dt * (judge.state.color > this.color || !live ? 9 : 5));
    const b = judge.state.build, pull = b?.held ? sat((now - b.start) / (b.t - b.start)) : 0; this.tension += (pull - this.tension) * Math.min(1, dt * (pull > this.tension ? 10 : 30));
    shared.uNear.value = calm ? .03 : .14; shared.uLife.value = this.life * (calm ? .7 : 1); shared.uTension.value = this.tension; shared.uMeter.value = judge.onFire(now) ? (judge.fireUntil - now) / 8 : judge.state.meter;
    // Chaos: gravity is off. When it comes back, everything hits the ground at about the same time.
    { const [on, off, back] = gravity(judge.chaos, now), W = this.waves ||= []; if (live && on && back >= LANDED && this.fell < LANDED) { this.felt.push({ type: 'crash', size: 1 }); this.bump = { at: now, size: 1.7 }; } this.fell = on ? back : 0; shared.uGravity.value.set(on, off, back, 0); shared.uShocks.value.fromArray([0, 1, 2, 3].map(n => now - (W[W.length - 1 - n] ?? -99))); }
    for (let n = 0; n < 6; n++) { const h = this.hits[this.hits.length - 1 - n]; shared.uHits.value[n].set(h ? h.lane : 0, h ? now - h.t : 9, h ? h.power : 0, h ? h.wave * (calm ? .2 : 1) : 0); }
    resonate(this.worlds, now, dt, judge, this.hits, calm);
  }

  hit(lane, t, power) { const wave = Math.abs(t - this.lastWave) >= .38 ? power : 0; if (wave) { this.lastWave = t; (this.waves ||= []).push(t); if (this.waves.length > 4) this.waves.shift(); } this.hits.push({ lane, t, power, wave }); if (this.hits.length > 6) this.hits.shift(); this.notes.burst(lane, t, power); }

  render({ now, dt, judge, live = true, calm = false, wall = now }) {
    const gl = this.gl, S = this.song, G = this.G, E = this.final.uniforms; gl.info.reset();
    this.drop.age += dt; this.sense(now, dt, judge, live, calm); shared.uTime.value = wall; const cam = shared.uCam.value = now * SPEED;
    let flip = this.next < 0 ? -1 : (now - this.flipAt) / FLIP; if (flip >= 1) { this.at = this.next; this.next = -1; flip = -1; }
    const from = this.worlds[S.stops[this.at].world], to = flip >= 0 ? this.worlds[S.stops[this.next].world] : null;
    const stay = at => Math.max(0, now - Math.max(0, at)); from.uniforms.uStay.value = stay(to ? this.cameAt : this.flipAt); if (to) to.uniforms.uStay.value = stay(this.flipAt);      // the world that is leaving keeps its own clock
    this.bendRoad(cam, ease(flip * 1.15), from, to, calm, now); this.aim(now, calm); for (const w of [from, to]) if (w) w.uniforms.uEyeR.value.copy(shared.uEye.value).applyMatrix3(w.uniforms.uLean.value);
    if (live && dt) { if (this.was !== null && cam > this.was && cam - this.was < 30) for (const e of crossed((to || from).ride, (to || from).passes, this.was, cam)) { this.felt.push(e); if (e.type !== 'rise' && e.type !== 'pass') this.bump = { at: now, size: Math.min(1, e.size) }; } this.was = cam; }
    // Nothing stands still in a change. The old world shoots past faster and faster, and the player falls into the new one and slows down to the speed of the board.
    const age = now - this.flipAt, out = to && !calm ? flip : 0, in_ = calm || age < 0 || age > SETTLE ? 0 : (1 - age / SETTLE) ** 3;
    const draw = (world, target, along, shut, ground) => { gl.setRenderTarget(target); gl.clearDepth(); world.uniforms.uShut.value.set(...shut); const cam = this.fly(ground, along); shared.uEye.value.copy(cam.position); world.uniforms.uEyeR.value.copy(cam.position).applyMatrix3(world.uniforms.uLean.value); gl.render(world.scene, cam); };
    const shut = this.shut(this.at, now, !!to); G.uShut.value.set(...shut); G.uRace.value.set(to ? .34 * out * out : .16 * in_, .24 * in_);
    if (!to || !this.busy || (this.odd = !this.odd)) draw(from, this.a, to ? 70 * out ** 2.2 : -FALL_IN * in_, shut, this.ground[0]); if (to) draw(to, this.b, -FALL_IN * in_, [-1, 0, 1, 0], this.ground[1]);     // a slower computer redraws the world that is leaving only every other frame
    shared.uEye.value.copy(this.shaky.position);
    G.tA.value = this.a.texture; G.tB.value = this.b.texture; G.uFlip.value = flip < 0 ? -1 : 1 - (1 - flip) ** 1.7; G.uAspect.value = this.W / this.H; G.uColor.value = this.color; G.uSoft.value = this.looping;      /* quieter colors in a loop, where so much moves */ G.uCalm.value = calm ? 1 : 0; G.uGlow.value = this.drop.good ? (calm ? .15 : .75) * Math.exp(-this.drop.age * 6) : 0;
    this.blit(this.grade, this.main); if (this.pieces && flip >= 0 && !calm) { gl.clearDepth(); gl.render(this.pieces, this.camera); }
    const fan = showTurn(to, from, this.next, flip, this.W/this.H, calm);
    if (fan) { gl.clearDepth(); gl.render(fan, this.camera); }
    const d = judge.showing; this.notes.u.uUp.value.set(0, 1, 0); this.notes.u.tWorld.value = this.a.texture; this.notes.u.tNext.value = this.b.texture; this.notes.u.uTurn.value = flip < 0 ? 0 : ease(flip * 1.4 - .1); this.notes.u.uPx.value.set(1 / this.W, 1 / this.H); this.notes.u.uReach.value = mix(mix(from.reach, (to || from).reach, ease(flip)), this.end, shared.uWind.value.z); this.notes.update({ now, dt, judge, drop: this.drop, gateAt: d ? d.t : null, calm });
    gl.setRenderTarget(this.main); gl.clearDepth(); gl.render(this.notes.scene, this.camera);
    let src = this.main; this.chain.forEach((t, i) => { const u = this.down.uniforms; u.tIn.value = src.texture; u.uPx.value.set(1 / src.width, 1 / src.height); u.uCut.value = i ? 0 : .74; this.blit(this.down, t); src = t; });
    for (let i = LEVELS - 1; i > 0; i--) { const u = this.up.uniforms; u.tIn.value = this.chain[i].texture; u.uPx.value.set(.5 / this.chain[i].width, .5 / this.chain[i].height); u.uGain.value = .85; this.blit(this.up, this.chain[i - 1]); }
    E.tMain.value = this.main.texture; E.tBloom.value = this.chain[0].texture; E.uAspect.value = this.W / this.H; E.uBloom.value = .50 + .15 * this.life; E.uSplit.value = calm ? 0 : .012 + .16 * (this.drop.good ? Math.exp(-this.drop.age * 3.4) : 0) + .03 * this.tension; E.uVeil.value = .42 + .45 * this.tension;
    this.blit(this.final, null);
  }

  // Draw fewer pixels when a computer can't keep up. Changing that takes a moment, so only do it when nothing big is going on.
  pace(ms, free) {
    if (ms > 120) return; this.slow.push(ms); if (this.slow.length < 50 || !free) return;
    const sorted = this.slow.slice(-50).sort((a, b) => a - b), typical = sorted[25]; this.slow = []; this.typical = typical; this.busy = typical > 11;
    if (typical > 19.5 && this.scale > .5) { this.scale = Math.max(.5, this.scale * .86); this.resize(); }
  }
}
