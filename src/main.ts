import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/plus-jakarta-sans/800.css";
import "@fontsource/fredoka/600.css";
import "./styles.css";
import { SaveStore, levelRec, totalStars } from "./core/save";
import { claimRun, grantCard, grantFullBook, pickCardBook, type Book, type BookReward } from "./core/rewards";
import { Sound } from "./core/audio";
import { fmt } from "./core/format";
import booksRaw from "./data/books.json";
import { LEVELS } from "./game/levels";
import { initRapier, Sim, STEP, starsFor } from "./game/sim";
import { adaptMessage, helpActive, noteLoss, noteWin } from "./game/adaptive";
import type { ToolId } from "./game/types";
import { WorldView } from "./render/world";

const BOOKS = booksRaw as Book[];
const $ = (id: string) => document.getElementById(id)!;
const screenEl = $("screen");
const hudEl = $("hud");
const store = new SaveStore();
const S = () => store.data;
const sound = new Sound();

function fatal(msg: string) {
  screenEl.innerHTML = `<div class="panel solid"><div class="card"><h2>Waduh!</h2><p>${msg}</p><button class="btn go" onclick="location.reload()">Muat ulang</button></div></div>`;
}

let world: WorldView;
try { world = new WorldView($("game") as HTMLCanvasElement); }
catch {
  fatal("Grafis 3D (WebGL) tidak dapat dijalankan di perangkat ini. Coba perbarui peramban atau aktifkan akselerasi perangkat keras.");
  throw new Error("WebGL tidak tersedia");
}
$("game").addEventListener("webglcontextlost", (e) => {
  e.preventDefault(); store.save(); fatal("Tampilan 3D terhenti. Progresmu sudah tersimpan.");
});

type Screen = "menu" | "levels" | "play" | "pause" | "win" | "lose" | "books" | "book" | "settings";
let screen: Screen = "menu";
let sim: Sim | null = null;
let levelId = 1;
let stageIx = 0;
let tool: ToolId = "bom";
let runId = "";
let stageToolsStart = 0;
let toolsSpent = 0;
let acc = 0;
let last = performance.now();
let paused = false;
let hint = "";
let reward: BookReward | null = null;
let drag: { id: number; x: number; y: number; moved: boolean; sx: number; sy: number } | null = null;
let strikeFrom: { x: number; y: number; z: number } | null = null;

const toast = (t: string) => {
  const e = $("toast"); e.textContent = t; e.hidden = false;
  window.setTimeout(() => { e.hidden = true; }, 2200);
};
const bookOf = (id: string) => BOOKS.find((b) => b.id === id)!;
const cover = (b: Book) => `<img class="cover" src="./${b.cover}" alt="Sampul ${b.title}">`;

function applySettings() {
  const st = S().settings;
  sound.musicOn = st.music; sound.sfxOn = st.sfx; sound.apply();
  world.setQuality(st.quality);
  document.body.classList.toggle("lefty", st.leftHanded);
}

async function goFullscreen() {
  const el = document.documentElement;
  try {
    if (!document.fullscreenElement && el.requestFullscreen) await el.requestFullscreen();
  } catch { /* beberapa peramban menolak */ }
}

function show(s: Screen, html: string) {
  screen = s;
  screenEl.innerHTML = html;
  screenEl.style.pointerEvents = s === "play" ? "none" : "auto";
  hudEl.innerHTML = s === "play" || s === "pause" ? hudHtml() : "";
  hudEl.style.pointerEvents = "none";
}

