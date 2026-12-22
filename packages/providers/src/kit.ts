/**
 * A kit folder (`kits/<slug>/`) is the shared workspace of the studio, the CLI
 * and agents:
 *
 *   brand.json        the spec, including approvals (canonical copy)
 *   jobs.json         generation state (runner)
 *   logo/ mascot/ app-icon/ mockup/   generated files
 *   logo/approved/    palette-exact logo set built from the approved candidate
 *                     (or from the brand's existing logo, colors kept as drawn)
 *   logo/source.*     an existing logo as uploaded; logo/existing.svg its flat vector
 *   mascot/approved/  the same for the approved mascot (PNG results are traced)
 *   app-icon/app-icon-vector.svg   traced copy of a raster app icon
 *   print/            print-ready PDF + SVG per printable application
 *   digital/          screen files per digital application (favicon, icons, social, deck, UI kit)
 *   fonts/            brand fonts (TTF) used to outline text in print files
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { basename, extname, join, relative, sep } from "node:path";
import {
  BrandSpecSchema,
  APPLICATIONS,
  EXISTING_LOGO_PNG,
  ProductEditSchema,
  MAX_DESIGNS,
  designId,
  designsOf,
  hasExistingLogo,
  logoReady,
  parseDesignId,
  pendingApprovals,
  planJobs,
  type ApprovalSlot,
  type BrandSpec,
  type GenerationJob,
  type ProductEdit,
} from "@brand-anything/core";
import type { BrandColor } from "@brand-anything/core";
import {
  DIGITAL,
  PRINTABLE,
  fontkitOutliner,
  fontsFor,
  loadGoogleFonts,
  makeCtx,
  marksOf,
  onProductColor,
  photoPicture,
  productPages,
  markFromSvg,
  normalizeSvg,
  pageToSvg,
  placeMark,
  pageToPng,
  type Page,
  pagesToPdf,
  pictureFrom,
  renderBrandbook,
  renderDigitalDocs,
  renderPrintDocs,
  zip,
  type Outliner,
} from "@brand-anything/renderers";
import {
  decodePng,
  isPng,
  logoVariants,
  mergeColors,
  paletteFromLogo,
  rasterColors,
  stripBackground,
  svgColors,
  traceRaster,
  type ColorWeight,
  unframeIcon } from "@brand-anything/vectorize";
import { artworkHashes, isCurrent, runPlan, writeFileAtomic, type JobRecord, type KitState, type RunOptions, type RunSummary } from "./runner";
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
  await writeFileAtomic(join(kitDir, "brand.json"), JSON.stringify(BrandSpecSchema.parse(spec), null, 2) + "\n");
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
  print: PrintStatus;
  digital: DigitalStatus;
  brandbook: BrandbookStatus;
}

export interface DigitalOutput {
  /** Application id, e.g. "favicon". */
  id: string;
  name: string;
  size: string;
  /** Every file, relative to the kit folder. */
  files: string[];
  /** PNGs to show, best first. */
  previews: string[];
}

export interface DigitalStatus {
  /** Selected digital applications. */
  selected: string[];
  /** The logo is ready, so they can be rendered. */
  ready: boolean;
  outputs: DigitalOutput[];
  upToDate: boolean;
  /** Changes with every render: a cache key for previews. */
  version?: string;
}

export interface BrandbookStatus {
  /** The logo is approved: the book can be made (it grows as the kit fills up). */
  ready: boolean;
  /** brandbook/brandbook.pdf once rendered. */
  pdf?: string;
  /** One PNG preview per page. */
  pages: string[];
  /** Rendered from the current brief, approvals and generated files. */
  upToDate: boolean;
}

export interface PrintFile {
  /** Design id: the application ("hoodie") or one of its further designs ("hoodie-2"). */
  id: string;
  name: string;
  /** "85 × 55 mm · 3 mm taşma" */
  size: string;
  pdf: string;
  svgs: string[];
  /** One PNG per page (trim area): previews, and the artwork mockups are generated from. */
  pngs: string[];
  /** Hash of the drawing: unchanged documents aren't rendered again. */
  hash?: string;
}

export interface PrintStatus {
  /** Marks the brand can put on a product (logo, symbol, mascot). */
  marks: ReturnType<typeof marksOf>;
  /** Selected applications that have a print template. */
  printable: string[];
  /** The logo is approved, so print files can be rendered. */
  ready: boolean;
  files: PrintFile[];
  /** Files were rendered from the current brief and approvals. */
  upToDate: boolean;
}

const PRINT_MANIFEST = "print/manifest.json";

/** Everything the print files depend on. */
const fileHashes = (kitDir: string, files: string[]) =>
  files.map((f) => {
    const p = join(/*turbopackIgnore: true*/ kitDir, f);
    return existsSync(p) ? createHash("sha1").update(readFileSync(p)).digest("hex") : "";
  });

/** Image models refuse extremely long references: a narrow strip gets white room around it (images only, the PDF stays exact). */
function roomForStrip(page: Page): Page {
  const h = page.w / 8;
  if (page.w / page.h <= 12) return page;
  return { ...page, h, bleed: 0, nodes: [{ kind: "rect", x: 0, y: 0, w: page.w, h, fill: "#FFFFFF" }, { kind: "group", x: 0, y: (h - page.h) / 2, scale: 1, clip: `M0 0L${page.w} 0L${page.w} ${page.h}L0 ${page.h}Z`, children: page.nodes }] };
}

