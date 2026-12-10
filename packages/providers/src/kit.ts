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
 *   print/            print-ready PDF + SVG per printable application
 *   fonts/            brand fonts (TTF) used to outline text in print files
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { basename, extname, join, relative, sep } from "node:path";
import {
  BrandSpecSchema,
  APPLICATIONS,
  pendingApprovals,
  planJobs,
  type ApprovalSlot,
  type BrandSpec,
  type GenerationJob,
} from "@brand-anything/core";
import type { BrandColor } from "@brand-anything/core";
import {
  PRINTABLE,
  fontkitOutliner,
  fontsFor,
  loadGoogleFonts,
  markFromSvg,
  pageToSvg,
  pageToPng,
  pagesToPdf,
  pictureFrom,
  renderBrandbook,
  renderLanding,
  renderPrintDocs,
  zip,
  type Outliner,
} from "@brand-anything/renderers";
import { decodePng, isPng, logoVariants, stripBackground, traceRaster } from "@brand-anything/vectorize";
import { artworkHashes, jobHash, runPlan, writeFileAtomic, type JobRecord, type KitState, type RunOptions, type RunSummary } from "./runner";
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
  brandbook: BrandbookStatus;
  landing: LandingStatus;
}

export interface LandingStatus {
  /** "landing-page" is among the selected applications. */
  wanted: boolean;
  /** Wanted and the logo is approved. */
  ready: boolean;
  /** landing/index.html once rendered. */
  html?: string;
  upToDate: boolean;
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
  /** Application id, e.g. "business-card". */
  id: string;
  name: string;
  /** "85 × 55 mm · 3 mm taşma" */
  size: string;
  pdf: string;
  svgs: string[];
  /** One PNG per page (trim area): previews, and the artwork mockups are generated from. */
  pngs: string[];
}

