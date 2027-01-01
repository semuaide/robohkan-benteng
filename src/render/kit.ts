import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export function clamp(v: number, a: number, b: number) { return v < a ? a : v > b ? b : v; }
export function lerp(a: number, b: number, t: number) { return a + (b - a) * t; }
export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

const geoCache = new Map<string, THREE.BufferGeometry>();
function cached(k: string, f: () => THREE.BufferGeometry) {
  let g = geoCache.get(k);
  if (!g) { g = f(); geoCache.set(k, g); }
  return g;
}

export const G = {
  box: (w: number, h: number, d: number) => cached(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)),
  rbox: (w: number, h: number, d: number, r = 0.06) =>
    cached(`r${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, Math.min(w, h, d) / 2 - 0.001))),
  sph: (r: number, s = 16) => cached(`s${r},${s}`, () => new THREE.SphereGeometry(r, s, Math.max(8, (s * 0.7) | 0))),
  cyl: (t: number, b: number, h: number, s = 16) => cached(`c${t},${b},${h},${s}`, () => new THREE.CylinderGeometry(t, b, h, s)),
  cone: (r: number, h: number, s = 10) => cached(`k${r},${h},${s}`, () => new THREE.ConeGeometry(r, h, s)),
  oct: (r: number) => cached(`o${r}`, () => new THREE.OctahedronGeometry(r, 0)),
  ico: (r: number, d = 0) => cached(`i${r},${d}`, () => new THREE.IcosahedronGeometry(r, d)),
};

export function mat(color: number, o: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.08, ...o });
}

export function glowMat(color: number, opacity = 0.6) {
  return new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, blending: THREE.AdditiveBlending,
    depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
  });
}

export function mesh(g: THREE.BufferGeometry, m: THREE.Material, parent?: THREE.Object3D, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  o.receiveShadow = true;
  parent?.add(o);
  return o;
}

export function group(parent?: THREE.Object3D, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent?.add(g);
  return g;
}

export function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, srgb = true) {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const c = cv.getContext("2d")!;
  draw(c, w, h);
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

let haloT: THREE.Texture | null = null;
export function haloTex() {
  if (!haloT) haloT = canvasTex(128, 128, (c, w) => {
    const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.2, "rgba(255,255,255,0.7)");
    g.addColorStop(0.5, "rgba(255,255,255,0.18)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g; c.fillRect(0, 0, w, w);
  });
  return haloT;
}

export function halo(color: number, size: number, opacity = 0.8, parent?: THREE.Object3D, x = 0, y = 0, z = 0) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: haloTex(), color, transparent: true, opacity,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  }));
  s.scale.set(size, size, 1);
  s.position.set(x, y, z);
  parent?.add(s);
  return s;
}

export function grassTex() {
  return canvasTex(256, 256, (c, w, h) => {
    const r = seeded(3);
    c.fillStyle = "#5fbe45"; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      c.fillStyle = r() > 0.5 ? "rgba(120,210,70,0.55)" : "rgba(46,130,40,0.4)";
      c.fillRect(r() * w, r() * h, 2 + r() * 4, 3 + r() * 6);
    }
    c.strokeStyle = "rgba(30,90,28,0.25)";
    for (let i = 0; i < 40; i++) {
      c.beginPath();
      const x = r() * w, y = r() * h;
      c.moveTo(x, y); c.lineTo(x + 6, y - 8);
      c.stroke();
    }
  });
}

export function dirtTex() {
  return canvasTex(256, 256, (c, w, h) => {
    const r = seeded(9);
    c.fillStyle = "#8a5a32"; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) {
      const v = 90 + r() * 50;
      c.fillStyle = `rgba(${v},${v * 0.62},${v * 0.32},0.45)`;
      c.fillRect(r() * w, r() * h, 2 + r() * 5, 2 + r() * 4);
    }
  });
}

export function stoneTex() {
  return canvasTex(256, 256, (c, w, h) => {
    const r = seeded(15);
    c.fillStyle = "#8d939c"; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 18; i++) {
      c.strokeStyle = `rgba(60,66,74,${0.25 + r() * 0.3})`;
      c.lineWidth = 1 + r() * 2;
      c.beginPath();
      c.moveTo(r() * w, r() * h);
      c.lineTo(r() * w, r() * h);
      c.stroke();
    }
    for (let i = 0; i < 400; i++) {
      c.fillStyle = r() > 0.5 ? "rgba(255,255,255,0.08)" : "rgba(40,44,50,0.12)";
      c.fillRect(r() * w, r() * h, 2, 2);
    }
  });
}

export function woodTex() {
  return canvasTex(256, 256, (c, w, h) => {
    const r = seeded(21);
    c.fillStyle = "#b5793d"; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 7) {
      c.fillStyle = `rgba(90,50,20,${0.12 + r() * 0.18})`;
      c.fillRect(0, y, w, 2);
    }
    for (let i = 0; i < 30; i++) {
      c.strokeStyle = "rgba(70,38,14,0.25)";
      c.beginPath();
      const y = r() * h;
      c.moveTo(0, y);
      c.bezierCurveTo(w * 0.3, y + 6, w * 0.6, y - 6, w, y);
      c.stroke();
    }
  });
}

export function skyTex(top = "#1d6fbf", mid = "#6eb4e4", low = "#f0c9a0", haze = "#f7e2c8") {
  return canvasTex(32, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, top);
    g.addColorStop(0.38, mid);
    g.addColorStop(0.72, low);
    g.addColorStop(1, haze);
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const sun = c.createRadialGradient(w * 0.72, h * 0.28, 2, w * 0.72, h * 0.28, 18);
    sun.addColorStop(0, "rgba(255,244,210,0.85)");
    sun.addColorStop(1, "rgba(255,244,210,0)");
    c.fillStyle = sun; c.fillRect(0, 0, w, h);
  }, true);
}
