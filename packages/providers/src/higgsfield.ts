import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { delimiter, join } from "node:path";
import type { JobModel } from "@brand-anything/core";
import { ProviderError, type Provider, type ProviderRequest, type RemoteJob, type RemoteStatus } from "./types";

/**
 * What each model accepts, taken from `higgsfield model get <model>` (CLI 1.1.x).
 * Checked locally so a bad plan fails before it spends credits.
 */
export const HIGGSFIELD_MODELS: Record<JobModel, { aspectRatios: string[]; imageReferences: number; params: string[] }> = {
  recraft_v4_1: {
    aspectRatios: ["1:1", "3:4", "4:3", "4:5", "5:4", "3:2", "2:3", "16:9", "9:16"],
    imageReferences: 0,
    params: ["aspect_ratio", "background_color", "colors", "model_type", "prompt", "resolution"],
  },
  gpt_image_2: {
    aspectRatios: ["auto", "1:1", "4:3", "3:4", "16:9", "21:9", "9:16", "3:2", "2:3", "4:5", "5:4"],
    imageReferences: 16,
    params: ["aspect_ratio", "background", "is_inpaint", "mask", "prompt", "quality", "resolution"],
  },
  gpt_image_2_6: {
    aspectRatios: ["auto", "1:1", "3:2", "2:3", "4:3", "3:4", "16:9", "9:16", "21:9", "27:16", "16:27", "9:8", "8:9", "4:5", "5:4"],
    imageReferences: 16, // the CLI states no limit; same as GPT Image 2
    params: ["aspect_ratio", "background", "batch_size", "output_format", "prompt", "quality", "resolution", "size"],
  },
  seedream_v5_pro: {
    aspectRatios: ["1:1", "4:3", "3:4", "16:9", "9:16", "3:2", "2:3", "21:9"],
    imageReferences: 10,
    params: ["aspect_ratio", "height", "is_inpaint", "prompt", "remove_bg", "resolution", "width"],
  },
};

export interface ExecResult {
  code: number;
  stdout: string;
  stderr: string;
}
export type Exec = (args: string[]) => Promise<ExecResult>;

/**
 * Finds how to start the Higgsfield CLI without a shell, so prompt text is
 * passed verbatim. On Windows the npm install is a `.cmd` shim, which Node
 * refuses to spawn without a shell, so we run its JS entry with Node directly.
 */
export function resolveHiggsfieldCommand(env = process.env, platform = process.platform): { cmd: string; pre: string[] } {
  const override = env.HIGGSFIELD_BIN;
  if (override) return override.endsWith(".js") ? { cmd: process.execPath, pre: [override] } : { cmd: override, pre: [] };
  if (platform !== "win32") return { cmd: "higgsfield", pre: [] };
  for (const dir of (env.PATH ?? env.Path ?? "").split(delimiter)) {
    if (!dir || !existsSync(join(dir, "higgsfield.cmd"))) continue;
    const entry = join(dir, "node_modules", "@higgsfield", "cli", "bin", "higgsfield.js");
    if (existsSync(entry)) return { cmd: process.execPath, pre: [entry] };
  }
  const exe = (env.PATH ?? "").split(delimiter).map((d) => join(d, "higgsfield.exe")).find((p) => existsSync(p));
  if (exe) return { cmd: exe, pre: [] };
  throw new ProviderError("Higgsfield CLI bulunamadı. Kurup `higgsfield auth login` çalıştırın ya da HIGGSFIELD_BIN ayarlayın.");
}

export function defaultExec(): Exec {
  const { cmd, pre } = resolveHiggsfieldCommand();
  return (args) =>
    new Promise((resolve, reject) => {
      const child = spawn(/*turbopackIgnore: true*/ cmd, [...pre, ...args], { shell: false, windowsHide: true });
      let stdout = "";
      let stderr = "";
      child.stdout.on("data", (d) => (stdout += d));
      child.stderr.on("data", (d) => (stderr += d));
      child.on("error", reject);
      child.on("close", (code) => resolve({ code: code ?? 1, stdout, stderr }));
    });
}

/** Turns job params into `--name value` flags. Arrays and objects go as JSON, which the CLI expects. */
export function toArgs(params: Record<string, unknown>): string[] {
  const out: string[] = [];
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null) continue;
    out.push(`--${k}`, typeof v === "object" ? JSON.stringify(v) : String(v));
  }
  return out;
}

