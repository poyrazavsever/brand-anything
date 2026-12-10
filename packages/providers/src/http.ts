/**
 * Shared pieces of the HTTP providers (fal, Replicate): image references as
 * data URIs, sizes from aspect ratios, polling. Keys come from the
 * environment only; nothing here writes them anywhere.
 */
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import type { JobModel } from "@brand-anything/core";
import { markFromSvg, pageToPng, placeMark } from "@brand-anything/renderers";
import { parseColor } from "@brand-anything/vectorize";
import { HIGGSFIELD_MODELS } from "./higgsfield";
import { ProviderError, type ProviderRequest } from "./types";

export type Fetch = typeof fetch;

export interface HttpOptions {
  fetch?: Fetch;
  env?: Record<string, string | undefined>;
  /** Poll interval, ms (tests use 0). */
  pollMs?: number;
  readFile?: (path: string) => Promise<Buffer>;
}

/** Most references each model takes, per provider (from its API docs). */
export function checkRequest({ job, imageReferences }: ProviderRequest, provider: string, maxRefs: Partial<Record<JobModel, number>>): void {
  const caps = HIGGSFIELD_MODELS[job.model];
  if (!caps) throw new ProviderError(`Bilinmeyen model: ${job.model}`, job.id);
  // Plans are written against these params; anything else is a bug, not something to drop quietly.
  const unknown = Object.keys(job.params).filter((k) => !caps.params.includes(k));
  if (unknown.length) throw new ProviderError(`${job.model} şu parametreleri tanımıyor: ${unknown.join(", ")}`, job.id);
  const max = maxRefs[job.model] ?? 0;
  if (max > 0 && imageReferences.length > max) throw new ProviderError(`${provider} · ${job.model} en fazla ${max} referans görsel alır`, job.id);
}

const MIME: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp" };

/**
 * A local image as a data URI. SVGs (approved logos) are rasterized first:
 * image models take bitmaps. URLs pass through.
 */
export async function toDataUri(ref: string, read: (path: string) => Promise<Buffer> = readFile): Promise<string> {
  if (/^(https?|data):/.test(ref)) return ref;
  const ext = extname(ref).toLowerCase();
  const bytes = await read(ref);
  if (ext === ".svg") {
    const mark = markFromSvg(bytes.toString("utf8"));
    const side = 100;
    const page = { name: "ref", w: side, h: side, bleed: 0, nodes: [placeMark(mark, { x: 6, y: 6, w: side - 12, h: side - 12 }).node] };
    return `data:image/png;base64,${pageToPng(page, 1024).toString("base64")}`;
  }
  const mime = MIME[ext];
  if (!mime) throw new ProviderError(`Referans görsel türü desteklenmiyor: ${ext || ref}`);
  return `data:${mime};base64,${bytes.toString("base64")}`;
}

/** "#FF5B1F" → { r, g, b } */
export function rgb(hex: string): { r: number; g: number; b: number } {
  const c = parseColor(hex);
  if (!c) throw new ProviderError(`Geçersiz renk: ${hex}`);
  return { r: c[0], g: c[1], b: c[2] };
}

/** Width × height for an aspect ratio, longest side `long`, both multiples of 16. */
export function sizeFor(aspect: string, long = 1536): { width: number; height: number } {
  const [w, h] = aspect.split(":").map(Number);
  if (!w || !h) throw new ProviderError(`Geçersiz en-boy oranı: ${aspect}`);
  const r16 = (n: number) => Math.max(16, Math.round(n / 16) * 16);
  return w >= h ? { width: r16(long), height: r16((long * h) / w) } : { width: r16((long * w) / h), height: r16(long) };
}

export function key(env: Record<string, string | undefined>, name: string, provider: string): string {
  const v = env[name]?.trim();
  if (!v) throw new ProviderError(`${provider} için ${name} ortam değişkeni gerekli (anahtar yalnızca ortamdan okunur, hiçbir yere yazılmaz).`);
  return v;
}

export async function json<T>(res: Response, what: string): Promise<T> {
  const text = await res.text();
  if (!res.ok) {
    let detail = text.slice(0, 300);
    try {
      const o = JSON.parse(text) as { detail?: unknown; error?: unknown; title?: unknown };
      detail = String(o.detail ?? o.error ?? o.title ?? detail);
    } catch {
      /* not JSON */
    }
    throw new ProviderError(`${what}: HTTP ${res.status} ${detail}`.trim());
  }
  return JSON.parse(text) as T;
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
