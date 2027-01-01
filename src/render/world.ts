import * as THREE from "three";
import type { BodyPose, HouseDef, StageDef } from "../game/types";
import { ISLAND_TOP } from "../game/sim";
import { G, canvasTex, glowMat, grassTex, group, halo, mat, mesh, seeded, skyTex, stoneTex, woodTex } from "./kit";
import { addCrown, beamOnPeak, buildHouse, crystalAbove, dressBlock, isMasonryPeak, themePalette, type CastleMats } from "./castle";
import { sculptCap, sculptRim, sculptUnder } from "./island";
import { Fx, Particles } from "./fx";
import { animateRobot, buildCombatRobot, robotUpright, type RobotRig } from "./robot";

export class WorldView {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(42, 1, 0.1, 220);
  renderer: THREE.WebGLRenderer;
  island = new THREE.Group();
  play = new THREE.Group();
  clouds: THREE.Group[] = [];
  blockMeshes = new Map<number, THREE.Object3D>();
  house: THREE.Group | null = null;
  shield: THREE.Mesh | null = null;
  power: THREE.Object3D | null = null;
  weak: THREE.Object3D | null = null;
  particles: Particles;
  fx: Fx;
  yaw = 0.55;
  pitch = 0.2;
  dist = 17.6;
  target = new THREE.Vector3(0.0, 0.85, 0.1);
  shake = 0;
  t = 0;
  camLock = false;
  theme = "pulau-langit";
  castle!: CastleMats;
  private poseQ = new THREE.Quaternion();
  private skyMat: THREE.MeshBasicMaterial;
  private hillMats: THREE.MeshStandardMaterial[] = [];
  private ropes: { mesh: THREE.Mesh; id: number; hang: { x: number; y: number; z: number } }[] = [];
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly ropeDir = new THREE.Vector3();
  private hemi: THREE.HemisphereLight;
  sun: THREE.DirectionalLight;
  mats: {
    stone: THREE.MeshStandardMaterial;
    wood: THREE.MeshStandardMaterial;
    crystal: THREE.MeshStandardMaterial;
    robot: THREE.MeshStandardMaterial;
  };

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    const s = this.scene;
    s.background = new THREE.Color(0x5eb4ee);
    s.fog = new THREE.Fog(0x8ec8ef, 42, 95);

