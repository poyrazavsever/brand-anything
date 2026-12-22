"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  APPLICATIONS,
  AXES,
  GROUP_LABELS,
  PRODUCT_TYPES,
  SECTIONS,
  STEPS,
  axisLabel,
  BrandSpecSchema,
  CONTACT_FIELDS,
  defaultApplications,
  emptySpec,
  planJobs,
  palettesFor,
  rankPalettes,
  typePairsFor,
  referencesFor,
  TAG_LABELS,
  stepComplete,
  stepText,
  stepVisible,
  type BrandSpec,
  type Pick,
  type StepDef,
} from "@brand-anything/core";
import { AnimatePresence, MotionConfig, motion, type Variants } from "motion/react";
import { GenerateStep } from "./generate";
import { LOGO_STORAGE_KEY, LogoPreview, LogoSourceStep, type StoredLogo } from "./logo-step";
import { AxisArt, ProductTypeArt } from "./illustrations";
import { NoteField, SelectCard, SelectionTray, StaggerGrid, Toast, itemVariants, pop, type TrayItem } from "./motion-kit";
import { Preview, brandLook } from "./previews";
import { RefCard } from "./ref-card";
import { Icon, NavItem, NavLabel, RoundButton, StudioShell, scrollPanel } from "./shell";

const STORAGE_KEY = "brand-anything:spec";
/** The draft that was open when "Yeni kit" was clicked, so it can be taken back. */
const PREV_KEY = "brand-anything:spec:prev";

