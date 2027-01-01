import * as THREE from "three";
import { glowMat, haloTex } from "./kit";

export class Particles {
  n = 700;
  pos: Float32Array; col: Float32Array; vel: Float32Array; life: Float32Array; max: Float32Array; base: Float32Array;
  pts: THREE.Points;
  i = 0;
  constructor(parent: THREE.Object3D) {
    this.pos = new Float32Array(this.n * 3); this.col = new Float32Array(this.n * 3); this.base = new Float32Array(this.n * 3);
    this.vel = new Float32Array(this.n * 3); this.life = new Float32Array(this.n); this.max = new Float32Array(this.n);
    for (let i = 0; i < this.n; i++) this.pos[i * 3 + 1] = -100;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("color", new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.pts = new THREE.Points(g, new THREE.PointsMaterial({
      size: 0.28, map: haloTex(), vertexColors: true, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    }));
    this.pts.frustumCulled = false;
    parent.add(this.pts);
  }
  burst(x: number, y: number, z: number, color: number, count: number, speed = 6, life = 0.55) {
    const c = new THREE.Color(color);
    for (let k = 0; k < count; k++) {
      const i = this.i; this.i = (this.i + 1) % this.n;
      const a = Math.random() * Math.PI * 2, e = Math.random() * 1.4 - 0.3, s = speed * (0.3 + Math.random() * 0.8);
      this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
      this.vel[i * 3] = Math.cos(a) * Math.cos(e) * s;
      this.vel[i * 3 + 1] = Math.sin(e) * s + 1.4;
      this.vel[i * 3 + 2] = Math.sin(a) * Math.cos(e) * s;
      const w = Math.random() < 0.22;
      this.base[i * 3] = w ? 1 : c.r; this.base[i * 3 + 1] = w ? 1 : c.g; this.base[i * 3 + 2] = w ? 1 : c.b;
      this.life[i] = this.max[i] = life * (0.5 + Math.random() * 0.7);
    }
  }
  update(dt: number) {
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      const j = i * 3;
      if (this.life[i] <= 0) { this.pos[j + 1] = -100; continue; }
      this.vel[j + 1] -= 10 * dt;
      this.pos[j] += this.vel[j] * dt;
      this.pos[j + 1] += this.vel[j + 1] * dt;
      this.pos[j + 2] += this.vel[j + 2] * dt;
      const f = this.life[i] / this.max[i];
      this.col[j] = this.base[j] * f; this.col[j + 1] = this.base[j + 1] * f; this.col[j + 2] = this.base[j + 2] * f;
    }
    this.pts.geometry.attributes.position.needsUpdate = true;
    this.pts.geometry.attributes.color.needsUpdate = true;
  }
}

interface Timed { o: THREE.Object3D; t: number; d: number; fn: (k: number) => void }

export class Fx {
  list: Timed[] = [];
  shards: { o: THREE.Mesh; v: THREE.Vector3; t: number }[] = [];
  shardG = new THREE.TetrahedronGeometry(0.12);
  constructor(public parent: THREE.Object3D) {}
  add(o: THREE.Object3D, d: number, fn: (k: number) => void) {
    this.parent.add(o); fn(0); this.list.push({ o, t: 0, d, fn });
  }
  ring(x: number, y: number, z: number, color: number, r1: number, d = 0.4) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.7, 1, 40).rotateX(-Math.PI / 2), glowMat(color, 1));
    m.position.set(x, y, z);
    this.add(m, d, (k) => { const s = 0.3 + r1 * k; m.scale.set(s, 1, s); (m.material as THREE.MeshBasicMaterial).opacity = 1 - k; });
  }
  sphere(x: number, y: number, z: number, color: number, r1: number, d = 0.32) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), glowMat(color, 0.45));
    m.position.set(x, y, z);
    this.add(m, d, (k) => { m.scale.setScalar(0.2 + r1 * k); (m.material as THREE.MeshBasicMaterial).opacity = 0.45 * (1 - k); });
  }
  shatter(x: number, y: number, z: number, color: number, n: number) {
    const m = new THREE.MeshBasicMaterial({ color, toneMapped: false });
    for (let i = 0; i < n; i++) {
      const o = new THREE.Mesh(this.shardG, m);
      o.position.set(x, y, z);
      o.scale.setScalar(0.6 + Math.random());
      this.parent.add(o);
      this.shards.push({ o, v: new THREE.Vector3((Math.random() - 0.5) * 8, 2 + Math.random() * 5, (Math.random() - 0.5) * 8), t: 0.7 });
    }
  }
  update(dt: number) {
    this.list = this.list.filter((f) => {
      f.t += dt;
      const k = Math.min(1, f.t / f.d);
      f.fn(k);
      if (k >= 1) { this.parent.remove(f.o); return false; }
      return true;
    });
    this.shards = this.shards.filter((s) => {
      s.t -= dt;
      s.v.y -= 14 * dt;
      s.o.position.addScaledVector(s.v, dt);
      s.o.rotation.x += dt * 8;
      if (s.t <= 0) { this.parent.remove(s.o); return false; }
      return true;
    });
  }
}
