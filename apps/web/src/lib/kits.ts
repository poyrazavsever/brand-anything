import { readdir } from "node:fs/promises";
import { resolve } from "node:path";
import {
  DemoProvider,
  FalProvider,
  HiggsfieldProvider,
  PROVIDER_LABELS,
  PROVIDER_UNITS,
  ReplicateProvider,
  createProvider,
  kitStatus,
  providerName,
  renderLocal,
  runKit,
  type KitRunResult,
  type Provider,
} from "@brand-anything/providers";

/**
 * Local-only server side of the studio. Generation spends the user's
 * Higgsfield credits through their own CLI login, so every route checks that
 * the request comes from this machine's browser (see `guard`).
 */

/**
 * BRAND_PROVIDER picks the image provider: higgsfield (default), fal,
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
const g = globalThis as unknown as { __baRuns?: Map<string, RunInfo>; __baProvider?: Provider };
const runs = (g.__baRuns ??= new Map());
// One instance per server, renewed when a code reload brings a new class (dev).
const provider = () => {
  const Kind = { higgsfield: HiggsfieldProvider, fal: FalProvider, replicate: ReplicateProvider, demo: DemoProvider }[PROVIDER];
  if (!(g.__baProvider instanceof Kind)) g.__baProvider = createProvider(PROVIDER);
  return g.__baProvider;
};

export function runInfo(slug: string): RunInfo {
  return runs.get(slug) ?? { running: false, log: [] };
}

export async function status(slug: string) {
  const s = await kitStatus(kitDir(slug), slug);
  return s && { ...s, run: runInfo(slug), provider: PROVIDER, providerLabel: PROVIDER_LABELS[PROVIDER], unit: PROVIDER_UNITS[PROVIDER] };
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
  const r = await runKit(kitDir(slug), provider(), { dryRun: true, ...opts });
  return { total: r.estimate?.total ?? 0, perJob: r.estimate?.perJob ?? {}, cached: r.cached };
}

/** Starts a run in the background; the UI polls `status`. */
export function startRun(slug: string, opts: { only?: string[]; force?: boolean }): RunInfo {
  if (runInfo(slug).running) throw new Error("Bu kit için zaten bir üretim çalışıyor.");
  const info: RunInfo = { running: true, startedAt: new Date().toISOString(), log: [] };
  runs.set(slug, info);
  runKit(kitDir(slug), provider(), { ...opts, renderPrint: true, log: (l) => info.log.push(l) })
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
