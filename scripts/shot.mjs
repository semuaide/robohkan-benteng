import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

const out = process.argv[2] || "/tmp/shots";
const base = process.argv[3] || "http://127.0.0.1:5173/";
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--use-gl=angle", "--ignore-gpu-blocklist", "--enable-webgl"],
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
page.on("pageerror", (e) => console.error("PAGEERROR", e.message));
page.on("console", (m) => { if (m.type() === "error") console.error("CONSOLE", m.text()); });

await page.goto(base, { waitUntil: "networkidle" });
await page.waitForTimeout(1600);
await page.screenshot({ path: `${out}/menu.png` });

for (const n of [1, 2, 3]) {
  await page.goto(`${base}?tahap=${n}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1400);
  await page.screenshot({ path: `${out}/stage${n}.png` });
}
await browser.close();
console.log("saved", out);
