import * as THREE from "three";
import type { BodyPose } from "../game/types";
import { G, halo, mat, mesh } from "./kit";

export interface CastleMats {
  stone: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  crystal: THREE.MeshStandardMaterial;
  trim: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  roof: THREE.MeshStandardMaterial;
}

export function themePalette(theme: string) {
  const all: Record<string, { stone: number; wood: number; trim: number; roof: number; steel: number }> = {
    "pulau-langit": { stone: 0xb7b3aa, wood: 0xd0893c, trim: 0x8a847c, roof: 0x8d3b34, steel: 0x2a3138 },
    "tebing-gema": { stone: 0xd7a56a, wood: 0xc46a2e, trim: 0xa87442, roof: 0x8a4a28, steel: 0x2c333c },
    "menara-kembar": { stone: 0x6a7380, wood: 0xd0893c, trim: 0x3a424c, roof: 0x2a3138, steel: 0x1e242c },
    "benteng-awan": { stone: 0xe7f0f4, wood: 0xc9924c, trim: 0xb7c6ce, roof: 0x5d86a0, steel: 0x2c333c },
    "inti-terakhir": { stone: 0x3e3238, wood: 0xd07a34, trim: 0x241c22, roof: 0x1a1216, steel: 0x161218 },
  };
  return all[theme] ?? all["pulau-langit"];
}

export function dressBlock(p: BodyPose, theme: string, mats: CastleMats) {
  const g = new THREE.Group();
  if (p.kind === "crystal") dressCrystal(p, mats, g);
  else if (p.kind === "keg") dressKeg(p, g);
  else if (p.kind === "metal") dressMetal(p, mats, g);
  else if (p.kind === "weight") dressWeight(p, mats, g);
  else if (p.kind === "beam") dressBeam(p, theme, mats, g);
  else if (p.kind === "wood") dressWood(p, mats, g);
  else dressStone(p, theme, mats, g);
  return g;
}

function windowMat(theme: string) {
  return new THREE.MeshStandardMaterial({
    color: theme === "inti-terakhir" ? 0x3a1810 : 0x1c1814,
    emissive: theme === "inti-terakhir" ? 0xff5a22 : theme === "benteng-awan" ? 0x8ec8e8 : 0x000000,
    emissiveIntensity: theme === "inti-terakhir" ? 0.7 : theme === "benteng-awan" ? 0.25 : 0,
    roughness: 0.55,
  });
}

function dressStone(p: BodyPose, theme: string, mats: CastleMats, g: THREE.Group) {
  const round = theme === "pulau-langit" && Math.abs(p.sx - p.sz) < 0.12 && p.sy >= 0.5 && p.sx <= 0.62;
  const wall = p.sx > 1.15 || p.sz > 1.15;
  if (round) {
    const r = Math.min(p.sx, p.sz) * 0.5;
    mesh(G.cyl(r * 0.98, r, p.sy, 10), mats.stone, g);
    mesh(G.cyl(r * 1.06, r * 1.06, 0.07, 10), mats.trim, g, 0, p.sy * 0.38, 0);
    mesh(G.cyl(r * 1.06, r * 1.06, 0.07, 10), mats.trim, g, 0, -p.sy * 0.38, 0);
    mesh(G.rbox(r * 0.55, p.sy * 0.72, 0.08, 0.01), mats.trim, g, r * 0.72, 0, r * 0.55);
    if (p.sy > 0.52) {
      const win = windowMat(theme);
      mesh(G.rbox(r * 0.42, p.sy * 0.38, 0.05, 0.01), win, g, 0, 0.02, r * 0.92);
      mesh(G.cyl(r * 0.22, r * 0.22, 0.05, 8), win, g, 0, p.sy * 0.2, r * 0.9).rotation.x = Math.PI / 2;
    }
  } else {
    mesh(G.rbox(p.sx, p.sy, p.sz, Math.min(0.045, p.sy * 0.1)), mats.stone, g);
    mesh(G.rbox(p.sx * 1.01, 0.04, p.sz * 1.01, 0.008), mats.trim, g, 0, p.sy * 0.46, 0);
    if (p.sy > 0.46 && !wall) {
      const win = windowMat(theme);
      mesh(G.rbox(Math.min(0.22, p.sx * 0.32), p.sy * 0.36, 0.045, 0.01), win, g, 0, 0.02, p.sz * 0.5);
      mesh(G.rbox(0.045, p.sy * 0.36, Math.min(0.22, p.sz * 0.32), 0.01), win, g, p.sx * 0.5, 0.02, 0);
    }
    if (theme !== "menara-kembar" && p.sy > 0.5) {
      mesh(G.rbox(0.09, p.sy * 0.94, 0.09, 0.01), mats.trim, g, -p.sx * 0.46, 0, p.sz * 0.46);
      mesh(G.rbox(0.09, p.sy * 0.94, 0.09, 0.01), mats.trim, g, p.sx * 0.46, 0, p.sz * 0.46);
    }
    if (theme === "menara-kembar" || theme === "inti-terakhir") {
      mesh(G.rbox(p.sx * 0.9, 0.045, 0.045, 0.008), mats.steel, g, 0, 0, p.sz * 0.5);
    }
  }
  if (p.y < 1.15 && p.sx >= 0.62) {
    const butt = mesh(G.rbox(0.16, p.sy * 0.85, 0.28, 0.02), mats.trim, g, 0, -p.sy * 0.05, p.sz * 0.5 + 0.08);
    butt.rotation.x = 0.35;
  }
}