function printHash(kitDir: string, spec: BrandSpec): string {
  const input = {
    v: 8, // 2: page PNGs, 3: one-color logo on brand colors, templates for the whole catalog, 4: the logo files themselves, 5: product designs, 6: one mark on a pattern, 7: socks without lettering, 8: room around strips
    marks: fileHashes(kitDir, ["logo/approved/logo-transparent.svg", "logo/approved/logo-reverse.svg", "logo/approved/logo-mono.svg", "mascot/approved/mascot-transparent.svg"]),
    name: spec.name,
    idea: spec.idea,
    palette: spec.palette.colors,
    typography: spec.typography,
    applications: spec.applications.filter((a) => PRINTABLE.includes(a)).map((a) => [a, designsOf(spec, a)]),
    contact: spec.contact,
    approvals: spec.approvals,
    existingLogo: spec.existingLogo,
  };
  return createHash("sha1").update(JSON.stringify(input)).digest("hex").slice(0, 16);
}

async function printStatus(kitDir: string, spec: BrandSpec): Promise<PrintStatus> {
  const printable = spec.applications.filter((a) => PRINTABLE.includes(a));
  const manifestFile = join(/*turbopackIgnore: true*/ kitDir, PRINT_MANIFEST);
  const manifest = existsSync(manifestFile)
    ? (JSON.parse(await readFile(manifestFile, "utf8")) as { hash: string; files: PrintFile[]; marks?: PrintStatus["marks"] })
    : undefined;
  const ready = logoReady(spec) && existsSync(join(/*turbopackIgnore: true*/ kitDir, "logo/approved/logo-transparent.svg"));
  return { marks: manifest?.marks ?? ["logo"], printable, ready, files: manifest?.files ?? [], upToDate: !!manifest && manifest.hash === printHash(kitDir, spec) };
}

const DIGITAL_MANIFEST = "digital/manifest.json";

/** Everything the digital files depend on: the brief's relevant parts and the logo/mascot set itself. */
function digitalHash(kitDir: string, spec: BrandSpec): string {
  const files = fileHashes(kitDir, ["logo/approved/logo-transparent.svg", "logo/approved/logo-reverse.svg", "mascot/approved/mascot-transparent.svg", ICON_VECTOR]);
  const input = [4, spec.name, spec.idea, spec.palette.colors, spec.typography, spec.applications.filter((a) => DIGITAL.includes(a)), spec.contact, spec.approvals, spec.existingLogo, files];
  return createHash("sha1").update(JSON.stringify(input)).digest("hex").slice(0, 16);
}

async function digitalStatus(kitDir: string, spec: BrandSpec, ready: boolean): Promise<DigitalStatus> {
  const selected = spec.applications.filter((a) => DIGITAL.includes(a));
  const file = join(/*turbopackIgnore: true*/ kitDir, DIGITAL_MANIFEST);
  const manifest = existsSync(file) ? (JSON.parse(await readFile(file, "utf8")) as { hash: string; outputs: DigitalOutput[] }) : undefined;
  return { selected, ready, outputs: manifest?.outputs ?? [], upToDate: !!manifest && manifest.hash === digitalHash(kitDir, spec), version: manifest?.hash };
}

const VARIANTS = ["", "-transparent", "-mono", "-reverse"];
const markFiles = (slot: ApprovalSlot) => VARIANTS.map((v) => `${slot}/approved/${slot}${v}.svg`);
const ICON_VECTOR = "app-icon/app-icon-vector.svg";

/** Absolute paths of the page PNGs a mockup is generated from (empty until print files exist). */
function artworkResolver(kitDir: string, files: PrintFile[]) {
  return (job: GenerationJob) => (files.find((f) => f.id === job.artwork)?.pngs ?? []).map((p) => join(/*turbopackIgnore: true*/ kitDir, p));
}

function views(plan: GenerationJob[], state: KitState | undefined, artwork: (job: GenerationJob) => string[], kitDir = ""): JobView[] {
  return plan.map((job) => {
    const record = state?.jobs[job.id];
    // Same inputs, in the same order, as the runner hashes.
    const files = [...(job.artwork ? artwork(job) : []), ...(job.inputs ?? []).map((f) => join(/*turbopackIgnore: true*/ kitDir, f))];
    const refs = [...(job.dependsOn ?? []).map((d) => state?.jobs[d]?.remoteId ?? ""), ...artworkHashes(files)];
    return { job, record, upToDate: record?.status === "completed" && isCurrent(record.hash, job, refs) };
  });
}

/**
 * Approvals only count while the approved candidate is still the picture the
 * user saw: once its inputs change (new palette, new note…) it will be
 * regenerated, so the approval no longer holds.
 */
