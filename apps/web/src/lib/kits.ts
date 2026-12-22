import { readdir } from "node:fs/promises";
import { resolve } from "node:path";
import {
  DemoProvider,
  FalProvider,
  HiggsfieldProvider,
  PROVIDER_LABELS,
  PROVIDER_UNITS,
  PROVIDERS,
  ReplicateProvider,
  createProvider,
  kitStatus,
  providerName,
  readState,
  renderLocal,
  runKit,
  type KitRunResult,
  type Provider,
  type ProviderName,
} from "@brand-anything/providers";

/**
 * Local-only server side of the studio. Generation spends the user's
 * Higgsfield credits through their own CLI login, so every route checks that
 * the request comes from this machine's browser (see `guard`).
 */

/**
 * BRAND_PROVIDER picks the image provider kits start with: higgsfield (default), fal,
 * replicate or demo. Keys stay in the environment (FAL_KEY,
 * REPLICATE_API_TOKEN). Demo: placeholder images, no credits, in its own
 * folder so it never touches real kits.
 */
export const PROVIDER = providerName();
export const DEMO = PROVIDER === "demo";

export const KITS_DIR = process.env.BRAND_KITS_DIR ?? resolve(/*turbopackIgnore: true*/ process.cwd(), DEMO ? "../../kits-demo" : "../../kits");

export const kitDir = (slug: string) => resolve(KITS_DIR, slug);

export function validSlug(slug: string) {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
}

const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

/**
 * Rejects requests that don't come from a local page: a non-local Host
 * (LAN access, DNS rebinding) or, for writes, a foreign Origin (another site
 * posting to localhost).
 */
export function guard(req: Request): Response | undefined {
  const host = req.headers.get("host") ?? "";
  if (!LOCAL_HOST.test(host)) return Response.json({ error: "Studio API yalnızca localhost'tan kullanılabilir." }, { status: 403 });
  const origin = req.headers.get("origin");
  // A sandboxed page sends "null": not parseable, and never ours.
  const originHost = origin && URL.canParse(origin) ? new URL(origin).host : undefined;
  if (req.method !== "GET" && origin && originHost !== host)
    return Response.json({ error: "Başka bir siteden gelen istek reddedildi." }, { status: 403 });
  return undefined;
}

export interface RunInfo {
  running: boolean;
  dryRun?: boolean;
  startedAt?: string;
  finishedAt?: string;
  log: string[];
  result?: Omit<KitRunResult, "estimate">;
  error?: string;
}

// Survives dev-server hot reloads.
const g = globalThis as unknown as { __baRuns?: Map<string, RunInfo>; __baProviders?: Partial<Record<ProviderName, Provider>>; __baChoices?: Map<string, ProviderName> };
const runs = (g.__baRuns ??= new Map());
const instances = (g.__baProviders ??= {});
/** Providers picked in the studio, by kit; forgotten once the kit has images (its jobs.json then names it) or the server restarts. */
const choices = (g.__baChoices ??= new Map());

// One instance per provider and server, renewed when a code reload brings a new class (dev).
const instanceOf = (name: ProviderName) => {
  const Kind = { higgsfield: HiggsfieldProvider, fal: FalProvider, replicate: ReplicateProvider, demo: DemoProvider }[name];
  if (!(instances[name] instanceof Kind)) instances[name] = createProvider(name);
  return instances[name]!;
};

/** The provider a kit runs on. Its first images settle it: one kit is never made by two providers. */
async function providerOf(slug: string): Promise<{ name: ProviderName; locked: boolean }> {
  if (DEMO) return { name: "demo", locked: true };
  const state = await readState(kitDir(slug));
  const used = state && Object.keys(state.jobs).length ? PROVIDERS.find((p) => p === state.provider && p !== "demo") : undefined;
  return used ? { name: used, locked: true } : { name: choices.get(slug) ?? PROVIDER, locked: false };
}

/** What the studio can offer. A key is only checked for being set; it never leaves the server. */
function providerList() {
  const env = process.env;
  return [
    { id: "higgsfield" as const, ready: true, note: "CLI girişinle, krediyle" },
    { id: "fal" as const, ready: !!env.FAL_KEY, note: env.FAL_KEY ? "Kendi anahtarınla, dolarla" : "FAL_KEY tanımlı değil" },
    { id: "replicate" as const, ready: !!env.REPLICATE_API_TOKEN, note: env.REPLICATE_API_TOKEN ? "Kendi anahtarınla, dolarla" : "REPLICATE_API_TOKEN tanımlı değil" },
  ].map((p) => ({ ...p, label: PROVIDER_LABELS[p.id] }));
}

