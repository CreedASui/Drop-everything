// Light the surfaces already in the scene. Do not attach any objects to the player's shoulders.
import * as THREE from 'three';
import { ROWS } from '../src/lanes.js';
import { models } from './models.js';
import { makeTurn } from './turn.js';

const families = [
  ['hellStage', 'dragonPass', 'thunderThrone'],
  ['batVillage', 'wolfWood', 'draculaCastle', 'tournament'],
  ['operaHouse', 'krakenSea', 'bellHeaven'],
  ['neonCity', 'deepChip', 'holeRave'],
  ['carnivalNight', 'parrotBeach', 'jaguarTemple'],
  ['bossThrone', 'bossArena', 'bossBelly']
];

// These vary the reflection along the road, not the timing. Multiple lanes combine without a white flash.
const pattern = [
  '.68+.32*abs(sin(d*.78+sin(d*2.)))',
  '.68+.32*pow(abs(sin(d*.63)),3.)',
  '.78+.22*cos(d*1.4)',
  '.60+.4*smoothstep(.06,.23,abs(fract(d*.4)-.5))',
  '.76+.24*sin(d*1.25+abs(x)*2.)',
  '.6+.4*smoothstep(-.3,.5,cos(d*1.26))'
];

function lighting(family) {
  return `
uniform vec4 uKinetic[5];
uniform float uKineticOn;
vec3 laneBounce(float x, float h, float s, float solid) {
  if (uKineticOn<.001 || s < -2. || s > 57. || abs(x)>18. || abs(h)>13.) return vec3(0.);
  float edge=abs(x), d=s+uCam;
  float rim=1.-smoothstep(.06,.46,abs(edge-4.43));
  float spill=smoothstep(4.12,4.96,edge)*(1.-smoothstep(5.,18.,edge));
  float range=(1.-smoothstep(22.,57.,s))*smoothstep(-2.,.25,s);
  float textureLight=${pattern[family]};
  vec3 result=vec3(0.);
  for (int i=0; i<5; ++i) {
    if (float(i)>=uRows) break;
    vec4 signal_=uKinetic[i];
    if (signal_.y+signal_.z<.001) continue;
    float lx=laneX(float(i)), side=lx*x;
    if (side<0.) continue;
    float across=abs(x-lx);
    // Glints run along the lane boundaries toward the edge, then wash into nearby architecture.
    float trim=1.-smoothstep(.025,.16,abs(across-LW*.47));
    float path=max(s,0.)*.013+across*.019+abs(h)*.018;
    float age=signal_.x-path;
    float impulse=smoothstep(-.075,.015,age)*(1.-smoothstep(.015,.30,age))*signal_.y;
    float held=signal_.z*(.46+.21*cos(uTime*6.-path*22.));
    float strength=(impulse+held)*range;
    float surface=(.48*rim+.16*trim*(1.-smoothstep(4.,4.4,edge))+.18*spill);
    float reflected=.16*spill*(1.-smoothstep(1.6,13.,abs(h)));
    result+=uTrue[i]*strength*mix(surface,reflected,solid)*textureLight;
  }
  return uKineticOn*result/(1.+dot(result,vec3(.69)));
}
`;
}

// Only the game's strip, airborne board and opaque prop templates have the needed road-space inputs.
// The existing depth test, alpha, shadows and geometry determine exactly where light can land.
function lightMaterial(mesh, state, code) {
  const m = mesh.material;
  if (!m?.isShaderMaterial || m.uniforms.uKinetic || !m.uniforms.uFog || m.blending===THREE.AdditiveBlending) return;
  const fs = m.fragmentShader, vs = m.vertexShader;
  const prop = !!mesh.geometry?.attributes?.iA && !m.transparent && vs.includes('s-q.z');
  const strip = vs.includes('vP=position') && fs.includes('vP.x');
  if (!prop && !strip) return;
  const main = fs.lastIndexOf('void main()'), end = fs.lastIndexOf('}');
  if (main < 0 || end <= main || !fs.includes('gl_FragColor')) return;
  let varying = '', sample;
  if (prop) {
    const assign = vs.lastIndexOf('gl_Position=');
    if (assign < 0) return;
    varying = 'varying vec3 vKineticRoad;\n';
    m.vertexShader = varying + vs.slice(0,assign) +
      'vKineticRoad=vec3(A.xy+q.xy,s-q.z);\n' + vs.slice(assign);
    sample = 'laneBounce(vKineticRoad.x,vKineticRoad.y,vKineticRoad.z,1.)';
  } else {
    // An airborne board already uses the board's own path. Fade the reflections on the road beneath it.
    sample = 'laneBounce(vP.x,vP.y,vP.z,0.)';
    if (fs.includes('varying vec2 vB')) sample += '*(1.-smoothstep(.05,1.5,length(vB)))';
  }
  m.uniforms.uKinetic = { value: state.signals };
  m.uniforms.uKineticOn = state.enabled;
  m.fragmentShader = fs.slice(0,main) + varying + code + fs.slice(main,end)
    + '\n gl_FragColor.rgb+=(' + sample + ')*clamp(gl_FragColor.a,0.,1.);\n' + fs.slice(end);
  m.needsUpdate = true;
}

export function mount(world, name, rows = ROWS) {
  const family = families.findIndex(list => list.includes(name));
  if (family < 0 || !Object.hasOwn(models, name) || world.kinetic) return;
  const state = world.kinetic = {
    signals: Array.from({length:5}, () => new THREE.Vector4(2,0,0,0)),
    enabled: { value:1 }, rows, last: -Infinity, turn: makeTurn(name, rows)
  };
  const code = lighting(family);
  world.scene.traverse(mesh => lightMaterial(mesh, state, code));
}

// Judge.holding contains scored sustains only. Release and seek clear lingering light.
export function resonate(worlds, now, dt, judge, hits, calm) {
  for (const name in worlds) {
    const state = worlds[name].kinetic;
    if (!state) continue;
    const seek = now < state.last || now - state.last > .45;
    state.last = now;
    for (let lane = 0; lane < state.rows; lane++) {
      const signal = state.signals[lane], was = seek ? 0 : signal.z;
      const held = !!judge.holding?.[lane], gain = calm ? .18 : 1;
      const hold = was + ((held ? gain : 0) - was)*(1-Math.exp(-Math.max(0,dt)*(held ? 22 : 13)));
      let age = 2, power = 0;
      for (let i=hits.length-1;i>=0;i--) {
        const h = hits[i], elapsed = now-h.t;
        if (h.lane!==lane || elapsed<0 || elapsed>1.4 || !(h.power>0)) continue;
        age = elapsed; power = Math.min(1,h.power)*gain; break;
      }
      signal.set(age, power, hold < .002 ? 0 : Math.min(gain,hold), 0);
    }
  }
}

// The game flip lasts 720ms. A separate, depth-cleared pass occupies only its middle 400ms.
// One sculpture per lane, only on alternating changes, behind every note and never in scenery.
export function showTurn(to, from, stop, flip, aspect, calm) {
  const state = to?.kinetic;
  if (!state || !state.enabled.value || calm || from === to || stop <= 0 || stop % 2 !== 1
      || !(flip > .16 && flip < .16 + 5/9)) return null;
  const scene = state.turn;
  scene.userData.progress.value = (flip-.16)*1.8;
  scene.userData.aspect.value = aspect;
  return scene;
}
