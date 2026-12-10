"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  APPLICATIONS,
  AXES,
  GROUP_LABELS,
  PRODUCT_TYPES,
  SECTIONS,
  STEPS,
  defaultApplications,
  emptySpec,
  planJobs,
  rankPalettes,
  rankTypePairs,
  referencesFor,
  stepComplete,
  type BrandSpec,
  type Pick,
  type StepDef,
} from "@brand-anything/core";
import {
  AppWindow,
  Briefcase,
  Coffee,
  HeartHandshake,
  Package,
  ShoppingBag,
  Smartphone,
  Ticket,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { AnimatePresence, MotionConfig, motion, type Variants } from "motion/react";
import { GenerateStep } from "./generate";
import { NoteField, SelectCard, SelectionTray, StaggerGrid, Toast, itemVariants, pop, type TrayItem } from "./motion-kit";
import { brandLook } from "./previews";
import { RefCard } from "./ref-card";

const STORAGE_KEY = "brand-anything:spec";

type PickKey = "styleUniverse" | "logoType" | "mascot" | "appIcon" | "uiStyle";
const PICK_KEY: Record<string, PickKey> = {
  style: "styleUniverse",
  logo: "logoType",
  mascot: "mascot",
  "app-icon": "appIcon",
  ui: "uiStyle",
};

/** Steps whose content is a grid of options get the full width; single inputs stay narrow. */
const WIDE = new Set(["references", "palette", "typography", "applications", "review", "generate"]);

function fontHref(families: string[]) {
  const q = families.map((f) => `family=${f.replace(/ /g, "+")}:wght@400;700;800;900`).join("&");
  return `https://fonts.googleapis.com/css2?${q}&display=swap`;
}

/** Whole step: slides in from the side it comes from, leaves to the other. */
const stepVariants: Variants = {
  enter: (dir: number) => ({ opacity: 0, x: dir * 56, filter: "blur(6px)" }),
  center: { opacity: 1, x: 0, filter: "blur(0px)", transition: { type: "spring", stiffness: 240, damping: 30, staggerChildren: 0.07 } },
  exit: (dir: number) => ({ opacity: 0, x: dir * -56, filter: "blur(6px)", transition: { duration: 0.18, ease: "easeIn" } }),
};
/** Title, description and kit rise in one after another. */
const partVariants: Variants = {
  enter: { opacity: 0, y: 16 },
  center: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 260, damping: 26 } },
};

/** What the footer tray shows for the current step. */
function trayFor(def: StepDef, spec: BrandSpec): TrayItem[] {
  if (def.kind === "references" && def.category) {
    const pick = spec[PICK_KEY[def.id]] as Pick;
    const cards = referencesFor(def.category);
    return pick.ids.flatMap((id) => {
      const c = cards.find((x) => x.id === id);
      return c ? [{ id, label: c.title, colors: c.swatch }] : [];
    });
  }
  if (def.kind === "palette" && spec.palette.pickId)
    return [{ id: spec.palette.pickId, label: rankPalettes([]).find((p) => p.id === spec.palette.pickId)?.name ?? "Palet", colors: spec.palette.colors.map((c) => c.hex) }];
  if (def.kind === "typography" && spec.typography.display)
    return [{ id: spec.typography.pickId ?? "type", label: `${spec.typography.display.family} + ${spec.typography.body?.family}` }];
  if (def.kind === "applications") return [{ id: "apps", label: `${spec.applications.length} uygulama seçili` }];
  return [];
}

const indexOf = (id: string | undefined) => Math.max(0, STEPS.findIndex((s) => s.id === id));