function validApprovals(spec: BrandSpec, state: KitState | undefined): BrandSpec["approvals"] {
  const candidates = views(planJobs({ ...spec, approvals: {} }), state, () => []);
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
  const set = (slot: ApprovalSlot) => ((slot === "logo" ? logoReady(spec) : spec.approvals[slot]) ? markFiles(slot).filter(present) : []);
  const icon = state?.jobs["app-icon"];
  const iconVector = icon?.status === "completed" && !icon.file?.endsWith(".svg") && present(ICON_VECTOR) ? ICON_VECTOR : undefined;
  const print = await printStatus(kitDir, spec);
  const digital = await digitalStatus(kitDir, spec, print.ready);
  const brandbook = await brandbookStatus(kitDir, spec, state, print, digital);
  return {
    slug,
    spec,
    pending: pendingApprovals(spec, plan),
    jobs: views(plan, state, artworkResolver(kitDir, print.files), kitDir),
    logoSet: set("logo"),
    mascotSet: set("mascot"),
    iconVector,
    print,
    digital,
    brandbook,
  };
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
  if (slot === "logo" && hasExistingLogo(spec)) return ensureExistingLogo(kitDir, spec);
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
  await writeFile(join(kitDir, ICON_VECTOR), unframeIcon(svg));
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
export async function runKit(kitDir: string, provider: Provider, opts: Omit<RunOptions, "outDir"> & {
    /** Also (re)render print files when they are out of date (fetches fonts once). */
    renderPrint?: boolean;
    outliner?: Outliner;
  } = {}): Promise<KitRunResult> {
  const stored = await readSpec(kitDir);
  if (!stored) throw new Error(`${kitDir} içinde brand.json yok`);
  // Drop approvals whose candidate went stale *before* planning, so no kit
  // job is ever generated from a picture the user hasn't approved.
  const spec = { ...stored, approvals: validApprovals(stored, await readState(kitDir)) };
  const revoked = (["logo", "mascot"] as const).filter((s) => stored.approvals[s] && !spec.approvals[s]);
  if (revoked.length && !opts.dryRun) await writeSpec(kitDir, spec);
  // Kit jobs take the existing logo as a PNG: make sure it matches the current logo and palette.
  if (!opts.dryRun) await ensureExistingLogo(kitDir, spec);
  // Mockups of printable items are made from the print files: render those first.
  const renderIfStale = async (book = false) => {
    if (!opts.renderPrint) return;
    await renderLocal(kitDir, { outliner: opts.outliner, brandbook: book }).catch((e) => opts.log?.(`yerel dosyalar: ${e instanceof Error ? e.message : e}`));
  };
  if (!opts.dryRun) await renderIfStale();
  const files = (await kitStatus(kitDir, ""))!.print.files;
  const summary = await runPlan(planJobs(spec), provider, { ...opts, outDir: kitDir, artwork: artworkResolver(kitDir, files) });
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
    // Print files and the brand book are local and free: keep them in step with the kit.
    await renderIfStale(true);
  }
  return { ...summary, revoked };
}

/**
 * Renders print-ready files (PDF with trim/bleed boxes and crop marks, plus
 * an SVG per page) for every selected application that has a template,
 * from the approved logo set. Local and free; fonts are fetched once from
 * Google Fonts into fonts/. `outliner` replaces the font step (tests).
 */
export async function renderPrint(kitDir: string, opts: { outliner?: Outliner } = {}): Promise<PrintFile[]> {
  const status = await kitStatus(kitDir, "");
  if (!status) throw new Error(`${kitDir} içinde brand.json yok`);
  const { spec } = status;
  if (!status.print.ready) throw new Error("Baskı dosyaları için önce logoyu onayla");
  await ensureExistingLogo(kitDir, spec);
  const assets = await markAssets(kitDir, spec);
  const outliner = opts.outliner ?? fontkitOutliner(await loadGoogleFonts(fontsFor(spec), join(kitDir, "fonts")));
  const docs = renderPrintDocs(assets, outliner);

  const dir = join(kitDir, "print");
  await mkdir(dir, { recursive: true });
  const ctx = makeCtx(assets, outliner);
  const before = new Map(status.print.files.map((f) => [f.id, f]));
  const files: PrintFile[] = [];
  for (const doc of docs) {
    // Only changed documents are drawn again: editing one product stays quick.
    const { app, index } = parseDesignId(doc.id)!;
    const images = (doc.pages.map((p) => onProductColor(ctx, app, designsOf(spec, app)[index], p))).map(roomForStrip);
    const hash = createHash("sha1").update(JSON.stringify([2, spec.name, doc, images])).digest("hex").slice(0, 16);
    const prev = before.get(doc.id);
    if (prev?.hash === hash && [prev.pdf, ...prev.svgs, ...prev.pngs].every((f) => existsSync(join(kitDir, f)))) {
      files.push(prev);
      continue;
    }
    const pdf = `print/${doc.id}.pdf`;
    await writeFile(join(kitDir, pdf), pagesToPdf(doc.pages, `${spec.name} · ${doc.name}`));
    const svgs: string[] = [];
    const pngs: string[] = [];
    for (const [i, page] of doc.pages.entries()) {
      const base = doc.pages.length > 1 ? `print/${doc.id}-${page.name}` : `print/${doc.id}`;
      await writeFile(join(kitDir, `${base}.svg`), pageToSvg(page));
      await writeFile(join(kitDir, `${base}.png`), pageToPng(images[i]));
      svgs.push(`${base}.svg`);
      pngs.push(`${base}.png`);
    }
    const p = doc.pages[0];
    files.push({ id: doc.id, name: doc.name, size: `${p.w} × ${p.h} mm${p.bleed ? ` · ${p.bleed} mm taşma` : ""}`, pdf, svgs, pngs, hash });
  }
  const keep = new Set(files.flatMap((f) => [f.pdf, ...f.svgs, ...f.pngs]));
  for (const f of await readdir(dir)) if (!keep.has(`print/${f}`)) await rm(join(dir, f), { recursive: true, force: true });
  await writeFileAtomic(join(kitDir, PRINT_MANIFEST), JSON.stringify({ hash: printHash(kitDir, spec), marks: marksOf(ctx), files }, null, 2) + "\n");
  return files;
}

