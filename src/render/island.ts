import * as THREE from "three";
import { seeded } from "./kit";

function wobble(a: number, seed: number, jag: number) {
  return 1 + jag * (0.055 * Math.sin(a * 3 + seed) + 0.035 * Math.sin(a * 5 + seed * 0.7) + 0.025 * Math.sin(a * 8 + 1.3));
}

export function sculptCap(rx: number, rz: number, seed: number, jag: number) {
  const seg = 56;
  const pos: number[] = [];
  const idx: number[] = [];
  const nrmSeed = seeded(seed);
  pos.push(0, 0.03, 0);
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    const k = wobble(a, seed, jag);
    const y = 0.01 + (nrmSeed() - 0.5) * 0.015;
    pos.push(Math.cos(a) * rx * k, y, Math.sin(a) * rz * k);
  }
  for (let i = 0; i < seg; i++) idx.push(0, 1 + ((i + 1) % seg), 1 + i);
  const base = pos.length / 3;
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    const k = wobble(a, seed, jag);
    pos.push(Math.cos(a) * rx * k, -0.16, Math.sin(a) * rz * k);
  }
  for (let i = 0; i < seg; i++) {
    const a = 1 + i, b = 1 + ((i + 1) % seg);
    const c = base + i, d = base + ((i + 1) % seg);
    idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  addPlanarUv(geo, rx, rz);
  return geo;
}

export function sculptRim(rx: number, rz: number, seed: number, jag: number) {
  const seg = 56;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    const k = wobble(a, seed, jag);
    const lip = 0.08 + 0.05 * Math.sin(a * 4 + seed);
    pos.push(Math.cos(a) * rx * k * 1.01, 0.04, Math.sin(a) * rz * k * 1.01);
    pos.push(Math.cos(a) * (rx * k + lip), -0.95, Math.sin(a) * (rz * k + lip * 0.9));
  }
  for (let i = 0; i < seg; i++) {
    const i0 = i * 2, i1 = ((i + 1) % seg) * 2;
    idx.push(i0, i0 + 1, i1, i1, i0 + 1, i1 + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  addPlanarUv(geo, rx, rz);
  return geo;
}

export function sculptUnder(rx: number, rz: number, depth: number, seed: number, jag: number) {
  const seg = 40;
  const rings = 7;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let r = 0; r <= rings; r++) {
    const t = r / rings;
    const rad = Math.pow(1 - t, 0.72);
    const y = -t * depth - (r === rings ? 0.08 : 0);
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const k = wobble(a, seed + r, jag * (1 - t * 0.4));
      const chip = r === rings ? 0.12 : 1;
      pos.push(Math.cos(a) * rx * rad * k * chip, y, Math.sin(a) * rz * rad * k * chip);
    }
  }
  for (let r = 0; r < rings; r++) {
    for (let i = 0; i < seg; i++) {
      const a = r * seg + i;
      const b = r * seg + ((i + 1) % seg);
      const c = (r + 1) * seg + i;
      const d = (r + 1) * seg + ((i + 1) % seg);
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  addPlanarUv(geo, rx, rz);
  return geo;
}

function addPlanarUv(geo: THREE.BufferGeometry, rx: number, rz: number) {
  const pos = geo.getAttribute("position");
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = pos.getX(i) / (rx * 2) + 0.5;
    uv[i * 2 + 1] = pos.getZ(i) / (rz * 2) + 0.5;
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}