export function Wizard() {
  const [spec, setSpec] = useState<BrandSpec>(emptySpec);
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  // The furthest step reached: after editing an earlier answer the user can jump straight back.
  const [furthest, setFurthest] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    // /studio?kit=<slug>: open a kit started elsewhere (CLI, agent skill) on the generate step.
    const kit = new URLSearchParams(window.location.search).get("kit");
    if (kit) {
      fetch(`/api/kits/${encodeURIComponent(kit)}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((s: { spec: BrandSpec }) => {
          setSpec({ ...emptySpec(), ...s.spec });
          setStep(indexOf("generate"));
          setFurthest(indexOf("generate"));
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
        // Steps are saved by id, so adding or splitting steps never lands the user on the wrong one.
        const saved = JSON.parse(raw) as { spec: BrandSpec; stepId?: string; furthestId?: string };
        // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate once from storage
        setSpec({ ...emptySpec(), ...saved.spec }); // older saves lack newer fields
        setStep(indexOf(saved.stepId));
        setFurthest(Math.max(indexOf(saved.stepId), indexOf(saved.furthestId)));
      } catch {}
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) localStorage.setItem(STORAGE_KEY, JSON.stringify({ spec, stepId: STEPS[step].id, furthestId: STEPS[furthest].id }));
  }, [spec, step, furthest, loaded]);

  const def = STEPS[step];
  const update = (patch: Partial<BrandSpec>) => setSpec((s) => ({ ...s, ...patch }));
  const canNext = stepComplete(def, spec);
  const isLast = step === STEPS.length - 1;
  const emptyOptional = def.kind === "text" && !def.required && def.field && !spec[def.field].trim();

  const go = (to: number) => {
    // pre-select applications the first time the user reaches that step
    if (STEPS[to]?.kind === "applications") {
      setSpec((s) => (s.applications.length ? s : { ...s, applications: defaultApplications(s.productType) }));
    }
    const clamped = Math.max(0, Math.min(STEPS.length - 1, to));
    setDir(clamped >= step ? 1 : -1);
    setStep(clamped);
    setFurthest((f) => Math.max(f, clamped));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const next = () => canNext && !isLast && go(step + 1);

  const tray = trayFor(def, spec);
  const removeFromTray =
    def.kind === "references"
      ? (id: string) => {
          const key = PICK_KEY[def.id];
          const pick = spec[key] as Pick;
          update({ [key]: { ...pick, ids: pick.ids.filter((x) => x !== id) } } as Partial<BrandSpec>);
        }
      : undefined;
  const displayFont = spec.typography.display?.family;

  return (
    <MotionConfig reducedMotion="user">
      <div className="mx-auto w-full max-w-6xl px-6 pb-32">
        {/* the chosen display font, for previews drawn with the user's brand */}
        {displayFont && <link rel="stylesheet" href={fontHref([displayFont])} />}
        <Progress step={step} furthest={furthest} onJump={(i) => i <= furthest && go(i)} />

        <AnimatePresence mode="wait" custom={dir} initial={false}>
          <motion.div
            key={def.id}
            custom={dir}
            variants={stepVariants}
            initial="enter"
            animate="center"
            exit="exit"
            className={WIDE.has(def.kind) ? "" : "mx-auto max-w-2xl pt-[8vh]"}
          >
            <motion.h1 variants={partVariants} className="mt-6 max-w-4xl font-display text-4xl font-extrabold leading-tight md:text-5xl">
              {def.question}
            </motion.h1>
            {def.hint && (
              <motion.p variants={partVariants} className="mt-3 max-w-3xl text-lg text-graphite">
                {def.hint}
              </motion.p>
            )}

            <motion.div variants={partVariants} className="mt-10">
              {def.kind === "text" && <TextStep key={def.id} def={def} spec={spec} update={update} onSubmit={next} />}
              {def.kind === "product-type" && (
                <ProductTypeStep
                  spec={spec}
                  onPick={(id) => {
                    update({ productType: id, applications: [] });
                    setTimeout(() => go(step + 1), 260);
                  }}
                />
              )}
              {def.kind === "axis" && def.axis && <AxisStep key={def.id} axisKey={def.axis} spec={spec} update={update} />}
              {def.kind === "references" && def.category && (
                <ReferencesStep
                  def={def}
                  spec={spec}
                  pick={spec[PICK_KEY[def.id]] as Pick}
                  onChange={(p) => update({ [PICK_KEY[def.id]]: p } as Partial<BrandSpec>)}
                />
              )}
              {def.kind === "palette" && <PaletteStep spec={spec} update={update} />}
              {def.kind === "typography" && <TypeStep spec={spec} update={update} />}
              {def.kind === "applications" && <ApplicationsStep spec={spec} update={update} />}
              {def.kind === "review" && <ReviewStep spec={spec} onEdit={(id) => go(indexOf(id))} />}
              {def.kind === "generate" && <GenerateStep spec={spec} />}
            </motion.div>
          </motion.div>
        </AnimatePresence>

        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper/95 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-6 py-4">
            <button
              type="button"
              onClick={() => go(step - 1)}
              disabled={step === 0}
              className="shrink-0 rounded-full px-5 py-2.5 font-medium text-graphite disabled:opacity-30"
            >
              ← Geri
            </button>
            <SelectionTray items={tray} onRemove={removeFromTray} />
            {!isLast && (
              <motion.button
                type="button"
                onClick={next}
                disabled={!canNext}
                whileTap={{ scale: 0.95 }}
                className="shrink-0 rounded-full bg-ink px-6 py-2.5 font-semibold text-paper transition-colors hover:bg-graphite disabled:opacity-30"
              >
                {emptyOptional || (def.kind === "references" && tray.length === 0) ? "Geç →" : "Devam →"}
              </motion.button>
            )}
          </div>
        </div>
      </div>
    </MotionConfig>
  );
}

/** One bar per section, one segment per step; finished steps are clickable. */
function Progress({ step, furthest, onJump }: { step: number; furthest: number; onJump: (i: number) => void }) {
  const def = STEPS[step];
  return (
    <div className="sticky top-0 z-10 -mx-6 bg-paper/90 px-6 py-4 backdrop-blur">
      <div className="flex gap-3">
        {SECTIONS.map((sec) => {
          const steps = STEPS.map((s, i) => ({ s, i })).filter(({ s }) => s.section === sec.id);
          const active = def.section === sec.id;
          const done = !active && steps.every(({ i }) => i <= furthest);
          return (
            <div key={sec.id} className="min-w-0" style={{ flex: steps.length }}>
              <div className="flex gap-1">
                {steps.map(({ s, i }) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onJump(i)}
                    title={s.title}
                    aria-label={s.title}
                    className={`h-1.5 flex-1 rounded-full transition ${i === step ? "bg-signal" : i <= furthest ? "bg-done" : "bg-line"}`}
                  />
                ))}
              </div>
              <p className={`mt-2 truncate text-[11px] uppercase tracking-[0.16em] ${active ? "text-ink" : done ? "text-done" : "text-graphite/50"}`}>
                {done && "✓ "}
                {sec.title}
              </p>
            </div>
          );
        })}
      </div>
      <p className="mt-1 text-xs text-graphite">
        {String(step + 1).padStart(2, "0")} / {STEPS.length} · {def.title}
      </p>
    </div>
  );
}

type StepProps = { spec: BrandSpec; update: (p: Partial<BrandSpec>) => void };

const input =
  "w-full rounded-2xl border border-line bg-white px-4 py-3 outline-none transition focus:border-ink focus:ring-2 focus:ring-signal/40";

/** One free-text answer. Enter moves on (Ctrl/⌘+Enter in multi-line answers). */
function TextStep({ def, spec, update, onSubmit }: StepProps & { def: StepDef; onSubmit: () => void }) {
  const field = def.field!;
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  useEffect(() => ref.current?.focus(), []);
  const common = {
    ref,
    value: spec[field],
    placeholder: def.placeholder,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => update({ [field]: e.target.value } as Partial<BrandSpec>),
  };
  return (
    <>
      {def.multiline ? (
        <textarea
          {...common}
          className={`${input} min-h-48 text-lg`}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) onSubmit();
          }}
        />
      ) : (
        <input
          {...common}
          className={`${input} py-4 text-2xl`}
          onKeyDown={(e) => {
            if (e.key === "Enter") onSubmit();
          }}
        />
      )}
      <p className="mt-3 text-sm text-graphite/70">{def.multiline ? "Ctrl + Enter ile devam" : "Enter ile devam"}</p>
    </>
  );
}

const PRODUCT_ICONS: Record<string, LucideIcon> = {
  saas: AppWindow,
  "mobile-app": Smartphone,
  "physical-product": Package,
  ecommerce: ShoppingBag,
  service: Briefcase,
  "personal-brand": UserRound,
  event: Ticket,
  "food-beverage": Coffee,
  nonprofit: HeartHandshake,
};

function ProductTypeStep({ spec, onPick }: { spec: BrandSpec; onPick: (id: BrandSpec["productType"] & string) => void }) {
  return (
    <StaggerGrid className="grid gap-3 sm:grid-cols-2">
      {PRODUCT_TYPES.map((t) => {
        const Icon = PRODUCT_ICONS[t.id] ?? Package;
        const on = spec.productType === t.id;
        return (
          <motion.button
            key={t.id}
            type="button"
            variants={itemVariants}
            whileHover={{ y: -3 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => onPick(t.id)}
            className={`group flex items-center gap-4 rounded-2xl border p-3 pr-5 text-left text-lg transition-colors ${on ? "border-ink bg-ink text-paper" : "border-line bg-white hover:border-stock"}`}
          >
            <motion.span
              animate={on ? { rotate: [0, -12, 10, 0], scale: [1, 1.15, 1] } : { rotate: 0, scale: 1 }}
              transition={{ duration: 0.45 }}
              className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl transition-colors ${on ? "bg-signal text-ink" : "bg-paper text-ink group-hover:bg-signal/15"}`}
            >
              <Icon size={24} strokeWidth={2} aria-hidden />
            </motion.span>
            {t.label}
          </motion.button>
        );
      })}
    </StaggerGrid>
  );
}