/** The approved marks as drawable assets (print and digital templates). */
async function markAssets(kitDir: string, spec: BrandSpec) {
  const read = (f: string) => readFile(join(kitDir, f), "utf8");
  const mascotFile = "mascot/approved/mascot-transparent.svg";
  return {
    spec,
    logo: markFromSvg(await read("logo/approved/logo-transparent.svg")),
    logoOnDark: markFromSvg(stripBackground(await read("logo/approved/logo-reverse.svg"))),
    logoMono: existsSync(join(kitDir, "logo/approved/logo-mono.svg")) ? markFromSvg(stripBackground(await read("logo/approved/logo-mono.svg"))) : undefined,
    mascot: spec.approvals.mascot && existsSync(join(kitDir, mascotFile)) ? markFromSvg(await read(mascotFile)) : undefined,
    appIcon: existsSync(join(kitDir, ICON_VECTOR)) ? markFromSvg(await read(ICON_VECTOR)) : undefined,
  };
}

/**
 * Renders the screen files of every selected digital application into
 * digital/<id>/ (favicon set, app icons, OG image, social templates, the
 * slide deck, the UI kit). Local and free; needs the logo.
 */
export async function renderDigital(kitDir: string, opts: { outliner?: Outliner } = {}): Promise<DigitalOutput[]> {
  const status = await kitStatus(kitDir, "");
  if (!status) throw new Error(`${kitDir} içinde brand.json yok`);
  if (!status.digital.ready) throw new Error("Dijital dosyalar için önce logoyu onayla");
  const { spec } = status;
  await ensureExistingLogo(kitDir, spec);
  const outliner = opts.outliner ?? fontkitOutliner(await loadGoogleFonts(fontsFor(spec), join(kitDir, "fonts")));
  const docs = renderDigitalDocs(await markAssets(kitDir, spec), outliner);
  await rm(join(kitDir, "digital"), { recursive: true, force: true });
  const outputs: DigitalOutput[] = [];
  for (const doc of docs) {
    const files: string[] = [];
    for (const f of doc.files) {
      const rel = `digital/${doc.id}/${f.path}`;
      await mkdir(join(kitDir, rel, ".."), { recursive: true });
      await writeFile(join(kitDir, rel), f.data);
      files.push(rel);
    }
    outputs.push({ id: doc.id, name: doc.name, size: doc.size, files, previews: doc.previews.map((p) => `digital/${doc.id}/${p}`) });
  }
  await mkdir(join(kitDir, "digital"), { recursive: true });
  await writeFileAtomic(join(kitDir, DIGITAL_MANIFEST), JSON.stringify({ hash: digitalHash(kitDir, spec), outputs }, null, 2) + "\n");
  return outputs;
}

// ── Product designs ──────────────────────────────────────────────────────

/** Drawing contexts by kit folder, reused while the brief and the logo stay the same (the editor asks often). */
const contexts = new Map<string, { hash: string; ctx: ReturnType<typeof makeCtx> }>();

/** One design of a product as page PNGs, without saving anything. Local and free. */
export async function previewDesign(kitDir: string, app: string, edit: ProductEdit, opts: { outliner?: Outliner; maxPx?: number } = {}): Promise<{ name: string; png: Buffer }[]> {
  const spec = await readSpec(kitDir);
  if (!spec) throw new Error(`${kitDir} içinde brand.json yok`);
  if (!PRINTABLE.includes(app)) throw new Error(`${app} için baskı şablonu yok`);
  const hash = printHash(kitDir, { ...spec, products: {}, applications: [] });
  let c = contexts.get(kitDir);
  if (c?.hash !== hash || opts.outliner) {
    const outliner = opts.outliner ?? fontkitOutliner(await loadGoogleFonts(fontsFor(spec), join(kitDir, "fonts")));
    contexts.set(kitDir, (c = { hash, ctx: makeCtx(await markAssets(kitDir, spec), outliner) }));
  }
  return productPages(c.ctx, app, edit).filter((p) => p.name !== "dieline").map((p) => ({ name: p.name, png: pageToPng(onProductColor(c.ctx, app, edit, p), opts.maxPx ?? 700) }));
}

/** Replaces a product's designs in brand.json and renders its print files. Mockups of changed designs become stale. */
export async function saveDesigns(kitDir: string, app: string, designs: unknown, opts: { outliner?: Outliner } = {}): Promise<BrandSpec> {
  const spec = await readSpec(kitDir);
  if (!spec) throw new Error(`${kitDir} içinde brand.json yok`);
  if (!spec.applications.includes(app) || !PRINTABLE.includes(app)) throw new Error(`${app} bu kitte düzenlenebilir bir ürün değil`);
  const parsed = ProductEditSchema.array().min(1).max(MAX_DESIGNS).safeParse(designs);
  if (!parsed.success) throw new Error(`Geçersiz tasarım: ${parsed.error.issues[0]?.message}`);
  if (parsed.data.length < designsOf(spec, app).length) throw new Error("Tasarım silmek için removeDesign kullan");
  const next = { ...spec, products: { ...spec.products, [app]: parsed.data } };
  await writeSpec(kitDir, next);
  await renderPrint(kitDir, opts);
  return next;
}

/**
 * Removes one design. The ones after it move up together with their finished
 * mockups, so nothing paid for is generated again; the removed design's
 * mockup is kept in archive/.
 */
