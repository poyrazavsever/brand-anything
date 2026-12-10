/**
 * Preview images for the reference library (maintainer tool: `pnpm ba refs`).
 * Images land in the studio's public folder; a small manifest tells the
 * studio which cards have one. Runs through the same runner as kits, so
 * finished images are never paid for twice.
 */
import { existsSync } from "node:fs";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { REFERENCES, referenceImageJobs, type ReferenceCategory } from "@brand-anything/core";
import { runPlan, writeFileAtomic, type KitState, type RunOptions, type RunSummary } from "./runner";
import type { Provider } from "./types";

// CLI only: not exported from the package, so the studio never bundles this path or sharp.
const ROOT = fileURLToPath(new URL("../../../", import.meta.url));

export const REFS_PATHS = {
  /** Served by the studio at /refs/…; state in jobs.json next to the images. */
  outDir: join(ROOT, "apps/web/public/refs"),
  manifest: join(ROOT, "apps/web/src/lib/reference-images.json"),
};

/** Card id → URL path of its image (with a version so browsers refetch a new one). */
export type ReferenceImages = Record<string, string>;

export async function referenceManifest(outDir: string, urlBase = "/refs"): Promise<ReferenceImages> {
  const file = join(outDir, "jobs.json");
  if (!existsSync(file)) return {};
  const state = JSON.parse(await readFile(file, "utf8")) as KitState;
  const out: ReferenceImages = {};
  for (const card of REFERENCES) {
    const r = state.jobs[card.id];
    if (r?.status === "completed" && r.file && existsSync(join(outDir, r.file))) out[card.id] = `${urlBase}/${r.file}?v=${encodeURIComponent(r.hash.slice(0, 10))}`;
  }
  return out;
}

/** Card tiles are ~300 px wide; 960 px WebP keeps them sharp on 3× screens at a tenth of the PNG's size. */
export const REFERENCE_IMAGE_WIDTH = 960;

/**
 * Re-encodes finished PNGs as WebP and points their records at the new file:
 * the record's hash is untouched, so the runner still sees them as done and
 * never pays for them again.
 */
export async function compressReferenceImages(outDir: string, encode: (png: Buffer) => Promise<Buffer> = toWebp): Promise<string[]> {
  const file = join(outDir, "jobs.json");
  if (!existsSync(file)) return [];
  const state = JSON.parse(await readFile(file, "utf8")) as KitState;
  const done: string[] = [];
  for (const [id, r] of Object.entries(state.jobs)) {
    if (r.status !== "completed" || !r.file?.endsWith(".png") || !existsSync(join(outDir, r.file))) continue;
    const webp = r.file.replace(/\.png$/, ".webp");
    await writeFile(join(outDir, webp), await encode(await readFile(join(outDir, r.file))));
    await unlink(join(outDir, r.file));
    state.jobs[id] = { ...r, file: webp };
    done.push(id);
  }
  if (done.length) await writeFileAtomic(file, JSON.stringify(state, null, 2));
  return done;
}

async function toWebp(png: Buffer): Promise<Buffer> {
  const { default: sharp } = await import("sharp"); // maintainer-only dependency
  return sharp(png).resize({ width: REFERENCE_IMAGE_WIDTH, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
}

export async function runReferenceImages(
  provider: Provider,
  opts: Omit<RunOptions, "outDir" | "only"> & {
    ids?: string[];
    categories?: ReferenceCategory[];
    /** PNG → WebP encoder (tests pass a stub). */
    encode?: (png: Buffer) => Promise<Buffer>;
    outDir?: string;
    manifest?: string;
  } = {},
): Promise<RunSummary> {
  const outDir = opts.outDir ?? REFS_PATHS.outDir;
  const manifest = opts.manifest ?? REFS_PATHS.manifest;
  const jobs = referenceImageJobs({ ids: opts.ids, categories: opts.categories });
  await mkdir(outDir, { recursive: true });
  const summary = await runPlan(jobs, provider, { ...opts, outDir });
  if (!opts.dryRun) {
    await compressReferenceImages(outDir, opts.encode);
    await mkdir(dirname(manifest), { recursive: true });
    await writeFileAtomic(manifest, JSON.stringify(await referenceManifest(outDir), null, 2) + "\n");
  }
  return summary;
}
