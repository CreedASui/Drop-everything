// One short fan on a map change. The stage owns its clock and the depth pass.
import * as THREE from 'three';
import { COLORS, ROWS } from '../src/lanes.js';
import { models } from './models.js';

// Enamel, wing travel and the gesture of each Blender sculpture.
const looks = {
  hellStage: ['#cd3622', .16, 'pick'], dragonPass: ['#fa4c15', .53, 'fly'],
  thunderThrone: ['#5b96d7', .19, 'strike'], batVillage: ['#b33c22', .47, 'fly'],
  wolfWood: ['#8b9cb8', .12, 'howl'], draculaCastle: ['#a51530', .54, 'fly'],
  tournament: ['#2372a3', .17, 'strike'], operaHouse: ['#ae2049', .15, 'bow'],
  krakenSea: ['#1ca1a2', .23, 'swim'], bellHeaven: ['#f8dec2', .36, 'swing'],
  neonCity: ['#e83392', .23, 'fan'], deepChip: ['#0bc2a6', .05, 'iris'],
  holeRave: ['#774dff', .25, 'orbit'], carnivalNight: ['#13afaf', .22, 'drum'],
  parrotBeach: ['#ef2316', .42, 'fly'], jaguarTemple: ['#178963', .13, 'howl'],
  bossThrone: ['#8930b3', .09, 'speaker'], bossArena: ['#ce3e71', .15, 'eq'],
  bossBelly: ['#d52950', .22, 'heart']
};