export async function removeDesign(kitDir: string, app: string, index: number, opts: { outliner?: Outliner } = {}): Promise<BrandSpec> {
  const spec = await readSpec(kitDir);
  if (!spec) throw new Error(`${kitDir} içinde brand.json yok`);
  const designs = designsOf(spec, app);
  if (designs.length < 2 || !designs[index]) throw new Error("Bir ürünün en az bir tasarımı kalmalı");
  const state = await readState(kitDir);
  if (state) {
    const id = (i: number) => `mockup-${designId(app, i)}`;
    const gone = state.jobs[id(index)];
    if (gone?.file && existsSync(join(kitDir, gone.file))) {
      await mkdir(join(kitDir, "archive"), { recursive: true });
      await rename(join(kitDir, gone.file), join(kitDir, "archive", `${id(index)}-${Date.now()}${extname(gone.file)}`));
    }
    delete state.jobs[id(index)];
    for (let i = index + 1; i < designs.length; i++) {
      const rec = state.jobs[id(i)];
      if (!rec) continue;
      delete state.jobs[id(i)];
      if (rec.file) {
        const file = `mockup/${id(i - 1)}${extname(rec.file)}`;
        if (existsSync(join(kitDir, rec.file))) await rename(join(kitDir, rec.file), join(kitDir, file));
        rec.file = file;
      }
      state.jobs[id(i - 1)] = rec;
    }
    await writeFileAtomic(join(kitDir, "jobs.json"), JSON.stringify(state, null, 2) + "\n");
  }
  const next = { ...spec, products: { ...spec.products, [app]: designs.filter((_, i) => i !== index) } };
  await writeSpec(kitDir, next);
  await renderPrint(kitDir, opts);
  return next;
}

// ── Brand book ───────────────────────────────────────────────────────────

const BRANDBOOK_DIR = "brandbook";
const BRANDBOOK_MANIFEST = "brandbook/manifest.json";

/** Kit files the book is made from, relative to the kit folder, in a stable order. */
function brandbookInputs(kitDir: string, spec: BrandSpec, state: KitState | undefined, print: PrintStatus, digital: DigitalStatus) {
  const present = (f?: string) => !!f && existsSync(join(/*turbopackIgnore: true*/ kitDir, f));
  const mark = (slot: ApprovalSlot, v: string) => ((slot === "logo" ? logoReady(spec) : spec.approvals[slot]) ? `${slot}/approved/${slot}${v}.svg` : undefined);
  const done = (id: string) => (state?.jobs[id]?.status === "completed" ? state.jobs[id].file : undefined);
  const iconFile = present(ICON_VECTOR) ? ICON_VECTOR : done("app-icon");
  const apps = spec.applications.flatMap((id) => {
    const app = APPLICATIONS.find((a) => a.id === id);
    if (!app) return [];
    if (app.group === "digital") {
      const out = digital.outputs.find((o) => o.id === id);
      const file = out?.previews[0];
      return file && present(file) ? [{ name: app.name, detail: out!.size, file, photo: false }] : [];
    }
    return designsOf(spec, id).flatMap((_, i) => {
      const design = designId(id, i);
      const printed = print.files.find((f) => f.id === design);
      const mockup = done(`mockup-${design}`);
      const photo = present(mockup) && /\.(png|jpe?g)$/i.test(mockup!);
      const file = photo ? mockup : printed?.pngs[0];
      return present(file) ? [{ name: parseDesignId(design)!.name, detail: printed?.size, file: file!, photo }] : [];
    });
  });
  const files = {
    logo: mark("logo", "-transparent"),
    logoReverse: mark("logo", "-reverse"),
    logoMono: mark("logo", "-mono"),
    mascot: mark("mascot", "-transparent"),
    mascotReverse: mark("mascot", "-reverse"),
    mascotMono: mark("mascot", "-mono"),
    icon: iconFile,
  };
  const all = [...Object.values(files), ...apps.map((a) => a.file)].filter(present) as string[];
  const hash = createHash("sha1").update(
    JSON.stringify({
      v: 5, // 3: flat artwork shown whole on light tiles, 4: only real mockups get photo tiles, 5: photos as JPEG
      spec: [spec.name, spec.idea, spec.audience, spec.axes, spec.styleUniverse.ids, spec.palette.colors, spec.typography, spec.applications, spec.approvals],
      files: all.map((f) => [f, createHash("sha1").update(readFileSync(join(/*turbopackIgnore: true*/ kitDir, f))).digest("hex")]),
    }),
  );
  return { files, apps, present, hash: hash.digest("hex").slice(0, 16) };
}

async function brandbookStatus(kitDir: string, spec: BrandSpec, state: KitState | undefined, print: PrintStatus, digital: DigitalStatus): Promise<BrandbookStatus> {
  const ready = print.ready;
  const file = join(/*turbopackIgnore: true*/ kitDir, BRANDBOOK_MANIFEST);
  const manifest = existsSync(file) ? (JSON.parse(await readFile(file, "utf8")) as { hash: string; pdf: string; pages: string[] }) : undefined;
  if (!ready || !manifest) return { ready, pages: [], upToDate: false };
  return { ready, pdf: manifest.pdf, pages: manifest.pages, upToDate: manifest.hash === brandbookInputs(kitDir, spec, state, print, digital).hash };
}

/**
 * Renders the brand book (brandbook/brandbook.pdf plus a PNG preview per
 * page) from whatever the kit holds now: it grows as mockups and the icon
 * arrive. Local and free; needs the approved logo.
 */