function dressWood(p: BodyPose, mats: CastleMats, g: THREE.Group) {
  mesh(G.rbox(p.sx, p.sy, p.sz, 0.035), mats.wood, g);
  const brace = mats.dark;
  const bar = mesh(G.rbox(Math.hypot(p.sx, p.sy) * 0.82, 0.07, 0.05, 0.01), brace, g, 0, 0, p.sz * 0.5);
  bar.rotation.z = Math.atan2(p.sy, p.sx);
  const bar2 = mesh(G.rbox(Math.hypot(p.sx, p.sy) * 0.82, 0.07, 0.05, 0.01), brace, g, 0, 0, p.sz * 0.5);
  bar2.rotation.z = -Math.atan2(p.sy, p.sx);
  mesh(G.rbox(p.sx * 1.02, 0.055, 0.055, 0.01), brace, g, 0, p.sy * 0.38, p.sz * 0.48);
  mesh(G.rbox(p.sx * 1.02, 0.055, 0.055, 0.01), brace, g, 0, -p.sy * 0.38, p.sz * 0.48);
}

function dressBeam(p: BodyPose, theme: string, mats: CastleMats, g: THREE.Group) {
  const m = theme === "menara-kembar" ? mats.steel : mats.wood;
  mesh(G.rbox(p.sx, p.sy, p.sz, 0.025), m, g);
  if (p.sx > 1.3) {
    mesh(G.rbox(0.07, 0.32, 0.07, 0.01), mats.wood, g, -p.sx * 0.42, p.sy * 0.7, p.sz * 0.42);
    mesh(G.rbox(0.07, 0.32, 0.07, 0.01), mats.wood, g, p.sx * 0.42, p.sy * 0.7, p.sz * 0.42);
    mesh(G.rbox(p.sx * 0.9, 0.05, 0.05, 0.01), mats.wood, g, 0, p.sy * 0.84, p.sz * 0.42);
    mesh(G.rbox(p.sx * 0.9, 0.05, 0.05, 0.01), mats.wood, g, 0, p.sy * 0.84, -p.sz * 0.42);
  } else if (p.sy < 0.34 && p.sx > 0.9) {
    const arch = mesh(new THREE.TorusGeometry(Math.min(0.42, p.sx * 0.28), 0.045, 6, 12, Math.PI), mats.trim, g, 0, -p.sy * 0.2, p.sz * 0.15);
    arch.rotation.x = Math.PI;
  }
}

function dressMetal(p: BodyPose, mats: CastleMats, g: THREE.Group) {
  mesh(G.rbox(p.sx, p.sy, p.sz, 0.02), mats.steel, g);
  const rivet = mat(0x9aa3ab, { roughness: 0.32, metalness: 0.85 });
  const hx = p.sx * 0.36, hy = Math.min(p.sy * 0.3, 0.14), hz = p.sz * 0.36;
  for (const x of [-hx, hx]) for (const z of [-hz, hz]) {
    mesh(G.sph(0.032, 6), rivet, g, x, hy, z);
    mesh(G.sph(0.032, 6), rivet, g, x, -hy, z);
  }
  mesh(G.rbox(p.sx * 0.86, 0.025, 0.025, 0.004), rivet, g, 0, 0, p.sz * 0.5);
  mesh(G.rbox(0.025, p.sy * 0.7, 0.025, 0.004), rivet, g, 0, 0, p.sz * 0.5);
}

function dressCrystal(p: BodyPose, mats: CastleMats, g: THREE.Group) {
  mesh(G.cyl(p.sx * 0.46, p.sx * 0.54, p.sy * 0.22, 10), mats.stone, g, 0, -p.sy * 0.36, 0);
  mesh(G.cyl(p.sx * 0.36, p.sx * 0.4, 0.07, 10), mats.trim, g, 0, -p.sy * 0.22, 0);
  const gem = mesh(G.oct(Math.max(p.sx, p.sy) * 0.46), mats.crystal, g, 0, p.sy * 0.1, 0);
  gem.scale.set(1, 1.28, 1);
  halo(0x2a62ff, 1.7, 0.62, g, 0, p.sy * 0.1, 0);
}

