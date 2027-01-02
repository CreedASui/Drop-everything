// Two instanced draw calls in the world pass. No input polling, asset requests or changes to scoring.
import * as THREE from 'three';
import { prop, rgb } from '../src/shaders.js';
import { ROWS } from '../src/lanes.js';
import { models } from './models.js';

// Enamel, wing amplitude, secondary motion and strand shape.
const looks = {
  hellStage: ['#cd3622', .16, 'pick', 'flare'], dragonPass: ['#fa4c15', .53, 'fly', 'flare'],
  thunderThrone: ['#5b96d7', .19, 'strike', 'arc'], batVillage: ['#b33c22', .47, 'fly', 'veil'],
  wolfWood: ['#8b9cb8', .12, 'howl', 'veil'], draculaCastle: ['#a51530', .54, 'fly', 'veil'],
  tournament: ['#2372a3', .17, 'strike', 'flare'], operaHouse: ['#ae2049', .15, 'bow', 'gold'],
  krakenSea: ['#1ca1a2', .23, 'swim', 'tide'], bellHeaven: ['#f8dec2', .36, 'swing', 'gold'],
  neonCity: ['#e83392', .23, 'fan', 'arc'], deepChip: ['#0bc2a6', .05, 'iris', 'arc'],
  holeRave: ['#774dff', .25, 'orbit', 'arc'], carnivalNight: ['#13afaf', .22, 'drum', 'gold'],
  parrotBeach: ['#ef2316', .42, 'fly', 'tide'], jaguarTemple: ['#178963', .13, 'howl', 'gold'],
  bossThrone: ['#8930b3', .09, 'speaker', 'flare'], bossArena: ['#ce3e71', .15, 'eq', 'arc'],
  bossBelly: ['#d52950', .22, 'heart', 'tide']
};

function sculpture(encoded) {
  const raw = new Uint8Array(encoded.length / 2);
  for (let i = 0; i < raw.length; i++) raw[i] = parseInt(encoded.slice(2*i, 2*i+2), 16);
  const view = new DataView(raw.buffer), count = view.getUint16(0, true);
  const xyz = new Float32Array(count * 3), role = new Float32Array(count);
  let cursor = 2;
  for (let i = 0; i < count; i++) {
    for (let j = 0; j < 3; j++, cursor += 2) xyz[3*i+j] = view.getInt16(cursor, true) / 16000;
    role[i] = raw[cursor++];
  }
  const index = new Uint16Array((raw.length - cursor) / 2);
  for (let i = 0; i < index.length; i++, cursor += 2) index[i] = view.getUint16(cursor, true);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(xyz, 3));
  g.setAttribute('part', new THREE.BufferAttribute(role, 1));
  g.setIndex(new THREE.BufferAttribute(index, 1)); g.computeVertexNormals();
  return g;
}

// Split the five-lane board's middle note into a mirrored pair, leaving the vanishing point clear.
function anchors(rows) {
  const items = [];
  for (const side of [-1, 1]) for (let k = 0; k < Math.ceil(rows / 2); k++) {
    const lane = side < 0 ? k : rows - 1 - k, size = .83 + k * .16;
    items.push({ at: [side * (6.90 + k * .42), 1.90 + k * 1.27, 3.15 + k * 5.87, 0],
      size: [size, size, size, k], r: [lane, 0, 0, 2] });
  }
  return items;
}