    this.skyMat = new THREE.MeshBasicMaterial({ map: skyTex(), side: THREE.BackSide, fog: false, depthWrite: false });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 24, 16), this.skyMat);
    s.add(sky);

    const pm = new THREE.PMREMGenerator(this.renderer);
    const env = new THREE.Scene();
    env.add(new THREE.Mesh(new THREE.SphereGeometry(8, 12, 8), new THREE.MeshBasicMaterial({ color: 0x9fd4f5, side: THREE.BackSide })));
    const sunBall = new THREE.Mesh(new THREE.SphereGeometry(1.2, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff2cc }));
    sunBall.position.set(4, 6, 3);
    env.add(sunBall);
    s.environment = pm.fromScene(env, 0.04).texture;
    s.environmentIntensity = 0.7;
    pm.dispose();

    this.hemi = new THREE.HemisphereLight(0xd7f0ff, 0x6a8a48, 1.15);
    s.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff1d2, 2.35);
    this.sun.position.set(8, 16, 7);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.near = 2;
    this.sun.shadow.camera.far = 56;
    this.sun.shadow.camera.left = -14;
    this.sun.shadow.camera.right = 14;
    this.sun.shadow.camera.top = 16;
    this.sun.shadow.camera.bottom = -14;
    this.sun.shadow.bias = -0.0008;
    s.add(this.sun);
    const fill = new THREE.DirectionalLight(0x9fd0ff, 0.45);
    fill.position.set(-8, 6, -4);
    s.add(fill);

    const stone = stoneTex(); stone.repeat.set(1.5, 1.5);
    const wood = woodTex();
    this.mats = {
      stone: mat(0xb7b3aa, { map: stone, roughness: 0.78, metalness: 0.04 }),
      wood: mat(0xd0893c, { map: wood, roughness: 0.62, metalness: 0.02 }),
      crystal: new THREE.MeshStandardMaterial({
        color: 0x1450ff, emissive: 0x0a3dff, emissiveIntensity: 0.7,
        roughness: 0.22, metalness: 0.04, toneMapped: false, envMapIntensity: 0.12,
      }),
      robot: mat(0xd23a32, { roughness: 0.42, metalness: 0.28 }),
    };
    this.castle = {
      stone: this.mats.stone,
      wood: this.mats.wood,
      crystal: this.mats.crystal,
      trim: mat(0x8a847c, { roughness: 0.8 }),
      dark: mat(0x3a2818, { roughness: 0.7 }),
      steel: mat(0x242b33, { roughness: 0.34, metalness: 0.86 }),
      roof: mat(0x8d3b34, { roughness: 0.55 }),
    };

    this.buildIsland("pulau-langit");
    this.buildHorizon();
    s.add(this.island);
    s.add(this.play);
    this.particles = new Particles(s);
    this.fx = new Fx(s);
    this.resize();
    window.addEventListener("resize", this.resize);
  }

  private buildIsland(theme: string) {
    while (this.island.children.length) {
      const c = this.island.children.pop()!;
      this.island.remove(c);
      const m = c as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
    }
    const look: Record<string, { top: number; side: number; rock: number; rx: number; rz: number; seed: number; jag: number; depth: number; map?: THREE.Texture }> = {
      "pulau-langit": { top: 0x4caf3a, side: 0x7a4e2c, rock: 0x5c6168, rx: 4.85, rz: 4.45, seed: 42, jag: 1.25, depth: 2.15, map: grassTex() },
      "tebing-gema": { top: 0xd2a15c, side: 0xc48a4a, rock: 0x8a5a38, rx: 5.15, rz: 3.95, seed: 77, jag: 1.35, depth: 1.7, map: sandTex() },
      "menara-kembar": { top: 0x6a7078, side: 0x4a5058, rock: 0x3a4048, rx: 4.75, rz: 4.5, seed: 91, jag: 1.55, depth: 1.75, map: rockTex(0x6a7078) },
      "benteng-awan": { top: 0xeef5f7, side: 0xc5d4dc, rock: 0x8aa0ac, rx: 4.9, rz: 4.3, seed: 63, jag: 1.1, depth: 1.65, map: rockTex(0xe8f1f4) },
      "inti-terakhir": { top: 0x3a3034, side: 0x2a2226, rock: 0x1c1618, rx: 5.25, rz: 4.75, seed: 15, jag: 1.7, depth: 2.05, map: rockTex(0x3a3034) },
    };
    const cfg = look[theme] ?? look["pulau-langit"];
    if (cfg.map) { cfg.map.repeat.set(3, 3); cfg.map.wrapS = cfg.map.wrapT = THREE.RepeatWrapping; }
    const r = seeded(cfg.seed);
    const topM = mat(cfg.top, { map: cfg.map, roughness: 0.88, metalness: 0 });
    const sideM = mat(cfg.side, { roughness: 0.92, metalness: 0.02 });
    const rockM = mat(cfg.rock, { roughness: 0.88, metalness: 0.04 });

    const top = new THREE.Mesh(sculptCap(cfg.rx, cfg.rz, cfg.seed, cfg.jag), topM);
    top.position.y = ISLAND_TOP;
    top.receiveShadow = true;
    top.castShadow = true;
    this.island.add(top);

    const rim = new THREE.Mesh(sculptRim(cfg.rx, cfg.rz, cfg.seed, cfg.jag), sideM);
    rim.position.y = ISLAND_TOP - 0.02;
    rim.castShadow = true;
    rim.receiveShadow = true;
    this.island.add(rim);

    const under = new THREE.Mesh(sculptUnder(cfg.rx * 0.94, cfg.rz * 0.92, cfg.depth, cfg.seed, cfg.jag), rockM);
    under.position.y = ISLAND_TOP - 0.55;
    under.castShadow = true;
    this.island.add(under);

    this.dressGround(theme, r);
  }

  private dressGround(theme: string, r: () => number) {
    if (theme === "pulau-langit") {
      const tuft = mat(0x3f9a34, { roughness: 0.85 });
      const trunk = mat(0x6a4528, { roughness: 0.8 });
      const leaf = mat(0x2f7d32, { roughness: 0.8 });
      for (let i = 0; i < 18; i++) {
        const a = r() * Math.PI * 2, rad = 1.8 + r() * 2.3;
        mesh(G.cone(0.12, 0.28, 5), tuft, this.island, Math.cos(a) * rad, ISLAND_TOP + 0.16, Math.sin(a) * rad);
      }
      for (const [x, z] of [[-3.45, -2.15], [3.5, -2.35], [-3.55, 1.55]] as const) {
        mesh(G.cyl(0.07, 0.09, 0.55, 6), trunk, this.island, x, ISLAND_TOP + 0.28, z);
        mesh(G.cone(0.38, 0.7, 7), leaf, this.island, x, ISLAND_TOP + 0.78, z);
      }
    } else if (theme === "tebing-gema") {
      const cactus = mat(0x3f8a45, { roughness: 0.7 });
      const rock = mat(0xa87442, { roughness: 0.85 });
      const cliff = mat(0xc4844e, { roughness: 0.9 });
      for (const [x, z, h] of [[-3.5, -1.7, 0.7], [3.45, -2.0, 0.55], [3.3, 1.7, 0.5]] as const) {
        mesh(G.cyl(0.1, 0.12, h, 7), cactus, this.island, x, ISLAND_TOP + h * 0.5, z);
        mesh(G.cyl(0.06, 0.07, 0.28, 6), cactus, this.island, x + 0.16, ISLAND_TOP + h * 0.55, z);
      }
      for (let i = 0; i < 8; i++) {
        const a = r() * Math.PI * 2, rad = 2.4 + r() * 1.8;
        mesh(G.rbox(0.28, 0.16, 0.22, 0.03), rock, this.island, Math.cos(a) * rad, ISLAND_TOP + 0.08, Math.sin(a) * rad);
      }
      mesh(G.rbox(1.4, 1.6, 0.7, 0.08), cliff, this.island, -4.3, ISLAND_TOP + 0.4, -2.6);
      mesh(G.rbox(1.1, 1.2, 0.6, 0.08), cliff, this.island, 4.2, ISLAND_TOP + 0.25, -2.4);
    } else if (theme === "menara-kembar") {
      const iron = mat(0x2a3138, { roughness: 0.4, metalness: 0.75 });
      for (const [x, z] of [[-3.4, -2.0], [3.3, -2.15], [-3.3, 1.7]] as const) {
        mesh(G.cyl(0.08, 0.08, 0.85, 8), iron, this.island, x, ISLAND_TOP + 0.42, z);
        mesh(G.cyl(0.16, 0.16, 0.08, 8), iron, this.island, x, ISLAND_TOP + 0.86, z);
      }
      mesh(G.rbox(0.7, 0.18, 0.18, 0.02), iron, this.island, -2.6, ISLAND_TOP + 0.12, -2.5);
    } else if (theme === "benteng-awan") {
      const pine = mat(0x2f5d45, { roughness: 0.8 });
      const snow = mat(0xf4f8fa, { roughness: 0.7 });
      for (const [x, z] of [[-3.4, -2.05], [3.4, -2.2], [-3.45, 1.55]] as const) {
        mesh(G.cone(0.32, 0.85, 7), pine, this.island, x, ISLAND_TOP + 0.45, z);
        mesh(G.cone(0.18, 0.28, 7), snow, this.island, x, ISLAND_TOP + 0.95, z);
      }
    } else {
      const ember = new THREE.MeshStandardMaterial({ color: 0xff6a2a, emissive: 0xff4a12, emissiveIntensity: 0.85, roughness: 0.5 });
      const spike = mat(0x241c20, { roughness: 0.86 });
      for (let i = 0; i < 8; i++) {
        const a = r() * Math.PI * 2, rad = 2.5 + r() * 1.5;
        const crack = mesh(G.rbox(0.55, 0.04, 0.08, 0.01), ember, this.island, Math.cos(a) * rad, ISLAND_TOP + 0.03, Math.sin(a) * rad);
        crack.rotation.y = a;
      }
      for (const [x, z, h] of [[-3.6, -2.2, 0.7], [3.7, -2.3, 0.85], [3.5, 1.8, 0.55]] as const) {
        mesh(G.cone(0.28, h, 5), spike, this.island, x, ISLAND_TOP + h * 0.45, z);
      }
    }
  }

  private buildHorizon() {
    const far = mat(0x7ea0b8, { roughness: 1, metalness: 0 });
    const far2 = mat(0x6b8eaa, { roughness: 1, metalness: 0 });
    this.hillMats.push(far, far2);
    const spots = [[-28, -6, -34, 7], [26, -7, -30, 8], [-34, -8, 8, 6], [32, -7, 14, 7], [8, -9, -40, 9]];
    for (const [x, y, z, s] of spots) {
      const hill = mesh(G.sph(s, 10), far, this.scene, x, y, z);
      hill.scale.set(1.6, 0.45, 1.1);
      hill.castShadow = false;
      const isle = mesh(G.cone(s * 0.35, s * 0.7, 6), far2, this.scene, x + 2, y + 1.4, z + 1);
      isle.castShadow = false;
    }
    const wisp = new THREE.MeshBasicMaterial({ color: 0xf7f1ea, transparent: true, opacity: 0.1, depthWrite: false, fog: true });
    const spotsC = [[-22, 11, -28], [24, 12, -24], [-26, 10, 16]];
    for (const [x, y, z] of spotsC) {
      const g = group(this.scene, x, y, z);
      for (let i = 0; i < 3; i++) {
        const m = mesh(G.sph(0.7 + i * 0.15, 8), wisp, g, (i - 1) * 0.8, (i % 2) * 0.12, 0);
        m.castShadow = false;
      }
      this.clouds.push(g);
    }
  }

  setLook(theme: string) {
    this.theme = theme;
    const looks: Record<string, { sky: number; fog: number; sun: number; hemi: number; ground: number; top: string; mid: string; low: string; haze: string }> = {
      "pulau-langit": { sky: 0x6eb4e4, fog: 0x9ec8ea, sun: 0xfff1d2, hemi: 0xd7f0ff, ground: 0x6a8a48, top: "#1d6fbf", mid: "#6eb4e4", low: "#d7ecf8", haze: "#eef6fb" },
      "tebing-gema": { sky: 0xe39a62, fog: 0xe8b48a, sun: 0xffd2a0, hemi: 0xffe0b8, ground: 0xa87442, top: "#c45c32", mid: "#e39a62", low: "#f0c090", haze: "#f6d7b0" },
      "menara-kembar": { sky: 0x8eb7d4, fog: 0xc5d5e2, sun: 0xe8f2ff, hemi: 0xd5e4f0, ground: 0x4a5560, top: "#3d6f96", mid: "#8eb7d4", low: "#d5e2ea", haze: "#eef3f6" },
      "benteng-awan": { sky: 0xb9d7ea, fog: 0xdceaf2, sun: 0xf4fbff, hemi: 0xe8f4ff, ground: 0xc5d4dc, top: "#4d86b0", mid: "#b9d7ea", low: "#e7f2f6", haze: "#f4fafc" },
      "inti-terakhir": { sky: 0x3a2438, fog: 0x5a3840, sun: 0xffb090, hemi: 0x6a4050, ground: 0x2a1818, top: "#1a1020", mid: "#3a2438", low: "#8a4038", haze: "#c46850" },
    };
    const look = looks[theme] ?? looks["pulau-langit"];
    this.scene.background = new THREE.Color(look.sky);
    if (this.scene.fog instanceof THREE.Fog) this.scene.fog.color.set(look.fog);
    this.sun.color.set(look.sun);
    this.hemi.color.set(look.hemi);
    this.hemi.groundColor.set(look.ground);
    this.skyMat.map = skyTex(look.top, look.mid, look.low, look.haze);
    this.skyMat.needsUpdate = true;
    const hills: Record<string, [number, number]> = {
      "pulau-langit": [0x7ea0b8, 0x6b8eaa],
      "tebing-gema": [0xc48462, 0xa86a4c],
      "menara-kembar": [0x8aa0b4, 0x6e869c],
      "benteng-awan": [0xd5e6ee, 0xb7cdd8],
      "inti-terakhir": [0x4a3040, 0x2e1c28],
    };
    const hc = hills[theme] ?? hills["pulau-langit"];
    this.hillMats[0]?.color.set(hc[0]);
    this.hillMats[1]?.color.set(hc[1]);
    const pal = themePalette(theme);
    this.mats.stone.color.set(pal.stone);
    this.mats.wood.color.set(pal.wood);
    this.castle.trim.color.set(pal.trim);
    this.castle.roof.color.set(pal.roof);
    this.castle.steel.color.set(pal.steel);
    this.buildIsland(theme);
  }

  frameStage(poses: BodyPose[], house: HouseDef, stage?: StageDef) {
    let minX = house.x - 1.15, maxX = house.x + 1.15;
    let minY = 0.15, maxY = house.y + 2.15;
    let minZ = house.z - 1.15, maxZ = house.z + 1.15;
    for (const p of poses) {
      if (!p.alive) continue;
      minX = Math.min(minX, p.x - p.sx / 2);
      maxX = Math.max(maxX, p.x + p.sx / 2);
      minY = Math.min(minY, p.y - p.sy / 2);
      maxY = Math.max(maxY, p.y + p.sy / 2);
      minZ = Math.min(minZ, p.z - p.sz / 2);
      maxZ = Math.max(maxZ, p.z + p.sz / 2);
    }
    for (const b of stage?.banners ?? []) maxY = Math.max(maxY, b.y + 0.9);
    for (const b of stage?.blocks ?? []) if (b.hang) maxY = Math.max(maxY, b.hang.y + 0.35);
    this.camLock = true;
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    this.target.set(cx, minY + (maxY - minY) * 0.36, cz);
    const portrait = this.camera.aspect < 0.72;
    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * Math.max(0.4, this.camera.aspect));
    const needW = ((maxX - minX) * 0.56) / Math.tan(hFov / 2);
    const needD = ((maxZ - minZ) * 0.4) / Math.tan(hFov / 2);
    const needH = ((maxY - minY) * 0.64) / Math.tan(vFov / 2);
    this.dist = Math.max(10.0, Math.min(15.4, Math.max(needW, needD, needH) * 0.98));
    this.pitch = portrait ? 0.27 : 0.26;
    this.yaw = 0.28;
  }

  clearPlay() {
    while (this.play.children.length) {
      const c = this.play.children.pop()!;
      this.play.remove(c);
    }
    this.blockMeshes.clear();
    this.ropes.length = 0;
    this.house = null; this.shield = null; this.power = null; this.weak = null;
  }

  loadStage(stage: StageDef, poses: BodyPose[], showHelp: boolean) {
    this.clearPlay();
    const hangs = stage.blocks.filter((b) => b.kind === "weight" && b.hang);
    let hangIx = 0;
    for (const p of poses) {
      const o = this.makeBlock(p);
      if (isMasonryPeak(p, poses)) addCrown(o, p, this.theme, this.castle, !crystalAbove(p, poses) && !beamOnPeak(p, poses));
      this.play.add(o);
      this.blockMeshes.set(p.id, o);
      if (p.kind === "weight" && hangs[hangIx]?.hang) {
        const hang = hangs[hangIx].hang!;
        hangIx++;
        this.buildCrane(hang);
        const rope = mesh(G.cyl(0.035, 0.035, 1, 6), mat(0xe6d3b0, { roughness: 0.75 }), this.play);
        rope.castShadow = false;
        this.ropes.push({ mesh: rope, id: p.id, hang });
      }
    }
    this.house = this.makeHouse(stage.house);
    this.play.add(this.house);
    if (stage.powerup) {
      const orb = group(this.play, stage.powerup.x, stage.powerup.y, stage.powerup.z);
      const col = stage.powerup.tool === "bom" ? 0xff8a3a : stage.powerup.tool === "hantam" ? 0xffd15a : 0x5ad0ff;
      mesh(G.sph(0.18, 14), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.2, roughness: 0.25 }), orb);
      halo(col, 0.9, 0.8, orb);
      this.power = orb;
    }
    for (const b of stage.banners ?? []) {
      const pole = group(this.play, b.x, b.y, b.z);
      mesh(G.cyl(0.03, 0.03, 1.15, 6), mat(0x5a4636, { roughness: 0.7 }), pole, 0, 0.15, 0);
      const cloth = mesh(G.rbox(0.62, 0.34, 0.035, 0.01), mat(b.color ?? 0xc42832, { roughness: 0.6 }), pole, 0.34, 0.52, 0);
      cloth.castShadow = false;
    }
    if (showHelp && stage.weak) {
      const w = group(this.play, stage.weak.x, stage.weak.y, stage.weak.z);
      const ring = mesh(new THREE.TorusGeometry(0.42, 0.035, 8, 28), glowMat(0xffe08a, 0.9), w);
      ring.rotation.x = Math.PI / 2;
      ring.castShadow = false;
      this.weak = w;
    }
  }

  private buildCrane(hang: { x: number; y: number; z: number }) {
    const wood = this.theme === "menara-kembar" || this.theme === "inti-terakhir" ? this.castle.steel : mat(0x6a5138, { roughness: 0.7 });
    const mastH = Math.max(1.4, hang.y - ISLAND_TOP);
    const mast = group(this.play, hang.x - 0.55, ISLAND_TOP + mastH * 0.5, hang.z);
    mesh(G.rbox(0.14, mastH, 0.14, 0.02), wood, mast);
    const post = group(this.play, hang.x - 0.55, ISLAND_TOP + mastH * 0.5, hang.z - 0.42);
    mesh(G.rbox(0.12, mastH, 0.12, 0.02), wood, post);
    mesh(G.rbox(0.12, 0.12, 0.7, 0.02), wood, this.play, hang.x - 0.55, hang.y - 0.08, hang.z - 0.2);
    const arm = mesh(G.rbox(0.12, 0.12, 0.85, 0.02), wood, this.play, hang.x - 0.18, hang.y, hang.z);
    arm.rotation.y = Math.PI / 2;
    const brace = mesh(G.rbox(0.08, 0.7, 0.08, 0.01), wood, this.play, hang.x - 0.38, hang.y - 0.28, hang.z);
    brace.rotation.z = 0.7;
    mesh(G.cyl(0.04, 0.05, 0.12, 8), this.castle.steel, this.play, hang.x, hang.y - 0.02, hang.z);
  }

  private makeBlock(p: BodyPose) {
    const g = new THREE.Group();
    if (p.kind === "robot") {
      const rig = buildCombatRobot(p.sy, (p.id % 9) * 0.73);
      g.add(rig.root);
      g.userData.rig = rig;
    } else {
      g.add(dressBlock(p, this.theme, this.castle));
    }
    g.position.set(p.x, p.y, p.z);
    g.quaternion.set(p.qx, p.qy, p.qz, p.qw);
    return g;
  }

  private makeHouse(h: HouseDef) {
    const built = buildHouse(this.theme);
    const g = built.group;
    g.position.set(h.x, h.y, h.z);
    g.rotation.y = h.yaw ?? 0;
    this.shield = built.marker;
    return g;
  }

  sync(poses: BodyPose[], powerTaken: boolean) {
    for (const p of poses) {
      const o = this.blockMeshes.get(p.id);
      if (!o) continue;
      o.visible = p.alive;
      if (!p.alive) continue;
      o.position.set(p.x, p.y, p.z);
      o.quaternion.set(p.qx, p.qy, p.qz, p.qw);
    }
    for (const rope of this.ropes) {
      const o = this.blockMeshes.get(rope.id);
      if (!o || !o.visible) { rope.mesh.visible = false; continue; }
      rope.mesh.visible = true;
      const top = rope.hang;
      this.ropeDir.set(o.position.x - top.x, o.position.y - top.y, o.position.z - top.z);
      const len = Math.max(0.2, this.ropeDir.length());
      rope.mesh.position.set((o.position.x + top.x) * 0.5, (o.position.y + top.y) * 0.5, (o.position.z + top.z) * 0.5);
      rope.mesh.scale.set(1, len, 1);
      rope.mesh.quaternion.setFromUnitVectors(this.up, this.ropeDir.normalize());
    }
    if (this.power) this.power.visible = !powerTaken;
  }

  orbit(dx: number, dy: number) {
    this.yaw -= dx * 0.0055;
    this.pitch = Math.max(0.12, Math.min(0.95, this.pitch + dy * 0.004));
  }

  placeCam() {
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const x = this.target.x + Math.sin(this.yaw) * cp * this.dist;
    const y = this.target.y + sp * this.dist;
    const z = this.target.z + Math.cos(this.yaw) * cp * this.dist;
    const sh = this.shake;
    this.camera.position.set(x + (Math.random() - 0.5) * sh, y + (Math.random() - 0.5) * sh * 0.4, z);
    this.camera.lookAt(this.target);
  }

  focusRobot(x: number, y: number, z: number) {
    this.camLock = true;
    this.target.set(x, y + 0.12, z);
    this.dist = 3.25;
    this.pitch = 0.14;
    this.yaw = 1.05;
  }

  resize = () => {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.7 ? 54 : 42;
    if (!this.camLock) this.dist = w / h < 0.7 ? 21.6 : 18.4;
    this.camera.updateProjectionMatrix();
  };

  update(dt: number, reduceMotion: boolean) {
    this.t += dt;
    this.shake = Math.max(0, this.shake - dt * 1.8);
    if (!reduceMotion) {
      for (let i = 0; i < this.clouds.length; i++) {
        this.clouds[i].position.x += Math.sin(this.t * 0.15 + i) * dt * 0.15;
      }
      if (this.shield) {
        const m = this.shield.material as THREE.MeshBasicMaterial;
        m.opacity = 0.42 + Math.sin(this.t * 2.2) * 0.08;
      }
      if (this.power) this.power.position.y += Math.sin(this.t * 3) * 0.002;
      if (this.weak) this.weak.rotation.y += dt * 1.4;
    }
    for (const o of this.blockMeshes.values()) {
      const rig = o.userData.rig as RobotRig | undefined;
      if (!rig || !o.visible) continue;
      this.poseQ.copy(o.quaternion);
      animateRobot(rig, this.t, robotUpright(this.poseQ), reduceMotion);
    }
    this.particles.update(dt);
    this.fx.update(dt);
    this.placeCam();
  }

  render() { this.renderer.render(this.scene, this.camera); }

  setQuality(q: "auto" | "low" | "medium" | "high") {
    const pr = q === "low" ? 1 : q === "high" ? Math.min(devicePixelRatio, 2) : Math.min(devicePixelRatio, 1.6);
    this.renderer.setPixelRatio(pr);
    this.renderer.shadowMap.enabled = q !== "low";
    this.resize();
  }

  raycast(nx: number, ny: number) {
    return this.aim(nx, ny)?.point ?? null;
  }

  aim(nx: number, ny: number) {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(nx, ny), this.camera);
    const hits = ray.intersectObjects(this.play.children, true);
    if (hits.length) return { point: hits[0].point.clone(), hitPlay: true };
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -ISLAND_TOP);
    const p = new THREE.Vector3();
    if (ray.ray.intersectPlane(plane, p)) return { point: p, hitPlay: false };
    return null;
  }
}

function sandTex() {
  return canvasTex(128, 128, (c, w, h) => {
    const r = seeded(19);
    c.fillStyle = "#d2a15c"; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) {
      c.fillStyle = r() > 0.5 ? "rgba(255,220,160,0.28)" : "rgba(140,90,40,0.18)";
      c.fillRect(r() * w, r() * h, 2, 2);
    }
  });
}

function rockTex(base: number) {
  const hex = "#" + base.toString(16).padStart(6, "0");
  return canvasTex(128, 128, (c, w, h) => {
    const r = seeded(base % 97);
    c.fillStyle = hex; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      c.fillStyle = r() > 0.5 ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.12)";
      c.fillRect(r() * w, r() * h, 2 + r() * 3, 2);
    }
  });
}
