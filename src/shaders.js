// Shared drawing code. Every object in a world is described in road space
// (sideways, up, distance ahead) and bent along the road by `bend`.
import * as THREE from 'three';
import { COUNT, STEP, BEHIND } from './path.js';
import { BRIGHT, COLORS, LANES, ROAD, ROWS } from './lanes.js';
import { WEIGHTLESS } from './loose.js';
import { TWIST } from './tracks.js';

// Road units per second of song. It depends on the difficulty, so it's only for building a world and for drawing, never for when a file loads.
export let SPEED = 42;
export function setSpeed(v) { SPEED = shared.uSpeed.value = v; }
export const rgb = hex => { const c = new THREE.Color(hex); return new THREE.Vector3(c.r, c.g, c.b); };

// One set of values that every material in the game reads.
export const shared = {
  uPath: { value: null }, uCam: { value: 0 }, uTime: { value: 0 }, uLife: { value: 0 }, uMeter: { value: 0 }, uTension: { value: 0 }, uStay: { value: 0 }, uNear: { value: .14 }, uBar: { value: 0 }, uSpeed: { value: 42 }, uRows: { value: ROWS },
  uMusic: { value: new THREE.Vector4() },      // bass, mid, high, loud
  uPulse: { value: new THREE.Vector4() },      // kick, beat, bar, seconds since the last drop
  uHits: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) },   // lane, age, light on the road, light on the scenery
  uLane: { value: BRIGHT.map(rgb) }, uTrue: { value: COLORS.map(rgb) }, uEye: { value: new THREE.Vector3() }, uRide: { value: new THREE.Vector3() }, uBack: { value: 0 }, uRush: { value: new THREE.Vector2() }, uWind: { value: new THREE.Vector4() },
  uGravity: { value: new THREE.Vector4() }, uShocks: { value: new THREE.Vector4(99, 99, 99, 99) },      // chaos: see loose.js
};