const motion = {
  fly: 'wing += sin(phase*4.3)*.32*energy; pitch += .23*energy; yaw += hand*.18*energy;',
  pick: 'roll += hand*impulse*.43; pitch -= .2*energy;',
  strike: 'roll -= hand*impulse*.52; pitch += .33*energy;',
  howl: 'pitch -= .42*energy; yaw -= hand*energy*.22;',
  swing: 'roll += .48*sin(phase*2.)*energy;',
  swim: 'roll += .24*sin(phase)*energy; wing+=.17*sin(phase*2.5+q.y*5.)*energy;',
  bow: 'pitch += .42*energy; roll += hand*.1*energy;',
  fan: 'wing += .28*cos(phase*1.8)*energy; roll += .17*energy;',
  iris: 'yaw += .39*sin(phase)*energy; if(is(part,3.))q.y*=1.+.4*energy;',
  orbit: 'if(is(part,4.)){q.xz=rot(phase)*q.xz;n.xz=rot(phase)*n.xz;}roll+=.4*energy;',
  drum: 'pitch+=impulse*.38; roll+=.13*sin(phase*3.)*energy;',
  speaker: 'if(is(part,3.))q.z+=.22*energy; if(is(part,4.))q.y*=1.+.3*energy;',
  eq: 'if(is(part,4.))q.y*=1.+(.52+.35*sin(abs(q.x)*21.+phase*2.))*energy; roll-=.25*hand*energy;',
  heart: 'q*=1.+.17*energy; wing+=.18*sin(phase*2.)*energy;'
};

const common = `
  float hand=sign(A.x), phase=uTime*3.2+R.x*1.24+hand*.42, impulse=R.y;
  float energy=min(1.,impulse+R.z*.77);
  float bob=.106*sin(phase)+.065*uPulse.x+energy*(.52+.08*sin(phase*2.));
  vec3 anchor=vec3(A.x+hand*(.12*sin(phase*.66)+.24*impulse),A.y+bob,A.z);
`;
function animate(style, amount) {
  return common + `
    float roll=.054*sin(phase),pitch=.088*cos(phase*.7),wing=${amount.toFixed(3)}*(.26+.32*sin(phase)+energy*.72);
    yaw=-hand*.32+sin(phase*.57)*.145;
    ${motion[style]}
    if(is(part,4.)){mat2 f=rot(-wing*sign(q.x));q.xy=f*q.xy;n.xy=f*n.xy;}
    q.yz=rot(pitch)*q.yz;n.yz=rot(pitch)*n.yz;
    q.xy=rot(roll)*q.xy;n.xy=rot(roll)*n.xy;
    q*=.82+.34*energy;
    q.y+=.1*sin(phase*.57)*impulse;
    s=anchor.z; A.xy=anchor.xy+boardAt(s);
  `;
}
function finish(enamel) {
  const tint = rgb(enamel).toArray().map(v => v.toFixed(5)).join(',');
  return `
    vec3 dye=vec3(${tint}), lane=uTrue[int(vR.x+.5)];
    float energy=min(1.,vR.y+.76*vR.z);
    vec3 norm=dot(V,N)<0.?-N:N, light=normalize(vec3(-.54,.88,.39));
    float rim=pow(1.-sat(dot(norm,V)),2.6);
    float spec=pow(sat(dot(norm,normalize(light+V))),26.);
    float grain=noise3(vU*33.)*.18+.87;
    vec3 base=is(vPart,0.)?vec3(.028,.025,.046):is(vPart,2.)?vec3(.87,.49,.145):dye;
    col=base*grain*(.34+.83*sat(dot(norm,light)))+vec3(.93,.8,.64)*spec*.6;
    col+=rim*(vec3(.16,.18,.25)+lane*energy*.52);
    if(is(vPart,4.))col+=lane*(.09+energy*.38);
    if(is(vPart,3.))col=lane*(.80+1.65*energy)+vec3(.055);
    col*=.53+.56*energy;
  `;
}