/** One personality axis: two labelled ends and a slider between them. */
function AxisStep({ axisKey, spec, update }: StepProps & { axisKey: keyof BrandSpec["axes"] }) {
  const a = AXES.find((x) => x.key === axisKey)!;
  const v = spec.axes[axisKey];
  const set = (n: number) => update({ axes: { ...spec.axes, [axisKey]: n } });
  const side = (label: string, hint: string, target: number, on: boolean) => (
    <button
      type="button"
      onClick={() => set(target)}
      className={`rounded-2xl border p-5 text-left transition ${on ? "border-ink bg-white" : "border-line bg-white/50 hover:border-stock"}`}
    >
      <span className="block font-display text-2xl font-extrabold">{label}</span>
      <span className="mt-1 block text-sm text-graphite">{hint}</span>
    </button>
  );
  return (
    <div>
      <div className="grid grid-cols-2 gap-3">
        {side(a.left, a.leftHint, 20, v < 40)}
        {side(a.right, a.rightHint, 80, v > 60)}
      </div>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={v}
        aria-label={`${a.left} – ${a.right}`}
        onChange={(e) => set(Number(e.target.value))}
        className="mt-8 w-full accent-[var(--signal)]"
      />
      <p className="mt-2 text-center text-sm text-graphite">
        {v < 40 ? a.left : v > 60 ? a.right : "Dengeli"}
      </p>
    </div>
  );
}