export async function renderBrandbookFile(kitDir: string, opts: { outliner?: Outliner } = {}): Promise<BrandbookStatus> {
  const status = await kitStatus(kitDir, "");
  if (!status) throw new Error(`${kitDir} içinde brand.json yok`);
  if (!status.brandbook.ready) throw new Error("Marka kılavuzu için önce logoyu onayla");
  const { spec } = status;
  const state = await readState(kitDir);
  const inputs = brandbookInputs(kitDir, spec, state, status.print, status.digital);
  const read = (f: string) => readFile(join(kitDir, f), "utf8");
  const svgMark = async (f?: string, strip = false) => (inputs.present(f) ? markFromSvg(strip ? stripBackground(await read(f!)) : await read(f!)) : undefined);
  const picture = async (f: string) => pictureFrom(new Uint8Array(await readFile(join(kitDir, f))));
  // Mockups are megabytes of PNG each: the book carries them as JPEG.
  const photo = async (f: string) => {
    const bytes = new Uint8Array(await readFile(join(kitDir, f)));
    return isPng(bytes) ? photoPicture(bytes) : pictureFrom(bytes);
  };
  const icon = inputs.files.icon
    ? inputs.files.icon.endsWith(".svg")
      ? await svgMark(inputs.files.icon)
      : await picture(inputs.files.icon)
    : undefined;
  const applications = (
    await Promise.all(inputs.apps.map(async (a) => ({ name: a.name, detail: a.detail, photo: a.photo, picture: await (a.photo ? photo : picture)(a.file) })))
  ).filter((a): a is { name: string; detail: string | undefined; photo: boolean; picture: NonNullable<typeof a.picture> } => !!a.picture);
  const has = (d: string) => existsSync(join(kitDir, d));
  const contents = [
    ["brandbook/", "Bu kılavuz (PDF)"],
    ["logo/approved/", "Logo: ana, şeffaf, tek renk, ters (SVG)"],
    ...(spec.approvals.mascot ? [["mascot/approved/", "Maskot, aynı dört varyant (SVG)"]] : []),
    ...(has("app-icon") ? [["app-icon/", "Uygulama ikonu"]] : []),
    ...(has("mockup") ? [["mockup/", "Mockup'lar"]] : []),
    ...(status.print.files.length ? [["print/", "Baskıya hazır PDF, SVG ve PNG"]] : []),
    ...(status.digital.outputs.length ? [["digital/", "Ekran dosyaları: favicon, ikonlar, sosyal medya, sunum, UI kit"]] : []),
    ["fonts/", "Yazı tipleri (Google Fonts, OFL)"],
    ["palette.css", "Renkler, CSS değişkenleri olarak (zip'te)"],
  ].map(([path, label]) => ({ path, label }));

  const outliner = opts.outliner ?? fontkitOutliner(await loadGoogleFonts(fontsFor(spec), join(kitDir, "fonts")));
  const doc = renderBrandbook(
    {
      spec,
      logo: (await svgMark(inputs.files.logo))!,
      logoOnDark: (await svgMark(inputs.files.logoReverse, true))!,
      logoMono: await svgMark(inputs.files.logoMono),
      mascot: await svgMark(inputs.files.mascot),
      mascotOnDark: await svgMark(inputs.files.mascotReverse, true),
      mascotMono: await svgMark(inputs.files.mascotMono),
      icon,
      applications,
      contents,
    },
    outliner,
  );

  const dir = join(kitDir, BRANDBOOK_DIR);
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  const pdf = `${BRANDBOOK_DIR}/brandbook.pdf`;
  await writeFile(join(kitDir, pdf), pagesToPdf(doc.pages, `${spec.name} · Marka kılavuzu`));
  const pages: string[] = [];
  for (const page of doc.pages) {
    const f = `${BRANDBOOK_DIR}/page-${page.name}.png`;
    await writeFile(join(kitDir, f), pageToPng(page, 1200));
    pages.push(f);
  }
  await writeFileAtomic(join(kitDir, BRANDBOOK_MANIFEST), JSON.stringify({ hash: inputs.hash, pdf, pages }, null, 2) + "\n");
  return { ready: true, pdf, pages, upToDate: true };
}

/** Brings print files (and, with `brandbook`, the brand book) up to date. Local and free. */
export async function renderLocal(kitDir: string, opts: { outliner?: Outliner; brandbook?: boolean } = {}): Promise<void> {
  const spec = await readSpec(kitDir);
  if (spec) await ensureExistingLogo(kitDir, spec);
  let s = (await kitStatus(kitDir, ""))!;
  if (s.print.ready && s.print.printable.length && !s.print.upToDate) {
    await renderPrint(kitDir, opts);
    s = (await kitStatus(kitDir, ""))!;
  }
  if (s.digital.ready && s.digital.selected.length && !s.digital.upToDate) {
    await renderDigital(kitDir, opts);
    s = (await kitStatus(kitDir, ""))!;
  }
  if (opts.brandbook && s.brandbook.ready && !s.brandbook.upToDate) await renderBrandbookFile(kitDir, opts);
}

async function walk(dir: string): Promise<string[]> {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
}

/**
 * The finished kit as one zip, under a `<slug>/` folder: brand.json, the
 * approved logo and mascot sets, app icon, mockups, print files, fonts, the
 * palette as CSS/JSON and a short README. Candidates that weren't picked stay out.
 */
