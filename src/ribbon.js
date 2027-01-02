// The board where it leaves the ground and winds through the sky: lanes on top, rails of light along both sides, and colored tubes
// underneath. Far ahead it puts itself together piece by piece. See figures.js for the shapes.
import * as THREE from 'three';
import { shared, glsl } from './shaders.js';

const VERTEX = `attribute float part;attribute vec2 face;varying vec3 vP,vW,vN;varying float vPart;void main(){float s=mix(uWind.x,uWind.y,position.z);vP=vec3(position.xy,s);vPart=part;vec3 c,r,u;roadFrame(s,c,r,u);vW=c+r*position.x+u*(position.y-.05);vN=r*face.x+u*face.y;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;
const HOLES = `float left=(uWind.y-vP.z)/44.,tile=hash2(floor(vec2(vP.x*.5+50.,(vP.z+uCam)*.25)));if(tile*.96+.02>left)discard;`;
const PAINT = `varying vec3 vP,vW,vN;varying float vPart;void main(){${HOLES}
  float x=vP.x,s=vP.z,d=s+uCam,on=(s-uWind.x)/10.;if(on<1.&&hash2(gl_FragCoord.xy)>on)discard;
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

// It belongs to the notes, not to the world: whatever stands around there, the whole shape can be seen.
export function ribbon(scene) {
  const m = new THREE.ShaderMaterial({ uniforms: { ...shared }, side: THREE.DoubleSide, vertexShader: glsl + VERTEX, fragmentShader: glsl + PAINT, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 6 });
  const mesh = new THREE.Mesh(shape(), m); mesh.name = 'ribbon'; mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = -9; scene.add(mesh); return mesh;
}