export const glsl = /* glsl */`
#define TAU 6.2831853
#define LW (${ROAD.toFixed(2)}/uRows)      // how wide a lane is
#define MID ((uRows-1.)*.5)
#define BIG (5./uRows)              // how much wider than with five lanes
uniform highp sampler2D uPath; uniform vec2 uRush; uniform float uBack,uCam,uTime,uLife,uMeter,uTension,uStay,uNear,uBar,uSpeed,uRows; uniform vec4 uMusic,uPulse,uHits[6],uShut; uniform vec3 uLane[${LANES}],uTrue[${LANES}],uEye,uRide; uniform vec4 uWind; uniform float uVisit;      // uRide: how far right and above the road the board is now, and how far it has rolled. uVisit: 0 on the first visit to a world, 1 on the second. uShut: seconds since the last gate (below 0: none that matters), where it stands, how fast things behind it open, and 1 if the player made the drop. uWind: where the board winds up into the sky, where it ends there, how far it is wound up, and for how long
float sat(float x){return clamp(x,0.,1.);}
// At the edge of a shape a value can land just below 0. Real graphics cards turn the power or root of that into garbage.
#define pow(x,y) pow(max(x,0.),y)
#define sqrt(x) sqrt(max(x,0.))
float laneX(float lane){return (lane-MID)*LW;}
int laneOf(float across){return int(clamp(across*uRows,0.,uRows-.01));}     // from 0 to 1 across the road
float laneLines(float x,float soft){float k=x/LW+uRows*.5;return smoothstep(.05+soft,.03,abs(fract(k+.5)-.5)*LW)*step(.5,k)*step(k,uRows-.5);}
float hash(float n){return fract(sin(n*127.1)*43758.5453);}
float hash2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float hash3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x),mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),f.x),f.y);}
float noise3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);}
// Is this part number n?
bool is(float part,float n){return abs(part-n)<.5;}
// Lights rushing past the player are dimmed, so the edges of the picture don't flicker.
float passing(float s){return mix(uNear,1.,smoothstep(8.,92.,s));}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
void roadFrame(float ahead,out vec3 c,out vec3 r,out vec3 u){
 float at=clamp(ahead/${STEP.toFixed(1)}+${BEHIND.toFixed(1)},0.,${(COUNT - 1.001).toFixed(3)});int i=int(at);float f=fract(at);
 c=mix(texelFetch(uPath,ivec2(i,0),0).xyz,texelFetch(uPath,ivec2(i+1,0),0).xyz,f);
 r=mix(texelFetch(uPath,ivec2(i,1),0).xyz,texelFetch(uPath,ivec2(i+1,1),0).xyz,f);
 u=mix(texelFetch(uPath,ivec2(i,2),0).xyz,texelFetch(uPath,ivec2(i+1,2),0).xyz,f);}
vec3 bend(vec3 p){vec3 c,r,u;roadFrame(p.z,c,r,u);return c+r*p.x+u*p.y;}
// Where the board is above the road, this far ahead: to the right, and up.
vec2 boardAt(float ahead){float at=clamp(ahead/${STEP.toFixed(1)}+${BEHIND.toFixed(1)},0.,${(COUNT - 1.001).toFixed(3)});int i=int(at);float f=fract(at);
 return vec2(mix(texelFetch(uPath,ivec2(i,1),0).w,texelFetch(uPath,ivec2(i+1,1),0).w,f),mix(texelFetch(uPath,ivec2(i,0),0).w,texelFetch(uPath,ivec2(i+1,0),0).w,f));}
// Light from the player's hits, running away down the road. Every hit lights its lane. Only some light the scenery,
// at most three a second, because a whole street flashing with every note could trigger a seizure.
vec3 hitLight(float x,float s,float wide){vec3 g=vec3(0.);
 for(int i=0;i<6;i++){vec4 h=uHits[i];float power=wide>0.?h.w:h.z;if(power<=0.)continue;float d=s-h.y*165.;
  float w=exp(-d*d*(d>0.?.03:.0016))*exp(-h.y*1.7)*power;
  g+=uLane[int(h.x+.5)]*w*(wide>0.?1.:smoothstep(.93*BIG,.6*BIG,abs(x-laneX(h.x)))*1.5+.06);}return g;}
// The wind that the board makes: how hard it blows at a place (x, y) from the middle of the road and s ahead, from 0 to about 1. It hits
// just before the player comes by, and dies down behind. Light things bend away from the board, by sign(x-boardAt(s).x).
float gust(float x,float y,float s){vec2 b=boardAt(s);float l=length(vec2(x,y)-b);return exp(-max(l-5.,0.)*.11)*smoothstep(34.,4.,s)*(s<0.?exp(s*.05):1.);}
// Something thrown with the speed v, t seconds ago, falling with 9.8 units a second squared. Below the ground it has landed.
vec3 thrown(vec3 v,float t){return t<=0.?vec3(0.):v*t-vec3(0.,4.9*t*t,0.);}
// Move something at 'at' out of the way of the board in the air, so that it stays at least 'room' away.
vec2 aside(vec2 at,float s,float room){vec2 b=boardAt(s),o=at-b-vec2(0.,2.);float l=length(o),k=smoothstep(.5,4.,abs(b.x)+abs(b.y));return l<room?at+o/max(l,.01)*(room-l)*k:at;}
`;

// Whatever a world wants to hide, it puts at -99.
const PROP_VERTEX = /* glsl */`
attribute vec4 iA,iB,iC; attribute float part; uniform float uLoop;
varying vec3 vQ,vN,vW,vU; varying float vS; flat varying vec4 vR; flat varying float vPart;
#ifdef ALONE
varying vec3 vGap;
#endif
${WEIGHTLESS}
void main(){
 vec4 A=iA,B=iB,R=iC; float s=uLoop>0.?mod(A.z-uCam+uBack,uLoop)-26.-uBack:A.z-uCam;
 vU=position; vPart=part; vec3 q=position*B.xyz,n=normal/max(abs(B.xyz),vec3(.0001)); float yaw=A.w;
 /*SHAPE*/
 vQ=q; q.xz=rot(yaw)*q.xz; n.xz=rot(yaw)*n.xz; weightless_(A,q,n,s);
 vec3 c,r,u; roadFrame(s-q.z,c,r,u); vW=c+r*(A.x+q.x)+u*(A.y+q.y);
 vN=normalize(r*n.x+u*n.y+cross(r,u)*n.z); vS=abs(s-q.z); vR=R;
 #ifdef ALONE
 vGap=vec3(A.xy+q.xy-boardAt(s-q.z),uShut.x>=0.&&abs(s+uCam-uShut.y-42.)<50.?1.:0.);
 #endif
 gl_Position=(s<-30.-uBack||s>312.||abs(s+99.)<.01)?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(vW,1.);
}`;

