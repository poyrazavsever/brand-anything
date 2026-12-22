"use client";

import type { StoredLogo } from "./logo-step";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { APPLICATIONS, designId, designsOf, parseDesignId, type ApprovalSlot, type BrandSpec } from "@brand-anything/core";
import type { JobView, KitStatus } from "@brand-anything/providers";
import { StaggerGrid, itemVariants, pop } from "./motion-kit";
import { Icon } from "./shell";

type RunInfo = { running: boolean; log: string[]; error?: string; finishedAt?: string; result?: { revoked: ApprovalSlot[]; failed: { id: string; error: string }[] } };
export type Status = KitStatus & {
  run: RunInfo;
  provider: "higgsfield" | "fal" | "replicate" | "demo";
  providerLabel: string;
  unit: { label: string; approximate?: boolean };
};

/** An estimate in the provider's unit: "42" credits, or "≈ $0.42". */
function money(n: number, unit: Status["unit"]): string {
  if (unit.label !== "USD") return String(n);
  return `${unit.approximate ? "≈ " : ""}$${n.toFixed(2)}`;
}
export type Estimate = { total: number; perJob: Record<string, number>; cached: string[] };
export type Pending = { label: string; credits?: number; jobs?: number; body: { only?: string[]; force?: boolean } };

export async function api<T>(url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `İstek başarısız (${res.status})`);
  return data as T;
}

const SLOT_LABEL: Record<ApprovalSlot, string> = { logo: "logo", mascot: "maskot" };

