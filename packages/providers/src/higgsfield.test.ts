import assert from "node:assert/strict";
import { test } from "node:test";
import { emptySpec, planJobs, type BrandSpec, type GenerationJob } from "@brand-anything/core";
import { HiggsfieldProvider, parseJob, resolveHiggsfieldCommand, toArgs, type Exec } from "./higgsfield";

function fullSpec(): BrandSpec {
  return {
    ...emptySpec(),
    name: "Pati Kahve",
    idea: "Mahalle kahvecisi",
    productType: "food-beverage",
    styleUniverse: { ids: ["su-playful-mascot"], note: "" },
    palette: { colors: [{ name: "Ink", hex: "#111111", role: "text" }, { name: "Paper", hex: "#F4F1EA", role: "background" }, { name: "Orange", hex: "#FF5B1F", role: "primary" }] },
    logoType: { ids: ["lt-symbol", "lt-wordmark", "lt-mascot", "lt-emblem"], note: "" },
    mascot: { ids: ["ms-animal"], note: "" },
    appIcon: { ids: ["ai-flat"], note: "" },
    applications: ["business-card", "tshirt", "mug", "coffee-cup", "landing-page"],
    approvals: { logo: "logo-2", mascot: "mascot-1" },
  };
}

const noExec: Exec = async () => {
  throw new Error("exec should not run");
};

test("every job planJobs makes passes Higgsfield validation", () => {
  const p = new HiggsfieldProvider({ exec: noExec });
  const jobs = planJobs(fullSpec());
  assert.ok(jobs.some((j) => j.stage === "mockup"));
  for (const job of jobs) p.validate({ job, imageReferences: (job.dependsOn ?? []).map(() => "x") });
});

test("validate rejects an aspect ratio the model lacks", () => {
  const p = new HiggsfieldProvider({ exec: noExec });
  const job: GenerationJob = { id: "m", stage: "mockup", phase: "kit", model: "seedream_v5_pro", prompt: "x", params: { aspect_ratio: "4:5" } };
  assert.throws(() => p.validate({ job, imageReferences: [] }), /4:5/);
});

test("toArgs sends arrays as JSON and drops nulls", () => {
  assert.deepEqual(toArgs({ colors: ["#111111", "#FF5B1F"], resolution: "2k", background_color: null, n: 2 }), [
    "--colors", '["#111111","#FF5B1F"]', "--resolution", "2k", "--n", "2",
  ]);
});

test("create passes prompt verbatim and dependency ids as image references", async () => {
  const calls: string[][] = [];
  const exec: Exec = async (args) => {
    calls.push(args);
    return { code: 0, stderr: "", stdout: JSON.stringify({ id: "11111111-2222-3333-4444-555555555555", status: "queued" }) };
  };
  const p = new HiggsfieldProvider({ exec });
  const prompt = `A "quoted" prompt; with & and $vars`;
  const job: GenerationJob = { id: "app-icon", stage: "app-icon", phase: "kit", model: "gpt_image_2", prompt, params: { quality: "high" } };
  const r = await p.submit({ job, imageReferences: ["aaaaaaaa-0000-0000-0000-000000000000"] });
  assert.equal(r.id, "11111111-2222-3333-4444-555555555555");
  assert.deepEqual(calls[0], [
    "generate", "create", "gpt_image_2", "--prompt", prompt, "--quality", "high",
    "--image-references", "aaaaaaaa-0000-0000-0000-000000000000", "--json",
  ]);
});

test("recraft gets no image references even if the job depends on others", async () => {
  const calls: string[][] = [];
  const p = new HiggsfieldProvider({ exec: async (a) => (calls.push(a), { code: 0, stderr: "", stdout: '{"credits": 10}' }) });
  const job: GenerationJob = { id: "logo-1", stage: "logo", phase: "candidates", model: "recraft_v4_1", prompt: "p", params: {} };
  assert.equal(await p.estimate({ job, imageReferences: ["x"] }), 10);
  assert.ok(!calls[0].includes("--image-references"));
});

test("CLI errors surface with their hint", async () => {
  const p = new HiggsfieldProvider({
    exec: async () => ({ code: 1, stdout: "", stderr: "Error: Invalid values: aspect_ratio=9:9\nHint: Run: hf model get x\n" }),
  });
  const job: GenerationJob = { id: "a", stage: "logo", phase: "candidates", model: "recraft_v4_1", prompt: "p", params: {} };
  await assert.rejects(p.estimate({ job, imageReferences: [] }), /Invalid values.*\n.*Hint/);
});

test("parseJob reads list items, wrapped jobs and results arrays", () => {
  const id = "398d94db-8ecc-42c5-9f63-88942c593bca";
  assert.deepEqual(
    { ...parseJob([{ id, status: "completed", result_url: "https://x/a.png", min_result_url: "https://x/a_min.webp" }]), raw: undefined },
    { id, status: "completed", resultUrl: "https://x/a.png", previewUrl: "https://x/a_min.webp", raw: undefined },
  );
  assert.equal(parseJob({ job: { job_id: id, status: "in_progress" } })?.status, "in_progress");
  assert.equal(parseJob({ id, results: [{ url: "https://x/b.svg" }] })?.resultUrl, "https://x/b.svg");
  assert.equal(parseJob({ id: "not-a-uuid" }), undefined);
  // real `generate create --json` output
  assert.deepEqual({ ...parseJob([id]), raw: undefined }, { id, status: "queued", raw: undefined });
});

test("HIGGSFIELD_BIN overrides discovery", () => {
  assert.deepEqual(resolveHiggsfieldCommand({ HIGGSFIELD_BIN: "/opt/hf" }, "linux"), { cmd: "/opt/hf", pre: [] });
  assert.equal(resolveHiggsfieldCommand({}, "linux").cmd, "higgsfield");
});