export function sculpture(encoded) {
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

// Each branch is uniform across the draw, so all maps share a single program.
const gestures = {
  fly:     'wing += .16 * sin(phase * 1.5); pitch += .15 * lift;',
  pick:    'roll += .22 * hand * beat; pitch -= .16 * lift;',
  strike:  'roll -= .24 * hand * beat; pitch += .22 * lift;',
  howl:    'pitch -= .31 * lift; yaw -= .15 * hand * lift;',
  swing:   'roll += .31 * sin(phase);',
  swim:    'roll += .15 * sin(phase); wing += .1 * sin(phase + q.y * 4.);',
  bow:     'pitch += .29 * lift; roll += .09 * hand * lift;',
  fan:     'wing += .17 * cos(phase); roll += .13 * lift;',
  iris:    'yaw += .25 * sin(phase); if (lens) q.y *= 1. + .2 * lift;',
  orbit:   'if (moving) { q.xz = rot(phase) * q.xz; n.xz = rot(phase) * n.xz; }',
  drum:    'pitch += .29 * beat; roll += .1 * sin(phase * 1.5);',
  speaker: 'if (lens) q.z += .14 * lift; if (moving) q.y *= 1. + .12 * lift;',
  eq:      'if (moving) q.y *= 1. + (.22 + .15 * sin(abs(q.x) * 21. + phase)) * lift;',
  heart:   'q *= 1. + .095 * beat; wing += .12 * sin(phase);'
};

const vertexShader = `
  attribute float part, lane;
  attribute vec3 laneTint;
  uniform float progress, aspect, amount, laneCount;
  uniform int gesture;
  varying float vRole;
  varying vec3 vN, vEye, vTint;

  mat2 rot(float a) {
    float c = cos(a), s = sin(a);
    return mat2(c, -s, s, c);
  }

  void main() {
    vec3 q = position, n = normal;
    float t = clamp(progress, 0., 1.);
    float offset = lane - .5 * (laneCount - 1.);
    float hand = offset * 2. / (laneCount - 1.);
    float enter = smoothstep(0., .31, t);
    float leave = smoothstep(.65, 1., t);
    float scale = enter * (1. - leave);
    float turn = smoothstep(0., 1., t) * 2. - 1.;
    float phase = 5.5 * t + .45 * hand;
    float lift = sin(t * 3.141593);
    float beat = lift * lift;
    float pitch = .11 * cos(phase);
    float roll = .12 * hand + .07 * turn;
    float yaw = turn * 1.19 + .21 * hand;
    float wing = amount * (.44 + .34 * sin(phase));
    bool lens = abs(part - 3.) < .5, moving = part > 3.5;
    ${Object.values(gestures).map((code, i) => `if (gesture == ${i}) { ${code} }`).join(' else ')}
    if (moving) {
      mat2 opening = rot(-wing * sign(q.x));
      q.xy = opening * q.xy;
      n.xy = opening * n.xy;
    }
    q.yz = rot(pitch) * q.yz; n.yz = rot(pitch) * n.yz;
    q.xy = rot(roll) * q.xy; n.xy = rot(roll) * n.xy;
    q.xz = rot(yaw) * q.xz; n.xz = rot(yaw) * n.xz;

    // Space and size are measured in screen heights. Shrink both on narrow screens.
    float width = max(.01, aspect);
    float fit = min(1., width / 1.09);
    float spread = .392 * (.61 + .39 * scale);
    vec2 center = vec2(offset * spread * fit / width,
                       .734 - .135 * hand * hand + .033 * turn * hand - .058 * (1. - scale));
    vec2 radius = .137 * fit * scale * vec2(1. / width, 1.);
    float depth = 1. - .112 * q.z;
    gl_Position = vec4(center * depth + q.xy * radius, -.18 * q.z, depth);
    vN = n; vEye = vec3(0., 0., 8.93) - q;
    vTint = laneTint; vRole = part;
  }
`;

const fragmentShader = `
  uniform vec3 enamel;
  varying float vRole;
  varying vec3 vN, vEye, vTint;
  void main() {
    vec3 eye = normalize(vEye), n = normalize(vN);
    if (dot(n, eye) < 0.) n = -n;
    vec3 key = normalize(vec3(-.54, .83, .56));
    float diffuse = max(0., dot(n, key));
    float rim = pow(1. - clamp(dot(n, eye), 0., 1.), 2.6);
    float shine = pow(max(0., dot(n, normalize(eye + key))), 30.);
    bool gold = abs(vRole - 2.) < .5;
    vec3 base = mix(enamel, vTint, .81);
    if (vRole < .5) base = vec3(.028, .025, .046) + .054 * vTint;
    if (gold) base = vec3(.77, .44, .14);
    if (vRole > 3.5) base = .75 * vTint + .09 * enamel;
    vec3 col = base * (.29 + .68 * diffuse);
    col += rim * (vec3(.055, .061, .085) + vTint * .16);
    col += (gold ? vec3(.47, .32, .19) : vec3(.26)) * shine;
    if (abs(vRole - 3.) < .5) col = .89 * vTint + vec3(.055 + .12 * shine);
    gl_FragColor = vec4(min(col, vec3(1.)), 1.);
  }
`;

export function makeTurn(name, rows = ROWS) {
  if (!Object.hasOwn(looks, name)) return null;
  if (rows !== 4 && rows !== 5) throw new RangeError('A turn needs four or five lanes');
  const [color, travel, motion] = looks[name];
  const scene = new THREE.Scene();
  const progress = { value: 0 }, aspect = { value: 16 / 9 };
  scene.userData = { progress, aspect };
  const geometry = new THREE.InstancedBufferGeometry().copy(sculpture(models[name]));
  geometry.instanceCount = rows;
  const lanes = new Float32Array(rows), tints = new Float32Array(rows * 3);
  for (let i = 0; i < rows; i++) {
    lanes[i] = i;
    new THREE.Color(COLORS[i]).toArray(tints, i * 3);
  }
  geometry.setAttribute('lane', new THREE.InstancedBufferAttribute(lanes, 1));
  geometry.setAttribute('laneTint', new THREE.InstancedBufferAttribute(tints, 3));
  const material = new THREE.ShaderMaterial({
    vertexShader, fragmentShader, side: THREE.DoubleSide,
    uniforms: {
      progress, aspect, laneCount: { value: rows }, enamel: { value: new THREE.Color(color) },
      amount: { value: travel }, gesture: { value: Object.keys(gestures).indexOf(motion) }
    }
  });
  const fan = new THREE.Mesh(geometry, material);
  fan.name = name + ' / turn';
  fan.frustumCulled = false;
  scene.add(fan);
  return scene;
}