export async function exportKit(kitDir: string, slug: string): Promise<Buffer> {
  const status = await kitStatus(kitDir, slug);
  if (!status) throw new Error(`${kitDir} içinde brand.json yok`);
  const { spec } = status;
  const include = ["brandbook", "logo/approved", "mascot/approved", "app-icon", "mockup", "print", "digital", "fonts"];
  const files = (await Promise.all(include.map((d) => walk(join(kitDir, d))))).flat().sort();
  const entries = await Promise.all(
    files
      .map((f) => relative(kitDir, f).split(sep).join("/"))
      .filter((f) => ![PRINT_MANIFEST, BRANDBOOK_MANIFEST, DIGITAL_MANIFEST].includes(f) && !f.startsWith("brandbook/page-"))
      .map(async (f) => ({ name: `${slug}/${f}`, data: await readFile(join(kitDir, f)) })),
  );
  // The existing logo as it was uploaded, next to the set made from it.
  const source = spec.existingLogo?.file;
  if (source && existsSync(join(kitDir, source))) entries.push({ name: `${slug}/${source}`, data: await readFile(join(kitDir, source)) });
  const vars = spec.palette.colors.map((c) => `  --${c.role}: ${c.hex}; /* ${c.name} */`).join("\n");
  const type = [spec.typography.display, spec.typography.body].filter(Boolean).map((t) => `${t!.family} ${t!.weight}`);
  const readme = [
    `${spec.name} — marka kiti`,
    "",
    spec.idea,
    "",
    `Renkler: ${spec.palette.colors.map((c) => `${c.name} ${c.hex}`).join(", ")}`,
    `Yazı tipleri: ${type.join(" + ") || "—"}`,
    "",
    "brandbook/         marka kılavuzu (PDF)",
    spec.existingLogo
      ? "logo/approved/     logo: ana, şeffaf, tek renk, ters (SVG, mevcut logodan) ve PNG\nlogo/source.*      yüklenen orijinal logo"
      : "logo/approved/     logo: ana, şeffaf, tek renk, ters (SVG, palete birebir)",
    "mascot/approved/   maskot, aynı dört varyant",
    "app-icon/          uygulama ikonu",
    "mockup/            uygulama mockup'ları",
    "print/             baskıya hazır PDF (taşma + kesim işaretleri) ve SVG",
    "digital/           ekran dosyaları: favicon, uygulama ikonları, OG görseli, sosyal medya, sunum, UI kit",
    "fonts/             baskı dosyalarında kullanılan yazı tipleri (Google Fonts, OFL)",
    "palette.css        renkler CSS değişkenleri olarak",
    "",
    "İletişim bilgileri brief'ten gelir; değiştirmek için stüdyoda İletişim adımını düzenle.",
    "Brand Anything ile üretildi: https://github.com/poyrazavsever/brand-anything",
    "",
  ].join("\n");
  return zip([
    { name: `${slug}/README.txt`, data: readme },
    { name: `${slug}/brand.json`, data: JSON.stringify(spec, null, 2) + "\n" },
    { name: `${slug}/palette.css`, data: `:root {\n${vars}\n}\n` },
    { name: `${slug}/palette.json`, data: JSON.stringify(spec.palette.colors, null, 2) + "\n" },
    ...entries,
  ]);
}

// ── An existing logo ─────────────────────────────────────────────────────

export interface LogoInspection {
  kind: "svg" | "png";
  /** Flat vector the kit is built from (viewBox at 0 0). */
  svg: string;
  /** The logo's colors, heaviest first. */
  colors: ColorWeight[];
  /** A five-role palette made from them. */
  palette: BrandColor[];
  /** Content hash of the uploaded file. */
  hash: string;
  /** Width / height of the logo. */
  aspect: number;
  /** Things the user should know (Turkish, shown as is). */
  warnings: string[];
}

const contentHash = (bytes: Uint8Array) => createHash("sha1").update(bytes).digest("hex").slice(0, 16);

const isSvgText = (bytes: Uint8Array) => {
  const head = Buffer.from(bytes.subarray(0, 2048)).toString("utf8").replace(/^\uFEFF/, "").trimStart();
  return head.startsWith("<") && /<svg[\s>]/i.test(Buffer.from(bytes).toString("utf8"));
};

function aspectOf(svg: string) {
  const vb = svg.match(/viewBox="\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*"/);
  return vb ? Number(vb[1]) / Number(vb[2]) || 1 : 1;
}

/** A raster logo traced with its own colors (not a brand palette): the result looks like the original. */
function traceLogo(png: Uint8Array): { svg: string; colors: ColorWeight[] } {
  const img = decodePng(png);
  const colors = rasterColors(img);
  if (!colors.length) throw new Error("PNG'de görünür bir logo yok (tamamen şeffaf mı?)");
  const own: BrandColor[] = colors.slice(0, 8).map((c, i) => ({ name: `c${i}`, hex: c.hex, role: "support" }));
  return { svg: traceRaster(img, own, { size: 1024 }), colors };
}

/**
 * Reads an uploaded logo (SVG or PNG) without touching any kit: the flat
 * vector, its colors, a palette from them and anything worth a warning.
 * `fallbackPng` is the same logo drawn by a browser, used when an SVG holds
 * what can't be kept as shapes (live text, strokes, embedded pictures).
 */