function hudHtml() {
  if (!sim) return "";
  const lv = LEVELS[levelId - 1];
  const st = lv.stages[stageIx];
  const left = 3 - stageIx;
  return `<div class="hud ${S().settings.leftHanded ? "lefty" : ""}">
    <div class="top">
      <div class="pill">Level ${levelId}</div>
      <div class="hud-actions">
        <button class="icon-btn" data-h="pause" aria-label="Jeda">❚❚</button>
        <div class="pill goal"><i></i>${stageIx + 1}/${LEVELS[levelId - 1].stages.length}</div>
      </div>
    </div>
    <div class="hint">${hint || st.hint}</div>
    <div class="dock">
      ${toolBtn("bom", "Bom", sim.tools.bom, bombIcon())}
      ${toolBtn("hantam", "Hantam", sim.tools.hantam, hammerIcon())}
      ${toolBtn("tarik", "Tarik", sim.tools.tarik, magnetIcon())}
    </div>
  </div>`;
  void left;
}

function toolBtn(id: ToolId, name: string, n: number, icon: string) {
  return `<button class="tool ${tool === id ? "on" : ""}" data-h="${id}"><div class="orb">${icon}<small>${n}</small></div><span>${name}</span></button>`;
}
function bombIcon() {
  return `<svg width="34" height="34" viewBox="0 0 34 34"><circle cx="15" cy="20" r="9" fill="#2a2f36"/><rect x="20" y="8" width="3" height="7" rx="1" fill="#c9a36a" transform="rotate(25 21 11)"/><circle cx="25" cy="8" r="3" fill="#ffb03a"/></svg>`;
}
function hammerIcon() {
  return `<svg width="34" height="34" viewBox="0 0 34 34"><rect x="15" y="14" width="4" height="14" rx="1" fill="#c9843a" transform="rotate(-35 17 21)"/><rect x="8" y="8" width="16" height="8" rx="2" fill="#d9dee6" transform="rotate(-35 16 12)"/></svg>`;
}
function magnetIcon() {
  return `<svg width="34" height="34" viewBox="0 0 34 34"><path d="M10 8h5v10a2 2 0 0 0 4 0V8h5v10a7 7 0 0 1-14 0z" fill="#e24b4b"/><rect x="10" y="8" width="5" height="5" fill="#d9dee6"/><rect x="19" y="8" width="5" height="5" fill="#4b78e2"/></svg>`;
}

function menuScene() {
  const stage = LEVELS[0].stages[2];
  // pose statis untuk menu: muat ulang sim ringan
  if (sim) { sim.dispose(); sim = null; }
  sim = new Sim(stage);
  world.setLook(LEVELS[0].theme);
  world.loadStage(stage, sim.poses(), false);
  world.frameStage(sim.poses(), stage.house, stage);
  sound.intense = false;
}

function showMenu() {
  menuScene();
  show("menu", `<div class="panel">
    <div class="row"><div class="pill">★ ${totalStars(S())}/15</div><div class="pill">${fmt(S().currency.coins)} koin</div></div>
    <h1>Robohkan<br>Benteng</h1>
    <div class="tag">Robohkan inti kristal. Jaga rumah warga.</div>
    <div class="spacer"></div>
    <button class="btn go" data-a="play">Main</button>
    <a class="btn portal" href="https://semuaide.github.io/">Kembali ke Portal</a>
    <div class="grid2">
      <button class="btn" data-a="levels">Pilih Level</button>
      <button class="btn" data-a="books">Koleksi Buku</button>
      <button class="btn" data-a="settings">Pengaturan</button>
    </div>
  </div>`);
}

function showLevels() {
  show("levels", `<div class="panel solid"><div class="row"><button class="btn" data-a="menu">Kembali</button><b>Lima Pulau</b></div>
    <div class="levels">${LEVELS.map((lv) => {
      const open = S().unlockedLevels.includes(lv.id) && lv.stages.length > 0;
      const rec = S().levels[String(lv.id)];
      return `<button class="lv" data-a="go" data-v="${lv.id}" ${open ? "" : "disabled"}><span>${lv.id}. ${lv.name}</span><span>${open ? "★".repeat(rec?.stars ?? 0) || "Main" : "Terkunci"}</span></button>`;
    }).join("")}</div>
    <p class="muted">Setiap pulau punya benteng dan mekanik sendiri. Pulau berikutnya terbuka setelah pulau ini selesai.</p>
  </div>`);
}

