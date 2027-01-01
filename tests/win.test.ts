import { describe, it, expect, beforeAll } from "vitest";
import { LEVELS, validateLevels } from "../src/game/levels";
import { initRapier, Sim, STEP } from "../src/game/sim";
import books from "../src/data/books.json";
import type { Book } from "../src/core/rewards";
import type { StageDef } from "../src/game/types";

function play(stage: StageDef, help = false) {
  const sim = new Sim(stage, help);
  for (const act of stage.solution) {
    if (sim.status !== "run") break;
    sim.apply(act.tool, act.x, act.y, act.z, act.dx ?? 0, act.dy ?? 0, act.dz ?? 1);
    for (let i = 0; i < 60 * 8 && sim.status === "run"; i++) sim.step();
  }
  for (let i = 0; i < 60 * 3 && sim.status === "run"; i++) sim.step();
  return sim;
}

describe("lima pulau", () => {
  beforeAll(async () => { await initRapier(); });

  it("data valid", () => {
    expect(validateLevels(LEVELS, books as Book[])).toEqual([]);
  });

  it("setiap tahap diam sebelum langkah pertama", () => {
    for (const lv of LEVELS) {
      for (const st of lv.stages) {
        const sim = new Sim(st);
        for (let i = 0; i < 150; i++) sim.step();
        expect(sim.status, `L${lv.id}S${st.id} status ${sim.status}`).toBe("run");
        expect(sim.crystalsLeft, `L${lv.id}S${st.id} kristal pecah saat diam`).toBe(sim.crystalsTotal);
        expect(sim.houseHurt).toBe(false);
        expect(sim.maxSpeed(), `L${lv.id}S${st.id} masih bergerak`).toBeLessThan(0.2);
        sim.dispose();
      }
    }
  });

  it("setiap tahap bisa dimenangkan tanpa merusak rumah", () => {
    for (const lv of LEVELS) {
      for (const st of lv.stages) {
        const sim = play(st);
        expect(sim.loseReason, `L${lv.id}S${st.id} kalah: ${sim.loseReason}`).toBe("");
        expect(sim.status, `L${lv.id}S${st.id} status ${sim.status} sisa ${sim.crystalsLeft}`).toBe("won");
        expect(sim.houseHurt).toBe(false);
        expect(sim.crystalsLeft).toBe(0);
        sim.dispose();
      }
    }
  });

  it("simulasi deterministik", () => {
    const a = play(LEVELS[0].stages[0]);
    const b = play(LEVELS[0].stages[0]);
    expect(a.status).toBe(b.status);
    expect(a.crystalsLeft).toBe(b.crystalsLeft);
    expect(a.toolsLeft()).toBe(b.toolsLeft());
    a.dispose();
    b.dispose();
  });

  it("robot berdiri di tanah atau di atas struktur", () => {
    for (const lv of LEVELS) {
      for (const st of lv.stages) {
        const sim = new Sim(st);
        const gaps = sim.robotSupportGaps();
        expect(gaps.length).toBeGreaterThan(0);
        for (const gap of gaps) {
          expect(gap, `L${lv.id}S${st.id} celah ${gap}`).toBeGreaterThan(-0.1);
          expect(gap, `L${lv.id}S${st.id} melayang ${gap}`).toBeLessThan(0.14);
        }
        for (const p of sim.poses()) {
          if (p.kind !== "robot" || !p.alive) continue;
          const uy = 1 - 2 * (p.qx * p.qx + p.qz * p.qz);
          expect(uy, `L${lv.id}S${st.id} robot miring`).toBeGreaterThan(0.92);
        }
        sim.dispose();
      }
    }
  });

  it("ledakan penyangga level 1 meruntuhkan banyak balok", () => {
    for (let i = 0; i < LEVELS[0].stages.length; i++) {
      const stage = LEVELS[0].stages[i];
      const sim = new Sim(stage);
      const start = sim.poses().map((p) => ({ id: p.id, x: p.x, y: p.y, z: p.z }));
      const act = stage.solution[0];
      sim.apply(act.tool, act.x, act.y, act.z);
      for (let k = 0; k < 50; k++) sim.step();
      let moved = 0;
      for (const p of sim.poses()) {
        const s = start.find((q) => q.id === p.id)!;
        if (Math.hypot(p.x - s.x, p.y - s.y, p.z - s.z) > 0.45) moved++;
      }
      expect(moved, `tahap ${i + 1} hanya ${moved} balok bergerak`).toBeGreaterThan(6);
      sim.dispose();
    }
  });

  it("ketukan jauh dari sasaran tidak mengenai target", () => {
    const sim = new Sim(LEVELS[0].stages[0]);
    const weak = LEVELS[0].stages[0].weak!;
    expect(sim.nearTarget(3.6, 0.42, -3.2)).toBe(false);
    expect(sim.nearTarget(weak.x, weak.y, weak.z)).toBe(true);
    sim.dispose();
  });

  it("rumah rusak berarti kalah", () => {
    const sim = new Sim(LEVELS[0].stages[0]);
    sim.apply("bom", sim.house.x, sim.house.y + 0.6, sim.house.z);
    for (let i = 0; i < 60 * 3 && sim.status === "run"; i++) sim.step();
    expect(sim.status).toBe("lost");
    sim.dispose();
  });

  it("tong mesiu level 2 meledak berantai", () => {
    const sim = new Sim(LEVELS[1].stages[1]);
    const keg = LEVELS[1].stages[1].blocks.find((b) => b.kind === "keg")!;
    sim.apply("bom", keg.x, keg.y, keg.z + 0.1);
    for (let i = 0; i < 30; i++) sim.step();
    const left = sim.poses().filter((p) => p.kind === "keg" && p.alive).length;
    expect(left).toBe(0);
    sim.dispose();
  });

  it("bandul dibutuhkan di level 4 dan kristal kedua level 5", () => {
    for (const st of LEVELS[3].stages) {
      expect(st.tools.bom).toBe(0);
      expect(st.tools.tarik).toBeGreaterThan(0);
      expect(st.solution.every((s) => s.tool === "tarik")).toBe(true);
    }
    const stage = LEVELS[4].stages[1];
    expect(stage.tools.bom).toBe(1);
    const sim = new Sim(stage);
    const first = stage.solution[0];
    sim.apply(first.tool, first.x, first.y, first.z);
    for (let i = 0; i < 60 * 8 && sim.status === "run"; i++) sim.step();
    expect(sim.houseHurt).toBe(false);
    expect(sim.crystalsLeft).toBe(1);
    const second = stage.solution[1];
    sim.apply(second.tool, second.x, second.y, second.z);
    for (let i = 0; i < 60 * 8 && sim.status === "run"; i++) sim.step();
    expect(sim.status).toBe("won");
    sim.dispose();
  });
});

void STEP;
