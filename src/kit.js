// Small building blocks for detailed objects. A kit is several simple shapes joined into one, and each
// shape has a part number, so one object can have glass, metal and lights. Paint code reads it as `vPart`.
import * as THREE from 'three';
import { indexed } from './shaders.js';

export const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
export const tube = (bottom, top, h, x = 0, y = 0, z = 0, sides = 10) => new THREE.CylinderGeometry(top, bottom, h, sides).translate(x, y, z);      // stands upright, centered on x, y, z
export const ball = (r, x = 0, y = 0, z = 0, detail = 10) => new THREE.SphereGeometry(r, detail, Math.ceil(detail * .7)).translate(x, y, z);
export const hoop = (r, thick, x = 0, y = 0, z = 0, sides = 28, round = 8) => new THREE.TorusGeometry(r, thick, round, sides).translate(x, y, z);
// An open tube between two points, for stems and branches. Far cheaper than `tube`.
export function stalk([ax, ay, az], [bx, by, bz], bottom, top, sides = 4, steps = 1) {
  const g = new THREE.CylinderGeometry(top, bottom, 1, sides, steps, true).translate(0, .5, 0), to = new THREE.Vector3(bx - ax, by - ay, bz - az), long = to.length();
  return g.scale(1, long, 1).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.normalize())).translate(ax, ay, az);
}
// The last piece of a branch: a tube that ends in a round tip.
export function finger(a, b, r, sides = 4) { const to = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), long = to.length(); return new THREE.LatheGeometry([[r, 0], [r * .96, .74], [r * .62, .95], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y * long)), sides).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.normalize())).translate(...a); }
// A tiny ball: twenty triangles.
export const pearl = (r, x = 0, y = 0, z = 0) => { const g = new THREE.IcosahedronGeometry(r, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) g.attributes.normal.setXYZ(i, p.getX(i) / r, p.getY(i) / r, p.getZ(i) / r); return g.translate(x, y, z); };
// A tiny gem: eight triangles, shaded as if it were a ball.
export function bead(r, x = 0, y = 0, z = 0) { const g = new THREE.BufferGeometry(), p = [1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1]; g.setAttribute('position', new THREE.Float32BufferAttribute(p.map(v => v * r), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p, 3)); g.setIndex([0, 2, 4, 2, 1, 4, 1, 3, 4, 3, 0, 4, 2, 0, 5, 1, 2, 5, 3, 1, 5, 0, 3, 5]); return g.translate(x, y, z); }
// A shape turned on a wheel, like a vase. points: [[radius, height], ...] from the bottom up.
export const turned = (points, sides = 12) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), sides);
export const spin = (g, axis, angle) => axis === 'x' ? g.rotateX(angle) : axis === 'y' ? g.rotateY(angle) : g.rotateZ(angle);
export const put = (g, x, y, z) => g.translate(x, y, z);
// A box whose top is smaller than its bottom, for car cabins and roofs.
export function taper(w, h, d, topW, topD, x = 0, y = 0, z = 0, slide = 0) { const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * topW / w, p.getY(i), p.getZ(i) * topD / d + slide); g.computeVertexNormals(); return g.translate(x, y, z); }
// A flat or folded sheet from a grid of points: point(u, v) returns [x, y, z], with u and v from 0 to 1.
export function sheet(point, across, along) {
  const pos = [], idx = []; for (let j = 0; j <= along; j++) for (let i = 0; i <= across; i++) pos.push(...point(i / across, j / along));
  for (let j = 0; j < along; j++) for (let i = 0; i < across; i++) { const a = j * (across + 1) + i; idx.push(a, a + 1, a + across + 1, a + 1, a + across + 2, a + across + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// parts: [[shape, part number], ...]
export function kit(parts) {
  const pos = [], nor = [], num = [], idx = []; let base = 0;
  for (const [g0, part = 0] of parts) { const g = indexed(g0), n = g.attributes.position.count; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); for (let i = 0; i < n; i++) num.push(part); for (const i of g.index.array) idx.push(i + base); base += n; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(num, 1)); g.setIndex(idx); return g;
}