export function inspectLogo(bytes: Uint8Array, fallbackPng?: Uint8Array): LogoInspection {
  const hash = contentHash(bytes);
  const warnings: string[] = [];
  let kind: LogoInspection["kind"];
  let svg: string;
  let colors: ColorWeight[];
  if (isSvgText(bytes)) {
    kind = "svg";
    const n = normalizeSvg(Buffer.from(bytes).toString("utf8"));
    const lost = n.lost.text + n.lost.strokes + n.lost.images;
    if (n.shapes && !lost) svg = n.svg;
    else if (fallbackPng && isPng(fallbackPng)) {
      ({ svg } = traceLogo(fallbackPng));
      warnings.push("SVG'de yazı, çizgi ya da gömülü resim vardı; logo görüntüsünden yeniden vektörleştirildi. En temiz sonuç için yazıları dış hatlara çevirip tekrar yükleyebilirsin.");
    } else if (!n.shapes && n.embeddedPng && isPng(n.embeddedPng)) {
      ({ svg } = traceLogo(n.embeddedPng));
      warnings.push("Bu SVG içinde yalnızca bir PNG resim vardı; o resim vektörleştirildi.");
    } else if (n.shapes) {
      svg = n.svg;
      const parts = [n.lost.text && "yazı", n.lost.strokes && "çizgi (stroke)", n.lost.images && "gömülü resim"].filter(Boolean).join(", ");
      warnings.push(`SVG'deki ${parts} öğeleri dolgulu şekle çevrilemedi ve logodan çıktı. Yazıları ve çizgileri dış hatlara çevirip tekrar yükle ya da PNG ver.`);
    } else
      throw new Error("Bu SVG'de dolgulu şekil yok (yazılar dış hatlara çevrilmemiş olabilir). Yazıları dış hatlara çevirip tekrar yükle ya da logoyu PNG olarak ver.");
    colors = svgColors(svg);
  } else if (isPng(bytes)) {
    kind = "png";
    const img = decodePng(bytes);
    if (Math.max(img.width, img.height) < 256) warnings.push("PNG küçük; baskı için en az 1000 px genişliğinde bir dosya ya da SVG daha iyi sonuç verir.");
    ({ svg, colors } = traceLogo(bytes));
    warnings.push("PNG logo vektöre izlendi. Varsa SVG yüklemek en keskin sonucu verir.");
  } else throw new Error("Logo SVG ya da PNG olmalı (JPG/WebP dosyalarını stüdyo PNG'ye çevirir).");
  colors = mergeColors(colors);
  if (colors.length > 6) warnings.push(`Logoda ${colors.length} farklı renk var; palete en çok kullanılan beşi alındı.`);
  return { kind, svg, colors, palette: paletteFromLogo(colors), hash, aspect: aspectOf(svg), warnings };
}

const EXISTING_SVG = "logo/existing.svg";
const EXISTING_STAMP = "logo/existing.json";

/** A logo SVG drawn onto a transparent PNG, longest side `px`. */
export function markPng(svg: string, px = 1024): Buffer {
  const mark = markFromSvg(svg);
  const ratio = mark.w / mark.h || 1;
  const [w, h] = ratio >= 1 ? [100, Math.max(20, 100 / ratio)] : [Math.max(20, 100 * ratio), 100];
  const pad = Math.min(w, h) * 0.06;
  const page = { name: "logo", w, h, bleed: 0, nodes: [placeMark(mark, { x: pad, y: pad, w: w - 2 * pad, h: h - 2 * pad }).node] };
  return pageToPng(page, px);
}

/**
 * Stores an existing logo in the kit and builds the logo set from it:
 * logo/source.<ext> (as uploaded), logo/existing.svg (flat vector) and
 * logo/approved/* with the PNG kit jobs take as their reference. An empty
 * palette is filled from the logo's colors.
 */
export async function setExistingLogo(
  kitDir: string,
  bytes: Uint8Array,
  opts: { spellsName?: boolean; fallbackPng?: Uint8Array } = {},
): Promise<{ spec: BrandSpec; inspection: LogoInspection }> {
  const spec = await readSpec(kitDir);
  if (!spec) throw new Error(`${kitDir} içinde brand.json yok`);
  const inspection = inspectLogo(bytes, opts.fallbackPng);
  await mkdir(join(kitDir, "logo"), { recursive: true });
  for (const old of ["logo/source.svg", "logo/source.png"]) await rm(join(kitDir, old), { force: true });
  const file = `logo/source.${inspection.kind}`;
  await writeFile(join(kitDir, file), bytes);
  await writeFile(join(kitDir, EXISTING_SVG), inspection.svg);
  const next: BrandSpec = {
    ...spec,
    existingLogo: { file, hash: inspection.hash, spellsName: opts.spellsName ?? spec.existingLogo?.spellsName ?? inspection.aspect > 2.2 },
    palette: spec.palette.colors.length ? spec.palette : { pickId: "from-logo", colors: inspection.palette },
    approvals: { ...spec.approvals, logo: undefined },
  };
  await writeSpec(kitDir, next);
  await ensureExistingLogo(kitDir, next);
  return { spec: next, inspection };
}

/** Rebuilds logo/approved/* from the existing logo when it or the palette changed. */
export async function ensureExistingLogo(kitDir: string, spec: BrandSpec): Promise<string[]> {
  if (!hasExistingLogo(spec) || !existsSync(join(kitDir, EXISTING_SVG))) return [];
  const svg = await readFile(join(kitDir, EXISTING_SVG), "utf8");
  const stamp = createHash("sha1").update(JSON.stringify([2, svg, spec.palette.colors])).digest("hex").slice(0, 16);
  const files = markFiles("logo");
  const stampFile = join(kitDir, EXISTING_STAMP);
  const fresh =
    existsSync(stampFile) &&
    JSON.parse(await readFile(stampFile, "utf8")).stamp === stamp &&
    [...files, EXISTING_LOGO_PNG].every((f) => existsSync(join(kitDir, f)));
  if (fresh) return files;
  const variants = Object.values(logoVariants(svg, spec.palette.colors, { snap: false }));
  await mkdir(join(kitDir, "logo", "approved"), { recursive: true });
  await Promise.all(files.map((f, i) => writeFile(join(kitDir, f), variants[i])));
  await writeFile(join(kitDir, EXISTING_LOGO_PNG), markPng(variants[1]));
  await writeFileAtomic(stampFile, JSON.stringify({ stamp }) + "\n");
  return files;
}
