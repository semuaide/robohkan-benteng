import * as THREE from "three";
import { G, halo, mat, mesh } from "./kit";

export interface RobotRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  eyes: THREE.MeshBasicMaterial;
  core: THREE.MeshBasicMaterial;
  phase: number;
}

const armor = () => mat(0xd0242e, { roughness: 0.22, metalness: 0.86, emissive: 0x5a0a10, emissiveIntensity: 0.2 });
const armorDeep = () => mat(0x8a141c, { roughness: 0.3, metalness: 0.78, emissive: 0x32060a, emissiveIntensity: 0.1 });
const joint = () => mat(0x14181e, { roughness: 0.36, metalness: 0.72 });
const steel = () => mat(0x2a313a, { roughness: 0.24, metalness: 0.9 });
const edge = () => mat(0x596472, { roughness: 0.18, metalness: 0.94 });

export function buildCombatRobot(height: number, phase: number): RobotRig {
  const s = height / 1.28;
  const foot = -height / 2;
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const red = armor();
  const deep = armorDeep();
  const dark = joint();
  const plate = steel();
  const rim = edge();
  const eyes = new THREE.MeshBasicMaterial({ color: 0xfff3b4, toneMapped: false });
  const core = new THREE.MeshBasicMaterial({ color: 0xffc14a, toneMapped: false });
  const visor = new THREE.MeshStandardMaterial({
    color: 0x09070a, roughness: 0.08, metalness: 0.95, emissive: 0x5a1824, emissiveIntensity: 0.7,
  });

  const hipY = foot + 0.56 * s;
  mesh(G.rbox(0.28 * s, 0.12 * s, 0.22 * s, 0.03 * s), dark, body, 0, hipY, 0);
  mesh(G.rbox(0.34 * s, 0.16 * s, 0.24 * s, 0.035 * s), deep, body, 0, hipY + 0.14 * s, 0);
  mesh(G.rbox(0.44 * s, 0.34 * s, 0.28 * s, 0.05 * s), red, body, 0, hipY + 0.36 * s, 0.01 * s);
  mesh(G.rbox(0.3 * s, 0.2 * s, 0.06 * s, 0.018 * s), plate, body, 0, hipY + 0.38 * s, 0.145 * s);
  const gem = mesh(G.oct(0.048 * s), core, body, 0, hipY + 0.38 * s, 0.185 * s);
  gem.castShadow = false;
  mesh(G.rbox(0.5 * s, 0.08 * s, 0.3 * s, 0.025 * s), deep, body, 0, hipY + 0.54 * s, 0);
  mesh(G.rbox(0.2 * s, 0.22 * s, 0.1 * s, 0.025 * s), plate, body, 0, hipY + 0.34 * s, -0.17 * s);
  mesh(G.cyl(0.012 * s, 0.012 * s, 0.1 * s, 6), rim, body, -0.05 * s, hipY + 0.36 * s, -0.23 * s);
  mesh(G.cyl(0.012 * s, 0.012 * s, 0.1 * s, 6), rim, body, 0.05 * s, hipY + 0.36 * s, -0.23 * s);
  mesh(G.cyl(0.055 * s, 0.06 * s, 0.08 * s, 10), dark, body, 0, hipY + 0.6 * s, 0.01 * s);

  const head = new THREE.Group();
  head.position.set(0, hipY + 0.74 * s, 0.02 * s);
  body.add(head);
  mesh(G.rbox(0.3 * s, 0.24 * s, 0.28 * s, 0.055 * s), red, head, 0, 0.01 * s, 0);
  mesh(G.rbox(0.26 * s, 0.07 * s, 0.18 * s, 0.02 * s), deep, head, 0, 0.12 * s, 0.02 * s);
  mesh(G.rbox(0.08 * s, 0.16 * s, 0.16 * s, 0.02 * s), deep, head, -0.16 * s, -0.01 * s, 0.02 * s);
  mesh(G.rbox(0.08 * s, 0.16 * s, 0.16 * s, 0.02 * s), deep, head, 0.16 * s, -0.01 * s, 0.02 * s);
  mesh(G.rbox(0.24 * s, 0.09 * s, 0.045 * s, 0.012 * s), visor, head, 0, 0.015 * s, 0.145 * s);
  const eyeL = mesh(G.rbox(0.07 * s, 0.028 * s, 0.018 * s, 0.006 * s), eyes, head, -0.055 * s, 0.018 * s, 0.172 * s);
  const eyeR = mesh(G.rbox(0.07 * s, 0.028 * s, 0.018 * s, 0.006 * s), eyes, head, 0.055 * s, 0.018 * s, 0.172 * s);
  eyeL.castShadow = false;
  eyeR.castShadow = false;
  halo(0xff4e2c, 0.34 * s, 0.7, head, 0, 0.02 * s, 0.2 * s);
  mesh(G.rbox(0.05 * s, 0.08 * s, 0.16 * s, 0.015 * s), rim, head, 0, 0.16 * s, -0.02 * s);
  mesh(G.cyl(0.014 * s, 0.014 * s, 0.13 * s, 8), plate, head, 0.1 * s, 0.18 * s, -0.04 * s);
  const tip = mesh(G.sph(0.026 * s, 8), new THREE.MeshBasicMaterial({ color: 0xff5533, toneMapped: false }), head, 0.1 * s, 0.26 * s, -0.04 * s);
  tip.castShadow = false;

  const pauldron = (sx: number) => {
    const p = mesh(G.rbox(0.18 * s, 0.12 * s, 0.26 * s, 0.04 * s), deep, body, sx * 0.3 * s, hipY + 0.52 * s, 0);
    p.rotation.z = sx * -0.42;
    mesh(G.rbox(0.14 * s, 0.035 * s, 0.2 * s, 0.01 * s), rim, body, sx * 0.32 * s, hipY + 0.59 * s, 0.01 * s);
    const fin = mesh(G.rbox(0.05 * s, 0.16 * s, 0.18 * s, 0.016 * s), red, body, sx * 0.4 * s, hipY + 0.46 * s, 0);
    fin.rotation.z = sx * -0.22;
  };
  pauldron(-1);
  pauldron(1);

  const arm = (sx: number) => {
    const a = new THREE.Group();
    a.position.set(sx * 0.3 * s, hipY + 0.44 * s, 0.01 * s);
    body.add(a);
    mesh(G.sph(0.048 * s, 10), dark, a, 0, 0, 0);
    mesh(G.rbox(0.11 * s, 0.22 * s, 0.12 * s, 0.028 * s), red, a, sx * 0.01 * s, -0.14 * s, 0.01 * s);
    mesh(G.rbox(0.12 * s, 0.04 * s, 0.13 * s, 0.01 * s), rim, a, 0, -0.05 * s, 0.015 * s);
    mesh(G.sph(0.04 * s, 8), dark, a, 0, -0.28 * s, 0.02 * s);
    mesh(G.rbox(0.1 * s, 0.2 * s, 0.11 * s, 0.024 * s), deep, a, 0, -0.4 * s, 0.04 * s);
    mesh(G.rbox(0.12 * s, 0.09 * s, 0.13 * s, 0.018 * s), plate, a, 0, -0.52 * s, 0.05 * s);
    mesh(G.rbox(0.034 * s, 0.055 * s, 0.04 * s, 0.008 * s), dark, a, -0.028 * s, -0.58 * s, 0.08 * s);
    mesh(G.rbox(0.034 * s, 0.055 * s, 0.04 * s, 0.008 * s), dark, a, 0.028 * s, -0.58 * s, 0.08 * s);
    return a;
  };

  const leg = (sx: number) => {
    const l = new THREE.Group();
    l.position.set(sx * 0.12 * s, hipY - 0.02 * s, 0);
    body.add(l);
    mesh(G.sph(0.048 * s, 8), dark, l, 0, 0, 0);
    mesh(G.rbox(0.13 * s, 0.22 * s, 0.14 * s, 0.028 * s), red, l, 0, -0.13 * s, 0);
    mesh(G.rbox(0.14 * s, 0.05 * s, 0.08 * s, 0.012 * s), rim, l, 0, -0.08 * s, 0.05 * s);
    mesh(G.sph(0.044 * s, 8), dark, l, 0, -0.26 * s, 0.01 * s);
    mesh(G.rbox(0.13 * s, 0.055 * s, 0.1 * s, 0.012 * s), plate, l, 0, -0.26 * s, 0.055 * s);
    mesh(G.rbox(0.12 * s, 0.2 * s, 0.13 * s, 0.026 * s), deep, l, 0, -0.38 * s, 0);
    const bootY = foot - (hipY - 0.02 * s) + 0.045 * s;
    mesh(G.rbox(0.16 * s, 0.09 * s, 0.26 * s, 0.02 * s), plate, l, 0, bootY, 0.045 * s);
    mesh(G.rbox(0.14 * s, 0.04 * s, 0.08 * s, 0.01 * s), rim, l, 0, bootY + 0.03 * s, 0.12 * s);
    return l;
  };

  const rig: RobotRig = {
    root, body, head,
    armL: arm(-1), armR: arm(1),
    legL: leg(-1), legR: leg(1),
    eyes, core, phase,
  };
  root.userData.rig = rig;
  return rig;
}