function ReferencesStep({ def, spec, pick, onChange }: { def: StepDef; spec: BrandSpec; pick: Pick; onChange: (p: Pick) => void }) {
  const cards = referencesFor(def.category!);
  const brand = brandLook(spec);
  const multi = !!def.multi;
  const atMax = multi && !!def.max && pick.ids.length >= def.max;
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);
  const toggle = (id: string) => {
    const has = pick.ids.includes(id);
    const ids = multi ? (has ? pick.ids.filter((x) => x !== id) : [...pick.ids, id]) : has ? [] : [id];
    onChange({ ...pick, ids });
  };
  return (
    <>
      <StaggerGrid className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
        {cards.map((c) => {
          const i = pick.ids.indexOf(c.id);
          return (
            <RefCard
              key={c.id}
              card={c}
              brand={brand}
              selected={i >= 0}
              order={multi ? i + 1 : undefined}
              blocked={atMax}
              onToggle={() => toggle(c.id)}
              onBlocked={() => setToast(`En fazla ${def.max} seçebilirsin. Önce birini kaldır.`)}
            />
          );
        })}
      </StaggerGrid>
      <NoteField
        value={pick.note}
        onChange={(note) => onChange({ ...pick, note })}
        placeholder="ör. collectui.com/... şu butonları sevdim, köşeler daha yumuşak olsun"
      />
      <Toast message={toast} />
    </>
  );
}

