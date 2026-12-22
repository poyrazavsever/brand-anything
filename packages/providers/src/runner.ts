import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { extname, join, relative } from "node:path";
import type { GenerationJob } from "@brand-anything/core";
import type { Provider, RemoteStatus } from "./types";

export interface JobRecord {
  /** Hash of model, prompt, params and input references: a change means the output is stale. */
  hash: string;
  remoteId?: string;
  status: RemoteStatus | "submitted" | "skipped";
  resultUrl?: string;
  /** Path relative to the kit folder. */
  file?: string;
  error?: string;
  updatedAt: string;
}

export interface KitState {
  version: 1;
  provider: string;
  jobs: Record<string, JobRecord>;
}

export interface RunOptions {
  /** Kit folder; outputs go to `<outDir>/<stage>/<job id>.<ext>` and state to `<outDir>/jobs.json`. */
  outDir: string;
  /** Only estimate cost; create no jobs. */
  dryRun?: boolean;
  /** Run only these job ids (their unfinished dependencies run too). */
  only?: string[];
  /** Rerun jobs even when their output is up to date (with `only`: just those ids, not their dependencies). */
  force?: boolean;
  concurrency?: number;
  log?: (line: string) => void;
  download?: (url: string, dest: string) => Promise<void>;
  /** Absolute paths of a job's artwork files (`job.artwork`), sent as the first image references (before `job.inputs`). */
  artwork?: (job: GenerationJob) => string[];
}

export interface RunSummary {
  estimate?: { total: number; perJob: Record<string, number> };
  done: string[];
  cached: string[];
  failed: { id: string; error: string }[];
  skipped: string[];
}

/** Orders jobs so each comes after its dependencies; throws on unknown ids or cycles. */
export function orderJobs(jobs: GenerationJob[]): GenerationJob[] {
  const byId = new Map(jobs.map((j) => [j.id, j]));
  const out: GenerationJob[] = [];
  const state = new Map<string, "visiting" | "done">();
  const visit = (j: GenerationJob, path: string[]) => {
    if (state.get(j.id) === "done") return;
    if (state.get(j.id) === "visiting") throw new Error(`Bağımlılık döngüsü: ${[...path, j.id].join(" → ")}`);
    state.set(j.id, "visiting");
    for (const d of j.dependsOn ?? []) {
      const dep = byId.get(d);
      if (!dep) throw new Error(`${j.id} bilinmeyen bir işe bağlı: ${d}`);
      visit(dep, [...path, j.id]);
    }
    state.set(j.id, "done");
    out.push(j);
  };
  jobs.forEach((j) => visit(j, []));
  return out;
}

/** Content hashes of artwork files: new artwork means a stale mockup. */
export function artworkHashes(files: string[]): string[] {
  return files.map((f) => (existsSync(f) ? "art:" + createHash("sha1").update(readFileSync(f)).digest("hex").slice(0, 16) : "art:missing"));
}

/**
 * Writes a file so readers never see it half-written: a temp file, then a
 * rename (retried briefly, since Windows refuses while a reader has it open).
 */
export async function writeFileAtomic(file: string, data: string | Uint8Array): Promise<void> {
  const tmp = `${file}.${process.pid}-${Math.random().toString(36).slice(2)}.tmp`;
  await writeFile(tmp, data);
  for (let i = 0; ; i++) {
    try {
      await rename(tmp, file);
      return;
    } catch (e) {
      if (i >= 20 || !["EPERM", "EBUSY", "EACCES"].includes((e as NodeJS.ErrnoException).code ?? "")) {
        await rm(tmp, { force: true });
        throw e;
      }
      await new Promise((r) => setTimeout(r, 25));
    }
  }
}

/** Made from the job's current inputs, or with settings it used before (`job.was`): finished work is never paid for again. */
export function isCurrent(hash: string | undefined, job: GenerationJob, refs: string[]): boolean {
  return !!hash && [job, ...(job.was ?? []).map((w) => ({ ...job, ...w }))].some((j) => hash === jobHash(j, refs));
}

export function jobHash(job: GenerationJob, refs: string[]): string {
  return createHash("sha256")
    .update(JSON.stringify([job.model, job.prompt, job.params, refs]))
    .digest("hex")
    .slice(0, 16);
}

async function loadState(file: string, provider: string): Promise<KitState> {
  if (!existsSync(file)) return { version: 1, provider, jobs: {} };
  const s = JSON.parse(await readFile(file, "utf8")) as KitState;
  if (s.provider === provider || !Object.keys(s.jobs).length) return { ...s, provider };
  // Never overwrite another provider's records (e.g. a demo run on a real kit).
  throw new Error(`Bu kit "${s.provider}" ile üretilmiş; "${provider}" ile çalıştırılamaz. Ayrı bir kit klasörü kullan.`);
}

