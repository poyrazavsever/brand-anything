/**
 * Preview images for the reference library (maintainer tool: `pnpm ba refs`).
 * Images land in the studio's public folder; a small manifest tells the
 * studio which cards have one. Runs through the same runner as kits, so
 * finished images are never paid for twice.
 */
import { existsSync } from "node:fs";
import { mkdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { REFERENCES, referenceImageJobs, type ReferenceCategory } from "@brand-anything/core";
import { runPlan, writeFileAtomic, type KitState, type RunOptions, type RunSummary } from "./runner";
import type { Provider } from "./types";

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

export async function runReferenceImages(
  provider: Provider,
  opts: Omit<RunOptions, "outDir" | "only"> & {
    ids?: string[];
    categories?: ReferenceCategory[];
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
    await mkdir(dirname(manifest), { recursive: true });
    await writeFileAtomic(manifest, JSON.stringify(await referenceManifest(outDir), null, 2) + "\n");
  }
  return summary;
}
