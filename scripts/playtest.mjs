import { chromium } from "playwright-core";

const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--use-gl=angle", "--ignore-gpu-blocklist", "--enable-webgl"],
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
await page.goto("http://127.0.0.1:5173/?tahap=1", { waitUntil: "networkidle" });
await page.waitForTimeout(1200);
await page.click("[data-h=bom]");
// ketuk kaki menara, kira-kira tengah layar agak ke bawah
await page.mouse.click(175, 520);
await page.waitForTimeout(3500);
const text = await page.locator("body").innerText();
console.log("BODY", text.slice(0, 400).replace(/\n/g, " | "));
console.log("ERRORS", errors);
await page.screenshot({ path: "/tmp/shots4/after-bomb.png" });
await browser.close();
if (errors.length) process.exit(1);
