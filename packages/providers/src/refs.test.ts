import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { runReferenceImages } from "./refs";
import type { Provider, ProviderRequest } from "./types";

class Fake implements Provider {
  name = "fake";
  submitted: ProviderRequest[] = [];
  validate() {}
  async estimate() {
    return 1.25;
  }
  async submit(r: ProviderRequest) {
    this.submitted.push(r);
    return { id: `r-${r.job.id}`, status: "queued" as const };
  }
  async wait(id: string) {
    return { id, status: "completed" as const, resultUrl: `https://cdn/${id}.png` };
  }
  async download(_url: string, dest: string) {
    await writeFile(dest, "png");
  }
}

test("reference images: priced first, made once, listed in the manifest", async () => {
  const dir = await mkdtemp(join(tmpdir(), "ba-refs-"));
  try {
    const manifest = join(dir, "manifest.json");
    const p = new Fake();
    const dry = await runReferenceImages(p, { ids: ["su-swiss", "ms-food"], outDir: dir, manifest, dryRun: true });
    assert.equal(dry.estimate?.total, 2.5);
    assert.equal(p.submitted.length, 0);

    const encode = async (png: Buffer) => Buffer.from(`webp:${png}`);
    const run = await runReferenceImages(p, { ids: ["su-swiss", "ms-food"], outDir: dir, manifest, encode });
    assert.deepEqual(run.done.sort(), ["ms-food", "su-swiss"]);
    const m = JSON.parse(await readFile(manifest, "utf8")) as Record<string, string>;
    assert.deepEqual(Object.keys(m).sort(), ["ms-food", "su-swiss"]);
    assert.match(m["su-swiss"], /^\/refs\/reference\/su-swiss\.webp\?v=/);
    assert.equal(await readFile(join(dir, "reference/su-swiss.webp"), "utf8"), "webp:png");
    assert.ok(!existsSync(join(dir, "reference/su-swiss.png")), "PNG is replaced");

    // A later run for another card keeps the earlier ones and pays nothing for them.
    const again = await runReferenceImages(p, { ids: ["su-swiss", "ui-bento"], outDir: dir, manifest, encode });
    assert.deepEqual(again.cached, ["su-swiss"]);
    assert.deepEqual(again.done, ["ui-bento"]);
    assert.equal(Object.keys(JSON.parse(await readFile(manifest, "utf8"))).length, 3);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