// Two strands per lane follow the road before climbing outwards. No geometry in the note pass.
function strands() {
  const p = [], ids = [], n = 36;
  for (const hand of [-1, 1]) {
    const offset = p.length / 3;
    for (let j = 0; j <= n; j++) {
      for (const v of [-1, 1]) p.push(j / n, v, hand);
      const a = offset + j * 2;
      if (j < n) ids.push(a, a+1, a+2, a+1, a+3, a+2);
    }
  }
  const g = new THREE.BufferGeometry(); g.setIndex(ids);
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_,i) => Number(i%3===1)), 3));
  g.setAttribute('part', new THREE.Float32BufferAttribute(new Float32Array(p.length/3), 1));
  return g;
}
const patterns = {
  veil: '.20*sin(t*11.+phase)*plait', flare: '.12*cos(t*19.-phase*2.)*plait',
  tide: '.32*sin(t*9.-phase)*plait', gold: '.14*cos(t*12.-phase)*plait',
  arc: '.12*(hash(floor(t*14.)+R.x)-.5)*plait'
};
function route(kind) {
  return common + `
    float t=position.x, plait=position.z, arc=smoothstep(.36,.93,t);
    float edge=smoothstep(.04,.61,t);
    s=mix(0.,anchor.z,t*t);
    vec2 path=boardAt(s);
    float x=mix(laneX(R.x),hand*5.65,edge);
    float y=.078+.022*B.w;
    x=mix(x,anchor.x,arc);
    y=mix(y,anchor.y,arc);
    float lift=sin(3.141593*arc);
    y+=lift*(.63+${patterns[kind]});
    float width=(.098+.064*energy)*(.6+.4*edge);
    x+=width*position.y*arc+lift*.14*plait;
    y+=width*position.y*(1.-arc*.6);
    A.xy=path+vec2(x,y);q=vec3(0.);n=vec3(0.,1.,0.);
  `;
}
const light = `
  float t=vU.x, width=abs(vU.y);
  float p=exp(-((t-vR.w*3.6)*(t-vR.w*3.6))*36.);
  float pearl=.5+.5*cos(15.*t-uTime*9.+vU.z*.68);
  float tail=vR.z*(.35+.21*pearl+.96*pow(pearl,8.));
  float line=(pow(1.-width,3.)+.19*(1.-width))*(vU.z<0.?.63:1.);
  col=uLane[int(vR.x+.5)]*(p*1.55+tail+.27*vR.y)*line*(.27+.73*smoothstep(.26,.6,t));
`;

export function mount(world, name, rows = ROWS) {
  if (!Object.hasOwn(looks, name) || world.kinetic) return;
  const [dye, amount, movement, strand] = looks[name];
  const items = anchors(rows);
  const body = prop(world, { shape: sculpture(models[name]), items, vertex: animate(movement, amount),
    paint: finish(dye), loop: 0, double: true, fixed: true });
  const cord = prop(world, { shape: strands(), items, vertex: route(strand),
    paint: light, loop: 0, glow: true, order: 4, fixed: true });
  const signal = body.geometry.attributes.iC;
  signal.setUsage(THREE.DynamicDrawUsage); cord.geometry.setAttribute('iC', signal);
  body.name = name + ' / lane sculptures'; cord.name = name + ' / light cords'; cord.visible = false;
  world.kinetic = { signal, cord, last: -Infinity };
}

// Signal is [lane, impact, held envelope, travelling pulse age]. Judge.holding contains scored sustains only.
export function resonate(worlds, now, dt, judge, hits, calm) {
  for (const name in worlds) {
    const state = worlds[name].kinetic;
    if (!state) continue;
    const { signal, cord } = state;
    const seek = now < state.last || now - state.last > .45;
    state.last = now;
    let active = false;
    for (let j = 0; j < signal.count; j++) {
      const lane = signal.getX(j), was = seek ? 0 : signal.getZ(j);
      const held = !!judge.holding?.[lane], gain = calm ? .19 : 1;
      const sustain = was + ((held ? gain : 0) - was) * (1 - Math.exp(-Math.max(dt,0)*(held ? 22 : 13)));
      let age = 2, strength = 0;
      for (let i = hits.length - 1; i >= 0; --i) {
        const h = hits[i], elapsed = now - h.t;
        if (h.lane !== lane || elapsed < 0 || elapsed > .9 || !(h.power > 0)) continue;
        age = elapsed; strength = Math.min(1, h.power) * gain; break;
      }
      const impulse = strength * Math.min(1, age * 14) * Math.exp(-age*3.95);
      const live = !calm && age <= .42;
      signal.setXYZW(j, lane, impulse, sustain < .002 ? 0 : sustain, live ? age : 2);
      active ||= live || sustain >= .002 || impulse > .01;
    }
    signal.needsUpdate = true; cord.visible = active;
  }
}