function PaletteStep({ spec, update }: StepProps) {
  const options = useMemo(() => rankPalettes(spec.styleUniverse.ids), [spec.styleUniverse.ids]);
  const name = spec.name.trim() || "Brand Anything";
  return (
    <StaggerGrid className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {options.map((p, i) => {
        const role = (r: string) => p.colors.find((c) => c.role === r)?.hex;
        const bg = role("background") ?? p.colors[0].hex;
        const fg = role("text") ?? "#111111";
        const primary = role("primary") ?? p.colors[1]?.hex ?? fg;
        const accent = role("accent") ?? role("support") ?? primary;
        return (
          <SelectCard
            key={p.id}
            selected={spec.palette.pickId === p.id}
            onSelect={() => update({ palette: { pickId: p.id, colors: p.colors } })}
            className="p-2.5"
          >
            {/* a tiny poster in this palette */}
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl" style={{ background: bg, color: fg }}>
              <span className="absolute -right-[10%] -top-[18%] h-[70%] aspect-square rounded-full" style={{ background: accent }} />
              <p className="absolute left-[8%] top-[14%] max-w-[70%] font-display text-2xl font-extrabold leading-none">{name}</p>
              <p className="absolute left-[8%] top-[44%] max-w-[60%] text-[11px] leading-snug opacity-70">{p.premise}</p>
              <span className="absolute bottom-[10%] left-[8%] rounded-full px-3.5 py-1.5 text-xs font-semibold" style={{ background: primary, color: bg }}>
                Başla
              </span>
              {i < 3 && spec.styleUniverse.ids.length > 0 && (
                <span className="absolute right-[6%] bottom-[10%] rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-signal">önerilen</span>
              )}
            </div>
            <div className="mt-2.5 flex h-9 overflow-hidden rounded-xl ring-1 ring-black/5">
              {p.colors.map((c) => (
                <span key={c.hex} className="group/sw relative flex-1 transition-[flex-grow] duration-300 hover:grow-[2.5]" style={{ background: c.hex }}>
                  <span className="absolute inset-x-0 bottom-1 hidden text-center font-mono text-[9px] mix-blend-difference text-white group-hover/sw:block">{c.hex}</span>
                </span>
              ))}
            </div>
            <p className="mt-2.5 px-1.5 pb-1 font-semibold">{p.name}</p>
          </SelectCard>
        );
      })}
    </StaggerGrid>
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
      <StaggerGrid className="grid gap-5 md:grid-cols-2">
        {options.map((t) => (
          <SelectCard
            key={t.id}
            selected={spec.typography.pickId === t.id}
            onSelect={() => update({ typography: { pickId: t.id, display: t.display, body: t.body } })}
            className="overflow-hidden p-6"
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
            <div className="mt-5 flex items-center gap-4">
              <span className="inline-block rounded-full px-4 py-2 text-sm font-semibold" style={{ background: accent, color: bg, fontFamily: `'${t.body.family}'` }}>
                Başla
              </span>
              <span className="text-3xl" style={{ fontFamily: `'${t.display.family}'`, fontWeight: t.display.weight }}>
                Aa Ğğ Şş
              </span>
            </div>
          </SelectCard>
        ))}
      </StaggerGrid>
    </>
  );
}