type PickKey = "styleUniverse" | "logoType" | "mascot" | "appIcon";
const PICK_KEY: Record<string, PickKey> = {
  style: "styleUniverse",
  logo: "logoType",
  mascot: "mascot",
  "app-icon": "appIcon",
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
function trayFor(def: StepDef, spec: BrandSpec, logo?: StoredLogo): TrayItem[] {
  if (def.kind === "logo-source") return spec.existingLogo && logo ? [{ id: "logo", label: logo.name, colors: logo.colors.slice(0, 4).map((c) => c.hex) }] : [];
  if (def.kind === "references" && def.category) {
    const pick = spec[PICK_KEY[def.id]] as Pick;
    const cards = referencesFor(def.category);
    return pick.ids.flatMap((id) => {
      const c = cards.find((x) => x.id === id);
      return c ? [{ id, label: c.title, colors: c.swatch }] : [];
    });
  }
  if (def.kind === "palette" && spec.palette.pickId)
    return [
      {
        id: spec.palette.pickId,
        label: spec.palette.pickId === "from-logo" ? "Logonun renkleri" : (rankPalettes([]).find((p) => p.id === spec.palette.pickId)?.name ?? "Palet"),
        colors: spec.palette.colors.map((c) => c.hex),
      },
    ];
  if (def.kind === "typography" && spec.typography.display)
    return [{ id: spec.typography.pickId ?? "type", label: `${spec.typography.display.family} + ${spec.typography.body?.family}` }];
  if (def.kind === "applications") return [{ id: "apps", label: `${spec.applications.length} uygulama seçili` }];
  return [];
}

/** Steps that were removed, and where a save that stopped on one picks up. */
const MOVED_STEPS: Record<string, string> = { ui: "applications" };
const indexOf = (id: string | undefined) => Math.max(0, STEPS.findIndex((s) => s.id === (id && MOVED_STEPS[id] ? MOVED_STEPS[id] : id)));

const draftName = (raw: string): string | undefined => {
  try {
    return (JSON.parse(raw) as { spec?: BrandSpec }).spec?.name.trim() || undefined;
  } catch {
    return undefined;
  }
};

/** Brings back the draft that "Yeni kit" set aside. */
function restorePrevious() {
  try {
    const kept = JSON.parse(localStorage.getItem(PREV_KEY)!) as { draft: string; logo: string | null };
    localStorage.setItem(STORAGE_KEY, kept.draft);
    if (kept.logo) localStorage.setItem(LOGO_STORAGE_KEY, kept.logo);
    localStorage.removeItem(PREV_KEY);
  } catch {}
  window.location.reload();
}

export function Wizard() {
  const [spec, setSpec] = useState<BrandSpec>(emptySpec);
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  // The furthest step reached: after editing an earlier answer the user can jump straight back.
  const [furthest, setFurthest] = useState(0);
  const [loaded, setLoaded] = useState(false);
  // Name of the draft set aside by "Yeni kit".
  const [prev, setPrev] = useState<string>();
  const [kitSlug, setKitSlug] = useState<string>();
  // The brand's existing logo, kept in the browser until the kit is made.
  const [logo, setLogo] = useState<StoredLogo>();
  // Delayed moves (after a pick animates) must see the answer just given.
  const specRef = useRef(spec);
  useEffect(() => {
    specRef.current = spec;
  });

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    if (query.has("new")) {
      const draft = localStorage.getItem(STORAGE_KEY);
      if (draft && draftName(draft)) localStorage.setItem(PREV_KEY, JSON.stringify({ draft, logo: localStorage.getItem(LOGO_STORAGE_KEY) }));
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(LOGO_STORAGE_KEY);
      window.history.replaceState(null, "", "/studio");
    }
    try {
      const kept = localStorage.getItem(PREV_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate once from storage
      if (kept) setPrev(draftName((JSON.parse(kept) as { draft: string }).draft));
    } catch {}
    try {
      const raw = localStorage.getItem(LOGO_STORAGE_KEY);
      if (raw) setLogo(JSON.parse(raw) as StoredLogo);
    } catch {}
    // /studio?kit=<slug>: open a kit started elsewhere (CLI, agent skill) on the generate step.
    const kit = query.get("kit");
    if (kit) {
      fetch(`/api/kits/${encodeURIComponent(kit)}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((s: { spec: BrandSpec }) => {
          setSpec({ ...emptySpec(), ...s.spec });
          setKitSlug(kit);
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
        // Older saves lack newer fields or use renamed ids; the schema fills and migrates them.
        const parsed = BrandSpecSchema.safeParse({ ...emptySpec(), ...saved.spec });
        setSpec(parsed.success ? parsed.data : { ...emptySpec(), ...saved.spec });
        setStep(indexOf(saved.stepId));
        setFurthest(Math.max(indexOf(saved.stepId), indexOf(saved.furthestId)));
      } catch {}
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) localStorage.setItem(STORAGE_KEY, JSON.stringify({ spec, stepId: STEPS[step].id, furthestId: STEPS[furthest].id }));
  }, [spec, step, furthest, loaded]);

  useEffect(() => {
    if (!loaded) return;
    if (!logo) return localStorage.removeItem(LOGO_STORAGE_KEY);
    try {
      localStorage.setItem(LOGO_STORAGE_KEY, JSON.stringify(logo));
    } catch {
      // Over the storage quota: the browser-drawn PNG is only a fallback, keep the rest.
      try {
        localStorage.setItem(LOGO_STORAGE_KEY, JSON.stringify({ ...logo, png: undefined }));
      } catch {}
    }
  }, [logo, loaded]);

  const def = STEPS[step];
  const text = stepText(def, spec);
  const update = (patch: Partial<BrandSpec>) => setSpec((s) => ({ ...s, ...patch }));
  const canNext = stepComplete(def, spec);
  const isLast = step === STEPS.length - 1;
  const emptyOptional = def.kind === "text" && !def.required && def.field && !spec[def.field].trim();

  const go = (to: number) => {
    // pre-select applications the first time the user reaches that step
    if (to >= indexOf("applications")) {
      setSpec((s) => (s.applications.length ? s : { ...s, applications: defaultApplications(s.productType) }));
    }
    let clamped = Math.max(0, Math.min(STEPS.length - 1, to));
    // Skip questions that don't apply (an existing logo skips the logo type), in the direction of travel.
    const d = clamped >= step ? 1 : -1;
    while (clamped > 0 && clamped < STEPS.length - 1 && !stepVisible(STEPS[clamped], specRef.current)) clamped += d;
    setDir(clamped >= step ? 1 : -1);
    setStep(clamped);
    setFurthest((f) => Math.max(f, clamped));
    scrollPanel({ top: 0 });
  };
  const next = () => canNext && !isLast && go(step + 1);

  const tray = trayFor(def, spec, logo);
  const removeFromTray =
    def.kind === "references"
      ? (id: string) => {
          const key = PICK_KEY[def.id];
          const pick = spec[key] as Pick;
          update({ [key]: { ...pick, ids: pick.ids.filter((x) => x !== id) } } as Partial<BrandSpec>);
        }
      : undefined;
  const displayFont = spec.typography.display?.family;
  const shown = STEPS.map((_, i) => i).filter((i) => i === step || stepVisible(STEPS[i], spec));
  const at = shown.indexOf(step);
  /** Single-input steps sit in the middle of the panel. */
  const centered = def.kind === "text" || def.kind === "axis" || def.kind === "product-type";

  return (
    <MotionConfig reducedMotion="user">
      <StudioShell
        current={kitSlug}
        nav={<StepNav step={step} furthest={furthest} spec={spec} onJump={(i) => i <= furthest && go(i)} />}
        progress={(at + 1) / shown.length}
        toolbar={
          <>
            <RoundButton icon="back" label="Önceki soru" onClick={() => go(step - 1)} disabled={step === 0} />
            <RoundButton icon="forward" label="Sonraki soru" onClick={() => go(step + 1)} disabled={isLast || !canNext || step >= furthest} />
            <p className="ml-1.5 min-w-0 truncate text-[13px]">
              <span className="text-graphite">{SECTIONS.find((x) => x.id === def.section)?.title} / </span>
              {def.title}
            </p>
            {prev && step === 0 && (
              <button type="button" onClick={restorePrevious} className="ml-auto max-w-[45%] truncate rounded-full px-3 py-1.5 text-[13px] text-graphite ring-1 ring-line hover:bg-paper hover:text-ink">
                Önceki taslağa dön: {prev}
              </button>
            )}
            <span className={`${prev && step === 0 ? "" : "ml-auto"} shrink-0 pl-2 pr-1.5 font-mono text-[12px] text-graphite`}>
              {at + 1} / {shown.length}
            </span>
          </>
        }
        footer={
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <button type="button" onClick={() => go(step - 1)} disabled={step === 0} className="shrink-0 rounded-full px-4 py-2 text-sm font-medium text-graphite hover:text-ink disabled:opacity-30">
              Geri
            </button>
            <SelectionTray items={tray} onRemove={removeFromTray} />
            {!isLast && (
              <motion.button
                type="button"
                onClick={next}
                disabled={!canNext}
                whileTap={{ scale: 0.97 }}
                className="shrink-0 rounded-full bg-ink px-5 py-2 text-sm font-medium text-paper transition-colors hover:bg-[#333] disabled:opacity-25"
              >
                {def.kind === "review"
                  ? "Üretime geç"
                  : emptyOptional || ((def.kind === "references" || def.kind === "logo-source") && tray.length === 0)
                    ? "Geç"
                    : "Devam"}
              </motion.button>
            )}
          </div>
        }
      >
      <div className={`mx-auto w-full max-w-6xl px-5 pb-16 md:px-10 ${centered ? "flex min-h-full flex-col justify-center py-10" : "pt-8"}`}>
        {/* the chosen display font, for previews drawn with the user's brand */}
        {displayFont && <link rel="stylesheet" href={fontHref([displayFont, spec.typography.body?.family ?? displayFont])} />}

        {/* Nothing until the saved answers are back: a restored step then appears without a transition. */}
        {loaded && (
        <AnimatePresence mode="wait" custom={dir} initial={false}>
          <motion.div
            key={def.id}
            custom={dir}
            variants={stepVariants}
            initial="enter"
            animate="center"
            exit="exit"
            className={
              WIDE.has(def.kind)
                ? ""
                : def.kind === "logo-source"
                  ? "mx-auto w-full max-w-4xl"
                : def.kind === "product-type" || def.kind === "axis"
                  ? "mx-auto w-full max-w-3xl"
                  : def.kind === "contact"
                    ? "mx-auto w-full max-w-5xl"
                  : "mx-auto w-full max-w-[600px] text-center"
            }
          >
            {!def.hideQuestion && (
              <motion.h1 variants={partVariants} className={`font-display font-medium leading-tight tracking-[-0.035em] ${def.kind === "text" ? "text-[26px]" : "max-w-3xl text-[28px] md:text-[32px]"}`}>
                {text.question}
              </motion.h1>
            )}
            {text.hint && (
              <motion.p variants={partVariants} className={`max-w-2xl text-[15px] leading-relaxed text-graphite ${def.hideQuestion ? "" : "mt-2"} ${def.kind === "text" ? "mx-auto" : ""}`}>
                {text.hint}
              </motion.p>
            )}

            <motion.div variants={partVariants} className={def.hideQuestion && !text.hint ? "" : "mt-8"}>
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
              {def.kind === "logo-source" && <LogoSourceStep spec={spec} update={update} logo={logo} setLogo={setLogo} onNext={() => go(indexOf("logo-source") + 1)} />}
              {def.kind === "references" && def.category && (
                <ReferencesStep
                  def={def}
                  spec={spec}
                  pick={spec[PICK_KEY[def.id]] as Pick}
                  onChange={(p) => update({ [PICK_KEY[def.id]]: p } as Partial<BrandSpec>)}
                />
              )}
              {def.kind === "palette" && <PaletteStep spec={spec} update={update} logo={spec.existingLogo ? logo : undefined} />}
              {def.kind === "typography" && <TypeStep spec={spec} update={update} />}
              {def.kind === "applications" && <ApplicationsStep spec={spec} update={update} />}
              {def.kind === "contact" && <ContactStep spec={spec} update={update} />}
              {def.kind === "review" && <ReviewStep spec={spec} logo={spec.existingLogo ? logo : undefined} onEdit={(id) => go(indexOf(id))} />}
              {def.kind === "generate" && <GenerateStep spec={spec} logo={logo && logo.hash === spec.existingLogo?.hash ? logo : undefined} />}
            </motion.div>
          </motion.div>
        </AnimatePresence>
        )}
      </div>
      </StudioShell>
    </MotionConfig>
  );
}

/** The sidebar's step list: sections open and close, visited steps are links. */
function StepNav({ step, furthest, spec, onJump }: { step: number; furthest: number; spec: BrandSpec; onJump: (i: number) => void }) {
  const section = STEPS[step].section;
  // Sections the user opened or closed by hand; the current one is open otherwise.
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  return (
    <>
      <NavLabel>Marka özeti</NavLabel>
      {SECTIONS.map((sec) => {
        const steps = STEPS.map((s, i) => ({ s, i })).filter(({ s, i }) => s.section === sec.id && (i === step || stepVisible(s, spec)));
        const open = toggled[`${sec.id}:${section}`] ?? sec.id === section;
        const done = sec.id !== section && steps.every(({ i }) => i <= furthest);
        return (
          <div key={sec.id}>
            <div data-toggle>
              <NavItem onClick={() => setToggled((t) => ({ ...t, [`${sec.id}:${section}`]: !open }))}>
                <Icon name={done ? "check" : "folder"} />
                <span className="flex-1 truncate">{sec.title}</span>
                <Icon name="chevron" size={12} className={`transition-transform ${open ? "" : "-rotate-90"}`} />
              </NavItem>
            </div>
            {open && (
              <div className="pl-[25px]">
                {steps.map(({ s, i }) => (
                  <NavItem key={s.id} active={i === step} muted={i > furthest} disabled={i > furthest} onClick={() => onJump(i)}>
                    <span className="truncate">{s.title}</span>
                  </NavItem>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}

type StepProps = { spec: BrandSpec; update: (p: Partial<BrandSpec>) => void };

const input =
  "w-full rounded-2xl border border-line bg-white px-5 py-3 shadow-[0_1px_2px_rgb(0_0_0/0.04)] outline-none transition placeholder:text-graphite/60 focus:border-stock focus:shadow-[0_0_0_4px_rgb(0_0_0/0.04)]";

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
          className={`${input} min-h-44 py-4 text-[16px] leading-relaxed`}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) onSubmit();
          }}
        />
      ) : (
        <input
          {...common}
          className={`${input} rounded-full py-3.5 text-[16px]`}
          onKeyDown={(e) => {
            if (e.key === "Enter") onSubmit();
          }}
        />
      )}
      <p className="mt-4 text-[13px] text-graphite">{def.multiline ? "Ctrl + Enter ile devam" : "Enter ile devam"}</p>
    </>
  );
}

/** Contact details as a form, beside a live preview of the business card's back. */
function ContactStep({ spec, update }: StepProps) {
  const brand = brandLook(spec);
  const body = spec.typography.body ? `'${spec.typography.body.family}', var(--font-sans)` : "var(--font-sans)";
  const c = spec.contact;
  const set = (key: keyof typeof c, value: string) => update({ contact: { ...c, [key]: value } });
  const lines = [c.email, c.phone, c.web].filter((l) => l.trim());
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1fr_1.05fr]">
      <form className="grid grid-cols-2 gap-x-4 gap-y-3" onSubmit={(e) => e.preventDefault()} autoComplete="on">
        {CONTACT_FIELDS.map((f, i) => (
          <label key={f.key} className={`grid gap-1.5 ${f.wide ? "col-span-2" : "col-span-2 sm:col-span-1"}`}>
            <span className="text-xs font-semibold font-mono uppercase tracking-[0.06em] text-graphite">{f.label}</span>
            <input
              ref={i === 0 ? ref : undefined}
              type={f.type}
              name={f.key}
              autoComplete={f.autoComplete}
              value={c[f.key]}
              placeholder={f.placeholder}
              onChange={(e) => set(f.key, e.target.value)}
              className={`${input} py-3 text-base`}
            />
          </label>
        ))}
      </form>

      <div className="lg:sticky lg:top-8">
        <p className="mb-3 text-xs font-mono uppercase tracking-[0.06em] text-graphite">Kartvizit arka yüzü · canlı önizleme</p>
        <motion.div
          layout
          className="relative aspect-[85/55] w-full overflow-hidden rounded-2xl shadow-[0_24px_50px_-24px_rgb(17_17_17/0.55)]"
          style={{ background: brand.fg, color: brand.bg, fontFamily: body }}
          initial={{ rotateY: -12, opacity: 0 }}
          animate={{ rotateY: 0, opacity: 1 }}
          transition={pop}
        >
          <span className="absolute left-[7%] top-[11%] grid h-[18%] min-w-[18%] place-items-center rounded-lg px-2 text-sm font-bold" style={{ background: brand.primary, color: brand.fg, fontFamily: brand.font }}>
            {brand.initials}
          </span>
          <div className="absolute bottom-[16%] left-[7%] right-[7%]">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.p key={c.person || "name"} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="truncate text-[clamp(16px,3vw,26px)] font-extrabold leading-tight" style={{ fontFamily: brand.font }}>
                {c.person || spec.name || "Ad Soyad"}
              </motion.p>
            </AnimatePresence>
            {c.role && (
              <p className="truncate text-sm" style={{ color: brand.primary }}>
                {c.role}
              </p>
            )}
            <div className="mt-3 grid gap-0.5 text-xs opacity-90 sm:text-sm">
              <AnimatePresence initial={false}>
                {lines.map((l, i) => (
                  <motion.p key={i} layout initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="truncate">
                    {l}
                  </motion.p>
                ))}
              </AnimatePresence>
              {!lines.length && <p className="opacity-50">E-posta, telefon ve web burada görünür.</p>}
            </div>
          </div>
          <span className="absolute inset-x-0 bottom-0 h-[6.4%]" style={{ background: brand.primary }} />
        </motion.div>
        <p className="mt-3 text-sm text-graphite">
          Antetli kâğıtta sağ üstte web, e-posta ve telefon; altta adres yer alır. Afişlerde web adresin yazar.
        </p>
      </div>
    </div>
  );
}

function ProductTypeStep({ spec, onPick }: { spec: BrandSpec; onPick: (id: BrandSpec["productType"] & string) => void }) {
  return (
    <StaggerGrid className="grid grid-cols-2 gap-4 sm:grid-cols-3">
      {PRODUCT_TYPES.map((t) => {
        const on = spec.productType === t.id;
        return (
          <motion.button
            key={t.id}
            type="button"
            variants={itemVariants}
            whileHover="hover"
            whileTap={{ scale: 0.96 }}
            onClick={() => onPick(t.id)}
            aria-pressed={on}
            className={`overflow-hidden rounded-2xl border p-2 text-left transition-[border-color,box-shadow] ${
              on ? "border-ink bg-white shadow-[0_0_0_3px_var(--signal)]" : "border-line bg-white hover:border-stock hover:shadow-[0_16px_36px_-22px_rgb(17_17_17/0.5)]"
            }`}
          >
            <span className={`grid aspect-[5/4] place-items-center rounded-2xl transition-colors ${on ? "bg-signal/15" : "bg-paper"}`}>
              <motion.span
                className="block w-[78%]"
                variants={{ hover: { y: -4, rotate: -3, scale: 1.06 } }}
                animate={on ? { rotate: [0, -6, 5, 0], scale: [1, 1.1, 1] } : {}}
                transition={{ duration: 0.45, ease: "easeOut" }}
              >
                <ProductTypeArt id={t.id} className="w-full" />
              </motion.span>
            </span>
            <span className="block px-2 pb-1.5 pt-2.5 font-semibold">{t.label}</span>
          </motion.button>
        );
      })}
    </StaggerGrid>
  );
}

/** Picture keys for the two ends of each axis. */
const AXIS_POLES: Record<keyof BrandSpec["axes"], [string, string]> = {
  restrainedExpressive: ["restrained", "expressive"],
  geometricOrganic: ["geometric", "organic"],
  familiarExperimental: ["familiar", "experimental"],
  seriousPlayful: ["serious", "playful"],
  luxuryAccessible: ["luxury", "accessible"],
};

/**
 * One personality axis: two illustrated ends that grow with the slider, and a
 * label that says where the slider sits ("Çok tanıdık" … "Çok deneysel").
 */
function AxisStep({ axisKey, spec, update }: StepProps & { axisKey: keyof BrandSpec["axes"] }) {
  const a = AXES.find((x) => x.key === axisKey)!;
  const [leftPole, rightPole] = AXIS_POLES[axisKey];
  const v = spec.axes[axisKey];
  const set = (n: number) => update({ axes: { ...spec.axes, [axisKey]: n } });
  const label = axisLabel(axisKey, v);
  const side = (title: string, hint: string, pole: string, target: number, weight: number) => (
    <motion.button
      type="button"
      onClick={() => set(target)}
      animate={{ scale: 0.9 + 0.12 * weight, opacity: 0.5 + 0.5 * weight }}
      whileHover={{ y: -4 }}
      whileTap={{ scale: 0.95 }}
      transition={pop}
      className={`rounded-2xl border bg-white p-2.5 text-left transition-[border-color,box-shadow] ${
        weight > 0.6 ? "border-ink shadow-[0_0_0_3px_var(--signal)]" : "border-line hover:border-stock"
      }`}
    >
      <span className={`grid aspect-[5/4] place-items-center rounded-2xl transition-colors ${weight > 0.6 ? "bg-signal/15" : "bg-paper"}`}>
        <motion.span className="block w-[78%]" animate={{ rotate: weight > 0.6 ? [0, -4, 3, 0] : 0 }} transition={{ duration: 0.45 }}>
          <AxisArt pole={pole} className="w-full" />
        </motion.span>
      </span>
      <span className="block px-2 pt-3 font-display text-2xl font-medium tracking-[-0.03em]">{title}</span>
      <span className="block px-2 pb-1.5 text-sm text-graphite">{hint}</span>
    </motion.button>
  );
  return (
    <div>
      <div className="grid grid-cols-2 gap-5">
        {side(a.left, a.leftHint, leftPole, 10, (100 - v) / 100)}
        {side(a.right, a.rightHint, rightPole, 90, v / 100)}
      </div>
      <div className="mt-8 flex h-10 items-center justify-center">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={label}
            initial={{ opacity: 0, y: 12, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.8 }}
            transition={pop}
            className="rounded-full bg-ink px-5 py-2 font-display text-lg font-medium tracking-[-0.03em] text-paper"
          >
            {label}
          </motion.span>
        </AnimatePresence>
      </div>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={v}
        aria-label={`${a.left} – ${a.right}`}
        aria-valuetext={label}
        onChange={(e) => set(Number(e.target.value))}
        className="mt-5 w-full accent-[var(--ink)]"
      />
      <div className="mt-1 flex justify-between text-xs text-graphite/70">
        <span>Çok {a.left.toLocaleLowerCase("tr")}</span>
        <span>Dengeli</span>
        <span>Çok {a.right.toLocaleLowerCase("tr")}</span>
      </div>
    </div>
  );
}

/** Above this many cards a step gets search and tag filters. */
const FILTER_FROM = 12;

const fold = (s: string) => s.toLocaleLowerCase("tr").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i");

function ReferencesStep({ def, spec, pick, onChange }: { def: StepDef; spec: BrandSpec; pick: Pick; onChange: (p: Pick) => void }) {
  const all = referencesFor(def.category!);
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState<string>();
  const filterable = all.length > FILTER_FROM;
  const tags = useMemo(() => [...new Set(all.flatMap((c) => c.tags))].filter((t) => TAG_LABELS[t]), [all]);
  // Picks always stay in view, so a filter never hides what's selected.
  const cards = all.filter(
    (c) =>
      pick.ids.includes(c.id) ||
      ((!tag || c.tags.includes(tag)) && (!query.trim() || fold(`${c.title} ${c.blurb}`).includes(fold(query.trim())))),
  );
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
      {filterable && (
        <div className="mb-6 flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`${all.length} seçenekte ara`}
            aria-label="Seçeneklerde ara"
            className="mr-2 w-full rounded-full bg-white px-5 py-2.5 text-sm ring-1 ring-line outline-none focus:ring-2 focus:ring-ink sm:w-64"
          />
          {tags.length > 0 &&
            [undefined, ...tags].map((t) => (
              <button
                key={t ?? "all"}
                type="button"
                onClick={() => setTag(t)}
                aria-pressed={tag === t}
                className={`relative rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1 ring-line ${tag === t ? "text-paper" : "bg-white hover:bg-paper"}`}
              >
                {tag === t && <motion.span layoutId={`tag-${def.id}`} className="absolute inset-0 rounded-full bg-ink" transition={pop} />}
                <span className="relative">{t ? TAG_LABELS[t] : "Tümü"}</span>
              </button>
            ))}
        </div>
      )}
      {cards.every((c) => pick.ids.includes(c.id)) && (query.trim() || tag) && (
        <p className="pb-6 text-sm text-graphite">Seçtiklerin dışında eşleşen seçenek yok. Başka bir kelime ya da etiket dene.</p>
      )}
      <StaggerGrid key={tag ?? "all"} className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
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

function PaletteStep({ spec, update, logo }: StepProps & { logo?: StoredLogo }) {
  const options = useMemo(() => {
    const ranked = palettesFor(spec);
    if (!logo) return ranked;
    // The logo's own colors come first: an existing brand keeps them.
    const own = { ...ranked[0].option, id: "from-logo", name: "Logonun renkleri", premise: "Mevcut logondan alınan renkler.", colors: logo.palette };
    return [{ option: own, score: Infinity }, ...ranked];
  }, [spec, logo]);
  const name = spec.name.trim() || "Brand Anything";
  return (
    <StaggerGrid className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {options.map(({ option: p, score }, i) => {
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
              <p className="absolute left-[8%] top-[14%] max-w-[70%] font-display text-2xl font-medium tracking-[-0.03em] leading-none">{name}</p>
              <p className="absolute left-[8%] top-[44%] max-w-[60%] text-[11px] leading-snug opacity-70">{p.premise}</p>
              <span className="absolute bottom-[10%] left-[8%] rounded-full px-3.5 py-1.5 text-xs font-semibold" style={{ background: primary, color: bg }}>
                Başla
              </span>
              {i < 3 && score > 0 && (
                <span className="absolute right-[6%] bottom-[10%] rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-ink">
                  {p.id === "from-logo" ? "logondan" : "önerilen"}
                </span>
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
  const ranked = useMemo(() => typePairsFor(spec), [spec]);
  const options = ranked.map((r) => r.option);
  const families = [...new Set(options.flatMap((o) => [o.display.family, o.body.family]))];
  const fg = spec.palette.colors.find((c) => c.role === "text")?.hex ?? "#111111";
  const bg = spec.palette.colors.find((c) => c.role === "background")?.hex ?? "#FFFFFF";
  const accent = spec.palette.colors.find((c) => c.role === "primary")?.hex ?? "#FF5B1F";
  return (
    <>
      <link rel="stylesheet" href={fontHref(families)} />
      <StaggerGrid className="grid gap-5 md:grid-cols-2">
        {options.map((t, i) => (
          <SelectCard
            key={t.id}
            selected={spec.typography.pickId === t.id}
            onSelect={() => update({ typography: { pickId: t.id, display: t.display, body: t.body } })}
            className="overflow-hidden p-6"
            style={{ background: bg, color: fg }}
          >
            <p className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.06em]">
              <span lang="en" className="opacity-60">
                {t.name} · {t.display.family} + {t.body.family}
              </span>
              {i < 3 && ranked[i].score > 0 && <span className="rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold text-ink">önerilen</span>}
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
          <motion.div key={g} variants={itemVariants} className="rounded-2xl border border-line bg-white/70 p-5">
            <div className="flex items-baseline justify-between gap-3">
              <p className="font-semibold">{label}</p>
              <button
                type="button"
                onClick={() =>
                  set(all ? spec.applications.filter((id) => !items.some((a) => a.id === id)) : [...new Set([...spec.applications, ...items.map((a) => a.id)])])
                }
                className="text-xs font-semibold text-graphite underline-offset-4 hover:text-ink hover:underline"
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
                          className="inline-block overflow-hidden text-paper"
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

/** A bento card on the review board, with an edit link back to its step. */
function BoardCard({ title, edit, onEdit, className = "", style, children }: {
  title: string;
  edit?: string;
  onEdit: (stepId: string) => void;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  return (
    <motion.section
      variants={itemVariants}
      className={`group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-white p-5 ${className}`}
      style={style}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] font-mono uppercase tracking-[0.06em] opacity-60">{title}</p>
        {edit && (
          <button
            type="button"
            onClick={() => onEdit(edit)}
            className="rounded-full bg-white/80 px-3 py-1 text-xs font-semibold text-graphite underline-offset-4 hover:text-ink hover:underline opacity-70 ring-1 ring-line transition hover:opacity-100 group-hover:opacity-100"
          >
            Düzenle
          </button>
        )}
      </div>
      {children}
    </motion.section>
  );
}

function ReviewStep({ spec, logo, onEdit }: { spec: BrandSpec; logo?: StoredLogo; onEdit: (stepId: string) => void }) {
  const jobs = useMemo(() => planJobs(spec), [spec]);
  const brand = brandLook(spec);
  const body = spec.typography.body ? `'${spec.typography.body.family}', var(--font-sans)` : "var(--font-sans)";
  const product = PRODUCT_TYPES.find((t) => t.id === spec.productType);
  const download = () => {
    const blob = new Blob([JSON.stringify(spec, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "brand.json";
    a.click();
  };
  const picks = STEPS.filter((st) => st.kind === "references" && st.category && stepVisible(st, spec)).flatMap((st) => {
    const pick = spec[PICK_KEY[st.id]] as Pick;
    return referencesFor(st.category!)
      .filter((c) => pick.ids.includes(c.id))
      .map((card) => ({ step: st, card }));
  });
  const candidates = jobs.filter((j) => j.phase === "candidates");
  const logos = candidates.filter((j) => j.stage === "logo").length;
  const mascots = candidates.filter((j) => j.stage === "mascot").length;
  const groups = Object.entries(GROUP_LABELS)
    .map(([g, label]) => ({ label, n: APPLICATIONS.filter((a) => a.group === g && spec.applications.includes(a.id)).length }))
    .filter((g) => g.n > 0);

  return (
    <StaggerGrid className="grid gap-4 md:grid-cols-6">
      {/* hero: the brand in its own colours and type */}
      <BoardCard title="Marka" edit="name" onEdit={onEdit} className="md:col-span-4 md:row-span-2" style={{ background: brand.bg, color: brand.fg, borderColor: "transparent" }}>
        <div className="flex min-h-56 flex-1 flex-col justify-between gap-6 md:min-h-64">
          <div>
            <p className="mt-4 text-5xl leading-[0.95] md:text-6xl" style={{ fontFamily: brand.font, fontWeight: spec.typography.display?.weight ?? 800 }}>
              {brand.name}
            </p>
            {spec.idea && (
              <p className="mt-4 max-w-md text-base opacity-80" style={{ fontFamily: body }}>
                {spec.idea}
              </p>
            )}
          </div>
          <div className="flex items-end justify-between gap-4">
            <div className="flex flex-wrap gap-2 text-sm" style={{ fontFamily: body }}>
              {product && <span className="rounded-full px-3 py-1" style={{ background: brand.primary, color: brand.bg }}>{product.label}</span>}
              {spec.audience && <span className="rounded-full px-3 py-1 ring-1" style={{ borderColor: brand.fg }}>{spec.audience}</span>}
            </div>
            {spec.productType && <ProductTypeArt id={spec.productType} className="w-28 shrink-0 md:w-36" />}
          </div>
        </div>
      </BoardCard>

      <BoardCard title="Palet" edit="palette" onEdit={onEdit} className="md:col-span-2">
        {spec.palette.colors.length ? (
          <div className="mt-3 grid gap-1.5">
            {spec.palette.colors.map((c) => (
              <div key={c.hex} className="flex items-center gap-3">
                <span className="h-8 w-8 shrink-0 rounded-lg ring-1 ring-black/10" style={{ background: c.hex }} />
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{c.name}</span>
                <span className="font-mono text-xs text-graphite">{c.hex}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-sm text-graphite">Henüz seçilmedi.</p>
        )}
      </BoardCard>

      <BoardCard title="Tipografi" edit="typography" onEdit={onEdit} className="md:col-span-2">
        {spec.typography.display ? (
          <>
            <p className="mt-3 text-5xl leading-none" style={{ fontFamily: brand.font, fontWeight: spec.typography.display.weight }}>
              Aa Ğğ
            </p>
            <p className="mt-3 text-sm" style={{ fontFamily: body }}>
              {spec.typography.display.family} + {spec.typography.body?.family}
            </p>
          </>
        ) : (
          <p className="mt-3 text-sm text-graphite">Henüz seçilmedi.</p>
        )}
      </BoardCard>

      <BoardCard title="Kişilik" onEdit={onEdit} className="md:col-span-3">
        <div className="mt-3 grid gap-3">
          {AXES.map((a) => {
            const v = spec.axes[a.key];
            return (
              <button key={a.key} type="button" onClick={() => onEdit(`axis-${a.key}`)} className="group/axis text-left">
                <div className="flex justify-between text-xs text-graphite">
                  <span>{a.left}</span>
                  <span className="font-semibold text-ink">{axisLabel(a.key, v)}</span>
                  <span>{a.right}</span>
                </div>
                <span className="relative mt-1.5 block h-2 rounded-full bg-line">
                  <motion.span
                    className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-signal ring-4 ring-white transition-transform group-hover/axis:scale-125"
                    initial={{ left: "50%" }}
                    animate={{ left: `${v}%` }}
                    transition={{ type: "spring", stiffness: 120, damping: 16, delay: 0.3 }}
                  />
                </span>
              </button>
            );
          })}
        </div>
      </BoardCard>

      <BoardCard title="Görsel dil" onEdit={onEdit} className="md:col-span-3">
        {logo && (
          <button type="button" onClick={() => onEdit("logo-source")} className="mt-3 flex items-center gap-3 text-left" title="Mevcut logo">
            <LogoPreview logo={logo} className="h-16 w-28 shrink-0 p-2" />
            <span className="text-sm">
              <span className="block font-semibold">Mevcut logon</span>
              <span className="block text-graphite">Kit bunun üzerine kurulur.</span>
            </span>
          </button>
        )}
        {picks.length ? (
          <div className="mt-3 grid grid-cols-3 gap-2.5">
            {picks.map(({ step, card }) => (
              <button key={card.id} type="button" onClick={() => onEdit(step.id)} className="group/pick text-left" title={`${step.title}: ${card.title}`}>
                <span className="block overflow-hidden rounded-xl transition-transform group-hover/pick:-translate-y-0.5">
                  <Preview card={card} brand={brand} />
                </span>
                <span className="mt-1 block truncate text-[11px] text-graphite">{step.title}</span>
                <span className="block truncate text-xs font-semibold">{card.title}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-sm text-graphite">Henüz bir şey seçmedin.</p>
        )}
      </BoardCard>

      <BoardCard title="Kit" edit="applications" onEdit={onEdit} className="md:col-span-4">
        <p className="mt-3 font-display text-3xl font-medium tracking-[-0.03em]">{spec.applications.length} uygulama</p>
        <button type="button" onClick={() => onEdit("contact")} className="mt-1 block max-w-full truncate text-left text-sm text-graphite hover:text-ink">
          İletişim: {[spec.contact.person, spec.contact.email, spec.contact.web].filter(Boolean).join(" · ") || "eklenmedi"}
        </button>
        <div className="mt-3 flex flex-wrap gap-2">
          {groups.map((g) => (
            <span key={g.label} className="rounded-full bg-paper px-3 py-1 text-sm">
              {g.label} <b>{g.n}</b>
            </span>
          ))}
        </div>
      </BoardCard>

      <BoardCard title="Sırada" onEdit={onEdit} className="md:col-span-2" style={{ background: "var(--ink)", color: "var(--paper)", borderColor: "transparent" }}>
        <p className="mt-3 text-lg leading-snug">
          {spec.existingLogo ? (
            mascots ? (
              <>
                Logon hazır. Önce <b>{mascots} maskot</b> adayı üretilecek; seçtiğinle kitin tamamlanır.
              </>
            ) : (
              <>Logon hazır: ikon, mockup&apos;lar ve baskı dosyaları doğrudan onunla üretilir.</>
            )
          ) : (
            <>
              Önce <b>{logos} logo</b>
              {mascots ? (
                <>
                  {" "}ve <b>{mascots} maskot</b>
                </>
              ) : null}{" "}
              adayı üretilecek. Seçtiğin logo ile kitin tamamlanır.
            </>
          )}
        </p>
        <button type="button" onClick={download} className="mt-4 text-sm font-semibold text-graphite underline-offset-4 hover:text-ink hover:underline underline-offset-4 hover:underline">
          brand.json indir
        </button>
      </BoardCard>
    </StaggerGrid>
  );
}