function startLevel(id: number) {
  levelId = id;
  stageIx = 0;
  toolsSpent = 0;
  runId = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  reward = null;
  void goFullscreen();
  startStage();
}

function startStage() {
  const lv = LEVELS[levelId - 1];
  const stage = lv.stages[stageIx];
  if (sim) sim.dispose();
  const help = helpActive(S().adaptive);
  sim = new Sim(stage, help);
  stageToolsStart = sim.toolsLeft();
  world.setLook(lv.theme);
  world.loadStage(stage, sim.poses(), help);
  world.frameStage(sim.poses(), stage.house, stage);
  hint = S().seenHints.includes(`l${levelId}s${stage.id}`) ? "" : stage.hint;
  if (!S().seenHints.includes(`l${levelId}s${stage.id}`)) S().seenHints.push(`l${levelId}s${stage.id}`);
  tool = "bom";
  paused = false;
  sound.intense = true;
  show("play", "");
  store.save();
}

function finishStageWin() {
  if (!sim) return;
  toolsSpent += Math.max(0, stageToolsStart - sim.toolsLeft());
  sound.crystal();
  const lv = LEVELS[levelId - 1];
  if (stageIx < lv.stages.length - 1) {
    stageIx += 1;
    toast("Tahap selesai");
    startStage();
    return;
  }
  finishLevel(true);
}

function finishLevel(won: boolean) {
  if (!sim) return;
  const lv = LEVELS[levelId - 1];
  const left = Math.max(0, 12 - toolsSpent);
  const stars = won ? starsFor(left, lv.stars) : 0;
  if (!claimRun(S(), runId)) {
    // hadiah sudah diberikan untuk percobaan ini
  } else if (won) {
    const rec = levelRec(S(), levelId);
    rec.wins += 1; rec.lossStreak = 0;
    rec.stars = Math.max(rec.stars, stars);
    rec.bestScore = Math.max(rec.bestScore, left * 100 + stars * 50);
    S().currency.coins += lv.rewards.coins;
    reward = grantFullBook(S(), lv.rewards.bookId);
    noteWin(S().adaptive, stars);
    if (levelId < 5 && !S().unlockedLevels.includes(levelId + 1)) S().unlockedLevels.push(levelId + 1);
    sound.win();
  } else {
    const rec = levelRec(S(), levelId);
    rec.lossStreak += 1;
    reward = grantCard(S(), pickCardBook(S(), BOOKS));
    noteLoss(S().adaptive);
    sound.lose();
  }
  store.save();
  if (won && levelId === 5) showFinale(stars, left);
  else if (won) showWin(stars, left);
  else showLose();
}

function showFinale(stars: number, left: number) {
  const b = reward ? bookOf(reward.bookId) : null;
  show("win", `<div class="panel solid"><div class="card">
    <h2>Semua benteng runtuh</h2>
    <div class="stars">${"★".repeat(stars)}${"☆".repeat(3 - stars)}</div>
    <p>Pulau terakhir aman. Rumah warga tetap berdiri.</p>
    <p class="muted">Sisa alat dinilai ${fmt(left)}. ${adaptMessage(S().adaptive, true)}</p>
    ${b ? `<div class="bookrow">${cover(b)}<div><b>${b.title}</b><div class="muted">${b.author}</div><p>${b.synopsis}</p></div></div>` : ""}
    <button class="btn go" data-a="levels">Pilih Level</button>
    <button class="btn" data-a="menu">Menu</button>
  </div></div>`);
}

