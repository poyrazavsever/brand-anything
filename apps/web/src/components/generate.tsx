"use client";

import type { StoredLogo } from "./logo-step";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { APPLICATIONS, designId, designsOf, parseDesignId, type ApprovalSlot, type BrandSpec } from "@brand-anything/core";
import type { JobView, KitStatus } from "@brand-anything/providers";
import { StaggerGrid, itemVariants, pop } from "./motion-kit";
import { Icon } from "./shell";
import { Button, ButtonLink, IconButton, Menu, ProviderMark, Segmented, chipClass, menuRow } from "./ui";

type RunInfo = { running: boolean; log: string[]; error?: string; finishedAt?: string; result?: { revoked: ApprovalSlot[]; failed: { id: string; error: string }[] } };
export type Status = KitStatus & {
  run: RunInfo;
  provider: "higgsfield" | "fal" | "replicate" | "demo";
  providerLabel: string;
  /** The kit already has images from this provider, so it stays. */
  providerLocked: boolean;
  providers: { id: "higgsfield" | "fal" | "replicate"; label: string; ready: boolean; note: string }[];
  unit: { label: string; approximate?: boolean };
};

/** An estimate in the provider's unit: "34,5 kredi", or "≈ $0.42". */
export function money(n: number, unit: Status["unit"]): string {
  if (unit.label !== "USD") return `${n.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ${unit.label}`;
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

type Tab = "identity" | "products" | "digital" | "book";

export function GenerateStep({ spec, logo }: { spec: BrandSpec; logo?: StoredLogo }) {
  const [status, setStatus] = useState<Status>();
  const [priced, setPriced] = useState<{ key: string; estimate?: Estimate }>();
  const [error, setError] = useState<string>();
  const [confirm, setConfirm] = useState<Pending>();
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Tab>();
  const [onlyMissing, setOnlyMissing] = useState(false);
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
  const planKey = status && !running ? status.provider + status.jobs.map((j) => `${j.job.id}:${j.upToDate}`).join(",") : "";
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
  const credits = estimate && estimate !== "loading" ? estimate.total : undefined;
  const jobsToRun = estimate && estimate !== "loading" ? Object.keys(estimate.perJob).length : undefined;
  const approvedId = (slot: ApprovalSlot) => status.spec.approvals[slot];
  const done = (j: JobView) => j.record?.status === "completed" && j.upToDate;
  const candidates = [...logos, ...mascots];
  const existing = !!status.spec.existingLogo;
  const demo = status.provider === "demo";
  const choosing = pending.length > 0 && candidates.some((l) => l.upToDate && l.record?.status === "completed");
  const complete = !pending.length && kitJobs.length > 0 && kitJobs.every(done);
  const stages = [
    { title: existing && !mascots.length ? "Logon hazır" : "Adaylar", done: existing && !mascots.length ? status.logoSet.length > 0 : candidates.length > 0 && candidates.every(done) },
    ...(existing && !mascots.length ? [] : [{ title: "Seçim", done: !pending.length }]),
    { title: `Kit ${kitJobs.filter(done).length}/${kitJobs.length || mockupCount + 1}`, done: complete },
  ];
  const now = stages.findIndex((s) => !s.done);

  const names = pending.map((s) => SLOT_LABEL[s]).join(" ve ");
  const Names = names && names[0].toLocaleUpperCase("tr") + names.slice(1);
  const headline = running ? "Üretiliyor" : choosing ? `${Names} seç` : pending.length ? `${Names} adaylarını üret` : complete ? "Kitin hazır" : "Kitini tamamla";
  const sub = running
    ? "Sayfayı kapatabilirsin, üretim arka planda sürer."
    : choosing
      ? "Beğendiğini seç; ikon ve mockup'lar onun üzerine kurulur."
      : pending.length
        ? "Önce adaylar üretilir, birini seçersin, sonra kit tamamlanır."
        : complete
          ? "Her şey güncel. Kiti açıp gezebilir ya da indirebilirsin."
          : "Eksik görselleri üret. Baskı dosyaları ve kılavuz zaten ücretsiz hazırlanıyor.";

  /** Asks the price first; nothing is generated before the dialog is confirmed. */
  const regenerate = (j: JobView) =>
    act(async () => {
      const body = { only: [j.job.id], force: j.upToDate };
      const e = await api<Estimate>(`/api/kits/${status.slug}/estimate`, body);
      setConfirm({ label: `${jobLabel(j.job.id)} ${j.record?.status === "completed" ? "yeniden üretilsin mi?" : "üretilsin mi?"}`, credits: e.total, jobs: Object.keys(e.perJob).length, body });
    });
  const choose = (provider: string) => act(async () => setStatus(await api<Status>(`/api/kits/${status.slug}/provider`, { provider })));
  const tileProps = { slug: status.slug, running, busy, onRegenerate: regenerate };

  const designs = status.print.printable.flatMap((app) => designsOf(status.spec, app).map((_, i) => designId(app, i)));
  const mockupOf = (id: string) => kitJobs.find((j) => j.job.artwork === id);
  const missing = designs.filter((id) => mockupOf(id) && !done(mockupOf(id)!));
  const icons = kitJobs.filter((j) => !j.job.artwork);
  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "identity", label: pending.length && !existing ? "Adaylar" : "Logo ve ikon" },
    ...(!pending.length && designs.length ? [{ id: "products" as const, label: "Ürünler", count: designs.length }] : []),
    ...(!pending.length && status.digital.ready && status.digital.selected.length ? [{ id: "digital" as const, label: "Dijital", count: status.digital.selected.length }] : []),
    ...(!pending.length && status.brandbook.ready ? [{ id: "book" as const, label: "Kılavuz" }] : []),
  ];
  const shownTab = tabs.some((t) => t.id === tab) ? tab! : !pending.length && designs.length ? "products" : "identity";
  const failed = running ? undefined : (status.run.error ?? status.run.result?.failed[0]?.error);

  return (
    <div>
      {/* ── What happens now ───────────────────────────────────────── */}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <h1 className="font-display text-[28px] font-medium leading-tight tracking-[-0.035em] md:text-[32px]">{headline}</h1>
          <p className="mt-2 text-[15px] text-graphite">{sub}</p>
        </div>
        {!pending.length && (
          <div className="flex gap-2">
            <ButtonLink icon="download" href={`/api/kits/${status.slug}/export`} download>İndir</ButtonLink>
            <ButtonLink icon="open" href={`/kits/${status.slug}`} look={complete ? "primary" : "outline"}>Kiti aç</ButtonLink>
          </div>
        )}
      </div>

      <RunBar
        status={status}
        running={running}
        busy={busy}
        demo={demo}
        estimate={estimate}
        label={pending.length ? "Adayları üret" : "Üret"}
        onProvider={choose}
        onRun={() => setConfirm({ label: pending.length ? "Adaylar üretilsin mi?" : "Kit üretilsin mi?", credits, jobs: jobsToRun, body: {} })}
      />

      {demo && (
        <p className="mt-3 flex items-start gap-2.5 rounded-2xl bg-signal/10 px-4 py-3 text-[13.5px] leading-relaxed">
          <Icon name="alert" className="mt-[3px]" />
          <span>
            <b className="font-medium">Demo stüdyosundasın.</b> Buradaki logo, maskot ve mockup&apos;lar örnek şekillerdir, gerçek tasarım değil. Gerçeğini üretmek için stüdyoyu{" "}
            <code className="font-mono text-[12.5px]">pnpm dev</code> ile aç.
          </span>
        </p>
      )}
      {(error || failed) && (
        <p role="alert" className="mt-3 flex items-start gap-2.5 rounded-2xl bg-signal/10 px-4 py-3 text-[13.5px] leading-relaxed">
          <Icon name="alert" className="mt-[3px]" />
          <span>
            {error ?? failed}
            {status.provider === "higgsfield" && /CLI|auth|login/i.test(error ?? failed ?? "") && (
              <> Terminalde <code className="font-mono text-[12.5px]">higgsfield auth login</code> çalıştırıp yeniden dene.</>
            )}
          </span>
        </p>
      )}
      {status.run.result?.revoked.length ? (
        <p className="mt-3 rounded-2xl bg-paper px-4 py-3 text-[13.5px] ring-1 ring-inset ring-line">
          Seçtiğin {status.run.result.revoked.map((s) => SLOT_LABEL[s]).join(", ")} yeniden üretildi, tekrar seçmen gerekiyor.
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap items-start justify-between gap-x-6 gap-y-2 px-1 text-[13px]">
        <ol className="flex flex-wrap items-center gap-2 text-graphite">
          {stages.map((s, i) => (
            <li key={i} className={`flex items-center gap-1.5 ${i === now ? "text-ink" : ""}`}>
              {i > 0 && <span className="mr-0.5 h-px w-5 bg-line" />}
              {s.done ? <Icon name="check" size={13} className="text-done" /> : <span className={`h-1.5 w-1.5 rounded-full ${i === now ? "bg-signal" : "bg-stock"}`} />}
              {s.title}
            </li>
          ))}
        </ol>
        {status.run.log.length > 0 && (
          <details className="group max-w-full text-graphite open:w-full">
            <summary className="cursor-pointer list-none hover:text-ink [&::-webkit-details-marker]:hidden">
              <span className="group-open:hidden">Üretim günlüğü</span>
              <span className="hidden group-open:inline">Günlüğü gizle</span>
            </summary>
            <pre className="mt-2 max-h-48 overflow-auto rounded-2xl bg-paper p-4 font-mono text-xs leading-relaxed text-ink ring-1 ring-inset ring-line">{status.run.log.slice(-40).join("\n")}</pre>
          </details>
        )}
      </div>

      {/* ── The kit, by kind ───────────────────────────────────────── */}
      <div className={`mt-12 flex flex-wrap items-center justify-between gap-3 ${tabs.length > 1 ? "mb-6" : ""}`}>
        {tabs.length > 1 && <Segmented label="Kitin bölümleri" value={shownTab} options={tabs} onChange={setTab} />}
        {shownTab === "products" && missing.length > 0 && missing.length < designs.length && (
          <button type="button" aria-pressed={onlyMissing} onClick={() => setOnlyMissing((o) => !o)} className={chipClass(onlyMissing)}>
            Mockup&apos;ı eksik {missing.length}
          </button>
        )}
      </div>

      {shownTab === "identity" && (
        <div className="grid gap-12">
          {existing ? (
            <Section title="Logon" hint="Yüklediğin logo, kendi renkleriyle.">
              {status.logoSet.length ? (
                <MarkSet title="Logo" files={status.logoSet} slug={status.slug} version={status.spec.existingLogo?.hash} />
              ) : (
                <p className="text-[14px] text-graphite">{status.spec.existingLogo?.file ? "Logo seti hazırlanıyor…" : "Logo dosyası bu tarayıcıda yok. Mevcut logo adımında yeniden yükle."}</p>
              )}
            </Section>
          ) : (
            <>
              {status.logoSet.length > 0 && (
                <Section title="Logo seti" hint="Seçtiğin logo, palete birebir oturtuldu.">
                  <MarkSet title="Logo" files={status.logoSet} slug={status.slug} version={status.spec.approvals.logo} />
                </Section>
              )}
              <Section title="Logo adayları" hint={approvedId("logo") ? "Fikrini değiştirirsen başka birini seç." : undefined}>
                <StaggerGrid className="grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-3">
                  {logos.map((j) => (
                    <Tile key={j.job.id} view={j} {...tileProps} approved={approvedId("logo") === j.job.id} onApprove={() => approveJob(j.job.id)} />
                  ))}
                </StaggerGrid>
              </Section>
            </>
          )}
          {status.mascotSet.length > 0 && (
            <Section title="Maskot seti">
              <MarkSet title="Maskot" files={status.mascotSet} slug={status.slug} version={status.spec.approvals.mascot} />
            </Section>
          )}
          {mascots.length > 0 && (
            <Section title="Maskot adayları" hint={approvedId("mascot") ? "Fikrini değiştirirsen başka birini seç." : "Uygulama ikonunda da bu karakter kullanılır."}>
              <StaggerGrid className="grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-3">
                {mascots.map((j) => (
                  <Tile key={j.job.id} view={j} {...tileProps} approved={approvedId("mascot") === j.job.id} onApprove={() => approveJob(j.job.id)} />
                ))}
              </StaggerGrid>
            </Section>
          )}
          {pending.length > 0 ? (
            <p className="flex items-center gap-2.5 text-[14px] text-graphite">
              <Icon name="lock" />
              {Names} seçilince uygulama ikonu ve {mockupCount} mockup açılır.
            </p>
          ) : (
            icons.length > 0 && (
              <Section title={icons.length > 1 ? "İkon ve sunum" : "İkon"}>
                <StaggerGrid className="grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-4">
                  {icons.map((j) => (
                    <Tile key={j.job.id} view={j} {...tileProps} vector={j.job.id === "app-icon" ? status.iconVector : undefined} />
                  ))}
                </StaggerGrid>
              </Section>
            )
          )}
        </div>
      )}

      {shownTab === "products" &&
        (printError ? (
          <p className="rounded-2xl bg-signal/10 px-4 py-3 text-sm">Baskı dosyaları hazırlanamadı: {printError}</p>
        ) : (
          <StaggerGrid key={String(onlyMissing)} className="grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-3 lg:grid-cols-4">
            {(onlyMissing && missing.length ? missing : designs).map((id) => (
              <PrintCard
                key={id}
                file={status.print.files.find((f) => f.id === id) ?? { id, name: parseDesignId(id)?.name ?? id, size: "", pdf: "", svgs: [], pngs: [] }}
                mockup={mockupOf(id)}
                waiting={(printing && printNeeded) || !status.print.upToDate}
                {...tileProps}
              />
            ))}
          </StaggerGrid>
        ))}
      {shownTab === "digital" && <DigitalGrid outputs={status.digital.outputs} slug={status.slug} waiting={printing && printNeeded} version={status.digital.version} />}
      {shownTab === "book" && <Brandbook book={status.brandbook} slug={status.slug} waiting={printing && bookNeeded} />}

      <ConfirmDialog pending={confirm} demo={demo} provider={status.provider} providerLabel={status.providerLabel} unit={status.unit} busy={busy} onConfirm={() => confirm && start(confirm)} onCancel={cancel} />
    </div>
  );
}

/** "1 ikon, 11 mockup" */
function kinds(ids: string[]) {
  const n = { logo: 0, maskot: 0, ikon: 0, mockup: 0 };
  for (const id of ids) n[id.startsWith("logo-") ? "logo" : id.startsWith("mascot-") ? "maskot" : id === "app-icon" ? "ikon" : "mockup"]++;
  return Object.entries(n)
    .filter(([, v]) => v)
    .map(([k, v]) => `${v} ${k}`)
    .join(", ");
}

/** One line that says who makes the images, how many, for how much, and starts them. */
function RunBar({
  status,
  running,
  busy,
  demo,
  estimate,
  label,
  onProvider,
  onRun,
}: {
  status: Status;
  running: boolean;
  busy: boolean;
  demo: boolean;
  estimate: Estimate | "loading" | undefined;
  label: string;
  onProvider: (id: string) => void;
  onRun: () => void;
}) {
  const ids = estimate && estimate !== "loading" ? Object.keys(estimate.perJob) : [];
  const total = estimate && estimate !== "loading" ? estimate.total : undefined;
  const ready = status.jobs.filter((j) => j.upToDate && j.record?.status === "completed").length;
  const active = status.jobs.filter((j) => j.record?.status === "submitted").map((j) => jobLabel(j.job.id));
  const switchable = !status.providerLocked && !running && status.providers.length > 1;
  const who = (
    <>
      <ProviderMark id={status.provider} size={36} />
      <span className="min-w-0 text-left leading-tight">
        <span className="block text-[14px] font-medium">{status.providerLabel}</span>
        <span className="block text-[12.5px] text-graphite">{demo ? "Yer tutucu görseller" : "Görsel üretimi"}</span>
      </span>
    </>
  );
  return (
    <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-[20px] bg-white p-2.5 shadow-[0_0_0_1px_var(--line),0_12px_32px_-24px_rgb(0_0_0/0.35)] sm:flex-nowrap">
      {switchable ? (
        <Menu
          className="w-[290px]"
          trigger={(open, toggle) => (
            <button type="button" onClick={toggle} aria-expanded={open} disabled={busy} className="flex items-center gap-3 rounded-[13px] py-1 pl-1 pr-3 transition-colors hover:bg-paper">
              {who}
              <Icon name="chevron" size={13} className="ml-1 text-graphite" />
            </button>
          )}
        >
          {status.providers.map((p) => (
            <button key={p.id} type="button" disabled={!p.ready} onClick={() => onProvider(p.id)} className={`${menuRow} disabled:pointer-events-none`}>
              <span className={p.ready ? "" : "opacity-40 grayscale"}><ProviderMark id={p.id} size={30} /></span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className={`block font-medium ${p.ready ? "" : "text-graphite"}`}>{p.label}</span>
                <span className="block text-[12px] text-graphite">{p.note}</span>
              </span>
              {p.id === status.provider && <Icon name="check" />}
            </button>
          ))}
        </Menu>
      ) : (
        <div className="flex items-center gap-3 py-1 pl-1" title={status.providerLocked && !demo ? "Kitin görselleri bu sağlayıcıyla üretildi; kit boyunca aynı kalır." : undefined}>
          {who}
        </div>
      )}
      <span className="hidden h-8 w-px shrink-0 bg-line sm:block" />

      {running ? (
        <div className="min-w-0 flex-1 basis-full px-1 pb-1 sm:basis-auto sm:px-0 sm:pb-0 sm:pr-3" role="status">
          <div className="flex items-baseline justify-between gap-3 text-[14px]">
            <span className="truncate font-medium">{active.length ? active.slice(0, 2).join(", ") + (active.length > 2 ? ` ve ${active.length - 2} görsel daha` : "") : "Başlıyor…"}</span>
            <span className="shrink-0 tabular-nums text-[13px] text-graphite">{ready} / {status.jobs.length}</span>
          </div>
          <span className="mt-2 block h-1 overflow-hidden rounded-full bg-line">
            <motion.span className="block h-full rounded-full bg-signal" initial={false} animate={{ width: `${(ready / Math.max(1, status.jobs.length)) * 100}%` }} transition={pop} />
          </span>
        </div>
      ) : (
        <>
          <p className="min-w-0 flex-1 leading-tight max-sm:order-2 max-sm:basis-1/2 max-sm:pl-1.5">
            <span className="block truncate text-[14px] font-medium">
              {estimate === "loading" ? "Fiyat hesaplanıyor…" : total === undefined ? "Fiyat alınamadı" : ids.length ? kinds(ids) : status.pending.length ? "Seçimini bekliyor" : "Üretilecek bir şey yok"}
            </span>
            <span className="block truncate text-[12.5px] text-graphite">
              {ids.length ? (demo ? "Demo modunda ücretsiz" : status.unit.label === "USD" ? "Tahmini liste fiyatı" : "Onaylamadan harcanmaz") : total === undefined ? "" : status.pending.length ? "Fiyatı seçimden sonra görürsün" : "Bütün görseller güncel"}
            </span>
          </p>
          {total !== undefined && ids.length > 0 && !demo && <span className="shrink-0 text-[17px] font-medium tabular-nums tracking-[-0.02em] max-sm:order-1 max-sm:ml-auto max-sm:pr-2">{money(total, status.unit)}</span>}
          {(estimate === "loading" || ids.length > 0) && (
            <Button look="primary" className="mr-1 !h-10 !px-6 max-sm:order-3" disabled={busy || !ids.length} onClick={onRun}>
              {label}
            </Button>
          )}
        </>
      )}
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
  const part = (f: string, ext: string) => (file.svgs.length > 1 ? `${ext}, ${f.split("-").pop()!.replace(/\.\w+$/, "")}` : ext);
  const downloads = [
    ...(photo ? [{ f: photo, label: "Mockup" }] : []),
    ...(file.pdf ? [{ f: file.pdf, label: "Baskı PDF" }] : []),
    ...file.svgs.map((f) => ({ f, label: part(f, "SVG") })),
    ...file.pngs.map((f) => ({ f, label: part(f, "PNG") })),
  ];
  const state =
    record?.status === "submitted" && running
      ? "Üretiliyor"
      : record?.status === "failed"
        ? "Üretilemedi"
        : photo && !fresh
          ? "Tasarım değişti"
          : undefined;

  return (
    <motion.div variants={itemVariants} className="group">
      <div className="relative aspect-square overflow-hidden rounded-2xl bg-paper">
        {waiting ? (
          <span className="shimmer absolute inset-0 grid place-items-center text-[13px] text-graphite">Hazırlanıyor…</span>
        ) : shown === "mockup" && photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`${url(photo)}?v=${encodeURIComponent(record!.updatedAt)}`} alt={`${file.name} mockup'ı`} loading="lazy" className={`absolute inset-0 h-full w-full object-cover ${fresh ? "" : "opacity-50 grayscale"}`} />
        ) : (
          design && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`${url(design)}?v=${encodeURIComponent(file.size + file.pdf)}`} alt={`${file.name} tasarımı`} loading="lazy" className="absolute inset-0 h-full w-full object-contain p-8 drop-shadow-[0_6px_14px_rgb(0_0_0/0.16)]" />
          )
        )}
        <span className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-black/[0.07]" />
        {state && <span className="absolute left-2.5 top-2.5 rounded-full bg-white/95 px-2.5 py-1 text-[12px] font-medium shadow-sm">{state}</span>}
        {!waiting && photo && (
          <div className="absolute bottom-2.5 left-2.5 flex rounded-full bg-white/95 p-0.5 text-[12px] font-medium opacity-0 shadow-sm transition-opacity focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
            {(["mockup", "design"] as const).map((v) => (
              <button key={v} type="button" aria-pressed={shown === v} onClick={() => setView(v)} className={`rounded-full px-2.5 py-1 ${shown === v ? "bg-ink text-paper" : "text-graphite hover:text-ink"}`}>
                {v === "mockup" ? "Mockup" : "Tasarım"}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="mt-2 flex items-center gap-1">
        <div className="min-w-0 flex-1 leading-snug">
          <p className="truncate text-[14px] font-medium">{file.name}</p>
          <p className="truncate text-[12.5px] text-graphite" title={file.size}>{file.size.split(" · ")[0] || "Ölçü hazırlanıyor"}</p>
        </div>
        {mockup && !waiting && <IconButton icon={photo ? "refresh" : "plus"} label={photo ? "Mockup'ı yeniden üret" : "Mockup üret"} disabled={running || busy} onClick={() => onRegenerate(mockup)} />}
        {!waiting && downloads.length > 0 && (
          <Menu align="right" className="w-44" trigger={(open, toggle) => <IconButton icon="download" label="Dosyaları indir" aria-expanded={open} onClick={toggle} />}>
            {downloads.map((d) => (
              <a key={d.f} href={url(d.f)} download className={menuRow}>
                {d.label}
              </a>
            ))}
          </Menu>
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
              className={`overflow-hidden rounded-lg border bg-white transition ${i === shown ? "border-ink ring-1 ring-ink" : "border-line hover:border-graphite"}`}
              aria-label={`Sayfa ${i + 1}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url(p)} alt="" className="block aspect-[297/210] w-full" loading="lazy" />
            </button>
          ))}
        </div>
        {book.pdf && (
          <div className="mt-auto flex flex-wrap gap-3">
            <ButtonLink look="primary" icon="download" href={url(book.pdf)} download>PDF&apos;i indir</ButtonLink>
            <ButtonLink icon="open" href={url(book.pdf)} target="_blank" rel="noreferrer">Yeni sekmede aç</ButtonLink>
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
  "-reverse": "Koyu zemin",
};
const variantLabel = (f: string) => VARIANT_LABEL[f.split("/").pop()!.replace(/^(logo|mascot)|\.svg$/g, "")] ?? f.split("/").pop();

/** The variants of an approved mark; transparent ones sit on a checkerboard. */
function MarkSet({ title, files, slug, version }: { title: string; files: string[]; slug: string; version?: string }) {
  return (
    <StaggerGrid className="grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-4">
      {files.map((f) => (
        <motion.figure key={f} variants={itemVariants}>
          <div className={`relative aspect-[4/3] overflow-hidden rounded-2xl ring-1 ring-inset ring-black/[0.07] ${/-(transparent|mono)\./.test(f) ? "checker" : "bg-white"}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/kits/${slug}/files/${f}?v=${version}`} alt={`${title}: ${variantLabel(f)}`} className="absolute inset-0 h-full w-full object-contain p-5" />
          </div>
          <figcaption className="mt-2 flex items-center justify-between text-[14px] font-medium">
            {variantLabel(f)}
            <ButtonLink look="ghost" size="sm" icon="download" href={`/api/kits/${slug}/files/${f}`} download>SVG</ButtonLink>
          </figcaption>
        </motion.figure>
      ))}
    </StaggerGrid>
  );
}

/** Spending is always confirmed in a dialog that pops over the page. */
export function ConfirmDialog({
  pending,
  demo,
  provider,
  providerLabel,
  unit,
  busy,
  onConfirm,
  onCancel,
}: {
  pending?: Pending;
  demo: boolean;
  provider: string;
  providerLabel: string;
  unit: Status["unit"];
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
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
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="relative w-full max-w-[420px] rounded-3xl bg-white p-6 shadow-2xl"
          >
            <p className="font-display text-[22px] font-medium leading-snug tracking-[-0.03em]">{pending.label}</p>
            <div className="mt-5 flex items-center gap-3 rounded-2xl bg-paper p-3 pr-4 ring-1 ring-inset ring-line">
              <ProviderMark id={provider} size={36} />
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block text-[14px] font-medium">{providerLabel}</span>
                <span className="block text-[12.5px] text-graphite">{pending.jobs ? `${pending.jobs} görsel` : "Görsel üretimi"}</span>
              </span>
              <span className="text-[17px] font-medium tabular-nums tracking-[-0.02em]">{demo ? "Ücretsiz" : pending.credits !== undefined ? money(pending.credits, unit) : ""}</span>
            </div>
            <p className="mt-3 text-[13px] leading-relaxed text-graphite">
              {demo
                ? "Demo modu yer tutucu görseller üretir."
                : unit.label === "USD"
                  ? `Tutar ${providerLabel} hesabından düşer. Bu bir liste fiyatı tahmini; kesin tutarı ${providerLabel} panelinde görürsün.`
                  : `Kredi ${providerLabel} hesabından düşer.`}
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <Button look="ghost" onClick={onCancel}>Vazgeç</Button>
              <Button look="primary" autoFocus disabled={busy} onClick={onConfirm}>Onayla ve üret</Button>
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
      <div className="mb-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="text-[17px] font-medium tracking-[-0.02em]">{title}</h2>
        {hint && <p className="text-[13.5px] text-graphite">{hint}</p>}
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
  vector,
  onApprove,
  onRegenerate,
}: {
  view: JobView;
  slug: string;
  running: boolean;
  busy: boolean;
  approved?: boolean;
  /** SVG copy of the image, when there is one. */
  vector?: string;
  onApprove?: () => void;
  onRegenerate: (v: JobView) => void;
}) {
  const inFlight = record?.status === "submitted";
  const failed = record?.status === "failed";
  const hasImage = record?.status === "completed" && record.file;
  const waiting = !hasImage && running && !failed;
  const canPick = !!onApprove && !!hasImage && upToDate && !approved && !running && !busy;
  const state = inFlight
    ? "Üretiliyor"
    : failed
      ? "Hata"
      : hasImage && !upToDate
        ? "Özet değişti"
        : hasImage
          ? undefined
          : running
            ? "Sırada"
            : "Henüz üretilmedi";

  return (
    <motion.div variants={itemVariants}>
      <button
        type="button"
        disabled={!canPick}
        onClick={onApprove}
        className={`relative block aspect-square w-full overflow-hidden rounded-2xl bg-paper transition-shadow disabled:cursor-default ${approved ? "shadow-[0_0_0_2px_#fff,0_0_0_4px_var(--ink)]" : canPick ? "hover:shadow-[0_0_0_2px_#fff,0_0_0_4px_var(--stock)]" : ""}`}
        aria-label={canPick ? `${jobLabel(job.id)} seç` : jobLabel(job.id)}
      >
        <AnimatePresence mode="wait" initial={false}>
          {hasImage ? (
            <motion.img
              key={record!.updatedAt}
              src={`/api/kits/${slug}/files/${record!.file}?v=${encodeURIComponent(record!.updatedAt)}`}
              alt={jobLabel(job.id)}
              initial={{ opacity: 0 }}
              animate={{ opacity: upToDate ? 1 : 0.45 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4 }}
              className={`absolute inset-0 h-full w-full object-cover ${upToDate ? "" : "grayscale"}`}
            />
          ) : (
            <motion.span key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className={`absolute inset-0 grid place-items-center text-[13px] text-graphite ${waiting ? "shimmer" : ""}`}>
              {state}
            </motion.span>
          )}
        </AnimatePresence>
        <span className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-black/[0.07]" />
        {hasImage && (state || approved) && (
          <span className={`absolute left-2.5 top-2.5 flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-medium shadow-sm ${state ? "bg-white/95" : "bg-ink text-paper"}`}>
            {state ?? (
              <>
                <Icon name="check" size={12} /> Seçildi
              </>
            )}
          </span>
        )}
      </button>
      <div className="mt-2 flex h-8 items-center gap-1">
        <span className="min-w-0 flex-1 truncate text-[14px] font-medium">{jobLabel(job.id)}</span>
        {(hasImage || job.phase === "kit" || failed) && (
          <IconButton icon={hasImage || failed ? "refresh" : "plus"} label={hasImage || failed ? "Yeniden üret" : "Üret"} disabled={running || busy} onClick={() => onRegenerate({ job, record, upToDate })} />
        )}
        {hasImage && job.phase === "kit" && !vector && <ButtonLink look="ghost" size="sm" icon="download" href={`/api/kits/${slug}/files/${record!.file}`} download>PNG</ButtonLink>}
        {hasImage && vector && (
          <Menu align="right" className="w-32" trigger={(open, toggle) => <IconButton icon="download" label="Dosyaları indir" aria-expanded={open} onClick={toggle} />}>
            <a href={`/api/kits/${slug}/files/${record!.file}`} download className={menuRow}>PNG</a>
            <a href={`/api/kits/${slug}/files/${vector}`} download className={menuRow}>SVG</a>
          </Menu>
        )}
        {canPick && <Button look="primary" size="sm" onClick={onApprove}>Seç</Button>}
      </div>
      {failed && <p className="mt-1 text-[12.5px] leading-snug text-graphite">{record!.error}</p>}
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
    <div className={`grid gap-x-4 gap-y-8 md:grid-cols-2 ${waiting ? "opacity-60" : ""}`}>
      {outputs.map((o) => (
        <div key={o.id}>
          <div className="flex h-56 items-center justify-center gap-4 overflow-hidden rounded-2xl bg-paper p-6 ring-1 ring-inset ring-black/[0.07]">
            {o.previews.slice(0, 3).map((p) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={p} src={`${file(p)}?v=${version ?? ""}`} alt={o.name} className="max-h-full min-w-0 rounded-md object-contain shadow-[0_6px_18px_-6px_rgb(0_0_0/0.3)]" style={{ maxWidth: `${100 / Math.min(3, o.previews.length)}%` }} />
            ))}
          </div>
          <div className="mt-2 flex items-center gap-3">
            <div className="min-w-0 flex-1 leading-snug">
              <p className="truncate text-[14px] font-medium">{o.name}</p>
              <p className="truncate text-[12.5px] text-graphite">{o.size}, {o.files.length} dosya</p>
            </div>
            <Menu align="right" className="w-56" trigger={(open, toggle) => <Button size="sm" icon="download" aria-expanded={open} onClick={toggle}>İndir</Button>}>
              {key(o.files).map((f) => (
                <a key={f} href={file(f)} download className={`${menuRow} truncate`}>
                  {f.split("/").pop()}
                </a>
              ))}
            </Menu>
          </div>
        </div>
      ))}
    </div>
  );
}