async function defaultDownload(url: string, dest: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`İndirme başarısız (${res.status}): ${url}`);
  await writeFile(dest, Buffer.from(await res.arrayBuffer()));
}

function extFor(url: string) {
  const mime = url.match(/^data:image\/([a-z+]+)[;,]/)?.[1];
  if (mime) return mime === "svg+xml" ? ".svg" : `.${mime.replace("jpeg", "jpg")}`;
  const ext = extname(new URL(url).pathname).toLowerCase();
  return /^\.(png|jpe?g|webp|svg|gif)$/.test(ext) ? ext : ".png";
}

/**
 * Executes a `planJobs()` plan with one provider. Independent jobs run in
 * parallel; a job's dependencies' outputs are passed to it as image
 * references. State is saved after every step, so an interrupted run resumes
 * and only changed jobs (and what depends on them) are generated again.
 */
export async function runPlan(plan: GenerationJob[], provider: Provider, opts: RunOptions): Promise<RunSummary> {
  const log = opts.log ?? (() => {});
  const jobs = orderJobs(plan);
  const byId = new Map(jobs.map((j) => [j.id, j]));
  const summary: RunSummary = { done: [], cached: [], failed: [], skipped: [] };

  // Validate everything up front: a bad plan should fail before any credit is spent.
  // Artwork (print pages) first, then the job's own input files (e.g. an existing logo).
  const artworkOf = (job: GenerationJob) => [
    ...(job.artwork ? (opts.artwork?.(job) ?? []) : []),
    ...(job.inputs ?? []).map((f) => join(opts.outDir, f)),
  ];
  for (const job of jobs) provider.validate({ job, imageReferences: [...artworkOf(job), ...(job.dependsOn ?? [])].map(() => "") });

  // Which jobs to run: `only` plus whatever they need that isn't finished.
  const wanted = new Set<string>();
  const want = (id: string) => {
    if (wanted.has(id)) return;
    wanted.add(id);
    byId.get(id)!.dependsOn?.forEach(want);
  };
  (opts.only ?? jobs.map((j) => j.id)).forEach((id) => {
    if (!byId.has(id)) throw new Error(`Planda böyle bir iş yok: ${id}`);
    want(id);
  });

  if (opts.dryRun) {
    // Price only what a real run would generate: skip up-to-date jobs, and
    // count a job as rerun when anything it depends on reruns.
    const prior = existsSync(join(opts.outDir, "jobs.json")) ? await loadState(join(opts.outDir, "jobs.json"), provider.name) : undefined;
    const reruns = new Set<string>();
    const toPrice: GenerationJob[] = [];
    for (const job of jobs) {
      const prev = prior?.jobs[job.id];
      const refs = [...(job.dependsOn ?? []).map((d) => prior?.jobs[d]?.remoteId ?? ""), ...artworkHashes(artworkOf(job))];
      const depReruns = (job.dependsOn ?? []).some((d) => reruns.has(d));
      const fresh = prev?.status === "completed" && isCurrent(prev.hash, job, refs) && !depReruns;
      const forced = opts.force && (!opts.only || opts.only.includes(job.id));
      if (fresh && !forced) {
        summary.cached.push(job.id);
        continue;
      }
      reruns.add(job.id);
      if (!wanted.has(job.id)) continue;
      toPrice.push(job);
    }
    // One CLI call per job; a few at a time keeps the UI quick.
    const prices: number[] = [];
    for (let i = 0; i < toPrice.length; i += 4)
      prices.push(...(await Promise.all(toPrice.slice(i, i + 4).map((job) => provider.estimate({ job, imageReferences: [] })))));
    // References don't exist yet in a dry run; they don't change the price.
    const perJob: Record<string, number> = {};
    toPrice.forEach((job, i) => {
      perJob[job.id] = prices[i];
      log(`${job.id.padEnd(24)} ${job.model.padEnd(16)} ${prices[i]} kredi`);
    });
    summary.estimate = { total: Object.values(perJob).reduce((a, b) => a + b, 0), perJob };
    return summary;
  }

  await mkdir(opts.outDir, { recursive: true });
  const stateFile = join(opts.outDir, "jobs.json");
  const state = await loadState(stateFile, provider.name);
  let saving = Promise.resolve();
  const save = () => (saving = saving.then(() => writeFileAtomic(stateFile, JSON.stringify(state, null, 2) + "\n")));
  const record = (id: string, patch: Partial<JobRecord> & Pick<JobRecord, "hash" | "status">) => {
    state.jobs[id] = { ...state.jobs[id], ...patch, updatedAt: new Date().toISOString() };
    return save();
  };


  const limit = Math.max(1, opts.concurrency ?? 3);
  let active = 0;
  const queue: (() => void)[] = [];
  const slot = async <T>(fn: () => Promise<T>) => {
    if (active >= limit) await new Promise<void>((r) => queue.push(r));
    active++;
    try {
      return await fn();
    } finally {
      active--;
      queue.shift()?.();
    }
  };

  const results = new Map<string, Promise<string | undefined>>();
  const run = (job: GenerationJob): Promise<string | undefined> => {
    let p = results.get(job.id);
    if (p) return p;
    p = (async () => {
      const refs = await Promise.all((job.dependsOn ?? []).map((d) => run(byId.get(d)!)));
      const art = artworkOf(job);
      const inputs = [...refs.map((r) => r ?? ""), ...artworkHashes(art)];
      const hash = jobHash(job, inputs);
      const prev = state.jobs[job.id];
      const same = isCurrent(prev?.hash, job, inputs);
      const upToDate = prev?.status === "completed" && same && prev.file && existsSync(join(opts.outDir, prev.file));

      if (!wanted.has(job.id)) return upToDate ? prev!.remoteId : undefined;
      if (refs.some((r) => !r)) {
        summary.skipped.push(job.id);
        log(`${job.id}: atlandı (bağımlılığı tamamlanmadı)`);
        return undefined;
      }
      if ((job.artwork && !art.length) || art.some((f) => !existsSync(f))) {
        summary.skipped.push(job.id);
        log(`${job.id}: atlandı (${job.artwork ? "baskı dosyaları" : "girdi dosyaları"} hazır değil)`);
        return undefined;
      }
      if (upToDate && !(opts.force && (!opts.only || opts.only.includes(job.id)))) {
        summary.cached.push(job.id);
        return prev!.remoteId;
      }

      return slot(async () => {
        try {
          // A job sent earlier with the same inputs (run interrupted, download failed…)
          // may have finished on the provider: pick it up instead of paying again.
          let finished = undefined as Awaited<ReturnType<Provider["wait"]>> | undefined;
          if (prev?.remoteId && same && prev.status !== "completed" && !opts.force) {
            log(`${job.id}: önceki iş kontrol ediliyor (${prev.remoteId})`);
            finished = await provider.wait(prev.remoteId).catch(() => undefined);
            if (finished?.status !== "completed") finished = undefined;
          }
          if (!finished) {
            log(`${job.id}: başlatılıyor (${job.model})`);
            // Artwork goes first, as local paths: the Higgsfield CLI uploads them itself.
            // HTTP providers get dependency outputs as local files too (they can't read Higgsfield ids).
            const depRefs =
              provider.references === "file"
                ? (job.dependsOn ?? []).map((d) => join(opts.outDir, state.jobs[d]?.file ?? ""))
                : (refs as string[]);
            const created = await provider.submit({ job, imageReferences: [...art, ...depRefs] });
            await record(job.id, { hash, status: "submitted", remoteId: created.id, error: undefined });
            finished = await provider.wait(created.id);
          }
          const submitted = finished;
          if (finished.status !== "completed" || !finished.resultUrl)
            throw new Error(`iş ${finished.status} durumunda bitti (${submitted.id})`);
          const dir = join(opts.outDir, job.stage);
          await mkdir(dir, { recursive: true });
          const dest = join(dir, `${job.id}${extFor(finished.resultUrl)}`);
          await (opts.download ?? provider.download?.bind(provider) ?? defaultDownload)(finished.resultUrl, dest);
          const file = relative(opts.outDir, dest).split("\\").join("/");
          await record(job.id, { hash, status: "completed", remoteId: submitted.id, resultUrl: finished.resultUrl, file });
          summary.done.push(job.id);
          log(`${job.id}: tamam → ${file}`);
          return submitted.id;
        } catch (e) {
          const error = e instanceof Error ? e.message : String(e);
          await record(job.id, { hash, status: "failed", error });
          summary.failed.push({ id: job.id, error });
          log(`${job.id}: HATA ${error}`);
          return undefined;
        }
      });
    })();
    results.set(job.id, p);
    return p;
  };

  await Promise.all(jobs.map(run));
  await saving;
  return summary;
}
