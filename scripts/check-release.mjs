import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, extname } from "node:path";

const errors = [], warns = [];
const banned = String.fromCharCode(102, 49, 53, 108, 105, 98, 114, 97, 114, 121);
const walk = (d, out = []) => {
  for (const f of readdirSync(d)) {
    if (["node_modules", ".git", "dist"].includes(f)) continue;
    const p = join(d, f);
    statSync(p).isDirectory() ? walk(p, out) : out.push(p);
  }
  return out;
};

if (!existsSync("dist/index.html")) { console.error("dist belum ada. Jalankan npm run build."); process.exit(1); }
for (const r of ["public/robots.txt", "dist/robots.txt"]) {
  if (!existsSync(r)) { errors.push(r + " tidak ada"); continue; }
  const t = readFileSync(r, "utf8");
  if (!/User-agent:\s*\*/i.test(t) || !/Disallow:\s*\/\s*$/im.test(t)) errors.push(r + " isinya salah");
}
if (!existsSync("dist/404.html")) errors.push("dist/404.html tidak ada");
const files = walk(".");
let html = 0;
for (const f of files) {
  const ext = extname(f).toLowerCase();
  if (f.toLowerCase().includes(banned)) errors.push("Nama file memuat situs terlarang: " + f);
  if ([".jpg", ".jpeg", ".png", ".webp", ".woff", ".woff2", ".glb"].includes(ext)) continue;
  const t = readFileSync(f, "utf8");
  if (ext === ".html" || f.endsWith(".html")) {
    html++;
    if (!/<meta\s+name="robots"\s+content="noindex,\s*nofollow"\s*\/?>/i.test(t)) errors.push(f + " tanpa meta noindex, nofollow");
  }
  if (t.toLowerCase().includes(banned)) errors.push(f + " memuat situs terlarang");
}
for (const f of ["dist/index.html", "dist/404.html"]) {
  if (!existsSync(f)) continue;
  const t = readFileSync(f, "utf8");
  if (!/noindex,\s*nofollow/.test(t)) errors.push(f + " tanpa meta noindex, nofollow");
}

const levels = JSON.parse(readFileSync("src/data/levels.json", "utf8")).levels;
const books = JSON.parse(readFileSync("src/data/books.json", "utf8"));
const bannedTitles = ["Mindset", "Essentialism", "Principles", "Start with Why"];
for (const b of books) {
  if (bannedTitles.includes(b.title)) errors.push("Buku terlarang: " + b.title);
  if (!b.cover || !existsSync(join("public", b.cover))) errors.push("Sampul hilang: " + b.id);
  const words = b.summary.join(" ").split(/\s+/).filter(Boolean).length;
  if (words < 800) warns.push(b.title + " ringkasannya " + words + " kata.");
}
if (levels.length !== 5) errors.push("Harus ada 5 level, ada " + levels.length);
if (!levels[0].stages || levels[0].stages.length !== 3) errors.push("Level 1 harus punya 3 tahap.");
warns.push("Publikasi tetap menunggu persetujuan jelas dari pemilik.");

console.log(`Diperiksa: ${files.length} file, ${html} halaman HTML sumber.`);
warns.forEach((w) => console.log("CATATAN: " + w));
errors.forEach((e) => console.error("GAGAL: " + e));
console.log(errors.length ? "Pemeriksaan gagal." : "Pemeriksaan lolos.");
process.exit(errors.length ? 1 : 0);
