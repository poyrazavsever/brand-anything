import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { GenerationJob } from "@brand-anything/core";
import { FalProvider, falInput } from "./fal";
import { sizeFor, toDataUri } from "./http";
import { ReplicateProvider, replicateInput, type InputSchema } from "./replicate";
import { runPlan } from "./runner";
import { createProvider, providerName } from "./select";
import type { Provider, ProviderRequest } from "./types";

/** A fetch that answers from a script of routes and records every call. Nothing leaves the process. */
function fakeFetch(routes: [RegExp, (url: string, init?: RequestInit) => unknown][]) {
  const calls: { url: string; init?: RequestInit; body?: unknown }[] = [];
  const f = (async (input: string | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    const route = routes.find(([re]) => re.test(url));
    if (!route) return new Response("not found", { status: 404 });
    const out = route[1](url, init);
    return out instanceof Response ? out : Response.json(out);
  }) as typeof fetch;
  return { f, calls };
}

const job = (model: GenerationJob["model"], params: Record<string, unknown> = {}, id = "logo-1"): GenerationJob => ({
  id, stage: "logo", phase: "candidates", model, prompt: "a fox mark", params,
});
const png = Buffer.from("89504e470d0a1a0a", "hex");
const read = async () => png;

test("keys come from the environment only, with a clear error when missing", () => {
  assert.throws(() => new FalProvider({ env: {} }), /FAL_KEY/);
  assert.throws(() => new ReplicateProvider({ env: {} }), /REPLICATE_API_TOKEN/);
  assert.equal(providerName(undefined, { BRAND_PROVIDER: "fal" }), "fal");
  assert.equal(providerName("Replicate", {}), "replicate");
  assert.equal(providerName(undefined, {}), "higgsfield");
  assert.throws(() => providerName("midjourney", {}), /Bilinmeyen sağlayıcı/);
  assert.equal(createProvider("fal", { FAL_KEY: "k" }).name, "fal");
});

test("sizes and references: multiples of 16, local files as data URIs, SVG rasterized", async () => {
  assert.deepEqual(sizeFor("3:2"), { width: 1536, height: 1024 });
  assert.deepEqual(sizeFor("2:3"), { width: 1024, height: 1536 });
  assert.equal(await toDataUri("https://x/a.png"), "https://x/a.png");
  assert.match(await toDataUri("C:/k/logo.png", read), /^data:image\/png;base64,/);
  const svg = Buffer.from('<svg viewBox="0 0 10 10"><rect x="1" y="1" width="8" height="8" fill="#ff5b1f"/></svg>');
  const uri = await toDataUri("C:/k/logo.svg", async () => svg);
  assert.match(uri, /^data:image\/png;base64,/);
  assert.equal(Buffer.from(uri.split(",")[1], "base64").subarray(1, 4).toString(), "PNG");
});

test("fal input maps our params onto fal's fields", () => {
  const r = falInput(job("recraft_v4_1", { aspect_ratio: "1:1", colors: ["#FF5B1F"], background_color: "#ffffff", model_type: "vector" }), []);
  assert.deepEqual(r, { prompt: "a fox mark", image_size: "square_hd", colors: [{ r: 255, g: 91, b: 31 }], background_color: { r: 255, g: 255, b: 255 } });
  const g = falInput(job("gpt_image_2", { aspect_ratio: "3:2", quality: "high" }), ["data:x"]);
  assert.deepEqual(g.image_size, { width: 1536, height: 1024 });
  assert.equal(g.quality, "high");
  assert.deepEqual(g.image_urls, ["data:x"]);
});

test("fal: submit to the queue, poll status, read the result, download", async () => {
  const { f, calls } = fakeFetch([
    [/queue\.fal\.run\/openai\/gpt-image-2\/requests\/r1\/status$/, () => ({ status: "COMPLETED" })],
    [/queue\.fal\.run\/openai\/gpt-image-2\/requests\/r1$/, () => ({ images: [{ url: "https://v3b.fal.media/files/out.png" }] })],
    [/queue\.fal\.run\/openai\/gpt-image-2\/edit$/, () => ({ request_id: "r1", status: "IN_QUEUE" })],
    [/fal\.media/, () => new Response(png)],
  ]);
  const p = new FalProvider({ fetch: f, env: { FAL_KEY: "test-key" }, pollMs: 0, readFile: read });
  const req: ProviderRequest = { job: job("gpt_image_2", { aspect_ratio: "1:1" }), imageReferences: ["C:/k/ref.png"] };
  assert.equal(await p.estimate(req), 0.22);
  const created = await p.submit(req);
  assert.equal(created.id, "openai/gpt-image-2|r1");
  assert.equal((calls[0].init?.headers as Record<string, string>).Authorization, "Key test-key");
  assert.match((calls[0].body as { image_urls: string[] }).image_urls[0], /^data:image\/png/);
  const done = await p.wait(created.id);
  assert.equal(done.status, "completed");
  assert.equal(done.resultUrl, "https://v3b.fal.media/files/out.png");

  // Text-only model: no references, plain endpoint.
  const { f: f2, calls: c2 } = fakeFetch([[/./, () => ({ request_id: "r2" })]]);
  await new FalProvider({ fetch: f2, env: { FAL_KEY: "k" } }).submit({ job: job("seedream_v5_pro"), imageReferences: [] });
  assert.match(c2[0].url, /bytedance\/seedream\/v5\/pro\/text-to-image$/);
});

