import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { EXISTING_LOGO_PNG, emptySpec, planJobs, pendingApprovals, type BrandSpec } from "@brand-anything/core";
import { colorsIn, encodePng } from "@brand-anything/vectorize";
import { normalizeSvg, type Outliner } from "@brand-anything/renderers";
import { exportKit, inspectLogo, kitStatus, readSpec, renderDigital, renderPrint, runKit, setExistingLogo, writeSpec } from "./kit";
import type { Provider, ProviderRequest } from "./types";

/** What design tools write: a <style> block, classes, nested group transforms, a gradient, a <use>, a rounded rect. */
const ILLUSTRATOR = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Generator: Adobe Illustrator 28.0.0 -->
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" version="1.1" viewBox="10 10 200 100">
  <defs>
    <style>.cls-1{fill:#0b5fff;}.cls-2{fill:url(#grad);}.cls-3{fill:#14213d}</style>
    <linearGradient id="grad"><stop offset="0" stop-color="#ff8800"/><stop offset="1" stop-color="#ffaa00"/></linearGradient>
    <circle id="dot" cx="0" cy="0" r="5"/>
  </defs>
  <g transform="translate(10 10)">
    <g transform="scale(2)">
      <rect class="cls-1" x="5" y="5" width="30" height="30" rx="6"/>
    </g>
    <path class="cls-2" d="m100 10h40v40h-40z"/>
    <use xlink:href="#dot" x="170" y="30" class="cls-3"/>
    <polygon style="fill: rgb(20, 33, 61)" points="100,60 140,60 120,90"/>
  </g>
</svg>`;

test("normalizeSvg flattens what design tools write", () => {
  const n = normalizeSvg(ILLUSTRATOR);
  assert.equal(n.shapes, 4);
  assert.deepEqual(n.lost, { text: 0, strokes: 0, images: 0 });
  assert.match(n.svg, /viewBox="0 0 200 100"/);
  // Group transforms are applied and the viewBox origin moves to 0 0: the rect starts at (10+5*2)-10 = 10.
  assert.match(n.svg, /<path d="M\d+\.?\d* 10/);
  assert.deepEqual(colorsIn(n.svg).sort(), ["#0B5FFF", "#14213D", "#FF9900"].sort());
  assert.ok(!/[a-df-z]/.test(n.svg.match(/d="([^"]*)"/g)!.join("").replace(/d=/g, "")), "absolute commands only");
});

test("normalizeSvg reports what it can't keep", () => {
  const n = normalizeSvg(`<svg viewBox="0 0 10 10"><text x="0" y="5">Acme</text><line x1="0" y1="0" x2="5" y2="5" stroke="#000"/><rect width="4" height="4" fill="none" stroke="red"/></svg>`);
  assert.equal(n.shapes, 0);
  assert.deepEqual(n.lost, { text: 1, strokes: 2, images: 0 });
});

test("inspectLogo keeps the logo's colors and builds a palette from them", () => {
  const r = inspectLogo(Buffer.from(ILLUSTRATOR));
  assert.equal(r.kind, "svg");
  assert.deepEqual(r.warnings, []);
  assert.equal(r.aspect, 2);
  const role = (x: string) => r.palette.find((c) => c.role === x)?.hex;
  assert.equal(role("background"), "#FFFFFF", "no light color in the logo → white ground");
  assert.equal(role("text"), "#14213D", "the darkest logo color is the text color");
  assert.equal(role("primary"), "#0B5FFF", "the most used colorful color leads");
  assert.equal(role("accent"), "#FF9900");
  assert.throws(() => inspectLogo(Buffer.from(`<svg viewBox="0 0 10 10"><text>Acme</text></svg>`)), /dış hatlara/);
  assert.throws(() => inspectLogo(Buffer.from("not an image")), /SVG ya da PNG/);
});

test("a PNG logo is traced with its own colors", () => {
  const [w, h] = [120, 60];
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const inBox = x > 10 && x < 50 && y > 10 && y < 50;
      const inBar = x > 60 && x < 110 && y > 20 && y < 40;
      const c = inBox ? [230, 57, 70, 255] : inBar ? [29, 53, 87, 255] : [0, 0, 0, 0];
      data.set(c, i);
    }
  const r = inspectLogo(encodePng({ width: w, height: h, data }));
  assert.equal(r.kind, "png");
  assert.deepEqual(colorsIn(r.svg).sort(), ["#1D3557", "#E63946"]);
  assert.equal(r.palette.find((c) => c.role === "primary")?.hex, "#E63946");
});

class Fake implements Provider {
  name = "fake";
  refs: Record<string, string[]> = {};
  validate() {}
  async estimate() {
    return 1;
  }
  async submit(r: ProviderRequest) {
    this.refs[r.job.id] = r.imageReferences;
    return { id: `r-${r.job.id}`, status: "queued" as const };
  }
  async wait(id: string) {
    return { id, status: "completed" as const, resultUrl: `https://cdn/${id}.png` };
  }
}
const download = async (_url: string, dest: string) => writeFile(dest, "png");
const boxes: Outliner = {
  measure: (t, _f, size) => t.length * 0.6 * size,
  outline: (t, _f, size, x, y) => [...t].map((_, i) => `M${x + i * 0.6 * size} ${y}h${0.5 * size}v${-0.7 * size}h${-0.5 * size}Z`).join(""),
  capHeight: () => 0.7,
};

