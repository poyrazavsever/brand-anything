"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { APPLICATIONS, type ApprovalSlot, type BrandSpec } from "@brand-anything/core";
import type { JobView, KitStatus } from "@brand-anything/providers";

type RunInfo = { running: boolean; log: string[]; error?: string; finishedAt?: string; result?: { revoked: ApprovalSlot[]; failed: { id: string; error: string }[] } };
type Status = KitStatus & { run: RunInfo; provider: "higgsfield" | "demo" };
type Estimate = { total: number; perJob: Record<string, number>; cached: string[] };
type Pending = { label: string; credits?: number; body: { only?: string[]; force?: boolean } };

async function api<T>(url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `İstek başarısız (${res.status})`);
  return data as T;
}

const SLOT_LABEL: Record<ApprovalSlot, string> = { logo: "logo", mascot: "maskot" };

export function GenerateStep({ spec }: { spec: BrandSpec }) {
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
    api<Status>("/api/kits", { spec })
      .then((s) => live && setStatus(s))
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [spec]);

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

  const approveJob = (jobId: string) => act(async () => setStatus(await api<Status>(`/api/kits/${slug}/approve`, { jobId })));

  const byStage = (stage: string) => status?.jobs.filter((j) => j.job.stage === stage) ?? [];
  const logos = byStage("logo");
  const mascots = byStage("mascot");
  const kitJobs = status?.jobs.filter((j) => j.job.phase === "kit") ?? [];
  const mockupCount = useMemo(
    () => spec.applications.filter((id) => APPLICATIONS.find((a) => a.id === id && a.group !== "digital")).length,
    [spec.applications],
  );

  if (!status)
    return (
      <Panel>
        <p className="text-graphite">{error ? `Kit açılamadı: ${error}` : "Kit hazırlanıyor…"}</p>
      </Panel>
    );

  const pending = status.pending;
  const phaseLabel = pending.length ? "Adayları üret" : "Kiti üret";
  const credits = estimate && estimate !== "loading" ? estimate.total : undefined;
  const nothingToDo = credits === 0;
  const approvedId = (slot: ApprovalSlot) => status.spec.approvals[slot];
  const tileProps = { slug: status.slug, running, busy, onRegenerate: (j: JobView) => setConfirm({ label: `${j.job.id} yeniden üretilsin`, body: { only: [j.job.id], force: true } }) };

  return (
    <div className="grid gap-8">
      {/* ── Action panel ───────────────────────────────────────────── */}
      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-graphite">
              {status.provider === "demo" ? `kits-demo/${status.slug} · demo modu: kredi harcanmaz, görseller yer tutucu` : `kits/${status.slug} · Higgsfield`}
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold">
              {running
                ? "Üretiliyor…"
                : pending.length
                  ? `Sırada: ${pending.map((s) => SLOT_LABEL[s]).join(" ve ")} ${logos.some((l) => l.upToDate) ? "onayı" : "adayları"}`
                  : "Onaylar tamam: kit üretilebilir"}
            </p>
            <p className="mt-1 text-sm text-graphite">
              {estimate === "loading"
                ? "Maliyet hesaplanıyor…"
                : credits === undefined
                  ? "Maliyet alınamadı."
                  : nothingToDo
                    ? "Plandaki her şey güncel; yeni kredi gerekmiyor."
                    : `Bir sonraki üretim ~${credits} kredi (${Object.keys((estimate as Estimate).perJob).length} iş)${status.provider === "demo" ? "; demo modunda harcanmaz" : ""}.`}
            </p>
          </div>
          {confirm ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold">
                {confirm.label}
                {status.provider === "demo" ? " · demo, kredi harcanmaz" : confirm.credits !== undefined ? ` · ${confirm.credits} kredi harcanacak` : " · Higgsfield kredisi harcanacak"}
              </span>
              <button type="button" onClick={() => start(confirm)} disabled={busy} className="rounded-full bg-signal px-5 py-2.5 font-semibold text-ink disabled:opacity-40">
                Onayla
              </button>
              <button type="button" onClick={() => setConfirm(undefined)} className="rounded-full px-4 py-2.5 text-graphite">
                Vazgeç
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={running || busy || credits === undefined || nothingToDo}
              onClick={() => setConfirm({ label: phaseLabel, credits, body: {} })}
              className="rounded-full bg-ink px-6 py-3 font-semibold text-paper transition hover:bg-graphite disabled:opacity-30"
            >
              {running ? "Üretiliyor…" : credits ? `${phaseLabel} · ${credits} kredi` : phaseLabel}
            </button>
          )}
        </div>
        {error && <p className="mt-4 rounded-2xl bg-signal/10 px-4 py-3 text-sm">{error}{/CLI|auth|login/i.test(error) && " — terminalde `higgsfield auth login` çalıştırdın mı?"}</p>}
        {status.run.result?.revoked.length ? (
          <p className="mt-4 rounded-2xl bg-stock/40 px-4 py-3 text-sm">Onaylı {status.run.result.revoked.map((s) => SLOT_LABEL[s]).join(", ")} yeniden üretildi; lütfen tekrar seç.</p>
        ) : null}
        {(running || status.run.log.length > 0) && (
          <details className="mt-4 text-sm" open={running}>
            <summary className="cursor-pointer text-graphite">Üretim günlüğü</summary>
            <pre className="mt-2 max-h-48 overflow-auto rounded-2xl bg-ink p-4 font-mono text-xs text-paper">{status.run.log.slice(-40).join("\n") || "Başlıyor…"}</pre>
          </details>
        )}
      </Panel>

      {/* ── Candidates ─────────────────────────────────────────────── */}
      <Section
        title="Logo adayları"
        hint={approvedId("logo") ? `${approvedId("logo")} seçildi. Değiştirmek için başka bir adayı seç.` : "Beğendiğini seç; uygulama ikonu ve mockup'lar onun üzerine kurulur."}
      >
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {logos.map((j) => (
            <Tile key={j.job.id} view={j} {...tileProps} approved={approvedId("logo") === j.job.id} onApprove={() => approveJob(j.job.id)} />
          ))}
        </div>
      </Section>

      {mascots.length > 0 && (
        <Section title="Maskot adayları" hint={approvedId("mascot") ? `${approvedId("mascot")} seçildi.` : "Karakterini seç; uygulama ikonunda o kullanılır."}>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
            {mascots.map((j) => (
              <Tile key={j.job.id} view={j} {...tileProps} approved={approvedId("mascot") === j.job.id} onApprove={() => approveJob(j.job.id)} />
            ))}
          </div>
        </Section>
      )}

      {/* ── Kit ────────────────────────────────────────────────────── */}
      <Section title="Kit" hint={pending.length ? undefined : "Onaylı logo, palete birebir oturtulmuş varyantlarıyla; ikon ve mockup'lar onun üzerine."}>
        {pending.length ? (
          <div className="rounded-3xl border border-dashed border-stock p-8 text-graphite">
            {pending.map((s) => SLOT_LABEL[s]).join(" ve ")} onaylanınca burada uygulama ikonu ve {mockupCount} mockup üretilecek.
          </div>
        ) : (
          <>
            {status.logoSet.length > 0 && (
              <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                {status.logoSet.map((f) => (
                  <figure key={f} className="overflow-hidden rounded-3xl border border-line bg-[repeating-conic-gradient(#e9e5dc_0_25%,#fff_0_50%)] bg-[length:20px_20px]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/kits/${status.slug}/files/${f}?v=${status.spec.approvals.logo}`} alt={f} className="aspect-square w-full" />
                    <figcaption className="flex items-center justify-between bg-white px-3 py-2 text-xs">
                      <span>{f.split("/").pop()}</span>
                      <a href={`/api/kits/${status.slug}/files/${f}`} download className="font-semibold text-signal">
                        SVG
                      </a>
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}
            <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
              {kitJobs.map((j) => (
                <Tile key={j.job.id} view={j} {...tileProps} />
              ))}
            </div>
          </>
        )}
      </Section>
    </div>
  );
}

function Panel({ children }: { children: React.ReactNode }) {
  return <div className="rounded-3xl border border-line bg-white p-6">{children}</div>;
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-2xl font-extrabold">{title}</h2>
        {hint && <p className="text-sm text-graphite">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

const JOB_LABEL: Record<string, string> = { "app-icon": "Uygulama ikonu" };
const jobLabel = (id: string) => {
  if (JOB_LABEL[id]) return JOB_LABEL[id];
  if (id.startsWith("mockup-")) return APPLICATIONS.find((a) => `mockup-${a.id}` === id)?.name ?? id;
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
    <div className={`group overflow-hidden rounded-3xl border bg-white transition ${approved ? "border-ink shadow-[0_0_0_3px_var(--signal)]" : "border-line"}`}>
      <div className="relative aspect-square bg-paper">
        {hasImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`/api/kits/${slug}/files/${record!.file}?v=${encodeURIComponent(record!.updatedAt)}`}
            alt={jobLabel(job.id)}
            className={`h-full w-full object-cover ${upToDate ? "" : "opacity-40 grayscale"}`}
          />
        ) : (
          <div className={`grid h-full place-items-center text-sm text-graphite ${inFlight ? "animate-pulse" : ""}`}>{state}</div>
        )}
        {hasImage && state && <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-xs">{state}</span>}
        {approved && <span className="absolute right-3 top-3 rounded-full bg-signal px-2.5 py-1 text-xs font-semibold text-ink">Seçildi ✓</span>}
      </div>
      <div className="flex items-center justify-between gap-2 px-4 py-3">
        <span className="truncate text-sm font-semibold">{jobLabel(job.id)}</span>
        <div className="flex shrink-0 gap-1">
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
          {onApprove && hasImage && upToDate && !approved && (
            <button type="button" disabled={running || busy} onClick={onApprove} className="rounded-full bg-ink px-3 py-1 text-sm font-semibold text-paper disabled:opacity-30">
              Seç
            </button>
          )}
        </div>
      </div>
      {failed && <p className="border-t border-line px-4 py-2 text-xs text-graphite">{record!.error}</p>}
    </div>
  );
}