// A sight that stands alone at the end of a stay is meant to disappear in the flip. If the gate stays shut, the player would drive right into it. So it opens by
// itself as soon as the gate is behind the player: a hole with glowing edges grows from the board outwards, until all of it has burnt away.
const PROP_FRAGMENT = /* glsl */`
varying vec3 vQ,vN,vW,vU; varying float vS; flat varying vec4 vR; flat varying float vPart; uniform vec2 uFog;
#ifdef ALONE
varying vec3 vGap;
#endif
void main(){
 vec3 W_=uLean*vW,N=normalize(uLean*vN),V=normalize(uEyeR-W_),col=vec3(1.); float a=1.;
 {/*PAINT*/}
 float f=smoothstep(uFog.x,uFog.y,vS);
 #ifdef ALONE
 float hot=0.; if(vGap.z>.5){ vec2 g=vGap.xy-vec2(0.,3.); float n=noise(g*.16+7.)*.62+noise(g*.55)*.28+noise(g*1.9)*.10,left=length(g)+9.*(n-.5)-uShut.x*uShut.z-1.;
  #ifdef GLOW
  col*=smoothstep(0.,5.,left);
  #else
  if(left<0.)discard; hot=exp(-left*.85); vec3 edge=mix(vec3(1.,.20,.03),vec3(1.,.66,.30),uShut.w); col=mix(col,col*.18,exp(-left*.24))+edge*(hot*1.5+exp(-left*.34)*.22*(.4+n))*mix(1.,.55,uShut.w);
  #endif
 }
 #endif
 #ifdef GLOW
 gl_FragColor=vec4(col*a*(1.-f),1.);
 #else
 gl_FragColor=vec4(mix(col,haze(normalize(uLook*-V)),f),a);
  #ifdef ALONE
  #ifndef CLEAR
  gl_FragColor.a=1.-min(1.,hot*1.3)*(1.-uShut.w);      // the stage leaves the embers their color when the world is gray
  #endif
  #endif
 #endif
}`;