function dressKeg(p: BodyPose, g: THREE.Group) {
  const barrel = mat(0x8a3a28, { roughness: 0.55, metalness: 0.08 });
  mesh(G.cyl(p.sx * 0.46, p.sx * 0.5, p.sy, 12), barrel, g);
  const band = mat(0x2a2420, { roughness: 0.5, metalness: 0.35 });
  mesh(G.cyl(p.sx * 0.52, p.sx * 0.52, 0.06, 12), band, g, 0, p.sy * 0.28, 0);
  mesh(G.cyl(p.sx * 0.52, p.sx * 0.52, 0.06, 12), band, g, 0, -p.sy * 0.28, 0);
  mesh(G.cyl(0.025, 0.025, 0.22, 6), mat(0xd8c4a0, { roughness: 0.7 }), g, 0.08, p.sy * 0.55, 0);
}

function dressWeight(p: BodyPose, mats: CastleMats, g: THREE.Group) {
  mesh(G.sph(Math.max(p.sx, p.sy) * 0.46, 14), mats.steel, g);
  mesh(G.cyl(0.05, 0.05, 0.22, 8), mats.trim, g, 0, p.sy * 0.42, 0);
}

export function addCrown(parent: THREE.Object3D, p: BodyPose, theme: string, mats: CastleMats, roof: boolean) {
  const y = p.sy * 0.5;
  if (theme === "menara-kembar") {
    mesh(G.cyl(Math.min(p.sx, p.sz) * 0.28, Math.min(p.sx, p.sz) * 0.32, 0.18, 10), mats.steel, parent, 0, y + 0.1, 0);
    mesh(G.cyl(0.07, 0.09, 0.55, 8), mats.steel, parent, 0, y + 0.42, 0);
    return;
  }
  const square = theme === "tebing-gema" || theme === "inti-terakhir" || Math.abs(p.sx - p.sz) >= 0.14;
  if (square) {
    const spots = [
      [-p.sx * 0.38, -p.sz * 0.38], [p.sx * 0.38, -p.sz * 0.38],
      [-p.sx * 0.38, p.sz * 0.38], [p.sx * 0.38, p.sz * 0.38],
      [0, -p.sz * 0.42], [0, p.sz * 0.42], [-p.sx * 0.42, 0], [p.sx * 0.42, 0],
    ];
    for (const [x, z] of spots) mesh(G.rbox(0.16, 0.22, 0.16, 0.02), mats.stone, parent, x, y + 0.12, z);
  } else {
    const n = 8;
    const r = Math.min(p.sx, p.sz) * 0.42;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2;
      mesh(G.rbox(0.15, 0.22, 0.15, 0.02), mats.stone, parent, Math.cos(t) * r, y + 0.12, Math.sin(t) * r);
    }
  }
  if (!roof || theme === "tebing-gema") {
    mesh(G.rbox(p.sx * 0.92, 0.08, p.sz * 0.92, 0.02), mats.trim, parent, 0, y + 0.06, 0);
    return;
  }
  const sides = square ? 4 : 8;
  const cone = mesh(G.cone(Math.max(p.sx, p.sz) * 0.62, theme === "inti-terakhir" ? 0.55 : 0.78, sides), mats.roof, parent, 0, y + 0.58, 0);
  if (square) cone.rotation.y = Math.PI / 4;
  cone.castShadow = true;
}

