export type BlockKind = "stone" | "wood" | "crystal" | "robot" | "beam" | "keg" | "metal" | "weight";
export type ToolId = "bom" | "hantam" | "tarik";

export interface BlockDef {
  kind: BlockKind;
  x: number;
  y: number;
  z: number;
  sx?: number;
  sy?: number;
  sz?: number;
  yaw?: number;
  hang?: { x: number; y: number; z: number; len: number };
}

export interface SolutionStep {
  tool: ToolId;
  x: number;
  y: number;
  z: number;
  dx?: number;
  dy?: number;
  dz?: number;
}

export interface HouseDef {
  x: number;
  y: number;
  z: number;
  yaw?: number;
}

export interface ToolCounts {
  bom: number;
  hantam: number;
  tarik: number;
}

export interface StageDef {
  id: number;
  name: string;
  hint: string;
  tools: ToolCounts;
  blocks: BlockDef[];
  house: HouseDef;
  weak?: { x: number; y: number; z: number };
  powerup?: { x: number; y: number; z: number; tool: ToolId };
  banners?: { x: number; y: number; z: number; color?: number }[];
  solution: SolutionStep[];
}

export interface LevelDef {
  id: number;
  name: string;
  theme: string;
  difficulty: string;
  seed: number;
  stages: StageDef[];
  stars: { three: number; two: number };
  rewards: { coins: number; bookId: string };
  locked?: boolean;
}

export interface LevelsFile {
  schemaVersion: number;
  game: string;
  levels: LevelDef[];
}

export interface BodyPose {
  id: number;
  kind: BlockKind | "house" | "island";
  x: number;
  y: number;
  z: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
  sx: number;
  sy: number;
  sz: number;
  alive: boolean;
}

export type SimStatus = "run" | "won" | "lost";

export interface SimEvent {
  type: "boom" | "hit" | "pull" | "break" | "crystal" | "house" | "power" | "settle";
  x: number;
  y: number;
  z: number;
  tool?: ToolId;
}
