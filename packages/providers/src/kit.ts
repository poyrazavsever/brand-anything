/**
 * A kit folder (`kits/<slug>/`) is the shared workspace of the studio, the CLI
 * and agents:
 *
 *   brand.json        the spec, including approvals (canonical copy)
 *   jobs.json         generation state (runner)
 *   logo/ mascot/ app-icon/ mockup/   generated files
 *   logo/approved/    palette-exact logo set built from the approved candidate
 *   mascot/approved/  the same for the approved mascot (PNG results are traced)
 *   app-icon/app-icon-vector.svg   traced copy of a raster app icon
 */
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  BrandSpecSchema,
  pendingApprovals,
  planJobs,
  type ApprovalSlot,
  type BrandSpec,
  type GenerationJob,
} from "@brand-anything/core";
import type { BrandColor } from "@brand-anything/core";
import { decodePng, isPng, logoVariants, traceRaster } from "@brand-anything/vectorize";
import { jobHash, runPlan, type JobRecord, type KitState, type RunOptions, type RunSummary } from "./runner";
import type { Provider } from "./types";

export function kitSlug(name: string): string {
  const map: Record<string, string> = { ı: "i", İ: "i", ş: "s", Ş: "s", ğ: "g", Ğ: "g", ç: "c", Ç: "c", ö: "o", Ö: "o", ü: "u", Ü: "u" };
  return (
    name
      .replace(/[ıİşŞğĞçÇöÖüÜ]/g, (c) => map[c])
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "brand"
  );
}

export async function readSpec(kitDir: string): Promise<BrandSpec | undefined> {
  const file = join(kitDir, "brand.json");
  return existsSync(file) ? BrandSpecSchema.parse(JSON.parse(await readFile(file, "utf8"))) : undefined;
}

export async function writeSpec(kitDir: string, spec: BrandSpec): Promise<void> {
  await mkdir(kitDir, { recursive: true });
  await writeFile(join(kitDir, "brand.json"), JSON.stringify(BrandSpecSchema.parse(spec), null, 2) + "\n");
}

export async function readState(kitDir: string): Promise<KitState | undefined> {
  const file = join(kitDir, "jobs.json");
  return existsSync(file) ? (JSON.parse(await readFile(file, "utf8")) as KitState) : undefined;
}

export interface JobView {
  job: GenerationJob;
  record?: JobRecord;
  /** Finished, and made from the job's current inputs (false → a run would redo it). */
  upToDate: boolean;
}

export interface KitStatus {
  slug: string;
  spec: BrandSpec;
  /** Approvals still missing, in order. Empty → the kit phase is in the plan. */
  pending: ApprovalSlot[];
  /** Every job of the current plan with its stored state. */
  jobs: JobView[];
  /** Files of the approved logo set, relative to the kit folder. */
  logoSet: string[];
  /** Files of the approved mascot set (same variants), relative to the kit folder. */
  mascotSet: string[];
  /** Vector copy of the app icon, when the model returned a raster. */
  iconVector?: string;
}

const VARIANTS = ["", "-transparent", "-mono", "-reverse"];
const markFiles = (slot: ApprovalSlot) => VARIANTS.map((v) => `${slot}/approved/${slot}${v}.svg`);
const ICON_VECTOR = "app-icon/app-icon-vector.svg";

function views(plan: GenerationJob[], state: KitState | undefined): JobView[] {
  return plan.map((job) => {
    const record = state?.jobs[job.id];
    const refs = (job.dependsOn ?? []).map((d) => state?.jobs[d]?.remoteId ?? "");
    return { job, record, upToDate: record?.status === "completed" && record.hash === jobHash(job, refs) };
  });
}

/**
 * Approvals only count while the approved candidate is still the picture the
 * user saw: once its inputs change (new palette, new note…) it will be
 * regenerated, so the approval no longer holds.
 */
function validApprovals(spec: BrandSpec, state: KitState | undefined): BrandSpec["approvals"] {
  const candidates = views(planJobs({ ...spec, approvals: {} }), state);
  const ok = (id?: string) => (id && candidates.find((v) => v.job.id === id)?.upToDate ? id : undefined);
  const a: BrandSpec["approvals"] = {};
  if (ok(spec.approvals.logo)) a.logo = spec.approvals.logo;
  if (ok(spec.approvals.mascot)) a.mascot = spec.approvals.mascot;
  return a;
}

export async function kitStatus(kitDir: string, slug: string): Promise<KitStatus | undefined> {
  const stored = await readSpec(kitDir);
  if (!stored) return undefined;
  const state = await readState(kitDir);
  const spec = { ...stored, approvals: validApprovals(stored, state) };
  const plan = planJobs(spec);
  const present = (f: string) => existsSync(/*turbopackIgnore: true*/ join(/*turbopackIgnore: true*/ kitDir, f));
  const set = (slot: ApprovalSlot) => (spec.approvals[slot] ? markFiles(slot).filter(present) : []);
  const icon = state?.jobs["app-icon"];
  const iconVector = icon?.status === "completed" && !icon.file?.endsWith(".svg") && present(ICON_VECTOR) ? ICON_VECTOR : undefined;
  return { slug, spec, pending: pendingApprovals(spec, plan), jobs: views(plan, state), logoSet: set("logo"), mascotSet: set("mascot"), iconVector };
}