function showWin(stars: number, left: number) {
  const b = reward ? bookOf(reward.bookId) : null;
  show("win", `<div class="panel solid"><div class="card">
    <h2>Benteng runtuh!</h2>
    <div class="stars">${"★".repeat(stars)}${"☆".repeat(3 - stars)}</div>
    <p class="muted">Sisa alat dinilai ${fmt(left)}. ${adaptMessage(S().adaptive, true)}</p>
    ${b ? `<div class="bookrow">${cover(b)}<div><b>${b.title}</b><div class="muted">${b.author}</div><p>${b.synopsis}</p></div></div>` : ""}
    <button class="btn go" data-a="retry">Main lagi</button>
    <button class="btn" data-a="menu">Menu</button>
  </div></div>`);
}

function showLose() {
  const b = reward ? bookOf(reward.bookId) : null;
  const why = sim?.loseReason === "rumah" ? "Rumah warga terkena runtuhan." : "Alat habis sebelum kristal hancur.";
  show("lose", `<div class="panel solid"><div class="card">
    <h2>Belum berhasil</h2>
    <p>${why}</p>
    <p class="muted">${adaptMessage(S().adaptive, false)}</p>
    ${b ? `<div class="bookrow">${cover(b)}<div><b>Kartu sinopsis</b><div>${b.title}</div><div class="muted">${b.author}</div><p>${b.synopsis}</p></div></div>
    <button class="btn" data-a="read" data-v="${b.id}">Baca sinopsis</button>` : ""}
    <button class="btn go" data-a="retry">Coba lagi</button>
    <button class="btn" data-a="menu">Menu</button>
  </div></div>`);
}

function showBooks(back: Screen = "menu") {
  show("books", `<div class="panel solid"><div class="row"><button class="btn" data-a="${back === "menu" ? "menu" : "menu"}">Kembali</button><b>Koleksi Buku</b></div>
    <div class="bookgrid">${BOOKS.map((b) => {
      const full = S().unlockedBookIds.includes(b.id);
      const cards = S().synopsisCards[b.id] ?? 0;
      const open = full || cards > 0;
      return `<button class="bookmini ${open ? "" : "locked"}" data-a="read" data-v="${b.id}" ${open ? "" : "disabled"}>
        <img src="./${b.cover}" alt="Sampul ${b.title}"><div>${b.title}</div><small>${full ? "Lengkap" : open ? cards + "/3 kartu" : "Terkunci"}</small>
      </button>`;
    }).join("")}</div></div>`);
}

function showBook(id: string) {
  const b = bookOf(id);
  const full = S().unlockedBookIds.includes(id);
  show("book", `<div class="panel solid"><div class="row"><button class="btn" data-a="books">Kembali</button><b>${full ? "Buku lengkap" : "Kartu sinopsis"}</b></div>
    <div class="card bookrow">${cover(b)}<div><b>${b.title}</b><div class="muted">${b.author}</div><p>${b.synopsis}</p></div></div>
    <div class="card summary">${full ? b.summary.map((p) => p.startsWith("## ") ? `<h3>${p.slice(3)}</h3>` : `<p>${p}</p>`).join("") : `<p>${b.synopsis}</p><p class="muted">Kumpulkan 3 kartu untuk membuka ringkasan lengkap.</p>`}</div>
  </div>`);
}

function showSettings() {
  const st = S().settings;
  const row = (k: string, label: string, on: boolean) => `<div class="row"><span>${label}</span><button class="btn toggle" data-a="tog" data-v="${k}">${on ? "Nyala" : "Mati"}</button></div>`;
  show("settings", `<div class="panel solid"><div class="row"><button class="btn" data-a="menu">Kembali</button><b>Pengaturan</b></div>
    <div class="card">
      ${row("music", "Musik", st.music)}
      ${row("sfx", "Suara", st.sfx)}
      ${row("vibration", "Getar", st.vibration)}
      ${row("leftHanded", "Mode kidal", st.leftHanded)}
      ${row("reduceMotion", "Kurangi gerakan", st.reduceMotion)}
      <div class="row"><span>Kualitas</span><button class="btn toggle" data-a="qual">${st.quality}</button></div>
    </div>
  </div>`);
}

