import RAPIER from "@dimforge/rapier3d-compat";
import type { BlockDef, BlockKind, BodyPose, HouseDef, SimEvent, SimStatus, StageDef, ToolCounts, ToolId } from "./types";

export const STEP = 1 / 60;
export const ISLAND_TOP = 0.42;

const SIZE: Record<BlockKind, [number, number, number]> = {
  stone: [0.72, 0.72, 0.72],
  wood: [0.72, 0.72, 0.72],
  beam: [1.6, 0.28, 0.7],
  crystal: [0.64, 0.74, 0.64],
  robot: [0.82, 1.28, 0.56],
  keg: [0.52, 0.64, 0.52],
  metal: [0.72, 0.36, 0.72],
  weight: [0.7, 0.7, 0.7],
};

const MASS: Record<BlockKind, number> = {
  stone: 2.4,
  wood: 1.1,
  beam: 1.3,
  crystal: 0.9,
  robot: 1.35,
  keg: 0.55,
  metal: 4.6,
  weight: 8.4,
};

export const BODY_CAP = 72;

interface Actor {
  id: number;
  kind: BlockKind;
  body: RAPIER.RigidBody;
  sx: number;
  sy: number;
  sz: number;
  spawn: { x: number; y: number; z: number };
  alive: boolean;
}

let rapierReady: Promise<void> | null = null;
export function initRapier(): Promise<void> {
  if (!rapierReady) rapierReady = RAPIER.init();
  return rapierReady;
}

function sizeOf(b: BlockDef): [number, number, number] {
  const d = SIZE[b.kind];
  return [b.sx ?? d[0], b.sy ?? d[1], b.sz ?? d[2]];
}

export class Sim {
  world: RAPIER.World;
  actors: Actor[] = [];
  houseBody: RAPIER.RigidBody;
  house: HouseDef;
  tools: ToolCounts;
  status: SimStatus = "run";
  loseReason = "";
  events: SimEvent[] = [];
  crystalsLeft = 0;
  crystalsTotal = 0;
  houseHurt = false;
  used = 0;
  powerTaken = false;
  power: StageDef["powerup"] | null;
  pullT = 0;
  pullAt = { x: 0, y: 0, z: 0 };
  quiet = 0;
  time = 0;
  help = false;
  private nextId = 1;
  private stage: StageDef;
  private kegCool = new Set<number>();

