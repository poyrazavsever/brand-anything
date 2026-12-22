import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { PLAIN_DESIGN, designIdeas, emptySpec, type BrandSpec } from "@brand-anything/core";
import { decodePng, encodePng, parseShapes } from "@brand-anything/vectorize";
import type { Outliner } from "@brand-anything/renderers";
import { approve, exportKit, kitSlug, kitStatus, previewDesign, readSpec, removeDesign, saveDesigns, renderBrandbookFile, renderPrint, runKit, writeSpec } from "./kit";
import type { Provider, ProviderRequest } from "./types";

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path fill="rgb(255,247,232)" d="M 0 0 L 10 0 L 10 10 L 0 10 L 0 0 z"/><path fill="rgb(20,20,20)" d="M 1 1 z"/></svg>`;

class Fake implements Provider {
  name = "fake";
  n = 0;
  submitted: string[] = [];
  refs: Record<string, string[]> = {};
  validate() {}
  async estimate() {
    return 1;
  }
  async submit(r: ProviderRequest) {
    this.submitted.push(r.job.id);
    this.refs[r.job.id] = r.imageReferences;
    return { id: `r-${r.job.id}-${++this.n}`, status: "queued" as const };
  }
  async wait(id: string) {
    const ext = id.includes("logo") ? "svg" : "png";
    return { id, status: "completed" as const, resultUrl: `https://cdn/${id}.${ext}` };
  }
}
const download = async (url: string, dest: string) => {
  const { writeFile } = await import("node:fs/promises");
  await writeFile(dest, url.endsWith(".svg") ? SVG : "png");
};

const spec = (p: Partial<BrandSpec> = {}): BrandSpec => ({
  ...emptySpec(),
  name: "Pati Kahve",
  palette: { colors: [{ name: "Cream", hex: "#FFF7E8", role: "background" }, { name: "Ink", hex: "#1B1A17", role: "text" }] },
  logoType: { ids: ["lt-symbol"], note: "" },
  mascot: { ids: ["ms-none"], note: "" },
  applications: ["mug"],
  ...p,
});

