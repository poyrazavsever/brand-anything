/**
 * fal.ai over its queue REST API (no SDK). Endpoints, fields and prices are
 * from fal's model pages (fal.ai/models/<endpoint>/llms.txt, read 2026-12):
 * re-check them there when a model changes. Key: FAL_KEY in the environment.
 */
import { writeFile } from "node:fs/promises";
import type { GenerationJob, JobModel } from "@brand-anything/core";
import { checkRequest, json, key, rgb, sizeFor, sleep, toDataUri, type Fetch, type HttpOptions } from "./http";
import { ProviderError, type Provider, type ProviderRequest, type RemoteJob, type RemoteStatus } from "./types";

const QUEUE = "https://queue.fal.run";

/** fal's named sizes; other ratios go as an explicit { width, height }. */
const NAMED: Record<string, string> = {
  "1:1": "square_hd",
  "4:3": "landscape_4_3",
  "3:4": "portrait_4_3",
  "16:9": "landscape_16_9",
  "9:16": "portrait_16_9",
};
const imageSize = (aspect: unknown) => (aspect === undefined || aspect === "auto" ? undefined : (NAMED[String(aspect)] ?? sizeFor(String(aspect))));

export const FAL_MODELS: Record<JobModel, { maxRefs: number; endpoint: (refs: number) => string; usd: (refs: number) => number }> = {
  // $0.08 per image (fal-ai/recraft/v4.1/text-to-vector). Text only: it takes no references.
  recraft_v4_1: { maxRefs: 0, endpoint: () => "fal-ai/recraft/v4.1/text-to-vector", usd: () => 0.08 },
  // Token-priced on fal; about $0.22 for a high-quality square image (fal's guide; not a quote).
  gpt_image_2: { maxRefs: 16, endpoint: (n) => (n ? "openai/gpt-image-2/edit" : "openai/gpt-image-2"), usd: () => 0.22 },
  // Only Higgsfield's 2.6 has been checked; here the job still runs on GPT Image 2.
  gpt_image_2_6: { maxRefs: 16, endpoint: (n) => (n ? "openai/gpt-image-2/edit" : "openai/gpt-image-2"), usd: () => 0.22 },
  // $0.0675 per image up to 1536², plus $0.0045 per input image after the first (tentative on fal).
  seedream_v5_pro: {
    maxRefs: 10,
    endpoint: (n) => (n ? "bytedance/seedream/v5/pro/edit" : "bytedance/seedream/v5/pro/text-to-image"),
    usd: (n) => 0.0675 + 0.0045 * Math.max(0, n - 1),
  },
};

/** The request body for a job: our params in fal's field names. */
export function falInput(job: GenerationJob, images: string[]): Record<string, unknown> {
  const p = job.params;
  const input: Record<string, unknown> = { prompt: job.prompt };
  const size = imageSize(p.aspect_ratio);
  if (size) input.image_size = size;
  switch (job.model) {
    case "recraft_v4_1":
      if (Array.isArray(p.colors)) input.colors = (p.colors as string[]).map(rgb);
      if (typeof p.background_color === "string") input.background_color = rgb(p.background_color);
      break; // model_type and resolution: the endpoint is vector and sized by image_size
    case "gpt_image_2":
    case "gpt_image_2_6":
      if (p.quality) input.quality = p.quality;
      if (p.background) input.background = p.background;
      input.output_format = "png";
      break;
    case "seedream_v5_pro":
      input.output_format = "png";
      break;
  }
  if (images.length) input.image_urls = images;
  return input;
}

const STATUS: Record<string, RemoteStatus> = { IN_QUEUE: "queued", IN_PROGRESS: "in_progress", COMPLETED: "completed" };

export class FalProvider implements Provider {
  readonly name = "fal";
  readonly unit = { label: "USD", approximate: true };
  readonly references = "file" as const;
  private fetch: Fetch;
  private key: string;
  private pollMs: number;
  private read?: HttpOptions["readFile"];

  constructor(opts: HttpOptions = {}) {
    this.fetch = opts.fetch ?? fetch;
    this.key = key(opts.env ?? process.env, "FAL_KEY", "fal");
    this.pollMs = opts.pollMs ?? 2000;
    this.read = opts.readFile;
  }

  private headers() {
    return { Authorization: `Key ${this.key}`, "Content-Type": "application/json" };
  }

  validate(req: ProviderRequest): void {
    checkRequest(req, "fal", Object.fromEntries(Object.entries(FAL_MODELS).map(([m, c]) => [m, c.maxRefs])));
  }

  async estimate(req: ProviderRequest): Promise<number> {
    this.validate(req);
    return FAL_MODELS[req.job.model].usd(req.imageReferences.length);
  }

  async submit(req: ProviderRequest): Promise<RemoteJob> {
    this.validate(req);
    const model = FAL_MODELS[req.job.model];
    const refs = model.maxRefs ? req.imageReferences : [];
    const images = await Promise.all(refs.map((r) => toDataUri(r, this.read)));
    const endpoint = model.endpoint(images.length);
    const res = await this.fetch(`${QUEUE}/${endpoint}`, { method: "POST", headers: this.headers(), body: JSON.stringify(falInput(req.job, images)) });
    const o = await json<{ request_id?: string; status?: string }>(res, `fal ${endpoint} başlatılamadı`).catch((e: ProviderError) => {
      throw new ProviderError(e.message, req.job.id);
    });
    if (!o.request_id) throw new ProviderError("fal yanıtında request_id yok", req.job.id);
    // Status and result live under owner/app only (fal's docs: the full path answers 405).
    const [owner, app] = endpoint.split("/");
    return { id: `${owner}/${app}|${o.request_id}`, status: STATUS[o.status ?? ""] ?? "queued", raw: o };
  }

  async wait(id: string, opts: { timeoutMs?: number } = {}): Promise<RemoteJob> {
    const [app, requestId] = id.split("|");
    if (!app || !requestId) throw new ProviderError(`Geçersiz fal iş kimliği: ${id}`);
    const base = `${QUEUE}/${app}/requests/${requestId}`;
    const deadline = Date.now() + (opts.timeoutMs ?? 10 * 60_000);
    for (;;) {
      const s = await json<{ status?: string; error?: unknown }>(await this.fetch(`${base}/status`, { headers: this.headers() }), "fal durum okunamadı");
      if (s.status === "COMPLETED") {
        // A failed request is COMPLETED too, with an error.
        if (s.error) return { id, status: "failed", raw: s };
        const res = await this.fetch(base, { headers: this.headers() });
        if (!res.ok) return { id, status: "failed", raw: await res.text() };
        const out = (await res.json()) as { images?: { url?: string }[] };
        const url = out.images?.[0]?.url;
        return url ? { id, status: "completed", resultUrl: url, raw: out } : { id, status: "failed", raw: out };
      }
      if (Date.now() > deadline) return { id, status: STATUS[s.status ?? ""] ?? "unknown", raw: s };
      await sleep(this.pollMs);
    }
  }

  /** fal results are public CDN URLs; fetched here so tests can stub them. */
  async download(url: string, dest: string): Promise<void> {
    const res = await this.fetch(url);
    if (!res.ok) throw new ProviderError(`İndirilemedi: HTTP ${res.status}`);
    await writeFile(dest, Buffer.from(await res.arrayBuffer()));
  }
}
