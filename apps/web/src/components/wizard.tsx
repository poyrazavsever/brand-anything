"use client";

import { useEffect, useMemo, useState } from "react";
import {
  APPLICATIONS,
  AXES,
  GROUP_LABELS,
  STEPS,
  defaultApplications,
  emptySpec,
  planJobs,
  rankPalettes,
  rankTypePairs,
  referencesFor,
  type BrandSpec,
  type Pick,
  type ProductType,
} from "@brand-anything/core";
import { GenerateStep } from "./generate";
import { RefCard } from "./ref-card";

const STORAGE_KEY = "brand-anything:spec";

const PRODUCT_TYPES: { id: ProductType; label: string }[] = [
  { id: "saas", label: "SaaS / web uygulaması" },
  { id: "mobile-app", label: "Mobil uygulama" },
  { id: "physical-product", label: "Fiziksel ürün" },
  { id: "ecommerce", label: "E-ticaret" },
  { id: "service", label: "Hizmet / ajans" },
  { id: "personal-brand", label: "Kişisel marka" },
  { id: "event", label: "Etkinlik" },
  { id: "food-beverage", label: "Yeme-içme" },
  { id: "nonprofit", label: "Sivil toplum" },
];

type PickKey = "styleUniverse" | "logoType" | "mascot" | "appIcon" | "uiStyle";
const PICK_KEY: Record<string, PickKey> = {
  style: "styleUniverse",
  logo: "logoType",
  mascot: "mascot",
  "app-icon": "appIcon",
  ui: "uiStyle",
};

function fontHref(families: string[]) {
  const q = families.map((f) => `family=${f.replace(/ /g, "+")}:wght@400;700;800;900`).join("&");
  return `https://fonts.googleapis.com/css2?${q}&display=swap`;
}