export async function chooseProvider(slug: string, name: string) {
  const option = providerList().find((p) => p.id === name);
  if (!option) throw new Error("Bilinmeyen sağlayıcı.");
  if (!option.ready) throw new Error(`${option.label} için ${option.note}. Anahtarı ekleyip stüdyoyu yeniden başlat.`);
  if (runInfo(slug).running) throw new Error("Üretim sürerken sağlayıcı değiştirilemez.");
  if ((await providerOf(slug)).locked) throw new Error("Bu kitin görselleri başka bir sağlayıcıyla üretilmeye başlandı; değiştirilemez.");
  choices.set(slug, option.id);
}

export function runInfo(slug: string): RunInfo {
  return runs.get(slug) ?? { running: false, log: [] };
}

export async function status(slug: string) {
  const s = await kitStatus(kitDir(slug), slug);
  if (!s) return s;
  const { name, locked } = await providerOf(slug);
  return { ...s, run: runInfo(slug), provider: name, providerLabel: PROVIDER_LABELS[name], providerLocked: locked, providers: DEMO ? [] : providerList(), unit: PROVIDER_UNITS[name] };
}

/** One line of the kit list. */
export interface KitSummary {
  slug: string;
  name: string;
  idea: string;
  colors: string[];
  /** Approved logo (palette-exact SVG), else the newest finished candidate. */
  logo?: string;
  /** "candidates" until the logo (and mascot) are approved. */
  phase: "candidates" | "kit";
  done: number;
  total: number;
  updatedAt?: string;
}

/** Every kit in the kits folder, newest first. */
export async function listKits(): Promise<KitSummary[]> {
  const dirs = await readdir(KITS_DIR, { withFileTypes: true }).catch(() => []);
  const kits = await Promise.all(
    dirs
      .filter((d) => d.isDirectory() && validSlug(d.name))
      .map(async (d): Promise<KitSummary | undefined> => {
        const s = await kitStatus(kitDir(d.name), d.name).catch(() => undefined);
        if (!s) return undefined;
        const finished = s.jobs.filter((j) => j.record?.status === "completed" && j.record.file);
        const updated = finished.map((j) => j.record!.updatedAt).sort();
        const candidate = finished.filter((j) => j.job.stage === "logo").at(-1)?.record?.file;
        return {
          slug: s.slug,
          name: s.spec.name,
          idea: s.spec.idea,
          colors: s.spec.palette.colors.map((c) => c.hex),
          logo: s.logoSet.find((f) => f.endsWith("/logo.svg")) ?? candidate,
          phase: s.pending.length ? "candidates" : "kit",
          done: s.jobs.filter((j) => j.upToDate).length,
          total: s.jobs.length,
          updatedAt: updated.at(-1),
        };
      }),
  );
  return kits.filter((k): k is KitSummary => !!k).sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""));
}

export async function estimate(slug: string, opts: { only?: string[]; force?: boolean } = {}) {
  const r = await runKit(kitDir(slug), instanceOf((await providerOf(slug)).name), { dryRun: true, ...opts });
  return { total: r.estimate?.total ?? 0, perJob: r.estimate?.perJob ?? {}, cached: r.cached };
}

/** Starts a run in the background; the UI polls `status`. */
export async function startRun(slug: string, opts: { only?: string[]; force?: boolean }): Promise<RunInfo> {
  const { name } = await providerOf(slug);
  // No await between this check and runs.set: two clicks can't start two runs.
  if (runInfo(slug).running) throw new Error("Bu kit için zaten bir üretim çalışıyor.");
  const info: RunInfo = { running: true, startedAt: new Date().toISOString(), log: [] };
  runs.set(slug, info);
  runKit(kitDir(slug), instanceOf(name), { ...opts, renderPrint: true, log: (l) => info.log.push(l) })
    .then((result) => (info.result = result))
    .catch((e) => (info.error = e instanceof Error ? e.message : String(e)))
    .finally(() => {
      info.running = false;
      info.finishedAt = new Date().toISOString();
    });
  return info;
}

// One print render per kit at a time.
const g2 = globalThis as unknown as { __baPrints?: Map<string, Promise<unknown>> };
const prints = (g2.__baPrints ??= new Map());

/** Renders the print files and the brand book when stale (local, no credits). Concurrent calls share one render. */
export function printKit(slug: string) {
  let p = prints.get(slug);
  if (!p) {
    p = renderLocal(kitDir(slug), { brandbook: true }).finally(() => prints.delete(slug));
    prints.set(slug, p);
  }
  return p;
}

/** Runs a design change once no render is busy with the kit's files; refused while images are being generated from them. */
export async function changeDesigns(slug: string, change: (dir: string) => Promise<unknown>) {
  if (runInfo(slug).running) throw new Error("Üretim sürerken tasarım değiştirilemez; bitmesini bekle.");
  while (prints.has(slug)) await prints.get(slug)!.catch(() => {});
  const p = change(kitDir(slug)).finally(() => prints.delete(slug));
  prints.set(slug, p);
  await p;
}