/**
 * Records the user's pick for a slot. The candidate must have finished.
 * Approving a logo also writes the palette-exact logo set.
 */
export async function approve(kitDir: string, slot: ApprovalSlot, jobId: string): Promise<BrandSpec> {
  const spec = await readSpec(kitDir);
  if (!spec) throw new Error(`${kitDir} içinde brand.json yok`);
  const job = planJobs(spec).find((j) => j.id === jobId);
  if (!job || job.stage !== slot || job.phase !== "candidates") throw new Error(`${jobId} bir ${slot} adayı değil`);
  const view = (await kitStatus(kitDir, ""))!.jobs.find((j) => j.job.id === jobId)!;
  if (view.record?.status !== "completed") throw new Error(`${jobId} henüz üretilmedi`);
  if (!view.upToDate) throw new Error(`${jobId} eski girdilerle üretilmiş; önce yeniden üret (run)`);
  const next = { ...spec, approvals: { ...spec.approvals, [slot]: jobId } };
  await writeSpec(kitDir, next);
  await finalizeMark(kitDir, next, slot);
  return next;
}

/**
 * A generated file as SVG: vector results as they are, PNG results traced to
 * the palette. Other formats (JPEG, WebP) can't be vectorized here.
 */
export async function markSvg(file: string, palette: BrandColor[]): Promise<string | undefined> {
  if (!existsSync(file)) return undefined;
  if (file.endsWith(".svg")) return readFile(file, "utf8");
  const buf = await readFile(file);
  return isPng(buf) && palette.length ? traceRaster(decodePng(buf), palette) : undefined;
}

/** (Re)builds <slot>/approved/* (palette-exact, transparent, mono, reverse) from the approved candidate. */
export async function finalizeMark(kitDir: string, spec: BrandSpec, slot: ApprovalSlot): Promise<string[]> {
  const id = spec.approvals[slot];
  const file = id && (await readState(kitDir))?.jobs[id]?.file;
  const svg = file && (await markSvg(join(kitDir, file), spec.palette.colors));
  if (!svg) return [];
  const variants = Object.values(logoVariants(svg, spec.palette.colors));
  await mkdir(join(kitDir, slot, "approved"), { recursive: true });
  const files = markFiles(slot);
  await Promise.all(files.map((f, i) => writeFile(join(kitDir, f), variants[i])));
  return files;
}

/** @deprecated use finalizeMark(kitDir, spec, "logo") */
export const finalizeLogo = (kitDir: string, spec: BrandSpec) => finalizeMark(kitDir, spec, "logo");

/** Writes app-icon/app-icon-vector.svg when the app icon came back as a raster. */
export async function vectorizeIcon(kitDir: string, spec: BrandSpec): Promise<string | undefined> {
  const file = (await readState(kitDir))?.jobs["app-icon"]?.file;
  if (!file || file.endsWith(".svg")) return undefined;
  const svg = await markSvg(join(kitDir, file), spec.palette.colors);
  if (!svg) return undefined;
  await writeFile(join(kitDir, ICON_VECTOR), svg);
  return ICON_VECTOR;
}

export interface KitRunResult extends RunSummary {
  /** Approvals dropped because their candidate was generated again. */
  revoked: ApprovalSlot[];
}

/**
 * Runs the kit's current plan, then keeps approvals honest: if an approved
 * candidate was regenerated, the user approved a picture that no longer
 * exists, so the approval is cleared and must be given again.
 */
export async function runKit(kitDir: string, provider: Provider, opts: Omit<RunOptions, "outDir"> = {}): Promise<KitRunResult> {
  const stored = await readSpec(kitDir);
  if (!stored) throw new Error(`${kitDir} içinde brand.json yok`);
  // Drop approvals whose candidate went stale *before* planning, so no kit
  // job is ever generated from a picture the user hasn't approved.
  const spec = { ...stored, approvals: validApprovals(stored, await readState(kitDir)) };
  const revoked = (["logo", "mascot"] as const).filter((s) => stored.approvals[s] && !spec.approvals[s]);
  if (revoked.length && !opts.dryRun) await writeSpec(kitDir, spec);
  const summary = await runPlan(planJobs(spec), provider, { ...opts, outDir: kitDir });
  if (!opts.dryRun) {
    const approvals = { ...spec.approvals };
    for (const slot of ["logo", "mascot"] as const)
      if (approvals[slot] && summary.done.includes(approvals[slot]!)) {
        delete approvals[slot];
        revoked.push(slot);
      }
    if (revoked.length) await writeSpec(kitDir, { ...spec, approvals });
    const final = { ...spec, approvals };
    await finalizeMark(kitDir, final, "logo");
    await finalizeMark(kitDir, final, "mascot");
    if (summary.done.includes("app-icon")) await vectorizeIcon(kitDir, final);
  }
  return { ...summary, revoked };
}
