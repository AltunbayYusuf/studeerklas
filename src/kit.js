// Bouwdoos voor de 3D-wereld: losse vormen met een kleur worden samen één mesh, zodat een gsm het aankan.
import * as THREE from '../vendor/three.module.min.js';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';

const cache = new Map();
function shape(key, make) {
  if (!cache.has(key)) {
    const made = make();
    cache.set(key, made.index ? made.toNonIndexed() : made);
  }
  return cache.get(key);
}
export const solid = new THREE.MeshLambertMaterial({ vertexColors: true });
export const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
const color = new THREE.Color(), matrix = new THREE.Matrix4(), turn = new THREE.Matrix3();
const quaternion = new THREE.Quaternion(), euler = new THREE.Euler(), point = new THREE.Vector3(), scale = new THREE.Vector3();

export class Kit {
  parts = [];
  base = null;

  // Alles wat hierna komt, staat op deze plek en gedraaid om de y-as.
  at(x = 0, y = 0, z = 0, ry = 0) {
    this.base = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
    return this;
  }
  put(geometry, paint, [x, y, z], { rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) {
    matrix.compose(point.set(x, y, z), quaternion.setFromEuler(euler.set(rx, ry, rz)), scale.set(sx, sy, sz));
    if (this.base) matrix.premultiply(this.base);
    this.parts.push({ geometry, paint, matrix: matrix.clone() });
    return this;
  }
  box(paint, [w, h, d], at, turnTo) {
    return this.put(shape(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), paint, at, turnTo);
  }
  round(paint, [w, h, d], at, turnTo, r = 0.04, steps = 1) {
    const radius = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
    return this.put(shape(`r${w},${h},${d},${radius},${steps}`, () => new RoundedBoxGeometry(w, h, d, steps, radius)), paint, at, turnTo);
  }
  ball(paint, r, at, turnTo) {
    return this.put(shape(`s${r}`, () => new THREE.SphereGeometry(r, 14, 10)), paint, at, turnTo);
  }
  tube(paint, [top, bottom, h], at, turnTo, sides = 16) {
    return this.put(shape(`c${top},${bottom},${h},${sides}`, () => new THREE.CylinderGeometry(top, bottom, h, sides)), paint, at, turnTo);
  }
  ring(paint, [r, thick, arc = Math.PI * 2], at, turnTo) {
    return this.put(shape(`t${r},${thick},${arc}`, () => new THREE.TorusGeometry(r, thick, 6, 18, arc)), paint, at, turnTo);
  }
  plane(paint, [w, h], at, turnTo) {
    return this.put(shape(`p${w},${h}`, () => new THREE.PlaneGeometry(w, h)), paint, at, turnTo);
  }
  mesh(material = solid, shadow = true) {
    const total = this.parts.reduce((sum, { geometry }) => sum + geometry.attributes.position.count, 0);
    const position = new Float32Array(total * 3), normal = new Float32Array(total * 3), paint = new Float32Array(total * 3);
    let at = 0;
    for (const part of this.parts) {
      const from = part.geometry.attributes;
      turn.getNormalMatrix(part.matrix);
      color.set(part.paint);
      for (let n = 0; n < from.position.count; n++, at += 3) {
        point.fromBufferAttribute(from.position, n).applyMatrix4(part.matrix).toArray(position, at);
        point.fromBufferAttribute(from.normal, n).applyMatrix3(turn).normalize().toArray(normal, at);
        color.toArray(paint, at);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(paint, 3));
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = shadow;
    return mesh;
  }
}
export function dispose(object) {
  object.traverse((child) => { if (child.geometry) child.geometry.dispose(); });
  object.removeFromParent();
}
