/**
 * Renders the stand materials into stand/out: `node stand/build.mjs [afis|rollup|el-ilani|loop]`.
 * The loop video needs ffmpeg too.
 * Needs playwright-core with a Chromium; PLAYWRIGHT may point at the package.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const lib = await import(process.env.PLAYWRIGHT ? pathToFileURL(join(process.env.PLAYWRIGHT, "index.js")).href : "playwright-core");
const { chromium } = lib.default ?? lib;
/** name: page size in mm, bleed included */
const PRINT = { afis: [506, 706], rollup: [860, 2010], "el-ilani": [154, 216] };
/** Signs that replace the kit's own print file go next to the others. */
const PDF = { rollup: "baski/rollup.pdf", "el-ilani": "baski/flyer.pdf" };

mkdirSync(join(here, "out", "baski"), { recursive: true });
const browser = await chromium.launch();
for (const [name, [w, h]] of Object.entries(PRINT).filter(([n]) => !process.argv[2] || n === process.argv[2])) {
  const page = await browser.newPage({ viewport: { width: Math.round((w * 96) / 25.4), height: Math.round((h * 96) / 25.4) } });
  await page.goto(pathToFileURL(join(here, `${name}.html`)).href, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({ path: join(here, "out", PDF[name] ?? `${name}.pdf`), width: `${w}mm`, height: `${h}mm`, printBackground: true, preferCSSPageSize: true });
  await page.screenshot({ path: join(here, "out", `${name}.jpg`), type: "jpeg", quality: 88 });
  console.log(name, "tamam");
}
if (!process.argv[2] || process.argv[2] === "loop") {
  const FPS = 30;
  const dir = mkdtempSync(join(tmpdir(), "ba-loop-"));
  const open = async () => {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    await page.goto(pathToFileURL(join(here, "loop.html")).href + "#still", { waitUntil: "networkidle" });
    await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())]));
    return page;
  };
  const pages = await Promise.all([open(), open(), open(), open()]);
  const total = (await pages[0].evaluate(() => window.DUR)) * FPS;
  await Promise.all(
    pages.map(async (page, n) => {
      for (let i = n; i < total; i += pages.length) {
        await page.evaluate((t) => window.render(t), i / FPS);
        await page.screenshot({ path: join(dir, `${String(i).padStart(4, "0")}.jpg`), type: "jpeg", quality: 96 });
      }
    }),
  );
  execFileSync("ffmpeg", ["-v", "error", "-y", "-framerate", String(FPS), "-i", join(dir, "%04d.jpg"), "-vf", "scale=in_range=pc:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-movflags", "+faststart", join(here, "out", "loop.mp4")]);
  rmSync(dir, { recursive: true });
  console.log("loop tamam", total, "kare");
}
await browser.close();