function pause() {
  paused = true;
  show("pause", `<div class="panel solid"><div class="card"><h2>Jeda</h2>
    <button class="btn go" data-a="resume">Lanjut</button>
    <button class="btn" data-a="retry">Ulangi tahap</button>
    <button class="btn" data-a="menu">Menu</button>
  </div></div>`);
}

screenEl.addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>("[data-a]");
  if (!b) return;
  sound.unlock(); sound.click();
  const a = b.dataset.a!;
  if (a === "play") startLevel(1);
  else if (a === "levels") showLevels();
  else if (a === "go") startLevel(Number(b.dataset.v));
  else if (a === "menu") showMenu();
  else if (a === "books") showBooks();
  else if (a === "read") showBook(b.dataset.v!);
  else if (a === "settings") showSettings();
  else if (a === "retry") startLevel(levelId);
  else if (a === "resume") { paused = false; show("play", ""); }
  else if (a === "tog") {
    const k = b.dataset.v as keyof typeof S.prototype;
    const st = S().settings as unknown as Record<string, boolean>;
    st[b.dataset.v!] = !st[b.dataset.v!];
    applySettings(); store.save(); showSettings();
    void k;
  } else if (a === "qual") {
    const order = ["auto", "low", "medium", "high"] as const;
    const i = order.indexOf(S().settings.quality);
    S().settings.quality = order[(i + 1) % order.length];
    applySettings(); store.save(); showSettings();
  }
});

hudEl.addEventListener("pointerdown", (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>("[data-h]");
  if (!b || screen !== "play") return;
  e.preventDefault(); e.stopPropagation();
  sound.unlock();
  const h = b.dataset.h!;
  if (h === "pause") { pause(); return; }
  tool = h as ToolId;
  hudEl.innerHTML = hudHtml();
});

const canvas = $("game");
canvas.addEventListener("pointerdown", (e) => {
  if (screen !== "play" || paused) return;
  sound.unlock();
  canvas.setPointerCapture(e.pointerId);
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, sx: e.clientX, sy: e.clientY };
});
canvas.addEventListener("pointermove", (e) => {
  if (!drag || drag.id !== e.pointerId || screen !== "play") return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 8) drag.moved = true;
  if (drag.moved && tool !== "hantam") world.orbit(dx, dy);
  drag.x = e.clientX; drag.y = e.clientY;
});
canvas.addEventListener("pointerup", (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  const wasDrag = drag.moved;
  const sx = drag.sx, sy = drag.sy;
  drag = null;
  if (screen !== "play" || !sim || paused) return;
  const nx = (e.clientX / innerWidth) * 2 - 1;
  const ny = -(e.clientY / innerHeight) * 2 + 1;
  const aim = world.aim(nx, ny);
  if (!aim) return;
  const p = aim.point;
  if (!aim.hitPlay && !(sim && sim.nearTarget(p.x, p.y, p.z))) {
    toast("Ketuk benteng atau robot");
    return;
  }
  if (tool === "hantam") {
    if (!wasDrag) { strikeFrom = { x: p.x, y: p.y, z: p.z }; toast("Seret untuk arah hantaman"); return; }
    const n0 = (sx / innerWidth) * 2 - 1, m0 = -(sy / innerHeight) * 2 + 1;
    const start = world.aim(n0, m0);
    const a = start?.point ?? p;
    if (!start?.hitPlay && !(sim && sim.nearTarget(a.x, a.y, a.z))) {
      toast("Ketuk benteng atau robot");
      return;
    }
    useTool("hantam", a.x, a.y, a.z, p.x - a.x, 0.15, p.z - a.z);
    return;
  }
  if (!wasDrag) useTool(tool, p.x, p.y, p.z);
});