// A place that is left out has a negative number, and `uCam--999.` isn't GLSL.
const neat = text => text.replace(/--(?=[\d.])/g, '+');
// Light comes from above, also when the board is upside down. So a paint gets everything as somebody standing on the road sees it: uLean turns
// what the camera sees into that, and uLook turns that towards the sky. On the road itself nothing changes.
const LEAN = `uniform mat3 uLook,uLean;uniform vec3 uEyeR;void roadFrameR(float a,out vec3 c,out vec3 r,out vec3 u){roadFrame(a,c,r,u);c=uLean*c;r=uLean*r;u=uLean*u;}vec3 bendR(vec3 p){return uLean*bend(p);}\n`;
const upright = text => text.replace(/\buEye\b/g, 'uEyeR').replace(/\buSky\*(?!\(vec3\(viewMatrix)/g, 'uLook*').replace(/\broadFrame\(/g, 'roadFrameR(').replace(/\bbend\(/g, 'bendR('), paints = text => upright(text).replace(/\bvW\b/g, 'W_').replace(/\bvN\b/g, '(uLean*vN)');
// Scenery that repeats stands from 26 behind the player to far ahead. Upside down in a loop the player looks back, so it moves behind.
const REPEAT = /mod\(((?:[^()]|\([^()]*\))*),uLoop\)-26\./g;
// Many copies of one shape. items: { at:[x,y,distance,turn], size:[x,y,z,r0], r:[r1,r2,r3,r4] }
// In chaos everything beside the road floats (see loose.js), except what is `fixed`. What stands `alone` makes way behind a gate that stays shut: see PROP_FRAGMENT.
export function prop(world, { shape, items, loop = 300, vertex = '', paint, glow = false, clear = false, uniforms = {}, double = false, order = 0, fog, fixed = false, alone = !loop && items.length <= 24 }) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = shape.index; for (const k of ['position', 'normal', 'part']) if (shape.attributes[k]) g.setAttribute(k, shape.attributes[k]);
  const fill = (name, pick) => g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap(pick)), 4));
  fill('iA', i => i.at); fill('iB', i => i.size); fill('iC', i => i.r || [0, 0, 0, 0]);
  g.instanceCount = items.length;
  const m = new THREE.ShaderMaterial({
    uniforms: { ...shared, ...world.uniforms, uLoop: { value: loop }, uFog: { value: new THREE.Vector2(...(fog || world.fog)) }, ...uniforms },
    vertexShader: glsl + neat(world.move + PROP_VERTEX.replace('/*SHAPE*/', vertex.replace(REPEAT, 'mod($1+uBack,uLoop)-26.-uBack'))),
    fragmentShader: glsl + LEAN + neat(upright(world.glsl) + PROP_FRAGMENT.replace('/*PAINT*/', paints(paint))),
    defines: { ...(glow ? { GLOW: 1 } : {}), ...(clear ? { CLEAR: 1 } : {}), ...(alone ? { ALONE: 1 } : {}) }, transparent: glow || clear, depthWrite: !(glow || clear),
    blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending, side: double || glow ? THREE.DoubleSide : THREE.FrontSide,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = order; mesh.userData.fixed = fixed; world.scene.add(mesh); return mesh;
}

// A strip that follows the road. x runs from left to right in road units. `height` is GLSL that bends it into hills:
// how far up the ground is at sideways place x and distance d. Paint then gets the slope of the ground as N.
export function strip(world, { left, right, y = 0, paint, across = 2, clear = false, glow = false, uniforms = {}, order = 0, height = '' }) {
  height = neat(height);
  const long = 350, g = new THREE.PlaneGeometry(1, 1, across, long), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, left + (p.getX(i) + .5) * (right - left), y, -30 + (p.getY(i) + .5) * 344);
  const m = new THREE.ShaderMaterial({
    uniforms: { ...shared, ...world.uniforms, uFog: { value: new THREE.Vector2(...world.fog) }, ...uniforms },
    vertexShader: glsl + (height ? `float rise(float x,float d){return ${height};}` : '') + `varying vec3 vP,vW;varying vec2 vB;void main(){vP=position-vec3(0.,0.,uBack);vB=boardAt(vP.z);vW=bend(vP${height ? '+vec3(0.,rise(vP.x,vP.z+uCam),0.)' : ''});gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader: glsl + LEAN + neat(upright(world.glsl)) + (height ? `float rise(float x,float d){return ${height};}` : '') + `varying vec3 vP,vW;varying vec2 vB;uniform vec2 uFog;void main(){float x=vP.x,s=vP.z,d=s+uCam;vec3 W_=uLean*vW,V=normalize(uEyeR-W_),col=vec3(0.);float a=1.;
      ${height ? 'vec3 N;{vec3 c,r,u;roadFrameR(s,c,r,u);float e=.3+abs(s)*.004;N=normalize(u-r*(rise(x+e,d)-rise(x-e,d))/(2.*e)+cross(r,u)*(rise(x,d+e)-rise(x,d-e))/(2.*e));}' : ''}
      {${neat(paints(paint))}}
      ${glow ? '' : 'col*=1.-.7*smoothstep(.15,1.6,vB.y)*smoothstep(1.,0.,(abs(x-vB.x)-4.6*abs(uLean[1].y)+.06*vB.y)/(.5+.16*vB.y))/(1.+.05*vB.y);      // the shadow of the board in the air'}
      float f=smoothstep(uFog.x,uFog.y,abs(s));${glow ? 'gl_FragColor=vec4(col*a*(1.-f),1.);' : 'gl_FragColor=vec4(mix(col,haze(normalize(uLook*-V)),f),mix(a,1.,f));'}}`,
    transparent: clear || glow, depthWrite: !(clear || glow), side: THREE.DoubleSide, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = order; world.scene.add(mesh); return mesh;
}

// Everything behind the scenery. `paint` turns a direction `d` into a color. The sky behind the player, which shows at the top of a loop, is the one in
// front as in a mirror.
export function sky(world, paint, { dome = true } = {}) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, 3, -1, 1, -1, 3, 1]), 3));
  // Straight up, where only a player in a loop ever looks, lines and clouds would run together in one point. So the sky fades into soft clouds
  // and stars there, in the quiet middle of its own colors, which the corners of the picture work out once.
  const over = `float high=smoothstep(.24,.78,D.y);if(high>0.){vec2 p=D.xz/max(D.y,.15),q=p*9.,i=floor(q);p=p*1.2+vec2(uTime*.010,-uCam*.0016);float c=noise(p)*.58+noise(p*2.2+7.)*.29+noise(p*4.7+3.)*.13,lum=dot(vTop,vec3(.25,.6,.15));vec3 top=mix(vec3(lum),vTop,.70)*(.84+.40*smoothstep(.38,.76,c));
    top+=(1.-smoothstep(.03,.16,lum))*step(.80,hash2(i))*smoothstep(.11,.02,length(fract(q)-.5-.7*(vec2(hash2(i+3.),hash2(i+9.))-.5)))*vec3(.50,.58,.72);col=mix(col,top,high);}`;
  const still = text => text.replace(/\b(fwidth|dFdx|dFdy)\(/g, '$1_(').replace(/gl_FragCoord/g, 'vec4(0.)');      // what a corner can't work out: how a color changes from pixel to pixel
  const m = new THREE.ShaderMaterial({
    uniforms: { ...shared, ...world.uniforms, uUnview: { value: new THREE.Matrix4() } }, depthWrite: false, depthFunc: THREE.LessEqualDepth,
    vertexShader: (dome ? glsl + ['fwidth', 'dFdx', 'dFdy'].flatMap(f => ['float', 'vec2', 'vec3'].map(t => `${t} ${f}_(${t} x){return ${t}(${f === 'fwidth' ? '.002' : '0.'});}`)).join('') + '\n' + still(neat(world.glsl)) + `flat varying vec3 vTop;vec3 at_(vec3 d){d=normalize(d);vec3 col=haze(d);{${still(neat(paint))}}return max(col,0.);}` : '') + `uniform mat4 uUnview;varying vec3 vD;void main(){vec4 p=uUnview*vec4(position.xy,1.,1.);vD=p.xyz/p.w;${dome ? 'vTop=(at_(vec3(-.8,.44,-1.))+at_(vec3(.5,.40,-1.)))*.5;' : ''}gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader: glsl + neat(world.glsl) + `varying vec3 vD;${dome ? 'flat varying vec3 vTop;' : ''}void main(){vec3 D=normalize(uSky*(vD-uEye)),d=vec3(D.xy,-abs(D.z)),col=haze(d);{${neat(paint)}} ${dome ? over : ''} gl_FragColor=vec4(col,1.);}`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 50;
  mesh.onBeforeRender = (r, s, cam) => m.uniforms.uUnview.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
  world.scene.add(mesh); return mesh;
}

// The board itself, for while it's in the air: a dark plank with glowing rails, and engines underneath.
function slab(w, color) {
  const cut = [[-4.55, 0, 0], [4.55, 0, 0], [4.55, .02, 1], [4.95, .02, 1], [4.95, .02, 1], [4.95, -.42, 1], [4.95, -.42, 2], [4.1, -.75, 2], [4.1, -.75, 2], [-4.1, -.75, 2], [-4.1, -.75, 2], [-4.95, -.42, 2], [-4.95, -.42, 1], [-4.95, .02, 1], [-4.95, .02, 1], [-4.55, .02, 1]], steps = 160, pos = [], part = [], idx = [];
  for (let i = 0; i <= steps; i++) for (const [x, y, p] of cut) { pos.push(x, y, -30 + 320 * i / steps); part.push(p); }
  for (let i = 0; i < steps; i++) for (let k = 0; k < cut.length; k += 2) { const a = i * cut.length + k, b = a + cut.length; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(part, 1)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    uniforms: { ...shared, ...w.uniforms, uPath: shared.uPath, uFog: { value: new THREE.Vector2(...w.fog) } }, side: THREE.DoubleSide,
    vertexShader: glsl + `attribute float part;varying vec3 vP,vW;varying float vPart,vUp;void main(){vP=position;vPart=part;vUp=abs(boardAt(position.z).y)+abs(boardAt(position.z).x);vW=bend(position+vec3(0.,-.03,0.));gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader: glsl + w.glsl + `varying vec3 vP,vW;varying float vPart,vUp;uniform vec2 uFog;void main(){if(vUp<.1||uWind.z>0.&&vP.z>uWind.x+10.)discard;float x=vP.x,s=vP.z,d=s+uCam;vec3 V=normalize(uEye-vW),c=${color},col;
      if(vPart<.5){float plank=smoothstep(.06,.0,abs(fract(d/12.)-.5)*12.-.1);col=vec3(.016,.018,.028)+.05*plank*c+hitLight(x,s,0.)*.5*passing(s);}
      else if(vPart<1.5){float run=exp(-fract(-d*.012+uBar*2.)*5.);col=c*(.34+.9*run+.35*uPulse.y*passing(s));}
      else{float rib=step(.8,fract(d/3.)),e=length(vec2(fract(d/24.)-.5,(abs(x)-2.3)/24.)*24.);col=vec3(.03,.032,.042)*(1.+rib)+c*(smoothstep(1.5,1.2,e)*smoothstep(.5,.9,e)*1.6+exp(-e*1.1)*.7*(1.+uPulse.x));}
      float f=smoothstep(uFog.x,uFog.y,s);gl_FragColor=vec4(mix(col,haze(normalize(uSky*-V)),f),1.);}`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = -1; w.scene.add(mesh); return mesh;
}

// A world: its scene, its colors, and the way its road moves. `reach` is how far ahead its road can be seen, and so its notes.
export function world({ palettes, haze, fog = [110, 290], reach = 275, turn = () => 0, climb = () => 0, bank = () => 0, ride = null, passes = [], board = 'uLane[laneOf(fract(s*.011+uBar*.25))]' }) {
  const w = { scene: new THREE.Scene(), fog, reach, palettes, angles: { turn, climb, bank: d => TWIST * bank(d) }, ride, passes: [...passes].sort((a, b) => a - b), uniforms: { uPath: { value: null }, uRide: { value: new THREE.Vector3() }, uSky: { value: new THREE.Matrix3() }, uLook: { value: new THREE.Matrix3() }, uLean: { value: new THREE.Matrix3() }, uEyeR: { value: new THREE.Vector3() }, uP: { value: palettes[0].map(rgb) }, uStay: { value: 0 }, uVisit: { value: 0 }, uShut: { value: new THREE.Vector4(-1, 0, 1, 0) } }, move: '' };      // `move` is GLSL for vertex code, like `glsl` is for paint
  w.glsl = `uniform mat3 uSky;uniform vec3 uP[${palettes[0].length}];vec3 haze(vec3 d){d.z=-abs(d.z);${haze}}\n`;
  if (ride) slab(w, board);
  w.paint = (i, visit = 0) => { w.uniforms.uVisit.value = visit; w.uniforms.uP.value.forEach((v, k) => v.copy(rgb(palettes[i % palettes.length][k]))); };
  return w;
}

// Every stay of a song in a world: when it starts, and where it starts and ends on the road. `n` counts them from 0.
export const visits = (song, name) => song.stops.flatMap((s, i) => s.world === name ? [{ t: s.t, from: s.t * SPEED, to: (song.stops[i + 1]?.t ?? song.seconds) * SPEED, palette: s.palette, last: !song.stops[i + 1] }] : []).map((v, n) => ({ ...v, n }));

// Where the beats of a song fall on the road while a world is showing. For columns, gates and arches that pass on the beat.
export function beatPlaces(song, name, every = 1) {
  const shown = song.stops.flatMap((s, i) => s.world === name ? [[s.t - 1.2, (song.stops[i + 1]?.t ?? song.seconds) + 8]] : []); return song.beats.filter((t, i) => i % every === 0 && shown.some(([a, b]) => t > a && t < b)).map(t => t * SPEED);
}

export const rand = seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

export function rounded(w, h, r) {
  const s = new THREE.Shape(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return s;
}

// A hollow frame to fly through.
export function frameShape(w, h, r, thick, deep) {
  const s = rounded(w, h, r); s.holes.push(rounded(w - thick * 2, h - thick * 2, Math.max(.1, r - thick)));
  const g = new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: false, curveSegments: 6 }); g.translate(0, 0, -deep / 2); return indexed(g);
}

// Give a shape without an index one, so every prop is built the same way.
export function indexed(g) { if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i)); return g; }

// Join simple shapes into one.
export function join(list) {
  const pos = [], nor = [], idx = []; let base = 0;
  for (const g0 of list) { const g = indexed(g0); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); for (const i of g.index.array) idx.push(i + base); base += g.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
