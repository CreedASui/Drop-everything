// The board where it leaves the ground and winds through the sky: lanes on top, rails of light along both sides, and colored tubes
// underneath. Far ahead it puts itself together piece by piece. See figures.js for the shapes.
import * as THREE from 'three';
import { shared, glsl } from './shaders.js';

const VERTEX = `attribute float part;attribute vec2 face;varying vec3 vP,vW,vN;varying float vPart;void main(){float s=mix(uWind.x,uWind.y,position.z);vP=vec3(position.xy,s);vPart=part;vec3 c,r,u;roadFrame(s,c,r,u);vW=c+r*position.x+u*(position.y-.05);vN=r*face.x+u*face.y;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;
const HOLES = `float left=(uWind.y-vP.z)/44.,tile=hash2(floor(vec2(vP.x*.5+50.,(vP.z+uCam)*.25)));if(tile*.96+.02>left)discard;`;
const PAINT = `varying vec3 vP,vW,vN;varying float vPart;void main(){${HOLES}
  float x=vP.x,s=vP.z,d=s+uCam,on=(s-uWind.x)/10.;if(on<1.&&hash2(gl_FragCoord.xy)>on)discard;if(s>60.&&hash2(gl_FragCoord.xy)>smoothstep(8.,22.,length(vW-uEye)))discard;      // a far part that comes right past the player's nose would only be in the way
 
  vec3 N=normalize(vN),V=normalize(uEye-vW),c=uLane[laneOf(fract(s*.011+uBar*.25))],col;if(dot(N,V)<0.)N=-N;float k=x/LW+uRows*.5,f=abs(fract(k)-.5),fresh=smoothstep(.22,0.,left-tile*.96-.02),sun=.45+.75*sat(dot(N,normalize(vec3(-.35,.8,.5)))),rim=pow(1.-sat(dot(N,V)),3.);vec3 own=uTrue[int(clamp(k,0.,uRows-.01))];
  if(vPart<.5){float seam=smoothstep(.07,.0,abs(fract(d/8.)-.5)*8.-.06),flow=pow(fract(s*.021+uBar),6.);col=(vec3(.020,.022,.040)+own*(.030+.055*flow)+seam*.035)*sun+laneLines(x,.015)*vec3(.16,.18,.26)+hitLight(x,s,0.)*.35;}
  else if(vPart<1.5){float run=exp(-fract(-s*.016-uBar*2.)*4.);col=c*(.55+1.5*run+.45*uPulse.y)+vec3(run*run*.5);}
  else{float rib=step(.84,fract(d/4.)),dash=.35+.65*smoothstep(.5,.4,abs(fract(d/22.+uBar*.5)-.5));col=vec3(.045,.045,.075)*(1.+rib*1.3)*sun+own*(exp(-f*f*260.)*1.15+exp(-f*5.)*.10)*dash*(1.-.55*rib)*(1.+.35*uPulse.x);}
  col=(col+c*rim*.20)*mix(1.,.42,smoothstep(90.,260.,length(vW-uEye)))+mix(c,vec3(1.),.4)*fresh*1.4;gl_FragColor=vec4(col,1.);}`;

// Across: a flat top, a raised rail on each side, and a hull below. [x, y, part, way it faces].
function shape() {
  const cut = [[-4.55, 0, 0, 0, 1], [4.55, 0, 0, 0, 1], [4.55, .16, 1, 0, 1], [5.05, .16, 1, 0, 1], [5.05, .16, 1, 1, 0], [5.05, -.42, 1, 1, 0], [5.05, -.42, 2, .5, -1], [4.1, -.85, 2, .2, -1], [4.1, -.85, 2, 0, -1], [-4.1, -.85, 2, 0, -1], [-4.1, -.85, 2, -.2, -1], [-5.05, -.42, 2, -.5, -1], [-5.05, -.42, 1, -1, 0], [-5.05, .16, 1, -1, 0], [-5.05, .16, 1, 0, 1], [-4.55, .16, 1, 0, 1]], steps = 330, pos = [], part = [], face = [], idx = [], n = cut.length;
  for (let i = 0; i <= steps; i++) for (const [x, y, p, a, b] of cut) { pos.push(x, y, i / steps); part.push(p); face.push(a, b); }
  for (let i = 0; i < steps; i++) for (let k = 0; k < n; k += 2) { const a = i * n + k, b = a + n; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(part, 1)); g.setAttribute('face', new THREE.Float32BufferAttribute(face, 2)); g.setIndex(idx); return g;
}

// Rings of light around the board in a loop, one on every beat. The player flies through them. `set` takes their distances. Where the far
// side of the loop comes down right next to the player, they're left out.
const RING = `attribute vec2 iR;varying vec3 vC,vL;void main(){float s=iR.x-uCam,a=position.x*6.2832,b=position.y*6.2832,on=step(-8.,s)*smoothstep(uWind.y,uWind.y-50.,s)*step(.01,uWind.z),beat=.5+.5*uPulse.y,big=8.6+.5*uPulse.x;vec3 c,r,u;roadFrame(s,c,r,u);if(s>70.)on*=smoothstep(26.,50.,length(c-uEye));vec3 out_=r*cos(a)+u*sin(a);
  vec3 p=c+u*3.9+out_*(big+.20*cos(b))+cross(r,u)*.20*sin(b);vL=vec3(vec2(cos(a),sin(a))*big+vec2(0.,3.9),on*uWind.z);vC=mix(uLane[int(mod(iR.y,5.))],vec3(.9),.42)*(.55+.55*beat)*mix(.30,1.,smoothstep(-2.,46.,s))*mix(1.,.5,smoothstep(90.,260.,length(p-uEye)));gl_Position=on<.01?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);}`;
export function rings(scene, most = 400) {
  const g = new THREE.InstancedBufferGeometry(), pos = [], idx = [], n = 64, k = 5, data = new THREE.InstancedBufferAttribute(new Float32Array(most * 2), 2); for (let i = 0; i <= n; i++) for (let j = 0; j <= k; j++) pos.push(i / n, j / k, 0); for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = i * (k + 1) + j, b = a + k + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('iR', data); g.setIndex(idx); g.instanceCount = 0;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...shared }, side: THREE.DoubleSide, transparent: true, depthWrite: false, vertexShader: glsl + RING, fragmentShader: glsl + 'varying vec3 vC,vL;void main(){if(vL.y<.1&&abs(vL.x)<5.2)discard;gl_FragColor=vec4(vC,vL.z*.62);}'      /* under the board they can't be seen */ })); mesh.name = 'rings'; mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = -8; scene.add(mesh);
  mesh.set = list => { g.instanceCount = Math.min(most, list.length); list.slice(0, most).forEach((d, i) => data.setXY(i, d, i)); data.needsUpdate = true; }; return mesh;
}

// What the speed does: streaks of air that rush by on the way down (uRush.x), and sparks that the rails throw where a curve presses the board
// hard (uRush.y). The sparks fly off, fall, and go out.
const WIND = `attribute vec4 iW;varying vec3 vC;varying float vA;void main(){vec3 c,r,u,p;if(iW.w<.5){float s=mod(iW.x*120.-uTime*(70.+60.*iW.y)*(uSpeed/28.),120.)-8.,a=iW.y*6.2832,far=7.+11.*iW.z;roadFrame(s+position.y*(5.+9.*uRush.x),c,r,u);p=c+r*(cos(a)*far+position.x*.05)+u*(5.+sin(a)*far*.8);vC=vec3(.52,.62,.78);vA=smoothstep(.12,.62,uRush.x)*.42*smoothstep(-8.,6.,s)*smoothstep(112.,60.,s);}
  else{float life=fract(uTime*(1.5+iW.y)+iW.x),t=life*.62,side=iW.w<1.5?-1.:1.,s=2.+30.*hash(floor(uTime*(1.5+iW.y)+iW.x)+iW.z*77.)-t*uSpeed*.75;roadFrame(s,c,r,u);vec2 v=vec2(side*(3.+9.*iW.z),7.+9.*iW.y);vec2 q=v*t+vec2(0.,-15.*t*t),w=normalize(v+vec2(0.,-30.*t));p=c+r*(side*4.95+q.x+w.x*position.y*.55+w.y*position.x*.07)+u*(q.y+w.y*position.y*.55-w.x*position.x*.07)+normalize(cross(r,u))*position.y*.5;vC=mix(vec3(1.,.46,.12),vec3(1.,.78,.40),iW.y)*1.5;vA=smoothstep(.55,1.,uRush.y)*(1.-life);}
  gl_Position=vA<.01?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);}`;
export function wind(scene) {
  const g = new THREE.InstancedBufferGeometry(), n = 130, data = new Float32Array(n * 4); let seed = 7; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647; for (let i = 0; i < n; i++) data.set([r(), r(), r(), i < 70 ? 0 : i % 2 + 1], i * 4);
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iW', new THREE.InstancedBufferAttribute(data, 4)); g.instanceCount = n;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...shared }, side: THREE.DoubleSide, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, vertexShader: glsl + WIND, fragmentShader: glsl + 'varying vec3 vC;varying float vA;void main(){gl_FragColor=vec4(vC*vA,1.);}' })); mesh.name = 'wind'; mesh.frustumCulled = false; mesh.renderOrder = -7; scene.add(mesh); return mesh;
}

// It belongs to the notes, not to the world: whatever stands around there, the whole shape can be seen.
export function ribbon(scene) {
  const m = new THREE.ShaderMaterial({ uniforms: { ...shared }, side: THREE.DoubleSide, vertexShader: glsl + VERTEX, fragmentShader: glsl + PAINT, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 6 });
  // The board under the player isn't drawn here, but it still hides what lies behind it, like the road beyond the top of a hill.
  const near = new THREE.Mesh(shape(), new THREE.ShaderMaterial({ uniforms: { ...shared }, side: THREE.DoubleSide, vertexShader: glsl + VERTEX.replace('mix(uWind.x,uWind.y,position.z)', 'mix(-7.,uWind.x+9.,position.z)'), fragmentShader: 'void main(){gl_FragColor=vec4(0.);}', polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 10 })); near.material.colorWrite = false; near.frustumCulled = false; near.renderOrder = -10;
  const mesh = new THREE.Mesh(shape(), m); mesh.name = 'ribbon'; mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = -9; mesh.add(near); scene.add(mesh); return mesh;
}