function useTool(id: ToolId, x: number, y: number, z: number, dx = 0, dy = 0, dz = 1) {
  if (!sim || !sim.canUse(id)) { toast("Alat ini sudah habis"); return; }
  sim.apply(id, x, y, z, dx, dy, dz);
  hint = "";
  if (S().settings.vibration) navigator.vibrate?.(id === "bom" ? 30 : 16);
  hudEl.innerHTML = hudHtml();
}

function handleEvents() {
  if (!sim) return;
  for (const ev of sim.events) {
    if (ev.type === "boom") { sound.boom(); world.shake = 0.18; world.fx.sphere(ev.x, ev.y, ev.z, 0xffb24a, 2.2); world.particles.burst(ev.x, ev.y, ev.z, 0xffc46a, 28, 7); }
    if (ev.type === "hit") { sound.hit(); world.particles.burst(ev.x, ev.y, ev.z, 0xffe0a0, 16, 5); }
    if (ev.type === "pull") { sound.pull(); world.fx.ring(ev.x, ev.y, ev.z, 0x6ad8ff, 2.2); }
    if (ev.type === "crystal") { sound.crystal(); world.fx.shatter(ev.x, ev.y, ev.z, 0x7af0ff, 14); world.particles.burst(ev.x, ev.y, ev.z, 0x7af0ff, 24, 6); }
    if (ev.type === "house") { world.fx.sphere(ev.x, ev.y, ev.z, 0xff6a6a, 1.6); world.shake = 0.25; }
    if (ev.type === "power") { sound.power(); toast(ev.tool === "bom" ? "Dapat Bom tambahan" : ev.tool === "hantam" ? "Dapat Hantam tambahan" : "Dapat Tarik tambahan"); }
  }
  sim.events.length = 0;
}

function loop(now: number) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  sound.music(dt);
  if (sim && screen === "play" && !paused) {
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 3) {
      sim.step();
      acc -= STEP;
      steps++;
    }
    handleEvents();
    world.sync(sim.poses(), sim.powerTaken);
    if (sim.status === "won") finishStageWin();
    else if (sim.status === "lost") finishLevel(false);
  } else if (sim && (screen === "menu" || screen === "levels")) {
    world.yaw += dt * 0.08;
    world.sync(sim.poses(), true);
  }
  world.update(dt, S().settings.reduceMotion);
  world.render();
}

addEventListener("keydown", (e) => {
  if (e.code === "Escape" || e.code === "KeyP") { if (screen === "play") pause(); else if (screen === "pause") { paused = false; show("play", ""); } }
  if (screen !== "play") return;
  if (e.code === "Digit1") tool = "bom";
  if (e.code === "Digit2") tool = "hantam";
  if (e.code === "Digit3") tool = "tarik";
  if (e.code === "KeyR") startLevel(levelId);
  hudEl.innerHTML = hudHtml();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { sound.suspend(); store.save(); if (screen === "play") pause(); }
  else sound.resume();
});
addEventListener("pagehide", () => store.save());

applySettings();
if (store.notice) toast(store.notice);

initRapier().then(() => {
  const q = new URLSearchParams(location.search);
  const shot = Number(q.get("tahap") || 0);
  const lvShot = Number(q.get("level") || 1);
  const stageCount = LEVELS[lvShot - 1]?.stages.length ?? 0;
  if (shot >= 1 && shot <= stageCount && lvShot >= 1 && lvShot <= 5) {
    levelId = lvShot;
    stageIx = shot - 1;
    runId = "shot";
    startStage();
    if (q.get("lihat") === "robot" && sim) {
      const bot = sim.poses().find((p) => p.kind === "robot" && p.alive);
      if (bot) world.focusRobot(bot.x, bot.y, bot.z);
      hudEl.innerHTML = "";
    }
  } else showMenu();
  requestAnimationFrame(loop);
}).catch(() => fatal("Mesin fisika gagal dimuat. Muat ulang halaman."));

void strikeFrom;
