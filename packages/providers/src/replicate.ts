/**
 * Replicate over its HTTP API (no SDK). Official models run at
 * POST /v1/models/{owner}/{name}/predictions. Replicate's pages don't list
 * every input field, so the adapter reads each model's own input schema
 * (GET /v1/models/{owner}/{name}) and maps our params onto the fields that
 * exist there. Key: REPLICATE_API_TOKEN in the environment.
 */
import { writeFile } from "node:fs/promises";
import type { GenerationJob, JobModel } from "@brand-anything/core";
import { checkRequest, json, key, sleep, toDataUri, type Fetch, type HttpOptions } from "./http";
import { ProviderError, type Provider, type ProviderRequest, type RemoteJob, type RemoteStatus } from "./types";

const API = "https://api.replicate.com/v1";

export const REPLICATE_MODELS: Record<JobModel, { model: string; maxRefs: number; usd: number }> = {
  // No price on the model page; fal's price for the same model, as a guide.
  recraft_v4_1: { model: "recraft-ai/recraft-v4.1-svg", maxRefs: 0, usd: 0.08 },
  // Price not stated on Replicate; about $0.22 for a high-quality square image elsewhere (not a quote).
  gpt_image_2: { model: "openai/gpt-image-2", maxRefs: 10, usd: 0.22 },
  // Only Higgsfield's 2.6 has been checked; here the job still runs on GPT Image 2.
  gpt_image_2_6: { model: "openai/gpt-image-2", maxRefs: 10, usd: 0.22 },
  // $0.09 per image at 2K (model page).
  seedream_v5_pro: { model: "bytedance/seedream-5-pro", maxRefs: 10, usd: 0.09 },
};

interface Prop {
  type?: string;
  enum?: unknown[];
  allOf?: { $ref?: string }[];
  items?: { type?: string };
}
export interface InputSchema {
  properties: Record<string, Prop>;
  /** Named enums the properties point at. */
  defs: Record<string, { enum?: unknown[] }>;
}

const REF_FIELDS = ["input_images", "image_input", "reference_images", "images", "image_urls"];

function enumOf(schema: InputSchema, name: string): unknown[] | undefined {
  const p = schema.properties[name];
  if (!p) return undefined;
  if (p.enum) return p.enum;
  const ref = p.allOf?.[0]?.$ref?.split("/").pop();
  return ref ? schema.defs[ref]?.enum : undefined;
}

/**
 * Our params in the model's own field names. Fields the model lacks are left
 * out (Recraft's palette, for one, is in the prompt too); a value outside a
 * field's allowed list is an error, so nothing is sent in a shape it refuses.
 */
export function replicateInput(job: GenerationJob, images: string[], schema: InputSchema): Record<string, unknown> {
  const has = (f: string) => f in schema.properties;
  const input: Record<string, unknown> = { prompt: job.prompt };
  const set = (field: string, value: unknown) => {
    if (!has(field) || value === undefined) return;
    const allowed = enumOf(schema, field);
    if (allowed && !allowed.includes(value)) throw new ProviderError(`${job.model}: ${field}=${String(value)} desteklenmiyor (izinli: ${allowed.join(", ")})`, job.id);
    input[field] = value;
  };
  const p = job.params;
  set("aspect_ratio", p.aspect_ratio);
  if (job.model === "gpt_image_2" || job.model === "gpt_image_2_6") set("quality", p.quality);
  if (job.model === "recraft_v4_1") {
    if (has("colors") && schema.properties.colors.type === "array") input.colors = p.colors;
    if (typeof p.background_color === "string") set("background_color", p.background_color);
  }
  // Resolution: the highest of 2K that the model offers, by whatever name it uses.
  for (const f of ["size", "resolution"]) {
    const allowed = enumOf(schema, f)?.map(String);
    const pick = allowed?.find((v) => /^2k$/i.test(v));
    if (pick) input[f] = pick;
  }
  const png = enumOf(schema, "output_format");
  if (png?.includes("png")) input.output_format = "png";
  if (images.length) {
    const field = REF_FIELDS.find(has);
    if (!field) throw new ProviderError(`${job.model}: modelin referans görsel alanı bulunamadı`, job.id);
    input[field] = schema.properties[field].type === "array" ? images : images[0];
  }
  return input;
}

