import raw from "../data/levels.json";
import type { Book } from "../core/rewards";
import type { LevelDef, LevelsFile } from "./types";

export const LEVELS_FILE = raw as LevelsFile;
export const LEVELS: LevelDef[] = LEVELS_FILE.levels;

export function validateLevels(levels: LevelDef[], books: Book[]): string[] {
  const err: string[] = [];
  const ids = new Set<number>();
  const bookIds = new Set(books.map((b) => b.id));
  if (levels.length !== 5) err.push("Harus ada 5 level.");
  for (const lv of levels) {
    if (ids.has(lv.id)) err.push("ID level ganda: " + lv.id);
    ids.add(lv.id);
    if (!lv.rewards?.bookId || !bookIds.has(lv.rewards.bookId)) err.push("Buku level " + lv.id + " tidak valid.");
    if (lv.stages.length < 2) err.push("Level " + lv.id + " terlalu sedikit tahap.");
    if (lv.stages.length > 3) err.push("Level " + lv.id + " terlalu banyak tahap.");
    for (const st of lv.stages) {
      if (!st.blocks.some((b) => b.kind === "crystal")) err.push("Level " + lv.id + " tahap " + st.id + " tanpa kristal.");
      if (!st.house) err.push("Level " + lv.id + " tahap " + st.id + " tanpa rumah.");
      if (st.tools.bom + st.tools.hantam + st.tools.tarik < 1) err.push("Level " + lv.id + " tahap " + st.id + " tanpa alat.");
      if (!st.solution?.length) err.push("Level " + lv.id + " tahap " + st.id + " tanpa solusi.");
      if (st.blocks.length > 72) err.push("Level " + lv.id + " tahap " + st.id + " terlalu banyak benda.");
    }
  }
  return err;
}