const STATUS: Record<string, RemoteStatus> = {
  queued: "queued",
  pending: "queued",
  in_progress: "in_progress",
  processing: "in_progress",
  running: "in_progress",
  completed: "completed",
  succeeded: "completed",
  failed: "failed",
  error: "failed",
  nsfw: "nsfw",
  canceled: "canceled",
  cancelled: "canceled",
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Reads a job out of whatever JSON shape a CLI command printed (object, array, or wrapped). */
export function parseJob(json: unknown): RemoteJob | undefined {
  // `generate create --json` prints just the new ids: ["<uuid>"]
  if (typeof json === "string") return UUID.test(json) ? { id: json, status: "queued", raw: json } : undefined;
  if (Array.isArray(json)) return json.map(parseJob).find(Boolean);
  if (!json || typeof json !== "object") return undefined;
  const o = json as Record<string, unknown>;
  const id = [o.id, o.job_id, o.jobId].find((v): v is string => typeof v === "string" && UUID.test(v));
  if (id) {
    const results = Array.isArray(o.results) ? (o.results as Record<string, unknown>[]) : [];
    const resultUrl = [o.result_url, o.url, results[0]?.url, results[0]?.result_url].find((v): v is string => typeof v === "string");
    return {
      id,
      status: STATUS[String(o.status ?? "").toLowerCase()] ?? (resultUrl ? "completed" : "unknown"),
      resultUrl,
      previewUrl: typeof o.min_result_url === "string" ? o.min_result_url : undefined,
      raw: json,
    };
  }
  for (const key of ["job", "data", "jobs", "result"]) {
    const inner = parseJob(o[key]);
    if (inner) return inner;
  }
  return undefined;
}

function parseJson(text: string): unknown {
  const start = text.search(/[[{]/);
  if (start < 0) return undefined;
  try {
    return JSON.parse(text.slice(start));
  } catch {
    return undefined;
  }
}

function cliError(r: ExecResult): string {
  const text = `${r.stderr}\n${r.stdout}`;
  return text.match(/Error:.*(\n.*Hint:.*)?/)?.[0].trim() ?? (text.trim() || `exit code ${r.code}`);
}

export class HiggsfieldProvider implements Provider {
  readonly name = "higgsfield";
  private exec: Exec;

  constructor(opts: { exec?: Exec } = {}) {
    this.exec = opts.exec ?? defaultExec();
  }

  validate({ job, imageReferences }: ProviderRequest): void {
    const caps = HIGGSFIELD_MODELS[job.model];
    if (!caps) throw new ProviderError(`Bilinmeyen model: ${job.model}`, job.id);
    const ar = job.params.aspect_ratio;
    if (ar !== undefined && !caps.aspectRatios.includes(String(ar)))
      throw new ProviderError(`${job.model} ${ar} en-boy oranını desteklemiyor (izinli: ${caps.aspectRatios.join(", ")})`, job.id);
    const unknown = Object.keys(job.params).filter((k) => !caps.params.includes(k));
    if (unknown.length) throw new ProviderError(`${job.model} şu parametreleri tanımıyor: ${unknown.join(", ")}`, job.id);
    if (imageReferences.length > caps.imageReferences && caps.imageReferences > 0)
      throw new ProviderError(`${job.model} en fazla ${caps.imageReferences} referans görsel alır`, job.id);
  }

  /** Flags shared by `generate cost` and `generate create`. */
  args(req: ProviderRequest): string[] {
    this.validate(req);
    const { job, imageReferences } = req;
    const refs = HIGGSFIELD_MODELS[job.model].imageReferences > 0 ? imageReferences : [];
    return [job.model, "--prompt", job.prompt, ...toArgs(job.params), ...refs.flatMap((r) => ["--image-references", r])];
  }

  async estimate(req: ProviderRequest): Promise<number> {
    const r = await this.exec(["generate", "cost", ...this.args(req), "--json"]);
    const credits = (parseJson(r.stdout) as { credits?: unknown } | undefined)?.credits;
    if (r.code !== 0 || typeof credits !== "number") throw new ProviderError(`Maliyet alınamadı: ${cliError(r)}`, req.job.id);
    return credits;
  }

  async submit(req: ProviderRequest): Promise<RemoteJob> {
    const r = await this.exec(["generate", "create", ...this.args(req), "--json"]);
    const job = parseJob(parseJson(r.stdout));
    if (r.code !== 0 || !job) throw new ProviderError(`İş başlatılamadı: ${cliError(r)}`, req.job.id, r.stdout);
    return job;
  }

  async get(id: string): Promise<RemoteJob> {
    const r = await this.exec(["generate", "get", id, "--json"]);
    const job = parseJob(parseJson(r.stdout));
    if (r.code !== 0 || !job) throw new ProviderError(`İş okunamadı (${id}): ${cliError(r)}`, undefined, r.stdout);
    return job;
  }

  async wait(id: string, opts: { timeoutMs?: number } = {}): Promise<RemoteJob> {
    const timeout = `${Math.ceil((opts.timeoutMs ?? 10 * 60_000) / 1000)}s`;
    // `wait` may exit non-zero for a failed job; `get` then tells us why.
    await this.exec(["generate", "wait", id, "--quiet", "--timeout", timeout, "--json"]);
    return this.get(id);
  }
}