test("an existing logo replaces the candidates: the kit builds on it with its colors as drawn", async () => {
  const dir = await mkdtemp(join(tmpdir(), "ba-existing-"));
  try {
    const spec: BrandSpec = { ...emptySpec(), name: "Acme", mascot: { ids: ["ms-none"], note: "" }, applications: ["business-card", "mug", "favicon", "og-image"] };
    await writeSpec(dir, spec);
    const { spec: next, inspection } = await setExistingLogo(dir, Buffer.from(ILLUSTRATOR), { spellsName: true });

    assert.deepEqual(next.existingLogo, { file: "logo/source.svg", hash: inspection.hash, spellsName: true });
    assert.equal(next.palette.pickId, "from-logo", "an empty palette is filled from the logo");
    assert.deepEqual(pendingApprovals(next), [], "nothing to approve");
    const plan = planJobs(next);
    assert.ok(!plan.some((j) => j.stage === "logo"), "no logo candidates");
    const kitJobs = plan.filter((j) => j.phase === "kit");
    assert.deepEqual(kitJobs.map((j) => j.id).sort(), ["app-icon", "mockup-business-card", "mockup-mug"]);
    for (const j of kitJobs) assert.deepEqual(j.inputs, [EXISTING_LOGO_PNG], `${j.id} gets the logo as a file`);

    // The set keeps the logo's own colors (no palette snapping).
    const transparent = await readFile(join(dir, "logo/approved/logo-transparent.svg"), "utf8");
    assert.deepEqual(colorsIn(transparent).sort(), ["#0B5FFF", "#14213D", "#FF9900"].sort());
    assert.ok(existsSync(join(dir, EXISTING_LOGO_PNG)));

    const status = (await kitStatus(dir, "acme"))!;
    assert.deepEqual(status.pending, []);
    assert.equal(status.logoSet.length, 4);
    assert.equal(status.print.ready, true);

    const p = new Fake();
    await runKit(dir, p, { download, renderPrint: true, outliner: boxes });
    assert.ok(p.refs["mockup-mug"].at(-1)!.endsWith(join("logo", "approved", "logo.png")), "the logo PNG follows the print artwork");
    assert.deepEqual(p.refs["app-icon"], [join(dir, EXISTING_LOGO_PNG)]);
    const ran = (await kitStatus(dir, "acme"))!;
    assert.ok(ran.jobs.every((j) => j.upToDate), "the status hashes inputs like the runner");
    assert.ok(ran.digital.upToDate, "digital files are rendered with the print files");
    assert.deepEqual(ran.digital.outputs.map((o) => o.id), ["favicon", "og-image"]);
    assert.ok(existsSync(join(dir, "digital/favicon/favicon.ico")));

    // A new logo makes the kit jobs stale; the old palette stays (the user chose it).
    const red = ILLUSTRATOR.replace("#0b5fff", "#d62828");
    await setExistingLogo(dir, Buffer.from(red));
    const after = (await kitStatus(dir, "acme"))!;
    assert.ok(after.jobs.filter((j) => j.job.phase === "kit").every((j) => !j.upToDate));
    assert.equal(after.spec.palette.colors.find((c) => c.role === "primary")?.hex, "#0B5FFF");
    assert.equal(after.print.upToDate, false);
    assert.equal(after.digital.upToDate, false, "a new logo makes the digital files stale");
    await renderPrint(dir, { outliner: boxes });
    await renderDigital(dir, { outliner: boxes });
    assert.ok((await kitStatus(dir, "acme"))!.digital.upToDate);

    const z = (await exportKit(dir, "acme")).toString("latin1");
    assert.ok(z.includes("acme/logo/source.svg"), "the original is in the zip");
    assert.ok(z.includes("acme/logo/approved/logo.png"));
    assert.ok(z.includes("acme/digital/favicon/favicon.ico") && z.includes("acme/digital/og-image/og-image.png"), "digital files are in the zip");
    assert.ok(!z.includes("digital/manifest.json"));
    assert.equal((await readSpec(dir))!.existingLogo?.spellsName, true, "replacing the file keeps the answer");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