async function kit(fn: (dir: string) => Promise<void>) {
  const dir = await mkdtemp(join(tmpdir(), "ba-kit-"));
  try {
    await fn(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test("kitSlug handles Turkish letters", () => {
  assert.equal(kitSlug("Pati Kahve"), "pati-kahve");
  assert.equal(kitSlug("Işıl Çiçek Şöleni"), "isil-cicek-soleni");
  assert.equal(kitSlug("!!!"), "brand");
});

test("candidates → approve → kit, with the palette-exact logo set", () =>
  kit(async (dir) => {
    const p = new Fake();
    await writeSpec(dir, spec());
    await runKit(dir, p, { download });
    assert.deepEqual(p.submitted.sort(), ["logo-1", "logo-2", "logo-3"]);
    assert.deepEqual((await kitStatus(dir, "x"))!.pending, ["logo"]);

    await approve(dir, "logo", "logo-2");
    assert.ok(existsSync(join(dir, "logo/approved/logo-mono.svg")));
    const status = (await kitStatus(dir, "x"))!;
    assert.deepEqual(status.pending, []);
    assert.ok(status.jobs.some((j) => j.job.id === "mockup-mug"));

    // A printable item's mockup is made from its print file, so it waits for one.
    p.submitted = [];
    let r = await runKit(dir, p, { download });
    assert.deepEqual(p.submitted, ["app-icon"]);
    assert.deepEqual(r.skipped, ["mockup-mug"]);

    r = await runKit(dir, p, { download, renderPrint: true, outliner: boxes });
    assert.deepEqual(r.done, ["mockup-mug"]);
    const [art, logo] = p.refs["mockup-mug"];
    assert.ok(art.endsWith(join("print", "mug.png")) && existsSync(art), "artwork first, as a local file");
    assert.match(logo, /^r-logo-2-/);
    assert.ok((await kitStatus(dir, "x"))!.jobs.find((j) => j.job.id === "mockup-mug")!.upToDate);

    // Print files re-render after a brief change, but the mockup only reruns when its artwork changed.
    await writeSpec(dir, { ...(await readSpec(dir))!, contact: { ...emptySpec().contact, web: "x.com" } });
    r = await runKit(dir, p, { download, renderPrint: true, outliner: boxes });
    assert.deepEqual(r.cached.includes("mockup-mug"), true, "the mug shows no contact details: same artwork, no new credits");
  }));

test("approve refuses unfinished, stale or wrong-slot candidates", () =>
  kit(async (dir) => {
    await writeSpec(dir, spec());
    await assert.rejects(approve(dir, "logo", "logo-1"), /henüz üretilmedi/);
    await runKit(dir, new Fake(), { download });
    await assert.rejects(approve(dir, "mascot", "logo-1"), /adayı değil/);
    await writeSpec(dir, spec({ idea: "changed idea" })); // prompts change → candidates stale
    await assert.rejects(approve(dir, "logo", "logo-1"), /eski girdilerle/);
  }));

test("regenerating the approved candidate revokes its approval", () =>
  kit(async (dir) => {
    const p = new Fake();
    await writeSpec(dir, spec());
    await runKit(dir, p, { download });
    await approve(dir, "logo", "logo-1");
    const r = await runKit(dir, p, { download, only: ["logo-1"], force: true });
    assert.deepEqual(r.revoked, ["logo"]);
    assert.equal((await readSpec(dir))!.approvals.logo, undefined);
  }));

test("dry run prices only what would run", () =>
  kit(async (dir) => {
    const p = new Fake();
    await writeSpec(dir, spec());
    await runKit(dir, p, { download, only: ["logo-1"] });
    const r = await runKit(dir, p, { dryRun: true });
    assert.deepEqual(Object.keys(r.estimate!.perJob).sort(), ["logo-2", "logo-3"]);
    assert.deepEqual(r.cached, ["logo-1"]);
  }));

test("an approval on a candidate that went stale is dropped before anything runs", () =>
  kit(async (dir) => {
    const p = new Fake();
    await writeSpec(dir, spec());
    await runKit(dir, p, { download });
    await approve(dir, "logo", "logo-1");
    await writeSpec(dir, { ...(await readSpec(dir))!, idea: "new idea" });
    assert.deepEqual((await kitStatus(dir, "x"))!.pending, ["logo"]);
    p.submitted = [];
    const r = await runKit(dir, p, { download });
    assert.deepEqual(r.revoked, ["logo"]);
    assert.ok(!p.submitted.some((id) => id.startsWith("mockup") || id === "app-icon"), "no kit job from an unapproved logo");
  }));

/** A 64×64 raster mark: cream ground, black disc, tomato dot (what gpt_image_2 returns, in small). */
function rasterMark(): Buffer {
  const n = 64;
  const data = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const [x, y] = [i % n, Math.floor(i / n)];
    const r = Math.hypot(x - 32, y - 32);
    data.set(r < 8 ? [250, 76, 60, 255] : r < 24 ? [30, 28, 25, 255] : [255, 247, 232, 255], i * 4);
  }
  return encodePng({ width: n, height: n, data });
}

test("raster mascots and app icons are traced into palette-exact SVG", () =>
  kit(async (dir) => {
    const { writeFile } = await import("node:fs/promises");
    const { readFile } = await import("node:fs/promises");
    const realPng = async (url: string, dest: string) => writeFile(dest, url.endsWith(".svg") ? SVG : rasterMark());
    const p = new Fake();
    await writeSpec(
      dir,
      spec({
        mascot: { ids: ["ms-animal"], note: "" },
        palette: {
          colors: [
            { name: "Cream", hex: "#FFF7E8", role: "background" },
            { name: "Ink", hex: "#1B1A17", role: "text" },
            { name: "Tomato", hex: "#FF4B3E", role: "primary" },
          ],
        },
      }),
    );
    await runKit(dir, p, { download: realPng });
    await approve(dir, "logo", "logo-1");
    await approve(dir, "mascot", "mascot-1");

    let status = (await kitStatus(dir, "x"))!;
    assert.deepEqual(status.mascotSet, ["mascot/approved/mascot.svg", "mascot/approved/mascot-transparent.svg", "mascot/approved/mascot-mono.svg", "mascot/approved/mascot-reverse.svg"]);
    const mascot = await readFile(join(dir, "mascot/approved/mascot-transparent.svg"), "utf8");
    assert.deepEqual([...new Set(parseShapes(mascot).map((s) => s.fill))].sort(), ["#1B1A17", "#FF4B3E"], "disc and dot, no ground");
    const mono = await readFile(join(dir, "mascot/approved/mascot-mono.svg"), "utf8");
    assert.deepEqual(parseShapes(mono).map((s) => s.fill), ["#1B1A17", "#FFF7E8"], "the dot on the disc is knocked out");

    await runKit(dir, p, { download: realPng });
    status = (await kitStatus(dir, "x"))!;
    assert.equal(status.iconVector, "app-icon/app-icon-vector.svg");
    assert.ok(existsSync(join(dir, "app-icon/app-icon-vector.svg")));
  }));

const boxes: Outliner = {
  measure: (t, _f, size) => t.length * 0.6 * size,
  outline: (t, _f, size, x, y) => [...t].map((_, i) => `M${x + i * 0.6 * size} ${y}h${0.5 * size}v${-0.7 * size}h${-0.5 * size}Z`).join(""),
  capHeight: () => 0.7,
};

test("print files follow the approved logo, and the kit exports as one zip", () =>
  kit(async (dir) => {
    const p = new Fake();
    await writeSpec(dir, spec({ applications: ["business-card", "mug", "og-image"] }));
    await runKit(dir, p, { download });
    let status = (await kitStatus(dir, "x"))!;
    assert.deepEqual(status.print.printable, ["business-card", "mug"]);
    assert.equal(status.print.ready, false);
    await assert.rejects(renderPrint(dir, { outliner: boxes }), /önce logoyu onayla/);

    await approve(dir, "logo", "logo-1");
    const files = await renderPrint(dir, { outliner: boxes });
    assert.deepEqual(files.map((f) => f.id), ["business-card", "mug"]);
    assert.deepEqual(files[0].svgs, ["print/business-card-front.svg", "print/business-card-back.svg"]);
    assert.equal(files[0].size, "85 × 55 mm · 3 mm taşma");
    assert.ok(existsSync(join(dir, "print/business-card.pdf")));
    status = (await kitStatus(dir, "x"))!;
    assert.ok(status.print.upToDate);

    // Picking another printable application makes the files stale; the kit run re-renders them.
    await writeSpec(dir, { ...(await readSpec(dir))!, applications: ["business-card", "mug", "letterhead"] });
    assert.equal((await kitStatus(dir, "x"))!.print.upToDate, false);
    await runKit(dir, p, { download, renderPrint: true, outliner: boxes });
    status = (await kitStatus(dir, "x"))!;
    assert.equal(status.print.upToDate, true);
    assert.deepEqual(status.print.files.map((f) => f.id), ["business-card", "mug", "letterhead"]);

    const z = await exportKit(dir, "pati-kahve");
    const names = [...z.toString("latin1").matchAll(/pati-kahve\/[^\x00-\x1f]+?\.(?:svg|pdf|json|css|txt|png)/g)].map((m) => m[0]);
    for (const f of ["pati-kahve/README.txt", "pati-kahve/brand.json", "pati-kahve/palette.css", "pati-kahve/logo/approved/logo-mono.svg", "pati-kahve/print/business-card.pdf"])
      assert.ok(names.includes(f), `${f} in zip`);
    assert.ok(!names.some((n) => n.includes("logo/logo-")), "unpicked candidates stay out");
    assert.ok(!names.includes("pati-kahve/print/manifest.json"));
  }));

test("brand.json is never seen half-written, so concurrent saves keep approvals", async () => {
  const dir = await mkdtemp(join(tmpdir(), "ba-kit-"));
  try {
    const s = { ...spec(), approvals: { logo: "logo-2" } };
    await writeSpec(dir, s);
    // The studio saves twice in a row on load (React dev effects); each save reads approvals first.
    const save = async () => writeSpec(dir, { ...spec(), approvals: (await readSpec(dir))!.approvals });
    await Promise.all(Array.from({ length: 40 }, save));
    assert.deepEqual((await readSpec(dir))!.approvals, { logo: "logo-2" });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("the brand book follows the kit: stale when a mockup lands, re-rendered by the run, zipped", () =>
  kit(async (dir) => {
    const p = new Fake();
    const realPng = async (url: string, dest: string) => {
      const { writeFile } = await import("node:fs/promises");
      await writeFile(dest, url.endsWith(".svg") ? SVG : encodePng({ width: 3, height: 4, data: new Uint8Array(48).fill(200) }));
    };
    await writeSpec(dir, spec({ applications: ["mug", "favicon"] }));
    await runKit(dir, p, { download: realPng });
    assert.equal((await kitStatus(dir, "x"))!.brandbook.ready, false);
    await assert.rejects(renderBrandbookFile(dir, { outliner: boxes }), /önce logoyu onayla/);

    await approve(dir, "logo", "logo-1");
    const first = await renderBrandbookFile(dir, { outliner: boxes });
    assert.equal(first.pdf, "brandbook/brandbook.pdf");
    // cover, brand, logo, colours, type, contents: no picture of the mug exists yet
    assert.equal(first.pages.length, 6);
    assert.ok((await kitStatus(dir, "x"))!.brandbook.upToDate);

    // The kit run brings the icon and the mug mockup: the book is stale, and the run renders it again.
    await runKit(dir, p, { download: realPng, renderPrint: true, outliner: boxes });
    const s = (await kitStatus(dir, "x"))!;
    assert.ok(s.jobs.find((j) => j.job.id === "mockup-mug")!.upToDate);
    assert.ok(s.brandbook.upToDate, "re-rendered after the run");
    assert.equal(s.brandbook.pages.length, 9, "the icon page, the mockup page and the flat artwork page (favicon) joined");

    const names = (await exportKit(dir, "pati-kahve")).toString("latin1");
    assert.ok(names.includes("pati-kahve/brandbook/brandbook.pdf"));
    assert.ok(!names.includes("brandbook/page-01.png"), "previews stay out of the zip");
  }));


test("designs: each has its own print files and mockup; editing one touches only that one, removing one keeps the rest", () =>
  kit(async (dir) => {
    const p = new Fake();
    await writeSpec(dir, spec({ applications: ["hoodie", "mug"] }));
    await runKit(dir, p, { download });
    await approve(dir, "logo", "logo-1");
    const [a, b] = designIdeas((await readSpec(dir))!, "hoodie");
    await assert.rejects(saveDesigns(dir, "hoodie", [{ pattern: "nope" }], { outliner: boxes }), /Geçersiz tasarım/);
    await assert.rejects(saveDesigns(dir, "poster-a3", [a], { outliner: boxes }), /düzenlenebilir bir ürün değil/);
    await saveDesigns(dir, "hoodie", [PLAIN_DESIGN, a, b], { outliner: boxes });
    await runKit(dir, p, { download, renderPrint: true, outliner: boxes });
    let s = (await kitStatus(dir, "x"))!;
    const mockups = () => s.jobs.filter((j) => j.job.stage === "mockup").map((j) => [j.job.id, j.upToDate]);
    assert.deepEqual(mockups(), [["mockup-hoodie", true], ["mockup-hoodie-2", true], ["mockup-hoodie-3", true], ["mockup-mug", true]]);
    assert.ok(p.refs["mockup-hoodie-2"].some((f) => f.endsWith("hoodie-2-fabric.png")));

    // A white mark never reaches the model on nothing: the image carries the product's color, the PDF and SVG only the print.
    await saveDesigns(dir, "mug", [PLAIN_DESIGN], { outliner: boxes });
    const shot = await previewDesign(dir, "hoodie", { ...PLAIN_DESIGN, color: "#1B1A17" }, { outliner: boxes, maxPx: 60 });
    assert.deepEqual([...decodePng(shot[0].png).data.slice(0, 4)], [27, 26, 23, 255]);

    // A preview saves nothing.
    assert.ok((await previewDesign(dir, "mug", { ...PLAIN_DESIGN, pattern: "dots" }, { outliner: boxes, maxPx: 200 }))[0].png.length);
    s = (await kitStatus(dir, "x"))!;
    assert.ok(s.print.upToDate && s.jobs.every((j) => j.job.phase !== "kit" || j.upToDate));

    await saveDesigns(dir, "hoodie", [PLAIN_DESIGN, { ...a, density: 2 }, b], { outliner: boxes });
    s = (await kitStatus(dir, "x"))!;
    assert.deepEqual(mockups(), [["mockup-hoodie", true], ["mockup-hoodie-2", false], ["mockup-hoodie-3", true], ["mockup-mug", true]]);

    // The third design moves up with its paid mockup; the removed one's picture is archived.
    await assert.rejects(saveDesigns(dir, "hoodie", [PLAIN_DESIGN], { outliner: boxes }), /removeDesign/);
    await removeDesign(dir, "hoodie", 1, { outliner: boxes });
    s = (await kitStatus(dir, "x"))!;
    assert.deepEqual(mockups(), [["mockup-hoodie", true], ["mockup-hoodie-2", true], ["mockup-mug", true]]);
    assert.ok(existsSync(join(dir, "mockup/mockup-hoodie-2.png")) && !existsSync(join(dir, "mockup/mockup-hoodie-3.png")));
    assert.ok(!existsSync(join(dir, "print/hoodie-3.pdf")));
    const { readdir } = await import("node:fs/promises");
    assert.equal((await readdir(join(dir, "archive"))).length, 1);
    const before = p.submitted.length;
    await runKit(dir, p, { download, renderPrint: true, outliner: boxes });
    assert.equal(p.submitted.length, before);
  }));