const STATUS: Record<string, RemoteStatus> = { starting: "queued", processing: "in_progress", succeeded: "completed", failed: "failed", canceled: "canceled" };

interface Prediction {
  id: string;
  status: string;
  output?: unknown;
  error?: unknown;
}

function asJob(p: Prediction): RemoteJob {
  const out = Array.isArray(p.output) ? p.output[0] : p.output;
  return { id: p.id, status: STATUS[p.status] ?? "unknown", resultUrl: typeof out === "string" ? out : undefined, raw: p };
}

export class ReplicateProvider implements Provider {
  readonly name = "replicate";
  readonly unit = { label: "USD", approximate: true };
  readonly references = "file" as const;
  private fetch: Fetch;
  private token: string;
  private pollMs: number;
  private read?: HttpOptions["readFile"];
  private schemas = new Map<string, Promise<InputSchema>>();

  constructor(opts: HttpOptions = {}) {
    this.fetch = opts.fetch ?? fetch;
    this.token = key(opts.env ?? process.env, "REPLICATE_API_TOKEN", "Replicate");
    this.pollMs = opts.pollMs ?? 2000;
    this.read = opts.readFile;
  }

  private headers(extra: Record<string, string> = {}) {
    return { Authorization: `Bearer ${this.token}`, "Content-Type": "application/json", ...extra };
  }

  /** The model's input schema, once per model and process. */
  schema(model: string): Promise<InputSchema> {
    let s = this.schemas.get(model);
    if (!s) {
      s = (async () => {
        const m = await json<{ latest_version?: { openapi_schema?: { components?: { schemas?: Record<string, { properties?: Record<string, Prop>; enum?: unknown[] }> } } } }>(
          await this.fetch(`${API}/models/${model}`, { headers: this.headers() }),
          `Replicate ${model} okunamadı`,
        );
        const schemas = m.latest_version?.openapi_schema?.components?.schemas ?? {};
        if (!schemas.Input?.properties) throw new ProviderError(`Replicate ${model}: giriş şeması yok`);
        return { properties: schemas.Input.properties, defs: schemas };
      })();
      s.catch(() => this.schemas.delete(model)); // retry next time
      this.schemas.set(model, s);
    }
    return s;
  }

  validate(req: ProviderRequest): void {
    checkRequest(req, "Replicate", Object.fromEntries(Object.entries(REPLICATE_MODELS).map(([m, c]) => [m, c.maxRefs])));
  }

  async estimate(req: ProviderRequest): Promise<number> {
    this.validate(req);
    return REPLICATE_MODELS[req.job.model].usd;
  }

  async submit(req: ProviderRequest): Promise<RemoteJob> {
    this.validate(req);
    const { model, maxRefs } = REPLICATE_MODELS[req.job.model];
    const images = await Promise.all((maxRefs ? req.imageReferences : []).map((r) => toDataUri(r, this.read)));
    const input = replicateInput(req.job, images, await this.schema(model));
    const res = await this.fetch(`${API}/models/${model}/predictions`, { method: "POST", headers: this.headers(), body: JSON.stringify({ input }) });
    const p = await json<Prediction>(res, `Replicate ${model} başlatılamadı`).catch((e: ProviderError) => {
      throw new ProviderError(e.message, req.job.id);
    });
    return asJob(p);
  }

  async wait(id: string, opts: { timeoutMs?: number } = {}): Promise<RemoteJob> {
    const deadline = Date.now() + (opts.timeoutMs ?? 10 * 60_000);
    for (;;) {
      const p = await json<Prediction>(await this.fetch(`${API}/predictions/${id}`, { headers: this.headers() }), "Replicate durum okunamadı");
      const job = asJob(p);
      if (["completed", "failed", "canceled"].includes(job.status) || Date.now() > deadline) return job;
      await sleep(this.pollMs);
    }
  }

  /** Replicate's output files need the token (docs: pass the Authorization header). */
  async download(url: string, dest: string): Promise<void> {
    const res = await this.fetch(url, /(^|\.)replicate\.delivery$/.test(new URL(url).hostname) || url.startsWith(API) ? { headers: { Authorization: `Bearer ${this.token}` } } : undefined);
    if (!res.ok) throw new ProviderError(`İndirilemedi: HTTP ${res.status}`);
    await writeFile(dest, Buffer.from(await res.arrayBuffer()));
  }
}
