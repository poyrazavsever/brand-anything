import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { GenerationJob } from "@brand-anything/core";
import { orderJobs, runPlan } from "./runner";
import type { Provider, ProviderRequest } from "./types";

const job = (id: string, dependsOn?: string[], prompt = id): GenerationJob => ({
  id, stage: id.startsWith("logo") ? "logo" : "mockup", phase: id.startsWith("logo") ? "candidates" : "kit", model: "gpt_image_2", prompt, params: {}, dependsOn,
});

class FakeProvider implements Provider {
  name = "fake";
  submitted: ProviderRequest[] = [];
  failing = new Set<string>();
  validate() {}
  async estimate(r: ProviderRequest) {
    return r.job.id.length;
  }
  async submit(r: ProviderRequest) {
    this.submitted.push(r);
    return { id: `remote-${r.job.id}-${this.submitted.length}`, status: "queued" as const };
  }
  async wait(id: string) {
    const failed = [...this.failing].some((f) => id.startsWith(`remote-${f}-`));
    return failed ? { id, status: "failed" as const } : { id, status: "completed" as const, resultUrl: `https://cdn/${id}.png` };
  }
}

async function withDir(fn: (dir: string) => Promise<void>) {
  const dir = await mkdtemp(join(tmpdir(), "ba-run-"));
  try {
    await fn(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
const download = async (url: string, dest: string) => writeFile(dest, url);

test("orderJobs puts dependencies first and catches cycles", () => {
  assert.deepEqual(orderJobs([job("b", ["a"]), job("a")]).map((j) => j.id), ["a", "b"]);
  assert.throws(() => orderJobs([job("a", ["b"]), job("b", ["a"])]), /döngüsü/);
  assert.throws(() => orderJobs([job("a", ["nope"])]), /bilinmeyen/);
});

test("dependency outputs become image references; outputs and state are saved", () =>
  withDir(async (dir) => {
    const p = new FakeProvider();
    const s = await runPlan([job("logo-1"), job("mockup-mug", ["logo-1"])], p, { outDir: dir, download });
    assert.deepEqual(s.done.sort(), ["logo-1", "mockup-mug"]);
    const mug = p.submitted.find((r) => r.job.id === "mockup-mug")!;
    assert.deepEqual(mug.imageReferences, ["remote-logo-1-1"]);
    const state = JSON.parse(await readFile(join(dir, "jobs.json"), "utf8"));
    assert.equal(state.jobs["mockup-mug"].file, "mockup/mockup-mug.png");
    assert.equal(await readFile(join(dir, "mockup/mockup-mug.png"), "utf8"), "https://cdn/remote-mockup-mug-2.png");
  }));

test("a second run reuses finished jobs; a changed prompt reruns it and its dependents only", () =>
  withDir(async (dir) => {
    const p = new FakeProvider();
    const plan = [job("logo-1"), job("logo-2"), job("mockup-mug", ["logo-1"])];
    await runPlan(plan, p, { outDir: dir, download });
    const again = await runPlan(plan, p, { outDir: dir, download });
    assert.equal(again.done.length, 0);
    assert.equal(again.cached.length, 3);

    const changed = [job("logo-1", undefined, "new prompt"), job("logo-2"), job("mockup-mug", ["logo-1"])];
    const third = await runPlan(changed, p, { outDir: dir, download });
    assert.deepEqual(third.done.sort(), ["logo-1", "mockup-mug"]);
    assert.deepEqual(third.cached, ["logo-2"]);
  }));

test("a failed job skips its dependents but not unrelated jobs", () =>
  withDir(async (dir) => {
    const p = new FakeProvider();
    p.failing.add("logo-1");
    const s = await runPlan([job("logo-1"), job("logo-2"), job("mockup-mug", ["logo-1"])], p, { outDir: dir, download });
    assert.deepEqual(s.failed.map((f) => f.id), ["logo-1"]);
    assert.deepEqual(s.skipped, ["mockup-mug"]);
    assert.deepEqual(s.done, ["logo-2"]);
  }));

test("only + force reruns just the named job, reusing its finished dependency", () =>
  withDir(async (dir) => {
    const p = new FakeProvider();
    const plan = [job("logo-1"), job("mockup-mug", ["logo-1"]), job("mockup-tee", ["logo-1"])];
    await runPlan(plan, p, { outDir: dir, download });
    p.submitted = [];
    const s = await runPlan(plan, p, { outDir: dir, download, only: ["mockup-mug"], force: true });
    assert.deepEqual(p.submitted.map((r) => r.job.id), ["mockup-mug"]);
    assert.deepEqual(s.cached, ["logo-1"]);
  }));

test("dry run estimates without submitting", () =>
  withDir(async (dir) => {
    const p = new FakeProvider();
    const s = await runPlan([job("logo-1"), job("mockup-mug", ["logo-1"])], p, { outDir: dir, dryRun: true });
    assert.equal(p.submitted.length, 0);
    assert.equal(s.estimate?.total, "logo-1".length + "mockup-mug".length);
  }));

test("a job already submitted with the same inputs is picked up, not paid for twice", () =>
  withDir(async (dir) => {
    const p = new FakeProvider();
    const plan = [job("logo-1")];
    const { jobHash } = await import("./runner");
    const state = { version: 1, provider: "fake", jobs: { "logo-1": { hash: jobHash(plan[0], []), remoteId: "remote-logo-1-0", status: "failed", updatedAt: "" } } };
    await writeFile(join(dir, "jobs.json"), JSON.stringify(state));
    const s = await runPlan(plan, p, { outDir: dir, download });
    assert.equal(p.submitted.length, 0);
    assert.deepEqual(s.done, ["logo-1"]);
  }));

test("a run never overwrites another provider's records", () =>
  withDir(async (dir) => {
    await runPlan([job("logo-1")], new FakeProvider(), { outDir: dir, download });
    const other = Object.assign(new FakeProvider(), { name: "other" });
    await assert.rejects(runPlan([job("logo-1")], other, { outDir: dir, download }), /"fake" ile üretilmiş/);
    await assert.rejects(runPlan([job("logo-1")], other, { outDir: dir, dryRun: true }), /"fake" ile üretilmiş/);
  }));

test("images made with a job's earlier model or settings are kept, not paid for again", () =>
  withDir(async (dir) => {
    const old = [job("logo-1"), job("mockup-mug", ["logo-1"])];
    await runPlan(old, new FakeProvider(), { outDir: dir, download });
    const now = old.map((j) => ({ ...j, params: { resolution: "1k" }, was: [{ model: j.model, params: j.params }] }));
    const p = new FakeProvider();
    assert.deepEqual((await runPlan(now, p, { outDir: dir, dryRun: true })).estimate?.perJob, {});
    assert.deepEqual((await runPlan(now, p, { outDir: dir, download })).cached.sort(), ["logo-1", "mockup-mug"]);
    assert.equal(p.submitted.length, 0);
    // A changed prompt is still a change.
    await runPlan([{ ...now[0], prompt: "new" }], p, { outDir: dir, download });
    assert.equal(p.submitted.length, 1);
  }));