test("fal: a COMPLETED request with an error is a failure; too many references are refused", async () => {
  const { f } = fakeFetch([[/status$/, () => ({ status: "COMPLETED", error: "nsfw" })]]);
  const p = new FalProvider({ fetch: f, env: { FAL_KEY: "k" }, pollMs: 0 });
  assert.equal((await p.wait("openai/gpt-image-2|x")).status, "failed");
  const many = Array.from({ length: 11 }, (_, i) => `r${i}.png`);
  assert.throws(() => p.validate({ job: job("seedream_v5_pro"), imageReferences: many }), /en fazla 10/);
  assert.throws(() => p.validate({ job: job("gpt_image_2", { nope: 1 }), imageReferences: [] }), /tanımıyor/);
});

const schema: InputSchema = {
  properties: {
    prompt: { type: "string" },
    aspect_ratio: { allOf: [{ $ref: "#/components/schemas/aspect_ratio" }] },
    quality: { enum: ["low", "medium", "high", "auto"] },
    input_images: { type: "array", items: { type: "string" } },
    output_format: { enum: ["webp", "png", "jpeg"] },
  },
  defs: { aspect_ratio: { enum: ["1:1", "3:2", "2:3"] } },
};

test("Replicate input follows the model's own schema", () => {
  const r = replicateInput(job("gpt_image_2", { aspect_ratio: "3:2", quality: "high", background: "auto" }), ["data:x"], schema);
  assert.deepEqual(r, { prompt: "a fox mark", aspect_ratio: "3:2", quality: "high", output_format: "png", input_images: ["data:x"] });
  assert.throws(() => replicateInput(job("gpt_image_2", { aspect_ratio: "21:9" }), [], schema), /desteklenmiyor/);
});

test("Replicate: reads the schema once, creates a prediction, polls, downloads with the token", async () => {
  let polls = 0;
  const { f, calls } = fakeFetch([
    [/\/v1\/models\/openai\/gpt-image-2$/, () => ({ latest_version: { openapi_schema: { components: { schemas: { Input: { properties: schema.properties }, ...schema.defs } } } } })],
    [/\/predictions$/, () => ({ id: "p1", status: "starting" })],
    [/\/v1\/predictions\/p1$/, () => (++polls < 2 ? { id: "p1", status: "processing" } : { id: "p1", status: "succeeded", output: ["https://replicate.delivery/x/out.png"] })],
    [/replicate\.delivery/, () => new Response(png)],
  ]);
  const p = new ReplicateProvider({ fetch: f, env: { REPLICATE_API_TOKEN: "r8_test" }, pollMs: 0, readFile: read });
  const req: ProviderRequest = { job: job("gpt_image_2", { aspect_ratio: "1:1" }), imageReferences: ["C:/k/a.png"] };
  await p.submit(req);
  await p.submit(req);
  assert.equal(calls.filter((c) => c.url.endsWith("/models/openai/gpt-image-2")).length, 1);
  const create = calls.find((c) => c.url.endsWith("/predictions"))!;
  assert.equal((create.init?.headers as Record<string, string>).Authorization, "Bearer r8_test");
  assert.match((create.body as { input: { input_images: string[] } }).input.input_images[0], /^data:image\/png/);
  const done = await p.wait("p1");
  assert.equal(done.status, "completed");
  assert.equal(done.resultUrl, "https://replicate.delivery/x/out.png");

  const dir = await mkdtemp(join(tmpdir(), "ba-rep-"));
  try {
    await p.download(done.resultUrl!, join(dir, "out.png"));
    assert.deepEqual(await readFile(join(dir, "out.png")), png);
    const dl = calls.at(-1)!;
    assert.equal((dl.init?.headers as Record<string, string>).Authorization, "Bearer r8_test");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("the runner hands file-reference providers the dependency's downloaded file, not its id", async () => {
  const dir = await mkdtemp(join(tmpdir(), "ba-ref-"));
  try {
    const submitted: ProviderRequest[] = [];
    const p: Provider = {
      name: "fake-http",
      references: "file",
      validate() {},
      async estimate() { return 0.1; },
      async submit(r) { submitted.push(r); return { id: `id-${r.job.id}`, status: "queued" }; },
      async wait(id) { return { id, status: "completed", resultUrl: `https://cdn/${id}.png` }; },
      async download(_url, dest) { await writeFile(dest, "img"); },
    };
    const jobs: GenerationJob[] = [job("gpt_image_2", {}, "logo-1"), { ...job("gpt_image_2", {}, "mockup-mug"), stage: "mockup", phase: "kit", dependsOn: ["logo-1"] }];
    const s = await runPlan(jobs, p, { outDir: dir });
    assert.deepEqual(s.done.sort(), ["logo-1", "mockup-mug"]);
    const mug = submitted.find((r) => r.job.id === "mockup-mug")!;
    assert.deepEqual(mug.imageReferences, [join(dir, "logo/logo-1.png")]);
    assert.equal(await readFile(join(dir, "mockup/mockup-mug.png"), "utf8"), "img");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
