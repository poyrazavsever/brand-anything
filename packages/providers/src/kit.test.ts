import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { emptySpec, type BrandSpec } from "@brand-anything/core";
import { approve, kitSlug, kitStatus, readSpec, runKit, writeSpec } from "./kit";
import type { Provider, ProviderRequest } from "./types";

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path fill="rgb(255,247,232)" d="M 0 0 L 10 0 L 10 10 L 0 10 L 0 0 z"/><path fill="rgb(20,20,20)" d="M 1 1 z"/></svg>`;

class Fake implements Provider {
  name = "fake";
  n = 0;
  submitted: string[] = [];
  validate() {}
  async estimate() {
    return 1;
  }
  async submit(r: ProviderRequest) {
    this.submitted.push(r.job.id);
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

    p.submitted = [];
    await runKit(dir, p, { download });
    assert.deepEqual(p.submitted.sort(), ["app-icon", "mockup-mug"]);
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