export function Wizard() {
  const [spec, setSpec] = useState<BrandSpec>(emptySpec);
  const [step, setStep] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    // /studio?kit=<slug>: open a kit started elsewhere (CLI, agent skill) on the generate step.
    const kit = new URLSearchParams(window.location.search).get("kit");
    if (kit) {
      fetch(`/api/kits/${encodeURIComponent(kit)}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((s: { spec: BrandSpec }) => {
          setSpec({ ...emptySpec(), ...s.spec });
          setStep(STEPS.findIndex((x) => x.kind === "generate"));
        })
        .catch(() => {})
        .finally(() => {
          window.history.replaceState(null, "", "/studio");
          setLoaded(true);
        });
      return;
    }
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        const saved = JSON.parse(raw) as { spec: BrandSpec; step: number };
        // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate once from storage
        setSpec({ ...emptySpec(), ...saved.spec }); // older saves lack newer fields
        setStep(saved.step);
      } catch {}
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) localStorage.setItem(STORAGE_KEY, JSON.stringify({ spec, step }));
  }, [spec, step, loaded]);

  const def = STEPS[step];
  const update = (patch: Partial<BrandSpec>) => setSpec((s) => ({ ...s, ...patch }));
  const canNext = def.kind !== "brief" || spec.name.trim().length > 0;

  const go = (to: number) => {
    // pre-select applications the first time the user reaches that step
    if (STEPS[to]?.kind === "applications" && spec.applications.length === 0) {
      update({ applications: defaultApplications(spec.productType) });
    }
    setStep(Math.max(0, Math.min(STEPS.length - 1, to)));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-6 pb-32">
      {/* progress */}
      <div className="sticky top-0 z-10 -mx-6 bg-paper/90 px-6 py-4 backdrop-blur">
        <div className="flex gap-1.5">
          {STEPS.map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() => i <= step && go(i)}
              title={s.title}
              className={`h-1.5 flex-1 rounded-full transition ${i < step ? "bg-ink" : i === step ? "bg-signal" : "bg-line"}`}
            />
          ))}
        </div>
        <p className="mt-3 text-xs uppercase tracking-[0.16em] text-graphite">
          {String(step + 1).padStart(2, "0")} / {STEPS.length} · {def.title}
        </p>
      </div>

      <h1 className="mt-6 max-w-3xl font-display text-4xl font-extrabold leading-tight md:text-5xl">{def.question}</h1>

      <div className="mt-10">
        {def.kind === "brief" && <BriefStep spec={spec} update={update} />}
        {def.kind === "axes" && <AxesStep spec={spec} update={update} />}
        {def.kind === "references" && def.category && (
          <ReferencesStep
            category={def.category}
            multi={!!def.multi}
            pick={spec[PICK_KEY[def.id]] as Pick}
            onChange={(p) => update({ [PICK_KEY[def.id]]: p } as Partial<BrandSpec>)}
          />
        )}
        {def.kind === "palette" && <PaletteStep spec={spec} update={update} />}
        {def.kind === "typography" && <TypeStep spec={spec} update={update} />}
        {def.kind === "applications" && <ApplicationsStep spec={spec} update={update} />}
        {def.kind === "review" && <ReviewStep spec={spec} />}
        {def.kind === "generate" && <GenerateStep spec={spec} />}
      </div>

      <div className="fixed inset-x-0 bottom-0 border-t border-line bg-paper/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <button
            type="button"
            onClick={() => go(step - 1)}
            disabled={step === 0}
            className="rounded-full px-5 py-2.5 font-medium text-graphite disabled:opacity-30"
          >
            ← Geri
          </button>
          {step < STEPS.length - 1 && (
            <button
              type="button"
              onClick={() => go(step + 1)}
              disabled={!canNext}
              className="rounded-full bg-ink px-6 py-2.5 font-semibold text-paper transition hover:bg-graphite disabled:opacity-30"
            >
              Devam →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

type StepProps = { spec: BrandSpec; update: (p: Partial<BrandSpec>) => void };

const input =
  "w-full rounded-2xl border border-line bg-white px-4 py-3 outline-none transition focus:border-ink focus:ring-2 focus:ring-signal/40";

function BriefStep({ spec, update }: StepProps) {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <label className="block">
        <span className="text-sm font-semibold">Marka / ürün adı</span>
        <input className={`${input} mt-2`} value={spec.name} onChange={(e) => update({ name: e.target.value })} placeholder="ör. Pati Kahve" />
      </label>
      <label className="block">
        <span className="text-sm font-semibold">Hedef kitle</span>
        <input className={`${input} mt-2`} value={spec.audience} onChange={(e) => update({ audience: e.target.value })} placeholder="ör. 25-35 yaş, şehirli kahve severler" />
      </label>
      <label className="block md:col-span-2">
        <span className="text-sm font-semibold">Fikir — ne yapıyor, neden var, nasıl hissettirmeli?</span>
        <textarea className={`${input} mt-2 min-h-36`} value={spec.idea} onChange={(e) => update({ idea: e.target.value })} placeholder="Serbestçe anlat. Ne kadar detay, o kadar iyi sonuç." />
      </label>
      <div className="md:col-span-2">
        <span className="text-sm font-semibold">Ürün tipi</span>
        <div className="mt-3 flex flex-wrap gap-2">
          {PRODUCT_TYPES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => update({ productType: t.id, applications: [] })}
              className={`rounded-full border px-4 py-2 text-sm transition ${spec.productType === t.id ? "border-ink bg-ink text-paper" : "border-line bg-white hover:border-stock"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <label className="block md:col-span-2">
        <span className="text-sm font-semibold">Rakipler veya sevdiğin markalar (opsiyonel)</span>
        <input className={`${input} mt-2`} value={spec.competitors} onChange={(e) => update({ competitors: e.target.value })} />
      </label>
    </div>
  );
}

function AxesStep({ spec, update }: StepProps) {
  return (
    <div className="grid max-w-3xl gap-8">
      {AXES.map((a) => {
        const v = spec.axes[a.key as keyof BrandSpec["axes"]];
        return (
          <div key={a.key}>
            <div className="flex justify-between text-sm font-semibold">
              <span className={v < 40 ? "text-ink" : "text-graphite/60"}>{a.left}</span>
              <span className={v > 60 ? "text-ink" : "text-graphite/60"}>{a.right}</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={v}
              onChange={(e) => update({ axes: { ...spec.axes, [a.key]: Number(e.target.value) } })}
              className="mt-3 w-full accent-[var(--signal)]"
            />
          </div>
        );
      })}
    </div>
  );
}

function ReferencesStep({
  category,
  multi,
  pick,
  onChange,
}: {
  category: Parameters<typeof referencesFor>[0];
  multi: boolean;
  pick: Pick;
  onChange: (p: Pick) => void;
}) {
  const cards = referencesFor(category);
  const toggle = (id: string) => {
    const has = pick.ids.includes(id);
    const ids = multi ? (has ? pick.ids.filter((x) => x !== id) : [...pick.ids, id]) : has ? [] : [id];
    onChange({ ...pick, ids });
  };
  return (
    <>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {cards.map((c) => (
          <RefCard key={c.id} card={c} selected={pick.ids.includes(c.id)} onToggle={() => toggle(c.id)} />
        ))}
      </div>
      <label className="mt-8 block max-w-3xl">
        <span className="text-sm font-semibold">Eklemek istediğin bir şey? Kendi referans linkini de yapıştırabilirsin.</span>
        <textarea className={`${input} mt-2 min-h-24`} value={pick.note} onChange={(e) => onChange({ ...pick, note: e.target.value })} placeholder="ör. collectui.com/... şu butonları sevdim, köşeler daha yumuşak olsun" />
      </label>
    </>
  );
}

function PaletteStep({ spec, update }: StepProps) {
  const options = useMemo(() => rankPalettes(spec.styleUniverse.ids), [spec.styleUniverse.ids]);
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {options.map((p, i) => {
        const selected = spec.palette.pickId === p.id;
        return (
          <button
            key={p.id}
            type="button"
            onClick={() => update({ palette: { pickId: p.id, colors: p.colors } })}
            className={`rounded-3xl border p-4 text-left transition ${selected ? "border-ink bg-white shadow-[0_0_0_3px_var(--signal)]" : "border-line bg-white/60 hover:border-stock"}`}
          >
            <div className="flex h-28 overflow-hidden rounded-2xl">
              {p.colors.map((c) => (
                <span key={c.hex} className="flex-1" style={{ background: c.hex }} />
              ))}
            </div>
            <p className="mt-3 font-semibold">
              {p.name} {i < 3 && spec.styleUniverse.ids.length > 0 && <span className="ml-1 text-xs text-signal">önerilen</span>}
            </p>
            <p className="text-sm text-graphite">{p.premise}</p>
            <p className="mt-2 font-mono text-xs text-graphite">{p.colors.map((c) => c.hex).join(" ")}</p>
          </button>
        );
      })}
    </div>
  );
}

function TypeStep({ spec, update }: StepProps) {
  const options = useMemo(() => rankTypePairs(spec.styleUniverse.ids), [spec.styleUniverse.ids]);
  const families = [...new Set(options.flatMap((o) => [o.display.family, o.body.family]))];
  const fg = spec.palette.colors.find((c) => c.role === "text")?.hex ?? "#111111";
  const bg = spec.palette.colors.find((c) => c.role === "background")?.hex ?? "#FFFFFF";
  const accent = spec.palette.colors.find((c) => c.role === "primary")?.hex ?? "#FF5B1F";
  return (
    <>
      <link rel="stylesheet" href={fontHref(families)} />
      <div className="grid gap-4 md:grid-cols-2">
        {options.map((t) => {
          const selected = spec.typography.pickId === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => update({ typography: { pickId: t.id, display: t.display, body: t.body } })}
              className={`rounded-3xl border p-6 text-left transition ${selected ? "border-ink shadow-[0_0_0_3px_var(--signal)]" : "border-line hover:border-stock"}`}
              style={{ background: bg, color: fg }}
            >
              <p lang="en" className="text-xs uppercase tracking-[0.16em] opacity-60">
                {t.name} · {t.display.family} + {t.body.family}
              </p>
              <p className="mt-4 text-5xl leading-none" style={{ fontFamily: `'${t.display.family}'`, fontWeight: t.display.weight }}>
                {spec.name || "Brand Anything"}
              </p>
              <p className="mt-4 text-base" style={{ fontFamily: `'${t.body.family}'` }}>
                {spec.idea.slice(0, 110) || "Fikrini anlat, yüzlerce referanstan seç, baskıya hazır brand kitini al."}
              </p>
              <span className="mt-5 inline-block rounded-full px-4 py-2 text-sm font-semibold" style={{ background: accent, color: bg, fontFamily: `'${t.body.family}'` }}>
                Başla
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}

function ApplicationsStep({ spec, update }: StepProps) {
  const toggle = (id: string) =>
    update({
      applications: spec.applications.includes(id) ? spec.applications.filter((x) => x !== id) : [...spec.applications, id],
    });
  return (
    <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-3">
      {Object.entries(GROUP_LABELS).map(([g, label]) => (
        <div key={g}>
          <p className="text-xs uppercase tracking-[0.16em] text-graphite">{label}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {APPLICATIONS.filter((a) => a.group === g).map((a) => {
              const on = spec.applications.includes(a.id);
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => toggle(a.id)}
                  className={`rounded-full border px-3 py-1.5 text-sm transition ${on ? "border-ink bg-ink text-paper" : "border-line bg-white hover:border-stock"}`}
                  title={a.size ? `${a.size.w}×${a.size.h} ${a.size.unit}${a.bleed ? ` · ${a.bleed} mm taşma` : ""}` : undefined}
                >
                  {on ? "✓ " : ""}
                  {a.name}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function ReviewStep({ spec }: { spec: BrandSpec }) {
  const jobs = useMemo(() => planJobs(spec), [spec]);
  const download = () => {
    const blob = new Blob([JSON.stringify(spec, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "brand.json";
    a.click();
  };
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr]">
      <div className="rounded-3xl border border-line bg-white p-6">
        <p className="font-display text-3xl font-extrabold">{spec.name || "İsimsiz marka"}</p>
        <p className="mt-2 text-graphite">{spec.idea}</p>
        <div className="mt-5 flex h-12 overflow-hidden rounded-xl">
          {spec.palette.colors.map((c) => (
            <span key={c.hex} className="flex-1" style={{ background: c.hex }} />
          ))}
        </div>
        <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-graphite">Tipografi</dt>
          <dd>{spec.typography.display ? `${spec.typography.display.family} + ${spec.typography.body?.family}` : "—"}</dd>
          <dt className="text-graphite">Uygulamalar</dt>
          <dd>{spec.applications.length} öğe</dd>
          <dt className="text-graphite">İlk üretim</dt>
          <dd>{jobs.length} aday (logo{jobs.some((j) => j.stage === "mascot") ? " + maskot" : ""})</dd>
        </dl>
        <button type="button" onClick={download} className="mt-6 rounded-full bg-signal px-6 py-3 font-semibold text-ink">
          brand.json indir
        </button>
        <p className="mt-4 text-sm text-graphite">
          Bu dosya üretim hattının girdisi. Bir sonraki adımda buradan üretebilir ya da terminalde{" "}
          <code className="rounded bg-paper px-1.5 py-0.5 text-xs">pnpm ba run brand.json</code> ile devam edebilirsin.
        </p>
      </div>
      <div>
        <p className="text-xs uppercase tracking-[0.16em] text-graphite">Üretim planı · önce adaylar, seçimden sonra kit</p>
        <ul className="mt-3 grid gap-2">
          {jobs.map((j) => (
            <li key={j.id} className="rounded-2xl border border-line bg-white/70 p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold">{j.id}</span>
                <span className="rounded-full bg-paper px-2.5 py-0.5 font-mono text-xs">{j.model}</span>
              </div>
              <p className="mt-2 line-clamp-2 text-sm text-graphite">{j.prompt}</p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