function ApplicationsStep({ spec, update }: StepProps) {
  const set = (ids: string[]) => update({ applications: ids });
  const toggle = (id: string) => set(spec.applications.includes(id) ? spec.applications.filter((x) => x !== id) : [...spec.applications, id]);
  return (
    <StaggerGrid className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
      {Object.entries(GROUP_LABELS).map(([g, label]) => {
        const items = APPLICATIONS.filter((a) => a.group === g);
        const on = items.filter((a) => spec.applications.includes(a.id)).length;
        const all = on === items.length;
        return (
          <motion.div key={g} variants={itemVariants} className="rounded-3xl border border-line bg-white/70 p-5">
            <div className="flex items-baseline justify-between gap-3">
              <p className="font-semibold">{label}</p>
              <button
                type="button"
                onClick={() =>
                  set(all ? spec.applications.filter((id) => !items.some((a) => a.id === id)) : [...new Set([...spec.applications, ...items.map((a) => a.id)])])
                }
                className="text-xs font-semibold text-signal"
              >
                {all ? "Hiçbiri" : "Tümü"}
              </button>
            </div>
            <span className="mt-2 block h-1 overflow-hidden rounded-full bg-line">
              <motion.span className="block h-full rounded-full bg-ink" animate={{ width: `${(on / items.length) * 100}%` }} transition={pop} />
            </span>
            <div className="mt-4 flex flex-wrap gap-2">
              {items.map((a) => {
                const picked = spec.applications.includes(a.id);
                return (
                  <motion.button
                    key={a.id}
                    type="button"
                    layout
                    whileTap={{ scale: 0.92 }}
                    transition={pop}
                    onClick={() => toggle(a.id)}
                    className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors ${picked ? "border-ink bg-ink text-paper" : "border-line bg-white hover:border-stock"}`}
                    title={a.size ? `${a.size.w}×${a.size.h} ${a.size.unit}${a.bleed ? ` · ${a.bleed} mm taşma` : ""}` : undefined}
                  >
                    <AnimatePresence initial={false}>
                      {picked && (
                        <motion.span
                          key="check"
                          initial={{ width: 0, opacity: 0, scale: 0 }}
                          animate={{ width: "auto", opacity: 1, scale: 1 }}
                          exit={{ width: 0, opacity: 0, scale: 0 }}
                          transition={pop}
                          className="inline-block overflow-hidden text-signal"
                        >
                          ✓
                        </motion.span>
                      )}
                    </AnimatePresence>
                    {a.name}
                  </motion.button>
                );
              })}
            </div>
          </motion.div>
        );
      })}
    </StaggerGrid>
  );
}

/** Human-readable answer of a step, for the review list. */
function answer(step: StepDef, spec: BrandSpec): string {
  switch (step.kind) {
    case "text":
      return spec[step.field!].trim() || "—";
    case "product-type":
      return PRODUCT_TYPES.find((t) => t.id === spec.productType)?.label ?? "—";
    case "axis": {
      const a = AXES.find((x) => x.key === step.axis)!;
      const v = spec.axes[a.key];
      return v < 40 ? a.left : v > 60 ? a.right : "Dengeli";
    }
    case "references": {
      const pick = spec[PICK_KEY[step.id]] as Pick;
      const titles = referencesFor(step.category!).filter((r) => pick.ids.includes(r.id)).map((r) => r.title);
      return [titles.join(", ") || "—", pick.note && `“${pick.note}”`].filter(Boolean).join(" · ");
    }
    case "palette":
      return spec.palette.colors.map((c) => c.name).join(", ") || "—";
    case "typography":
      return spec.typography.display ? `${spec.typography.display.family} + ${spec.typography.body?.family}` : "—";
    case "applications":
      return `${spec.applications.length} öğe`;
    default:
      return "";
  }
}

function ReviewStep({ spec, onEdit }: { spec: BrandSpec; onEdit: (stepId: string) => void }) {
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
        <p className="text-xs uppercase tracking-[0.16em] text-graphite">Cevapların</p>
        <ul className="mt-3 divide-y divide-line rounded-3xl border border-line bg-white">
          {STEPS.filter((st) => st.kind !== "review" && st.kind !== "generate").map((st) => (
            <li key={st.id} className="flex items-start justify-between gap-4 px-5 py-3">
              <div className="min-w-0">
                <p className="text-xs text-graphite">{st.title}</p>
                <p className="mt-0.5 line-clamp-2 text-sm">{answer(st, spec)}</p>
              </div>
              <button type="button" onClick={() => onEdit(st.id)} className="shrink-0 text-sm font-semibold text-signal">
                Düzenle
              </button>
            </li>
          ))}
        </ul>
        <details className="mt-6">
          <summary className="cursor-pointer text-xs uppercase tracking-[0.16em] text-graphite">Üretim planı · önce adaylar, seçimden sonra kit</summary>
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
        </details>
      </div>
    </div>
  );
}