export function buildHouse(theme: string) {
  const g = new THREE.Group();
  const pal = themePalette(theme);
  const wallCol = theme === "tebing-gema" ? 0xe6c39a : theme === "menara-kembar" ? 0xb7c0c8 : theme === "benteng-awan" ? 0xf4f7f8 : theme === "inti-terakhir" ? 0x6a5858 : 0xf3efe6;
  const wall = mat(wallCol, { roughness: 0.72 });
  const roofCol = theme === "pulau-langit" ? 0x3f9a3a : pal.roof;
  const roof = mat(roofCol, { roughness: 0.55 });
  const wood = mat(pal.wood, { roughness: 0.7 });
  if (theme === "tebing-gema") {
    mesh(G.rbox(1.35, 0.95, 1.15, 0.04), wall, g, 0, 0.5, 0);
    mesh(G.rbox(1.5, 0.12, 1.28, 0.02), roof, g, 0, 1.02, 0);
    mesh(G.rbox(0.32, 0.5, 0.06, 0.02), wood, g, 0, 0.3, 0.58);
    mesh(G.rbox(0.18, 0.28, 0.18, 0.02), wall, g, 0.48, 1.18, -0.2);
  } else if (theme === "menara-kembar") {
    mesh(G.rbox(1.4, 1.0, 1.15, 0.03), wall, g, 0, 0.52, 0);
    mesh(G.rbox(1.52, 0.1, 1.28, 0.02), roof, g, 0, 1.08, 0);
    mesh(G.cyl(0.08, 0.08, 0.5, 8), roof, g, 0.42, 1.32, -0.22);
    mesh(G.rbox(0.34, 0.52, 0.06, 0.02), wood, g, 0, 0.3, 0.58);
  } else if (theme === "benteng-awan") {
    mesh(G.rbox(1.28, 0.92, 1.12, 0.04), wall, g, 0, 0.48, 0);
    const roofL = mesh(G.rbox(1.52, 0.08, 0.82, 0.02), roof, g, 0, 1.14, 0.26);
    roofL.rotation.x = 0.5;
    const roofR = mesh(G.rbox(1.52, 0.08, 0.82, 0.02), roof, g, 0, 1.14, -0.26);
    roofR.rotation.x = -0.5;
    mesh(G.rbox(0.3, 0.48, 0.06, 0.02), wood, g, 0, 0.28, 0.56);
  } else if (theme === "inti-terakhir") {
    mesh(G.rbox(1.32, 1.02, 1.16, 0.03), wall, g, 0, 0.52, 0);
    mesh(G.rbox(1.5, 0.12, 1.3, 0.02), roof, g, 0, 1.1, 0);
    mesh(G.rbox(0.22, 0.42, 0.22, 0.02), wall, g, 0.4, 1.32, -0.18);
    mesh(G.rbox(0.32, 0.5, 0.06, 0.02), wood, g, 0, 0.3, 0.58);
  } else {
    mesh(G.rbox(1.35, 1.05, 1.15, 0.04), wall, g, 0, 0.55, 0);
    const roofL = mesh(G.rbox(1.55, 0.1, 0.85, 0.03), roof, g, 0, 1.22, 0.28);
    roofL.rotation.x = 0.55;
    const roofR = mesh(G.rbox(1.55, 0.1, 0.85, 0.03), roof, g, 0, 1.22, -0.28);
    roofR.rotation.x = -0.55;
    mesh(G.rbox(0.22, 0.55, 0.22, 0.03), wall, g, 0.42, 1.45, -0.2);
    mesh(G.rbox(0.38, 0.55, 0.06, 0.02), wood, g, 0, 0.32, 0.58);
    const bush = mat(0x3d8f38, { roughness: 0.8 });
    mesh(G.sph(0.16, 8), bush, g, -0.68, 0.14, 0.42);
    mesh(G.sph(0.13, 8), bush, g, 0.7, 0.12, 0.32);
  }
  const win = new THREE.MeshStandardMaterial({ color: 0x9ad7ff, emissive: 0x3a7aaa, emissiveIntensity: 0.3, roughness: 0.2 });
  mesh(G.rbox(0.24, 0.24, 0.05, 0.02), win, g, -0.36, 0.62, 0.58);
  mesh(G.rbox(0.24, 0.24, 0.05, 0.02), win, g, 0.36, 0.62, 0.58);
  const ring = mesh(new THREE.TorusGeometry(1.02, 0.028, 8, 28), new THREE.MeshBasicMaterial({
    color: 0xe7f6ee, transparent: true, opacity: 0.55, toneMapped: false,
  }), g, 0, 0.03, 0);
  ring.rotation.x = Math.PI / 2;
  ring.castShadow = false;
  return { group: g, marker: ring };
}

export function overlaps(a: BodyPose, b: BodyPose) {
  return Math.abs(a.x - b.x) < (a.sx + b.sx) * 0.38 && Math.abs(a.z - b.z) < (a.sz + b.sz) * 0.38;
}

export function isMasonryPeak(p: BodyPose, poses: BodyPose[]) {
  if (p.kind !== "stone" && p.kind !== "metal" && p.kind !== "wood") return false;
  if (p.sy < 0.4) return false;
  return !poses.some((q) => {
    if (q.id === p.id || !q.alive) return false;
    if (q.kind !== "stone" && q.kind !== "wood" && q.kind !== "metal") return false;
    return q.y > p.y + 0.12 && Math.hypot(q.x - p.x, q.z - p.z) < 0.42;
  });
}

export function beamOnPeak(p: BodyPose, poses: BodyPose[]) {
  return poses.some((q) => q.alive && q.kind === "beam" && q.y > p.y && overlaps(p, q));
}

export function crystalAbove(p: BodyPose, poses: BodyPose[]) {
  return poses.some((q) => q.alive && q.kind === "crystal" && q.y > p.y && overlaps(p, q));
}