export interface PrintStatus {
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
function printHash(spec: BrandSpec): string {
  const input = {
    v: 2, // 2: page PNGs
    name: spec.name,
    idea: spec.idea,
    palette: spec.palette.colors,
    typography: spec.typography,
    applications: spec.applications.filter((a) => PRINTABLE.includes(a)),
    contact: spec.contact,
    approvals: spec.approvals,
  };
  return createHash("sha1").update(JSON.stringify(input)).digest("hex").slice(0, 16);
}

async function printStatus(kitDir: string, spec: BrandSpec): Promise<PrintStatus> {
  const printable = spec.applications.filter((a) => PRINTABLE.includes(a));
  const manifestFile = join(/*turbopackIgnore: true*/ kitDir, PRINT_MANIFEST);
  const manifest = existsSync(manifestFile)
    ? (JSON.parse(await readFile(manifestFile, "utf8")) as { hash: string; files: PrintFile[] })
    : undefined;
  const ready = !!spec.approvals.logo && existsSync(join(/*turbopackIgnore: true*/ kitDir, "logo/approved/logo-transparent.svg"));
  return { printable, ready, files: manifest?.files ?? [], upToDate: !!manifest && manifest.hash === printHash(spec) };
}

const VARIANTS = ["", "-transparent", "-mono", "-reverse"];
const markFiles = (slot: ApprovalSlot) => VARIANTS.map((v) => `${slot}/approved/${slot}${v}.svg`);
const ICON_VECTOR = "app-icon/app-icon-vector.svg";

/** Absolute paths of the page PNGs a mockup is generated from (empty until print files exist). */
function artworkResolver(kitDir: string, files: PrintFile[]) {
  return (job: GenerationJob) => (files.find((f) => f.id === job.artwork)?.pngs ?? []).map((p) => join(/*turbopackIgnore: true*/ kitDir, p));
}

function views(plan: GenerationJob[], state: KitState | undefined, artwork: (job: GenerationJob) => string[]): JobView[] {
  return plan.map((job) => {
    const record = state?.jobs[job.id];
    const refs = [...(job.dependsOn ?? []).map((d) => state?.jobs[d]?.remoteId ?? ""), ...artworkHashes(job.artwork ? artwork(job) : [])];
    return { job, record, upToDate: record?.status === "completed" && record.hash === jobHash(job, refs) };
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
  const set = (slot: ApprovalSlot) => (spec.approvals[slot] ? markFiles(slot).filter(present) : []);
  const icon = state?.jobs["app-icon"];
  const iconVector = icon?.status === "completed" && !icon.file?.endsWith(".svg") && present(ICON_VECTOR) ? ICON_VECTOR : undefined;
  const print = await printStatus(kitDir, spec);
  const brandbook = await brandbookStatus(kitDir, spec, state, print);
  const landing = await landingStatus(kitDir, spec, state, print);
  return {
    slug,
    spec,
    pending: pendingApprovals(spec, plan),
    jobs: views(plan, state, artworkResolver(kitDir, print.files)),
    logoSet: set("logo"),
    mascotSet: set("mascot"),
    iconVector,
    print,
    brandbook,
    landing,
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
  const read = (f: string) => readFile(join(kitDir, f), "utf8");
  const mascotFile = "mascot/approved/mascot-transparent.svg";
  const assets = {
    spec,
    logo: markFromSvg(await read("logo/approved/logo-transparent.svg")),
    logoOnDark: markFromSvg(stripBackground(await read("logo/approved/logo-reverse.svg"))),
    mascot: spec.approvals.mascot && existsSync(join(kitDir, mascotFile)) ? markFromSvg(await read(mascotFile)) : undefined,
  };
  const outliner = opts.outliner ?? fontkitOutliner(await loadGoogleFonts(fontsFor(spec), join(kitDir, "fonts")));
  const docs = renderPrintDocs(assets, outliner);

  const dir = join(kitDir, "print");
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  const files: PrintFile[] = [];
  for (const doc of docs) {
    const pdf = `print/${doc.id}.pdf`;
    await writeFile(join(kitDir, pdf), pagesToPdf(doc.pages, `${spec.name} · ${doc.name}`));
    const svgs: string[] = [];
    const pngs: string[] = [];
    for (const page of doc.pages) {
      const base = doc.pages.length > 1 ? `print/${doc.id}-${page.name}` : `print/${doc.id}`;
      await writeFile(join(kitDir, `${base}.svg`), pageToSvg(page));
      await writeFile(join(kitDir, `${base}.png`), pageToPng(page));
      svgs.push(`${base}.svg`);
      pngs.push(`${base}.png`);
    }
    const p = doc.pages[0];
    files.push({ id: doc.id, name: doc.name, size: `${p.w} × ${p.h} mm${p.bleed ? ` · ${p.bleed} mm taşma` : ""}`, pdf, svgs, pngs });
  }
  await writeFileAtomic(join(kitDir, PRINT_MANIFEST), JSON.stringify({ hash: printHash(spec), files }, null, 2) + "\n");
  return files;
}

// ── Brand book ───────────────────────────────────────────────────────────

const BRANDBOOK_DIR = "brandbook";
const BRANDBOOK_MANIFEST = "brandbook/manifest.json";

/** Kit files the book is made from, relative to the kit folder, in a stable order. */
function brandbookInputs(kitDir: string, spec: BrandSpec, state: KitState | undefined, print: PrintStatus) {
  const present = (f?: string) => !!f && existsSync(join(/*turbopackIgnore: true*/ kitDir, f));
  const mark = (slot: ApprovalSlot, v: string) => (spec.approvals[slot] ? `${slot}/approved/${slot}${v}.svg` : undefined);
  const done = (id: string) => (state?.jobs[id]?.status === "completed" ? state.jobs[id].file : undefined);
  const iconFile = present(ICON_VECTOR) ? ICON_VECTOR : done("app-icon");
  const apps = spec.applications.flatMap((id) => {
    const app = APPLICATIONS.find((a) => a.id === id);
    if (!app || app.group === "digital") return [];
    const printed = print.files.find((f) => f.id === id);
    const mockup = done(`mockup-${id}`);
    const file = present(mockup) && /\.(png|jpe?g)$/i.test(mockup!) ? mockup : printed?.pngs[0];
    return present(file) ? [{ name: app.name, detail: printed?.size, file: file! }] : [];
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
      v: 1,
      spec: [spec.name, spec.idea, spec.audience, spec.axes, spec.styleUniverse.ids, spec.palette.colors, spec.typography, spec.applications, spec.approvals],
      files: all.map((f) => [f, createHash("sha1").update(readFileSync(join(/*turbopackIgnore: true*/ kitDir, f))).digest("hex")]),
    }),
  );
  return { files, apps, present, hash: hash.digest("hex").slice(0, 16) };
}

async function brandbookStatus(kitDir: string, spec: BrandSpec, state: KitState | undefined, print: PrintStatus): Promise<BrandbookStatus> {
  const ready = print.ready;
  const file = join(/*turbopackIgnore: true*/ kitDir, BRANDBOOK_MANIFEST);
  const manifest = existsSync(file) ? (JSON.parse(await readFile(file, "utf8")) as { hash: string; pdf: string; pages: string[] }) : undefined;
  if (!ready || !manifest) return { ready, pages: [], upToDate: false };
  return { ready, pdf: manifest.pdf, pages: manifest.pages, upToDate: manifest.hash === brandbookInputs(kitDir, spec, state, print).hash };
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
  const inputs = brandbookInputs(kitDir, spec, state, status.print);
  const read = (f: string) => readFile(join(kitDir, f), "utf8");
  const svgMark = async (f?: string, strip = false) => (inputs.present(f) ? markFromSvg(strip ? stripBackground(await read(f!)) : await read(f!)) : undefined);
  const picture = async (f: string) => pictureFrom(new Uint8Array(await readFile(join(kitDir, f))));
  const icon = inputs.files.icon
    ? inputs.files.icon.endsWith(".svg")
      ? await svgMark(inputs.files.icon)
      : await picture(inputs.files.icon)
    : undefined;
  const applications = (
    await Promise.all(inputs.apps.map(async (a) => ({ name: a.name, detail: a.detail, picture: await picture(a.file) })))
  ).filter((a): a is { name: string; detail: string | undefined; picture: NonNullable<typeof a.picture> } => !!a.picture);
  const has = (d: string) => existsSync(join(kitDir, d));
  const contents = [
    ["brandbook/", "Bu kılavuz (PDF)"],
    ["logo/approved/", "Logo: ana, şeffaf, tek renk, ters (SVG)"],
    ...(spec.approvals.mascot ? [["mascot/approved/", "Maskot, aynı dört varyant (SVG)"]] : []),
    ...(has("app-icon") ? [["app-icon/", "Uygulama ikonu"]] : []),
    ...(has("mockup") ? [["mockup/", "Mockup'lar"]] : []),
    ...(status.print.files.length ? [["print/", "Baskıya hazır PDF, SVG ve PNG"]] : []),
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
  let s = (await kitStatus(kitDir, ""))!;
  if (s.print.ready && s.print.printable.length && !s.print.upToDate) {
    await renderPrint(kitDir, opts);
    s = (await kitStatus(kitDir, ""))!;
  }
  if (opts.brandbook && s.brandbook.ready && !s.brandbook.upToDate) await renderBrandbookFile(kitDir, opts);
  if (opts.brandbook && s.landing.ready && !s.landing.upToDate) await renderLandingFile(kitDir);
}

// ── Landing page ─────────────────────────────────────────────────────────

const LANDING_DIR = "landing";
const LANDING_MANIFEST = "landing/manifest.json";

function landingHash(kitDir: string, spec: BrandSpec, state: KitState | undefined, print: PrintStatus): string {
  const base = brandbookInputs(kitDir, spec, state, print).hash;
  return createHash("sha1").update(JSON.stringify({ v: 1, base, ui: spec.uiStyle.ids, contact: spec.contact, type: spec.productType })).digest("hex").slice(0, 16);
}

async function landingStatus(kitDir: string, spec: BrandSpec, state: KitState | undefined, print: PrintStatus): Promise<LandingStatus> {
  const wanted = spec.applications.includes("landing-page");
  const ready = wanted && print.ready;
  const file = join(/*turbopackIgnore: true*/ kitDir, LANDING_MANIFEST);
  const manifest = existsSync(file) ? (JSON.parse(await readFile(file, "utf8")) as { hash: string; html: string }) : undefined;
  if (!ready || !manifest) return { wanted, ready, upToDate: false };
  return { wanted, ready, html: manifest.html, upToDate: manifest.hash === landingHash(kitDir, spec, state, print) };
}

/**
 * Writes landing/index.html (self-contained: inline CSS and SVG) with the
 * mockups and the app icon copied to landing/assets/. Local and free.
 */
export async function renderLandingFile(kitDir: string): Promise<LandingStatus> {
  const status = await kitStatus(kitDir, "");
  if (!status) throw new Error(`${kitDir} içinde brand.json yok`);
  if (!status.landing.wanted) throw new Error("Landing page uygulamalar arasında seçili değil");
  if (!status.landing.ready) throw new Error("Landing page için önce logoyu onayla");
  const { spec } = status;
  const state = await readState(kitDir);
  const inputs = brandbookInputs(kitDir, spec, state, status.print);
  const read = (f: string) => readFile(join(kitDir, f), "utf8");
  const dir = join(kitDir, LANDING_DIR);
  await rm(dir, { recursive: true, force: true });
  await mkdir(join(dir, "assets"), { recursive: true });
  const copy = async (from: string, name: string) => {
    const to = `assets/${name}${extname(from)}`;
    await writeFile(join(dir, to), await readFile(join(kitDir, from)));
    return to;
  };
  // Mockups only: the flat print designs stand in for them in the book, but a site shows the real thing.
  const gallery: { name: string; src: string }[] = [];
  for (const a of inputs.apps) if (a.file.startsWith("mockup/")) gallery.push({ name: a.name, src: await copy(a.file, basename(a.file, extname(a.file))) });
  const iconRaster = state?.jobs["app-icon"]?.status === "completed" ? state.jobs["app-icon"].file : undefined;
  const iconFile = inputs.present(ICON_VECTOR) ? ICON_VECTOR : inputs.present(iconRaster) ? iconRaster : undefined;
  const html = renderLanding({
    spec,
    logoSvg: await read(inputs.files.logo!),
    logoOnDarkSvg: stripBackground(await read(inputs.files.logoReverse!)),
    mascotSvg: inputs.present(inputs.files.mascot) ? await read(inputs.files.mascot!) : undefined,
    icon: iconFile ? await copy(iconFile, "icon") : undefined,
    gallery,
  });
  const page = `${LANDING_DIR}/index.html`;
  await writeFile(join(kitDir, page), html);
  await writeFileAtomic(join(kitDir, LANDING_MANIFEST), JSON.stringify({ hash: landingHash(kitDir, spec, state, status.print), html: page }, null, 2) + "\n");
  return { wanted: true, ready: true, html: page, upToDate: true };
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
  const include = ["brandbook", "landing", "logo/approved", "mascot/approved", "app-icon", "mockup", "print", "fonts"];
  const files = (await Promise.all(include.map((d) => walk(join(kitDir, d))))).flat().sort();
  const entries = await Promise.all(
    files
      .map((f) => relative(kitDir, f).split(sep).join("/"))
      .filter((f) => ![PRINT_MANIFEST, BRANDBOOK_MANIFEST, LANDING_MANIFEST].includes(f) && !f.startsWith("brandbook/page-"))
      .map(async (f) => ({ name: `${slug}/${f}`, data: await readFile(join(kitDir, f)) })),
  );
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
    "landing/           landing page: index.html'i bir tarayıcıda aç ya da klasörü bir statik sunucuya yükle",
    "logo/approved/     logo: ana, şeffaf, tek renk, ters (SVG, palete birebir)",
    "mascot/approved/   maskot, aynı dört varyant",
    "app-icon/          uygulama ikonu",
    "mockup/            uygulama mockup'ları",
    "print/             baskıya hazır PDF (taşma + kesim işaretleri) ve SVG",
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
