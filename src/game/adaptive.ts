export interface Adaptive {
  skill: number;
  lossStreak: number;
  winStreak: number;
}

export function helpActive(a: Adaptive) {
  return a.lossStreak >= 2 || a.skill < 0.22;
}

export function noteWin(a: Adaptive, stars: number) {
  a.winStreak += 1;
  a.lossStreak = 0;
  a.skill = Math.min(1, a.skill + (stars >= 3 ? 0.08 : 0.04));
}

export function noteLoss(a: Adaptive) {
  a.lossStreak += 1;
  a.winStreak = 0;
  a.skill = Math.max(0, a.skill - (a.lossStreak >= 2 ? 0.1 : 0.05));
}

export function adaptMessage(a: Adaptive, won: boolean) {
  if (won && a.winStreak >= 2) return "Kamu makin jitu. Tantangan berikutnya tetap adil.";
  if (!won && a.lossStreak >= 2) return "Bantuan ringan aktif: alat tambahan dan petunjuk titik lemah.";
  if (!won) return "Coba lagi. Amati penyangga sebelum memakai alat.";
  return "Bagus. Rumah warga tetap utuh.";
}