  constructor(stage: StageDef, help = false) {
    this.stage = stage;
    this.help = help;
    this.tools = { ...stage.tools };
    if (help) {
      this.tools.bom += 1;
      this.tools.hantam += 1;
    }
    this.power = stage.powerup ?? null;
    this.world = new RAPIER.World({ x: 0, y: -16, z: 0 });
    this.world.timestep = STEP;
    this.world.numSolverIterations = 12;
    this.world.numInternalPgsIterations = 2;

    const island = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, ISLAND_TOP - 0.28, 0));
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(4.55, 0.28, 4.15).setFriction(0.88).setRestitution(0.02),
      island,
    );

    this.house = stage.house;
    this.houseBody = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(stage.house.x, stage.house.y + 0.7, stage.house.z),
    );
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(0.72, 0.7, 0.62).setFriction(0.6).setRestitution(0.05),
      this.houseBody,
    );

    const blocks = stage.blocks.slice(0, BODY_CAP);
    for (const b of blocks) this.spawn(b);
    this.crystalsTotal = this.actors.filter((a) => a.kind === "crystal").length;
    this.crystalsLeft = this.crystalsTotal;
    // diamkan tumpukan sebelum pemain bertindak
    for (let i = 0; i < 36; i++) this.world.step();
    for (const a of this.actors) {
      a.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      a.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      const t = a.body.translation();
      a.spawn = { x: t.x, y: t.y, z: t.z };
    }
  }

  private spawn(def: BlockDef) {
    const [sx, sy, sz] = sizeOf(def);
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(def.x, def.y, def.z)
        .setLinearDamping(def.kind === "weight" ? 0.04 : 0.18)
        .setAngularDamping(def.kind === "weight" ? 0.08 : 0.28)
        .setCanSleep(true),
    );
    if (def.yaw) body.setRotation({ x: 0, y: Math.sin(def.yaw / 2), z: 0, w: Math.cos(def.yaw / 2) }, true);
    const dens = MASS[def.kind] / Math.max(0.05, sx * sy * sz);
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(sx / 2, sy / 2, sz / 2)
        .setFriction(def.kind === "crystal" ? 0.45 : def.kind === "robot" || def.kind === "metal" ? 0.95 : 0.72)
        .setRestitution(def.kind === "metal" ? 0.01 : 0.04)
        .setDensity(dens),
      body,
    );
    if (def.hang) {
      const anchor = this.world.createRigidBody(
        RAPIER.RigidBodyDesc.fixed().setTranslation(def.hang.x, def.hang.y, def.hang.z),
      );
      this.world.createImpulseJoint(
        RAPIER.JointData.rope(def.hang.len, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }),
        anchor,
        body,
        true,
      );
    }
    this.actors.push({
      id: this.nextId++,
      kind: def.kind,
      body,
      sx, sy, sz,
      spawn: { x: def.x, y: def.y, z: def.z },
      alive: true,
    });
  }

  toolsLeft() {
    return this.tools.bom + this.tools.hantam + this.tools.tarik;
  }

  canUse(tool: ToolId) {
    return this.status === "run" && this.tools[tool] > 0;
  }

  apply(tool: ToolId, x: number, y: number, z: number, dx = 0, dy = 0, dz = 1): boolean {
    if (!this.canUse(tool)) return false;
    this.tools[tool] -= 1;
    this.used += 1;
    this.quiet = 0;
    if (tool === "bom") this.explode(x, y, z, this.help ? 1.18 : 1);
    else if (tool === "hantam") this.strike(x, y, z, dx, dy, dz);
    else this.pull(x, y, z);
    this.tryPower(x, y, z);
    return true;
  }

  private wakeNear(x: number, y: number, z: number, r: number) {
    for (const a of this.actors) {
      if (!a.alive) continue;
      const t = a.body.translation();
      const d = Math.hypot(t.x - x, t.y - y, t.z - z);
      if (d < r) a.body.wakeUp();
    }
  }

  private explode(x: number, y: number, z: number, mul: number) {
    const radius = 2.35 * mul;
    const power = 16.5 * mul;
    this.events.push({ type: "boom", x, y, z, tool: "bom" });
    const hx = this.house.x, hy = this.house.y + 0.7, hz = this.house.z;
    if (Math.hypot(x - hx, y - hy, z - hz) < 1.15) this.houseHurt = true;
    this.wakeNear(x, y, z, radius + 0.8);
    for (const a of this.actors) {
      if (!a.alive) continue;
      const t = a.body.translation();
      const vx = t.x - x, vy = t.y - y, vz = t.z - z;
      const d = Math.hypot(vx, vy, vz);
      if (d > radius) continue;
      const fall = 1 - Math.min(d, radius) / radius;
      const resist = a.kind === "metal" ? 0.32 : a.kind === "weight" ? 0.55 : 1;
      const imp = power * (0.35 + 0.65 * fall * fall) * (a.kind === "crystal" ? 1.2 : 1) * resist;
      const inv = 1 / Math.max(d, 0.35);
      const ix = vx * inv * imp;
      const iy = Math.max(0.25, vy * inv) * imp + imp * 0.45;
      const iz = vz * inv * imp;
      a.body.applyImpulse({ x: ix, y: iy, z: iz }, true);
      const v = a.body.linvel();
      const m = Math.max(0.4, a.body.mass());
      a.body.setLinvel({ x: v.x + ix / m, y: v.y + iy / m, z: v.z + iz / m }, true);
      if (a.kind === "crystal" && d < 1.35 * mul) this.breakCrystal(a);
      if (a.kind === "keg" && d < 1.7 * mul) this.boomKeg(a);
    }
  }

  private boomKeg(a: Actor) {
    if (!a.alive || a.kind !== "keg" || this.kegCool.has(a.id)) return;
    this.kegCool.add(a.id);
    a.alive = false;
    const t = a.body.translation();
    a.body.setEnabled(false);
    this.events.push({ type: "boom", x: t.x, y: t.y, z: t.z, tool: "bom" });
    this.explode(t.x, t.y, t.z, this.help ? 1.05 : 0.92);
  }

  private strike(x: number, y: number, z: number, dx: number, dy: number, dz: number) {
    const len = Math.hypot(dx, dy, dz) || 1;
    const nx = dx / len, ny = dy / len, nz = dz / len;
    this.events.push({ type: "hit", x, y, z, tool: "hantam" });
    this.wakeNear(x, y, z, 2.2);
    let best: Actor | null = null;
    let bestD = 1.35;
    for (const a of this.actors) {
      if (!a.alive) continue;
      const t = a.body.translation();
      const d = Math.hypot(t.x - x, t.y - y, t.z - z);
      if (d < bestD) { bestD = d; best = a; }
    }
    const power = this.help ? 16 : 13.5;
    if (best) {
      best.body.applyImpulse({ x: nx * power, y: ny * power + 1.2, z: nz * power }, true);
      if (best.kind === "crystal") this.breakCrystal(best);
    }
    for (const a of this.actors) {
      if (!a.alive || a === best) continue;
      const t = a.body.translation();
      const d = Math.hypot(t.x - x, t.y - y, t.z - z);
      if (d < 1.5) {
        const f = (1 - d / 1.5) * power * 0.35;
        a.body.applyImpulse({ x: nx * f, y: f * 0.2, z: nz * f }, true);
      }
    }
  }

  private pull(x: number, y: number, z: number) {
    this.pullT = 0.72;
    this.pullAt = { x, y, z };
    this.events.push({ type: "pull", x, y, z, tool: "tarik" });
    this.wakeNear(x, y, z, 3.4);
    for (const a of this.actors) {
      if (!a.alive || a.kind !== "weight") continue;
      const t = a.body.translation();
      const vx = x - t.x, vy = y - t.y, vz = z - t.z;
      const d = Math.hypot(vx, vy, vz) || 0.001;
      if (d > 3.6) continue;
      const kick = this.help ? 52 : 46;
      a.body.applyImpulse({ x: (vx / d) * kick, y: (vy / d) * kick * 0.25, z: (vz / d) * kick }, true);
    }
  }

  private breakCrystal(a: Actor) {
    if (!a.alive || a.kind !== "crystal") return;
    a.alive = false;
    this.crystalsLeft -= 1;
    const t = a.body.translation();
    this.events.push({ type: "crystal", x: t.x, y: t.y, z: t.z });
    a.body.setEnabled(false);
  }

  private tryPower(x: number, y: number, z: number) {
    if (!this.power || this.powerTaken) return;
    const d = Math.hypot(this.power.x - x, this.power.y - y, this.power.z - z);
    if (d < 1.35) this.takePower();
  }

  private takePower() {
    if (!this.power || this.powerTaken) return;
    this.powerTaken = true;
    this.tools[this.power.tool] += 1;
    this.events.push({ type: "power", x: this.power.x, y: this.power.y, z: this.power.z, tool: this.power.tool });
  }

  step() {
    if (this.status !== "run") {
      this.world.step();
      return;
    }
    if (this.pullT > 0) {
      this.pullT -= STEP;
      const p = this.pullAt;
      for (const a of this.actors) {
        if (!a.alive) continue;
        const t = a.body.translation();
        const vx = p.x - t.x, vy = p.y - t.y, vz = p.z - t.z;
        const d = Math.hypot(vx, vy, vz) || 0.001;
        if (d > 2.9) continue;
        const pullR = a.kind === "weight" ? 3.6 : 2.9;
        if (d > pullR) continue;
        const f = (this.help ? 28 : 22) * (a.kind === "weight" ? 2.4 : 1) * (1 - d / pullR);
        a.body.applyImpulse({ x: (vx / d) * f * STEP, y: (vy / d) * f * STEP, z: (vz / d) * f * STEP }, true);
      }
    }
    this.world.step();
    this.time += STEP;
    this.evaluate();
  }

  private evaluate() {
    let maxSp = 0;
    for (const a of this.actors) {
      if (!a.alive) continue;
      const t = a.body.translation();
      const v = a.body.linvel();
      const sp = Math.hypot(v.x, v.y, v.z);
      if (sp > maxSp) maxSp = sp;
      if (t.y < -2.5) {
        if (a.kind === "crystal") this.breakCrystal(a);
        else {
          a.alive = false;
          a.body.setEnabled(false);
        }
        continue;
      }
      if (a.kind === "crystal") {
        const moved = Math.hypot(t.x - a.spawn.x, t.y - a.spawn.y, t.z - a.spawn.z);
        if (sp > 3.4 || t.y < ISLAND_TOP - 0.15 || (moved > 1.15 && sp > 1.4) || t.y < a.spawn.y - 0.85) {
          this.breakCrystal(a);
        }
      }
      if (a.kind === "keg" && sp > 2.4) this.boomKeg(a);
      if (!this.houseHurt && a.alive) this.checkHouse(a, sp);
      if (!this.powerTaken && this.power && a.alive) {
        const d = Math.hypot(t.x - this.power.x, t.y - this.power.y, t.z - this.power.z);
        if (d < 0.85 && sp > 0.4) this.takePower();
      }
    }

    if (this.houseHurt) {
      this.status = "lost";
      this.loseReason = "rumah";
      this.events.push({ type: "house", x: this.house.x, y: this.house.y + 0.8, z: this.house.z });
      return;
    }
    if (this.crystalsLeft <= 0) {
      this.status = "won";
      return;
    }
    if (maxSp < 0.16) this.quiet += STEP;
    else this.quiet = 0;
    if (this.quiet > 0.55) {
      this.events.push({ type: "settle", x: 0, y: 0, z: 0 });
      this.quiet = 0;
      if (this.toolsLeft() <= 0 && this.crystalsLeft > 0) {
        this.status = "lost";
        this.loseReason = "alat";
      }
    }
  }

  private checkHouse(a: Actor, sp: number) {
    const t = a.body.translation();
    const hx = this.house.x, hy = this.house.y + 0.7, hz = this.house.z;
    const dx = Math.abs(t.x - hx) - (a.sx / 2 + 0.72);
    const dy = Math.abs(t.y - hy) - (a.sy / 2 + 0.7);
    const dz = Math.abs(t.z - hz) - (a.sz / 2 + 0.62);
    const overlap = dx < 0.08 && dy < 0.08 && dz < 0.08;
    if (!overlap) return;
    const need = a.kind === "robot" ? 2.6 : 1.35;
    if (sp > need) this.houseHurt = true;
  }

  poses(): BodyPose[] {
    const out: BodyPose[] = [];
    for (const a of this.actors) {
      const t = a.body.translation();
      const r = a.body.rotation();
      out.push({
        id: a.id, kind: a.kind,
        x: t.x, y: t.y, z: t.z,
        qx: r.x, qy: r.y, qz: r.z, qw: r.w,
        sx: a.sx, sy: a.sy, sz: a.sz,
        alive: a.alive,
      });
    }
    return out;
  }

  nearTarget(x: number, y: number, z: number, radius = 0.95) {
    const hx = this.house.x, hy = this.house.y + 0.7, hz = this.house.z;
    if (Math.hypot(x - hx, y - hy, z - hz) < radius + 0.4) return true;
    for (const a of this.actors) {
      if (!a.alive) continue;
      const t = a.body.translation();
      const dx = Math.max(0, Math.abs(x - t.x) - a.sx / 2);
      const dy = Math.max(0, Math.abs(y - t.y) - a.sy / 2);
      const dz = Math.max(0, Math.abs(z - t.z) - a.sz / 2);
      if (Math.hypot(dx, dy, dz) <= radius) return true;
    }
    return false;
  }

  maxSpeed() {
    let maxSp = 0;
    for (const a of this.actors) {
      if (!a.alive) continue;
      const v = a.body.linvel();
      maxSp = Math.max(maxSp, Math.hypot(v.x, v.y, v.z));
    }
    return maxSp;
  }

  crystalPose() {
    const c = this.actors.find((a) => a.kind === "crystal");
    if (!c) return null;
    const t = c.body.translation();
    return { x: t.x, y: t.y, z: t.z, alive: c.alive };
  }

  /** Jarak telapak robot ke permukaan terdekat di bawahnya. */
  robotSupportGaps() {
    const gaps: number[] = [];
    for (const a of this.actors) {
      if (a.kind !== "robot" || !a.alive) continue;
      const t = a.body.translation();
      const foot = t.y - a.sy / 2;
      let support = ISLAND_TOP;
      for (const b of this.actors) {
        if (b === a || !b.alive) continue;
        const u = b.body.translation();
        const top = u.y + b.sy / 2;
        const overlapX = Math.abs(t.x - u.x) < (a.sx + b.sx) * 0.42;
        const overlapZ = Math.abs(t.z - u.z) < (a.sz + b.sz) * 0.42;
        if (overlapX && overlapZ && top <= foot + 0.08 && top > support) support = top;
      }
      gaps.push(foot - support);
    }
    return gaps;
  }

  dispose() {
    this.world.free();
  }
}

export function starsFor(toolsLeft: number, rule: { three: number; two: number }) {
  if (toolsLeft >= rule.three) return 3;
  if (toolsLeft >= rule.two) return 2;
  return 1;
}

/** Solusi tetap untuk uji otomatis. Koordinat dunia, deterministik. */
export const LEVEL1_SCRIPT: { stage: number; tool: ToolId; x: number; y: number; z: number; dx?: number; dy?: number; dz?: number }[][] = [
  [{ stage: 1, tool: "bom", x: -1.08, y: 1.45, z: 1.15 }],
  [{ stage: 2, tool: "bom", x: -1.62, y: 1.45, z: 0.7 }],
  [{ stage: 3, tool: "bom", x: -1.5, y: 1.4, z: 1.05 }],
];
