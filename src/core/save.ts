export const SAVE_KEY = "semuaide_robohkan_benteng_v1";
export type Quality = "auto" | "low" | "medium" | "high";

export interface Settings {
  music: boolean;
  sfx: boolean;
  vibration: boolean;
  leftHanded: boolean;
  quality: Quality;
  reduceMotion: boolean;
}

export interface LevelRecord {
  stars: number;
  bestScore: number;
  wins: number;
  lossStreak: number;
}

export interface SaveData {
  version: 1;
  lastSaved: number;
  unlockedLevels: number[];
  levels: Record<string, LevelRecord>;
  currency: { coins: number };
  upgrades: Record<string, number>;
  unlockedBookIds: string[];
  synopsisCards: Record<string, number>;
  portalBookIds: string[];
  daily: Record<string, never>;
  settings: Settings;
  rewardedRunIds: string[];
  seenHints: string[];
  adaptive: { skill: number; lossStreak: number; winStreak: number };
}

export interface KV {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export function defaultSave(): SaveData {
  return {
    version: 1,
    lastSaved: 0,
    unlockedLevels: [1],
    levels: {},
    currency: { coins: 0 },
    upgrades: {},
    unlockedBookIds: [],
    synopsisCards: {},
    portalBookIds: [],
    daily: {},
    settings: { music: true, sfx: true, vibration: true, leftHanded: false, quality: "auto", reduceMotion: false },
    rewardedRunIds: [],
    seenHints: [],
    adaptive: { skill: 0.35, lossStreak: 0, winStreak: 0 },
  };
}

export function browserStore(): KV | null {
  try {
    const s = window.localStorage;
    s.getItem(SAVE_KEY);
    return s;
  } catch {
    return null;
  }
}

export class SaveStore {
  data: SaveData;
  notice: string | null = null;
  constructor(private kv: KV | null = browserStore()) {
    this.data = this.load();
  }
  private load(): SaveData {
    const base = defaultSave();
    if (!this.kv) {
      this.notice = "Penyimpanan tidak tersedia. Progres hanya bertahan selama halaman terbuka.";
      return base;
    }
    let raw: string | null = null;
    try {
      raw = this.kv.getItem(SAVE_KEY);
      if (!raw) return base;
      const p = JSON.parse(raw);
      if (!p || typeof p !== "object" || p.version !== 1 || !Array.isArray(p.unlockedLevels)) throw new Error("rusak");
      return {
        ...base,
        ...p,
        currency: { ...base.currency, ...p.currency },
        settings: { ...base.settings, ...p.settings },
        adaptive: { ...base.adaptive, ...p.adaptive },
        synopsisCards: { ...base.synopsisCards, ...p.synopsisCards },
        levels: { ...base.levels, ...p.levels },
      };
    } catch {
      try { if (raw) this.kv.setItem(SAVE_KEY + "_cadangan", raw); } catch { /* abaikan */ }
      this.notice = "Data simpanan rusak. Salinannya diamankan dan progres dimulai ulang.";
      return base;
    }
  }
  save() {
    this.data.lastSaved = Date.now();
    try { this.kv?.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch {
      this.notice = "Progres gagal disimpan di perangkat ini.";
    }
  }
  reset() {
    const settings = this.data.settings;
    try { this.kv?.removeItem(SAVE_KEY); } catch { /* abaikan */ }
    this.data = { ...defaultSave(), settings };
    this.save();
  }
}

export function levelRec(s: SaveData, id: number): LevelRecord {
  return (s.levels[String(id)] ??= { stars: 0, bestScore: 0, wins: 0, lossStreak: 0 });
}

export const totalStars = (s: SaveData) => Object.values(s.levels).reduce((a, l) => a + l.stars, 0);