export function GenerateStep({ spec, logo }: { spec: BrandSpec; logo?: StoredLogo }) {
  const [status, setStatus] = useState<Status>();
  const [priced, setPriced] = useState<{ key: string; estimate?: Estimate }>();
  const [error, setError] = useState<string>();
  const [confirm, setConfirm] = useState<Pending>();
  const [busy, setBusy] = useState(false);
  const slug = status?.slug;
  const running = !!status?.run.running;

  // Save the studio's answers into kits/<slug>/brand.json and load the kit.
  useEffect(() => {
    let live = true;
    // The existing logo's file goes along; the server only processes it when it changed.
    api<Status>("/api/kits", { spec, logo: spec.existingLogo && logo ? { data: logo.data, png: logo.png } : undefined })
      .then((s) => live && setStatus(s))
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [spec, logo]);

  const refresh = useCallback(async () => {
    if (slug) setStatus(await api<Status>(`/api/kits/${slug}`));
  }, [slug]);

  // While generating, poll; the runner writes progress to jobs.json after every step.
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => refresh().catch((e: Error) => setError(e.message)), 2000);
    return () => clearInterval(t);
  }, [running, refresh]);

  // Price what a run would do now. Recomputed whenever the plan or its state changes.
  const planKey = status && !running ? status.jobs.map((j) => `${j.job.id}:${j.upToDate}`).join(",") : "";
  useEffect(() => {
    if (!slug || !planKey) return;
    let live = true;
    api<Estimate>(`/api/kits/${slug}/estimate`, {})
      .then((e) => live && setPriced({ key: planKey, estimate: e }))
      .catch((e: Error) => {
        if (!live) return;
        setPriced({ key: planKey });
        setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [slug, planKey]);
  const estimate: Estimate | "loading" | undefined = priced?.key === planKey ? priced.estimate : "loading";

  const act = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(undefined);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const start = (p: Pending) =>
    act(async () => {
      setConfirm(undefined);
      await api(`/api/kits/${slug}/run`, p.body);
      await refresh();
    });

  const cancel = useCallback(() => setConfirm(undefined), []);
  const approveJob = (jobId: string) => act(async () => setStatus(await api<Status>(`/api/kits/${slug}/approve`, { jobId })));

  const byStage = (stage: string) => status?.jobs.filter((j) => j.job.stage === stage) ?? [];
  const logos = byStage("logo");
  const mascots = byStage("mascot");
  const kitJobs = status?.jobs.filter((j) => j.job.phase === "kit") ?? [];
  const mockupCount = useMemo(
    () =>
      spec.applications
        .filter((id) => APPLICATIONS.find((a) => a.id === id && a.group !== "digital"))
        .reduce((n, id) => n + (status ? designsOf(status.spec, id).length : 1), 0),
    [spec.applications, status],
  );

  // Print files are local and free: render them as soon as the logo is picked or the brief changes.
  const [printed, setPrinted] = useState<{ key: string; error?: string }>();
  const print = status?.print;
  const book = status?.brandbook;
  const digital = status?.digital;
  const printNeeded = (!!print && print.ready && print.printable.length > 0 && !print.upToDate) || (!!digital && digital.ready && digital.selected.length > 0 && !digital.upToDate);
  const bookNeeded = !!book && book.ready && !book.upToDate;
  // Changes whenever something the local files are made from changes, so a stale render is retried once per change.
  const printKey =
    (printNeeded || bookNeeded) && !running
      ? JSON.stringify([slug, status?.spec.approvals, print?.printable, status?.jobs.map((j) => j.record?.updatedAt)])
      : "";
  const printing = !!printKey && printed?.key !== printKey;
  const printError = printed?.key === printKey ? printed.error : undefined;
  useEffect(() => {
    if (!printKey) return;
    let live = true;
    api<Status>(`/api/kits/${slug}/print`, {})
      .then((s) => {
        if (!live) return;
        setPrinted({ key: printKey });
        setStatus(s);
      })
      .catch((e: Error) => live && setPrinted({ key: printKey, error: e.message }));
    return () => {
      live = false;
    };
  }, [printKey, slug]);

  if (!status)
    return (
      <div className="rounded-2xl border border-line bg-white p-8">
        <p className={`text-graphite ${error ? "" : "animate-pulse"}`}>{error ? `Kit açılamadı: ${error}` : "Kit hazırlanıyor…"}</p>
      </div>
    );

  const pending = status.pending;
  const phaseLabel = pending.length ? "Adayları üret" : "Kiti üret";
  const credits = estimate && estimate !== "loading" ? estimate.total : undefined;
  const jobsToRun = estimate && estimate !== "loading" ? Object.keys(estimate.perJob).length : undefined;
  const nothingToDo = credits === 0;
  const approvedId = (slot: ApprovalSlot) => status.spec.approvals[slot];
  const done = (j: JobView) => j.record?.status === "completed" && j.upToDate;
  const candidates = [...logos, ...mascots];
  const existing = !!status.spec.existingLogo;
  const stages = [
    existing && !mascots.length
      ? { title: "Logo", hint: "Mevcut logon", done: status.logoSet.length > 0 }
      : { title: "Adaylar", hint: existing ? "Maskot seçenekleri" : "Logo ve maskot seçenekleri", done: candidates.length > 0 && candidates.every(done) },
    { title: "Seçim", hint: existing && !mascots.length ? "Gerek yok: logon hazır" : "Beğendiklerini seç", done: pending.length === 0 },
    { title: "Kit", hint: "İkon ve mockup'lar", done: kitJobs.length > 0 && kitJobs.every(done) },
  ];
  const current = stages.findIndex((s) => !s.done);
  const demo = status.provider === "demo";
  const tileProps = {
    slug: status.slug,
    running,
    busy,
    onRegenerate: (j: JobView) => setConfirm({ label: `${jobLabel(j.job.id)} yeniden üretilsin`, jobs: 1, body: { only: [j.job.id], force: true } }),
  };

  const headline = running
    ? "Üretiliyor…"
    : pending.length
      ? candidates.some((l) => l.upToDate && l.record?.status === "completed")
        ? `Sırada: ${pending.map((s) => SLOT_LABEL[s]).join(" ve ")} seçimi`
        : existing
          ? "Maskot adaylarını üretelim"
          : "Logo adaylarını üretelim"
      : stages[2].done
        ? "Kitin hazır"
        : existing && !mascots.length
          ? "Logon hazır: kiti üretelim"
          : "Seçimler tamam: kiti üretelim";

  return (
    <div className="grid gap-10">
      {/* ── Stage tracker ──────────────────────────────────────────── */}
      <ol className="grid grid-cols-3 gap-3">
        {stages.map((s, i) => {
          const state = s.done ? "done" : i === current ? "now" : "later";
          return (
            <li key={s.title} className="flex items-center gap-3">
              <motion.span
                animate={{ scale: state === "now" ? 1.08 : 1 }}
                transition={pop}
                className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-bold transition-colors ${
                  state === "done" ? "bg-done text-white" : state === "now" ? "bg-signal text-ink" : "bg-line text-graphite"
                }`}
              >
                {state === "done" ? "✓" : i + 1}
              </motion.span>
              <span className="min-w-0">
                <span className={`block font-semibold ${state === "later" ? "text-graphite/60" : state === "done" ? "text-done" : ""}`}>{s.title}</span>
                <span className="block truncate text-xs text-graphite">{s.hint}</span>
              </span>
            </li>
          );
        })}
      </ol>

      {/* ── Action card ────────────────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-2xl bg-ink p-6 text-paper md:p-8">
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="min-w-0">
            <p className="text-[11px] font-mono uppercase tracking-[0.06em] text-stock">
              {demo ? `kits-demo/${status.slug} · demo: kredi harcanmaz, görseller yer tutucu` : `kits/${status.slug} · ${status.providerLabel}`}
            </p>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.p
                key={headline}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -14 }}
                transition={pop}
                className="mt-2 font-display text-3xl font-medium tracking-[-0.03em] md:text-4xl"
              >
                {headline}
              </motion.p>
            </AnimatePresence>
            <p className="mt-2 text-sm text-stock">
              {estimate === "loading"
                ? "Maliyet hesaplanıyor…"
                : credits === undefined
                  ? "Maliyet alınamadı."
                  : nothingToDo
                    ? "Plandaki her şey güncel; yeni harcama gerekmiyor."
                    : `${jobsToRun} iş üretilecek${demo ? "; demo modunda kredi harcanmaz" : ""}.`}
            </p>
          </div>
          <div className="flex items-center gap-5">
            {credits !== undefined && !nothingToDo && (
              <p className="text-right">
                <span className="block font-display text-5xl font-medium tracking-[-0.03em] leading-none">{money(credits, status.unit)}</span>
                <span className="text-xs font-mono uppercase tracking-[0.06em] text-stock">{status.unit.label === "USD" ? `${status.providerLabel} · liste fiyatı` : "kredi"}</span>
              </p>
            )}
            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              disabled={running || busy || credits === undefined || nothingToDo}
              onClick={() => setConfirm({ label: phaseLabel, credits, jobs: jobsToRun, body: {} })}
              className="rounded-full bg-signal px-6 py-3 font-medium text-ink disabled:opacity-30"
            >
              {running ? "Üretiliyor…" : `${phaseLabel} →`}
            </motion.button>
            {!pending.length && (
              <a
                href={`/kits/${status.slug}`}
                target="_blank"
                rel="noreferrer"
                className="rounded-full px-5 py-3 font-medium text-paper ring-1 ring-white/30 transition hover:bg-white/10"
              >
                Kiti görüntüle ↗
              </a>
            )}
            {!pending.length && (
              <a
                href={`/api/kits/${status.slug}/export`}
                download
                className="rounded-full px-5 py-3 font-medium text-paper ring-1 ring-white/30 transition hover:bg-white/10"
              >
                Kiti indir (.zip)
              </a>
            )}
          </div>
        </div>
        <AnimatePresence>
          {error && (
            <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="relative mt-5 overflow-hidden rounded-2xl bg-signal/20 px-4 py-3 text-sm">
              {error}
              {/CLI|auth|login/i.test(error) && " — terminalde `higgsfield auth login` çalıştırdın mı?"}
            </motion.p>
          )}
        </AnimatePresence>
        {status.run.result?.revoked.length ? (
          <p className="relative mt-5 rounded-2xl bg-white/10 px-4 py-3 text-sm">
            Seçtiğin {status.run.result.revoked.map((s) => SLOT_LABEL[s]).join(", ")} yeniden üretildi; lütfen tekrar seç.
          </p>
        ) : null}
        {(running || status.run.log.length > 0) && (
          <details className="relative mt-5 text-sm" open={running}>
            <summary className="cursor-pointer text-stock">Üretim günlüğü</summary>
            <pre className="mt-2 max-h-48 overflow-auto rounded-2xl bg-white/5 p-4 font-mono text-xs text-paper">{status.run.log.slice(-40).join("\n") || "Başlıyor…"}</pre>
          </details>
        )}
      </div>

      {/* ── Candidates ─────────────────────────────────────────────── */}
      {existing ? (
        <Section title="Logon" hint="Yüklediğin logo; renkleri olduğu gibi korunur. Değiştirmek için Mevcut logo adımına dön.">
          {status.logoSet.length ? (
            <MarkSet title="Logo seti" files={status.logoSet} slug={status.slug} version={status.spec.existingLogo?.hash} note="kendi renkleriyle SVG" />
          ) : (
            <p className="rounded-2xl border border-line bg-white p-6 text-graphite">
              {status.spec.existingLogo?.file ? "Logo seti hazırlanıyor…" : "Logo dosyası bu tarayıcıda yok; Mevcut logo adımında yeniden yükle."}
            </p>
          )}
        </Section>
      ) : (
        <Section
          title="Logo adayları"
          hint={approvedId("logo") ? "Seçtin. Değiştirmek için başka birine dokun." : "Beğendiğine dokun; ikon ve mockup'lar onun üzerine kurulur."}
        >
          <StaggerGrid className="grid grid-cols-2 gap-5 md:grid-cols-3">
            {logos.map((j) => (
              <Tile key={j.job.id} view={j} {...tileProps} approved={approvedId("logo") === j.job.id} onApprove={() => approveJob(j.job.id)} />
            ))}
          </StaggerGrid>
        </Section>
      )}

      {mascots.length > 0 && (
        <Section title="Maskot adayları" hint={approvedId("mascot") ? "Seçtin." : "Karakterini seç; uygulama ikonunda o kullanılır."}>
          <StaggerGrid className="grid grid-cols-2 gap-5 md:grid-cols-3">
            {mascots.map((j) => (
              <Tile key={j.job.id} view={j} {...tileProps} approved={approvedId("mascot") === j.job.id} onApprove={() => approveJob(j.job.id)} />
            ))}
          </StaggerGrid>
        </Section>
      )}

      {/* ── Kit ────────────────────────────────────────────────────── */}
      <Section
        title="Kit"
        hint={pending.length ? undefined : existing ? "Uygulama ikonu ve mockup'lar logonla üretilir." : "Seçtiğin logo, palete birebir oturtulmuş varyantlarıyla; ikon ve mockup'lar onun üzerine."}
      >
        <AnimatePresence mode="wait" initial={false}>
          {pending.length ? (
            <motion.div
              key="locked"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.03, filter: "blur(6px)" }}
              className="flex items-center gap-5 rounded-2xl border-2 border-dashed border-stock p-8 text-graphite"
            >
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white text-2xl" aria-hidden>
                <Icon name="lock" size={22} />
              </span>
              <span>
                {pending.map((s) => SLOT_LABEL[s]).join(" ve ")} seçilince burada uygulama ikonu ve {mockupCount} mockup üretilecek.
              </span>
            </motion.div>
          ) : (
            <motion.div key="open" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={pop}>
              {!existing && <MarkSet title="Logo seti" files={status.logoSet} slug={status.slug} version={status.spec.approvals.logo} />}
              <MarkSet title="Maskot seti" files={status.mascotSet} slug={status.slug} version={status.spec.approvals.mascot} />
              <StaggerGrid className="grid grid-cols-2 gap-5 md:grid-cols-3 lg:grid-cols-4">
                {kitJobs
                  .filter((j) => !j.job.artwork)
                  .map((j) => (
                    <Tile key={j.job.id} view={j} {...tileProps} />
                  ))}
              </StaggerGrid>
            </motion.div>
          )}
        </AnimatePresence>
      </Section>


      {status.iconVector && (
        <a href={`/api/kits/${status.slug}/files/${status.iconVector}`} download className="-mt-6 text-sm font-semibold text-graphite underline-offset-4 hover:text-ink hover:underline">
          Uygulama ikonu, vektör (SVG) ↓
        </a>
      )}

      {!pending.length && status.print.printable.length > 0 && (
        <Section
          title="Baskı ve mockup"
          hint={
            printing && printNeeded
              ? "Baskı dosyaları hazırlanıyor… (yerel, kredi harcamaz)"
              : "Her biri gerçek ölçüde PDF (taşma payı + kesim işaretleri), SVG ve PNG; mockup'lar bu tasarımın basılmış hâli."
          }
        >
          {printError ? (
            <p className="rounded-2xl bg-signal/10 px-4 py-3 text-sm">Baskı dosyaları hazırlanamadı: {printError}</p>
          ) : (
            <StaggerGrid className="grid grid-cols-2 gap-5 md:grid-cols-3 lg:grid-cols-4">
              {status.print.printable.flatMap((app) => designsOf(status.spec, app).map((_, i) => designId(app, i))).map((id) => {
                const file = status.print.files.find((f) => f.id === id) ?? { id, name: parseDesignId(id)?.name ?? id, size: "", pdf: "", svgs: [], pngs: [] };
                return (
                  <PrintCard
                    key={id}
                    file={file}
                    mockup={kitJobs.find((j) => j.job.artwork === id)}
                    waiting={(printing && printNeeded) || !status.print.upToDate}
                    {...tileProps}
                  />
                );
              })}
            </StaggerGrid>
          )}
        </Section>
      )}

      {!pending.length && status.digital.ready && status.digital.selected.length > 0 && (
        <Section
          title="Dijital"
          hint={printing && printNeeded ? "Ekran dosyaları hazırlanıyor… (yerel, kredi harcamaz)" : "Favicon, ikon seti, sosyal medya, sunum ve UI kit: logondan, paletinden ve fontlarından kodla çizildi."}
        >
          <DigitalGrid outputs={status.digital.outputs} slug={status.slug} waiting={printing && printNeeded} version={status.digital.version} />
        </Section>
      )}

      {!pending.length && status.brandbook.ready && (
        <Section
          title="Marka kılavuzu"
          hint={
            printing && bookNeeded
              ? "Hazırlanıyor… (yerel, kredi harcamaz)"
              : "Logo, renkler, tipografi, maskot, ikon ve uygulamalar tek PDF'te; kit doldukça kendini günceller."
          }
        >
          <Brandbook book={status.brandbook} slug={status.slug} waiting={printing && bookNeeded} />
        </Section>
      )}

      <ConfirmDialog pending={confirm} demo={demo} provider={status.providerLabel} unit={status.unit} busy={busy} onConfirm={() => confirm && start(confirm)} onCancel={cancel} />
    </div>
  );
}

/**
 * One printable item: its mockup (the print file, photographed on the
 * product) and the flat design, with every file to download.
 */
function PrintCard({
  file,
  mockup,
  slug,
  waiting,
  running,
  busy,
  onRegenerate,
}: {
  file: { id: string; name: string; size: string; pdf: string; svgs: string[]; pngs: string[] };
  mockup?: JobView;
  slug: string;
  waiting: boolean;
  running: boolean;
  busy: boolean;
  onRegenerate: (v: JobView) => void;
}) {
  const url = (f: string) => `/api/kits/${slug}/files/${f}`;
  const record = mockup?.record;
  const photo = record?.status === "completed" && record.file ? record.file : undefined;
  const fresh = !!photo && mockup!.upToDate;
  const [view, setView] = useState<"mockup" | "design">();
  const shown = view ?? (fresh ? "mockup" : "design");
  const design = file.pngs[0] ?? file.svgs[0];
  const label = (f: string, ext: string) => (file.svgs.length > 1 ? `${ext} ${f.split("-").pop()!.replace(/\.\w+$/, "")} ↓` : `${ext} ↓`);
  const mockupState =
    record?.status === "submitted"
      ? "Mockup üretiliyor…"
      : record?.status === "failed"
        ? "Mockup üretilemedi"
        : photo && !fresh
          ? "Mockup eski: tasarım değişti"
          : !photo
            ? running
              ? "Mockup sırada"
              : "Mockup henüz üretilmedi"
            : undefined;

  return (
    <motion.div variants={itemVariants} whileHover={{ y: -4 }} className="overflow-hidden rounded-2xl border border-line bg-white">
      <div className="relative aspect-square">
        <AnimatePresence mode="wait" initial={false}>
          {waiting ? (
            <motion.span key="wait" exit={{ opacity: 0 }} className="shimmer absolute inset-0 grid place-items-center text-sm text-graphite">
              Hazırlanıyor…
            </motion.span>
          ) : shown === "mockup" && photo ? (
            <motion.img
              key={`m${record!.updatedAt}`}
              src={`${url(photo)}?v=${encodeURIComponent(record!.updatedAt)}`}
              alt={`${file.name} mockup`}
              initial={{ opacity: 0, scale: 1.04 }}
              animate={{ opacity: fresh ? 1 : 0.45, scale: 1, filter: fresh ? "grayscale(0)" : "grayscale(1)" }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <motion.div
              key="design"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 grid place-items-center bg-[repeating-conic-gradient(#efebe3_0_25%,#f8f6f1_0_50%)] bg-[length:16px_16px] p-6"
            >
              {design && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`${url(design)}?v=${encodeURIComponent(file.size + file.pdf)}`} alt={file.name} className="h-full w-full object-contain drop-shadow-[0_8px_14px_rgb(17_17_17/0.25)]" />
              )}
            </motion.div>
          )}
        </AnimatePresence>
        {!waiting && (
          <div className="absolute left-3 top-3 flex rounded-full bg-white/90 p-0.5 text-xs font-semibold shadow-sm backdrop-blur">
            {(["mockup", "design"] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                disabled={v === "mockup" && !photo}
                className={`relative rounded-full px-2.5 py-1 transition disabled:opacity-40 ${shown === v ? "text-paper" : "text-ink"}`}
              >
                {shown === v && <motion.span layoutId={`pv-${file.id}`} className="absolute inset-0 rounded-full bg-ink" transition={pop} />}
                <span className="relative">{v === "mockup" ? "Mockup" : "Tasarım"}</span>
              </button>
            ))}
          </div>
        )}
        {!waiting && shown === "mockup" && mockupState && photo && (
          <span className="absolute bottom-3 left-3 rounded-full bg-white/90 px-2.5 py-1 text-xs">{mockupState}</span>
        )}
      </div>
      <div className="px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-sm font-semibold">{file.name}</p>
          {mockup && photo && (
            <button
              type="button"
              title="Mockup'ı yeniden üret"
              disabled={running || busy}
              onClick={() => onRegenerate(mockup)}
              className="shrink-0 rounded-full px-2.5 py-1 text-sm text-graphite hover:bg-paper disabled:opacity-30"
            >
              ↻
            </button>
          )}
        </div>
        <p className="truncate text-xs text-graphite">{file.size || "—"}</p>
        {!photo && !waiting && mockupState && <p className="truncate text-xs text-graphite/70">{mockupState}</p>}
        {!waiting && file.pdf && (
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold text-graphite underline-offset-4 hover:text-ink hover:underline">
            <a href={url(file.pdf)} download>
              PDF ↓
            </a>
            {file.svgs.map((f) => (
              <a key={f} href={url(f)} download>
                {label(f, "SVG")}
              </a>
            ))}
            {file.pngs.map((f) => (
              <a key={f} href={url(f)} download>
                {label(f, "PNG")}
              </a>
            ))}
            {photo && (
              <a href={url(photo)} download>
                Mockup ↓
              </a>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}

/** The brand book: its cover large, the other pages as a strip, and the PDF. */
function Brandbook({ book, slug, waiting }: { book: Status["brandbook"]; slug: string; waiting: boolean }) {
  const url = (f: string) => `/api/kits/${slug}/files/${f}?v=${encodeURIComponent(book.pages.length + (book.pdf ?? ""))}`;
  const [open, setOpen] = useState(0);
  const pages = book.pages;
  if (!pages.length)
    return <div className="shimmer grid aspect-[297/210] max-w-xl place-items-center rounded-2xl border border-line text-sm text-graphite">Hazırlanıyor…</div>;
  const shown = Math.min(open, pages.length - 1);
  return (
    <div className={`grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] ${waiting ? "opacity-50" : ""}`}>
      <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-[0_24px_50px_-30px_rgb(17_17_17/0.5)]">
        <AnimatePresence mode="wait" initial={false}>
          <motion.img
            key={pages[shown]}
            src={url(pages[shown])}
            alt={`Sayfa ${shown + 1}`}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.25 }}
            className="block aspect-[297/210] w-full"
          />
        </AnimatePresence>
      </div>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-3 gap-2">
          {pages.map((p, i) => (
            <button
              key={p}
              type="button"
              onClick={() => setOpen(i)}
              className={`overflow-hidden rounded-lg border bg-white transition ${i === shown ? "border-ink ring-2 ring-signal" : "border-line hover:border-graphite"}`}
              aria-label={`Sayfa ${i + 1}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url(p)} alt="" className="block aspect-[297/210] w-full" loading="lazy" />
            </button>
          ))}
        </div>
        {book.pdf && (
          <div className="mt-auto flex flex-wrap gap-3">
            <a href={url(book.pdf)} download className="rounded-full bg-ink px-5 py-3 text-sm font-semibold text-paper">
              PDF&apos;i indir ↓
            </a>
            <a href={url(book.pdf)} target="_blank" rel="noreferrer" className="rounded-full px-5 py-3 text-sm font-semibold ring-1 ring-line hover:bg-white">
              Yeni sekmede aç
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

const VARIANT_LABEL: Record<string, string> = {
  "": "Ana",
  "-transparent": "Şeffaf",
  "-mono": "Tek renk",
  "-reverse": "Ters (koyu zemin)",
};
const variantLabel = (f: string) => VARIANT_LABEL[f.split("/").pop()!.replace(/^(logo|mascot)|\.svg$/g, "")] ?? f.split("/").pop();

/** The palette-exact variants of an approved mark, on a checkerboard so transparency shows. */
function MarkSet({ title, files, slug, version, note = "palete birebir SVG" }: { title: string; files: string[]; slug: string; version?: string; note?: string }) {
  if (!files.length) return null;
  return (
    <div className="mb-8">
      <p className="mb-3 text-xs font-mono uppercase tracking-[0.06em] text-graphite">{title} · {note}</p>
      <StaggerGrid className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {files.map((f) => (
          <motion.figure
            key={f}
            variants={itemVariants}
            whileHover={{ y: -4 }}
            className="overflow-hidden rounded-2xl border border-line bg-[repeating-conic-gradient(#e9e5dc_0_25%,#fff_0_50%)] bg-[length:20px_20px]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/kits/${slug}/files/${f}?v=${version}`} alt={`${title}: ${variantLabel(f)}`} className="aspect-square w-full object-contain" />
            <figcaption className="flex items-center justify-between bg-white px-3 py-2 text-xs">
              <span>{variantLabel(f)}</span>
              <a href={`/api/kits/${slug}/files/${f}`} download className="font-semibold text-graphite underline-offset-4 hover:text-ink hover:underline">
                SVG ↓
              </a>
            </figcaption>
          </motion.figure>
        ))}
      </StaggerGrid>
    </div>
  );
}

/** Spending is always confirmed in a dialog that pops over the page. */
export function ConfirmDialog({
  pending,
  demo,
  provider,
  unit,
  busy,
  onConfirm,
  onCancel,
}: {
  pending?: Pending;
  demo: boolean;
  provider: string;
  unit: Status["unit"];
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const spend = unit.label === "USD" ? `${provider} hesabından ödenecek (liste fiyatı; kesin tutar ${provider} panelinde)` : `${provider} kredisi harcanacak`;
  useEffect(() => {
    if (!pending) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pending, onCancel]);
  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {pending && (
        <motion.div key="dialog" className="fixed inset-0 z-50 grid place-items-center p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <button type="button" aria-label="Vazgeç" onClick={onCancel} className="absolute inset-0 bg-ink/40 backdrop-blur-sm" />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={pending.label}
            initial={{ opacity: 0, scale: 0.85, y: 30 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            transition={pop}
            className="relative w-full max-w-md rounded-2xl bg-white p-7 shadow-2xl"
          >
            <p className="text-[11px] font-mono uppercase tracking-[0.06em] text-graphite">Onay</p>
            <p className="mt-2 font-display text-3xl font-medium tracking-[-0.03em]">{pending.label}</p>
            <div className="mt-5 flex items-baseline gap-2 rounded-2xl bg-paper px-5 py-4">
              {demo ? (
                <span className="text-sm">Demo modu: kredi harcanmaz, yer tutucu görseller üretilir.</span>
              ) : pending.credits !== undefined ? (
                <>
                  <span className="font-display text-4xl font-medium tracking-[-0.03em]">{money(pending.credits, unit)}</span>
                  <span className="text-sm text-graphite">
                    {spend}
                    {pending.jobs ? ` · ${pending.jobs} iş` : ""}
                  </span>
                </>
              ) : (
                <span className="text-sm">{spend}.</span>
              )}
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={onCancel} className="rounded-full px-5 py-2.5 font-medium text-graphite hover:bg-paper">
                Vazgeç
              </button>
              <motion.button
                type="button"
                autoFocus
                whileTap={{ scale: 0.95 }}
                onClick={onConfirm}
                disabled={busy}
                className="rounded-full bg-signal px-6 py-2.5 font-semibold text-ink disabled:opacity-40"
              >
                Onayla ve üret
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-2xl font-medium tracking-[-0.03em]">{title}</h2>
        {hint && <p className="text-sm text-graphite">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

const JOB_LABEL: Record<string, string> = { "app-icon": "Uygulama ikonu" };
const jobLabel = (id: string) => {
  if (JOB_LABEL[id]) return JOB_LABEL[id];
  if (id.startsWith("mockup-")) return parseDesignId(id.slice("mockup-".length))?.name ?? id;
  const [kind, n] = id.split("-");
  return `${kind === "mascot" ? "Maskot" : "Logo"} ${n}`;
};

function Tile({
  view: { job, record, upToDate },
  slug,
  running,
  busy,
  approved,
  onApprove,
  onRegenerate,
}: {
  view: JobView;
  slug: string;
  running: boolean;
  busy: boolean;
  approved?: boolean;
  onApprove?: () => void;
  onRegenerate: (v: JobView) => void;
}) {
  const inFlight = record?.status === "submitted";
  const failed = record?.status === "failed";
  const hasImage = record?.status === "completed" && record.file;
  const waiting = !hasImage && running && !failed;
  const canPick = !!onApprove && !!hasImage && upToDate && !approved && !running && !busy;
  const state = inFlight
    ? "Üretiliyor…"
    : failed
      ? "Hata"
      : hasImage && !upToDate
        ? "Eski: girdiler değişti"
        : hasImage
          ? undefined
          : running
            ? "Sırada"
            : "Henüz üretilmedi";

  return (
    <motion.div variants={itemVariants} className="relative">
      <motion.div
        whileHover={canPick ? { y: -4 } : undefined}
        className={`overflow-hidden rounded-2xl border bg-white transition-[border-color,box-shadow] ${
          approved ? "border-ink shadow-[0_0_0_3px_var(--signal),0_18px_40px_-18px_rgb(17_17_17/0.45)]" : "border-line"
        }`}
      >
        <button
          type="button"
          disabled={!canPick}
          onClick={onApprove}
          className="relative block aspect-square w-full bg-paper disabled:cursor-default"
          aria-label={canPick ? `${jobLabel(job.id)} seç` : jobLabel(job.id)}
        >
          <AnimatePresence mode="wait" initial={false}>
            {hasImage ? (
              <motion.img
                key={record!.updatedAt}
                src={`/api/kits/${slug}/files/${record!.file}?v=${encodeURIComponent(record!.updatedAt)}`}
                alt={jobLabel(job.id)}
                initial={{ opacity: 0, scale: 1.06, filter: "blur(10px) grayscale(0)" }}
                animate={{ opacity: upToDate ? 1 : 0.4, scale: 1, filter: upToDate ? "blur(0px) grayscale(0)" : "blur(0px) grayscale(1)" }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.5 }}
                className="absolute inset-0 h-full w-full object-cover"
              />
            ) : (
              <motion.span
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className={`absolute inset-0 grid place-items-center text-sm text-graphite ${waiting ? "shimmer" : ""}`}
              >
                {state}
              </motion.span>
            )}
          </AnimatePresence>
          {hasImage && state && <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-xs">{state}</span>}
        </button>
        <div className="flex items-center justify-between gap-2 px-4 py-3">
          <span className="truncate text-sm font-semibold">{jobLabel(job.id)}</span>
          <div className="flex shrink-0 gap-1">
            {hasImage && job.phase === "kit" && (
              <a
                href={`/api/kits/${slug}/files/${record!.file}`}
                download
                title="İndir"
                className="rounded-full px-2.5 py-1 text-sm text-graphite hover:bg-paper"
              >
                ↓
              </a>
            )}
            {hasImage && (
              <button
                type="button"
                title="Yeniden üret"
                disabled={running || busy}
                onClick={() => onRegenerate({ job, record, upToDate })}
                className="rounded-full px-2.5 py-1 text-sm text-graphite hover:bg-paper disabled:opacity-30"
              >
                ↻
              </button>
            )}
            {canPick && (
              <button type="button" onClick={onApprove} className="rounded-full bg-ink px-3 py-1 text-sm font-semibold text-paper">
                Seç
              </button>
            )}
          </div>
        </div>
        {failed && <p className="border-t border-line px-4 py-2 text-xs text-graphite">{record!.error}</p>}
      </motion.div>
      <AnimatePresence>
        {approved && (
          <motion.span
            initial={{ scale: 0, rotate: -60 }}
            animate={{ scale: 1, rotate: 0 }}
            exit={{ scale: 0, rotate: 60 }}
            transition={pop}
            className="pointer-events-none absolute -right-2 -top-2 z-10 grid h-9 min-w-9 place-items-center rounded-full bg-signal px-2 text-sm font-bold text-ink shadow-md ring-4 ring-paper"
          >
            ✓
          </motion.span>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

/** The digital deliverables: a preview per application and its main files. */
export function DigitalGrid({ outputs, slug, waiting, version }: { outputs: KitStatus["digital"]["outputs"]; slug: string; waiting?: boolean; version?: string }) {
  if (!outputs.length) return <p className="text-sm text-graphite">{waiting ? "Hazırlanıyor…" : "Henüz dijital dosya yok."}</p>;
  const file = (f: string) => `/api/kits/${slug}/files/${f}`;
  // Main files first: the vector, the document and the tokens; icons sizes are many, so only the key ones.
  const key = (files: string[]) => files.filter((f) => /\.(pdf|ico|css|json|webmanifest|html)$|og-image\.png|AppIcon-1024|components\.png|\.svg$/.test(f)).slice(0, 6);
  return (
    <div className={`grid gap-5 md:grid-cols-2 ${waiting ? "opacity-60" : ""}`}>
      {outputs.map((o) => (
        <div key={o.id} className="flex flex-col rounded-2xl border border-line bg-white p-5">
          <div className="checker flex h-48 items-center justify-center gap-3 overflow-hidden rounded-2xl p-3">
            {o.previews.slice(0, 3).map((p) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={p} src={`${file(p)}?v=${version ?? ""}`} alt={o.name} className="max-h-full min-w-0 rounded-md object-contain shadow-md" style={{ maxWidth: `${100 / Math.min(3, o.previews.length)}%` }} />
            ))}
          </div>
          <p className="mt-4 font-display text-xl font-medium tracking-[-0.03em]">{o.name}</p>
          <p className="text-sm text-graphite">
            {o.size} · {o.files.length} dosya
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {key(o.files).map((f) => (
              <a key={f} href={file(f)} download className="rounded-full bg-paper px-3 py-1.5 text-xs font-semibold ring-1 ring-line hover:bg-white">
                {f.split("/").pop()} ↓
              </a>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