export function animateRobot(rig: RobotRig, t: number, upright: number, reduceMotion: boolean) {
  const idle = reduceMotion ? 0 : upright;
  const w = t * 2.05 + rig.phase;
  rig.body.position.y = Math.sin(w) * 0.04 * idle;
  rig.body.rotation.y = Math.sin(w * 0.5) * 0.12 * idle;
  rig.body.rotation.z = Math.sin(w * 0.5) * 0.03 * idle;
  rig.head.rotation.y = Math.sin(w * 0.62) * 0.38 * idle;
  rig.head.rotation.x = 0.04 + Math.sin(w * 0.84) * 0.07 * idle;
  rig.armL.rotation.x = 0.22 + Math.sin(w) * 0.16 * idle;
  rig.armR.rotation.x = 0.22 + Math.sin(w + Math.PI) * 0.16 * idle;
  rig.armL.rotation.z = 0.1 + Math.sin(w * 0.7) * 0.04 * idle;
  rig.armR.rotation.z = -0.1 - Math.sin(w * 0.7) * 0.04 * idle;
  rig.legL.rotation.x = Math.sin(w) * 0.07 * idle;
  rig.legR.rotation.x = Math.sin(w + Math.PI) * 0.07 * idle;
  const pulse = 0.7 + Math.sin(t * 5.4 + rig.phase) * 0.3;
  rig.eyes.color.setRGB(1, 0.74 * pulse + 0.16, 0.22 * pulse);
  rig.core.color.setRGB(1, 0.58 + 0.22 * pulse, 0.16);
}

export function robotUpright(q: THREE.Quaternion) {
  return Math.max(0, new THREE.Vector3(0, 1, 0).applyQuaternion(q).y);
}
