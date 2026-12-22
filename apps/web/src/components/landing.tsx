"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion, useAnimationFrame, useInView, useReducedMotion } from "motion/react";
import { COPY, INSTALL, REPO, type Lang } from "@/lib/landing-copy";
import { Lockup } from "./logo";
import css from "./landing.module.css";

type Copy = (typeof COPY)["tr"];
const WRAP = "mx-auto w-full max-w-[1240px] px-5";
const EASE = [0.22, 1, 0.36, 1] as const;
const LABEL = "font-mono text-[11px] uppercase tracking-[0.06em]";

export function Landing({ lang }: { lang: Lang }) {
  const t = COPY[lang];
  return (
    <MotionConfig reducedMotion="user">
      <main lang={lang} className="flex-1 bg-paper text-ink">
        <Nav t={t} lang={lang} />
        <Hero t={t} />
        <Three t={t} />
        <Kit t={t} />
        <Gallery t={t} />
        <Agent t={t} />
        <Faq t={t} />
        <End t={t} />
        <Footer t={t} />
      </main>
    </MotionConfig>
  );
}

function Nav({ t, lang }: { t: Copy; lang: Lang }) {
  const link = "text-[13px] font-medium transition-colors hover:text-graphite";
  return (
    <nav className={`${WRAP} flex h-[72px] items-center gap-8`}>
      <Lockup size={30} />
      <div className="hidden items-center gap-6 md:flex">
        <a href="#how" className={link}>{t.nav.how}</a>
        <a href="#examples" className={link}>{t.nav.examples}</a>
        <a href="#faq" className={link}>{t.nav.faq}</a>
      </div>
      <div className="ml-auto flex items-center gap-2">
        <div className="flex rounded-full bg-black/[0.05] p-0.5 text-[12px] font-medium">
          {(["tr", "en"] as const).map((l) => (
            <Link
              key={l}
              href={l === "tr" ? "/" : "/en"}
              hrefLang={l}
              aria-current={l === lang ? "page" : undefined}
              className={`rounded-full px-2.5 py-1 ${l === lang ? "bg-white shadow-sm" : "text-graphite hover:text-ink"}`}
            >
              {l.toUpperCase()}
            </Link>
          ))}
        </div>
        <Link href="/studio" className={`${link} hidden rounded-full bg-white px-3.5 py-2 ring-1 ring-line sm:block`}>
          {t.nav.studio}
        </Link>
        <a href="#install" className="hidden rounded-full bg-ink px-4 py-2 text-[13px] font-medium text-paper transition-colors hover:bg-[#333] sm:block">
          {t.nav.install}
        </a>
      </div>
    </nav>
  );
}

/** The install command with a copy button; the page's one call to action. */
function Install({ t, id }: { t: Copy; id?: string }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(false), 1800);
    return () => clearTimeout(timer);
  }, [done]);
  return (
    <div id={id} className="flex w-full max-w-[460px] items-center rounded-full bg-white p-1.5 text-ink shadow-[0_1px_2px_rgb(0_0_0/0.06),0_10px_30px_-16px_rgb(0_0_0/0.3)] ring-1 ring-line">
      <code className="min-w-0 flex-1 select-all overflow-x-auto whitespace-nowrap px-4 font-mono text-[12.5px] text-graphite [scrollbar-width:none]">{INSTALL}</code>
      <button
        type="button"
        onClick={() => navigator.clipboard?.writeText(INSTALL).then(() => setDone(true), () => {})}
        className="shrink-0 rounded-full bg-ink px-5 py-2.5 text-[13px] font-medium text-paper transition-colors hover:bg-[#333]"
      >
        <span aria-live="polite">{done ? t.copied : t.copy}</span>
      </button>
    </div>
  );
}

function TwoLine({ a, b, as: Tag = "h2", className = "" }: { a: string; b: string; as?: "h1" | "h2"; className?: string }) {
  return (
    <Tag className={`font-medium tracking-[-0.04em] ${Tag === "h1" ? "text-[clamp(2.4rem,4.4vw,3.6rem)] leading-[1.04]" : "text-[clamp(1.75rem,2.8vw,2.3rem)] leading-[1.12]"} ${className}`}>
      {a}
      <br />
      <span className="text-graphite">{b}</span>
    </Tag>
  );
}

function Rise({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 28 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-60px" }} transition={{ duration: 0.8, ease: EASE, delay }} className={className}>
      {children}
    </motion.div>
  );
}

/* ── Hero ─────────────────────────────────────────────────────────── */

function Hero({ t }: { t: Copy }) {
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const set = () => {
      frame = 0;
      const at = (from: number, over: number) => Math.min(1, Math.max(0, (window.scrollY - from) / over));
      const ease = (v: number) => v * v * (3 - 2 * v);
      stage.current?.style.setProperty("--p", ease(at(0, 260)).toFixed(4));
      stage.current?.style.setProperty("--q", ease(at(140, 280)).toFixed(4));
    };
    const onScroll = () => (frame ||= requestAnimationFrame(set));
    set();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);
  const card = { hidden: { opacity: 0, y: 40 }, show: { opacity: 1, y: 0, transition: { duration: 1, ease: EASE } } };
  return (
    <header>
      <div className={`${WRAP} flex flex-wrap items-end justify-between gap-x-10 gap-y-8 pt-[clamp(4rem,17vh,11rem)] pb-9`}>
        <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: EASE }}>
          <TwoLine as="h1" a={t.hero.a} b={t.hero.b} />
          <p className="mt-4 max-w-[31rem] text-[15px] leading-relaxed">{t.hero.sub}</p>
        </motion.div>
        <Install t={t} id="install" />
      </div>
      <div ref={stage} className={`${css.stage} relative h-[clamp(480px,64vh,640px)] overflow-hidden bg-[#a5662a]`}>
        <Image src="/landing/field.webp" alt="" fill priority sizes="100vw" className="object-cover" />
        <motion.div initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.12, delayChildren: 0.25 } } }} className="absolute inset-0 flex items-center justify-center gap-3.5 px-5">
          <div className={`${css.left} hidden min-[900px]:block`}>
            <motion.div variants={card}><BriefCard t={t} /></motion.div>
          </div>
          <div className={`${css.middle} relative z-10 w-full max-w-[330px]`}>
            <motion.div variants={card}><AskCard t={t} /></motion.div>
          </div>
          <div className={`${css.right} hidden min-[900px]:block`}>
            <motion.div variants={card}><ShotsCard t={t} /></motion.div>
          </div>
        </motion.div>
      </div>
    </header>
  );
}

const CardHead = ({ eyebrow, title }: { eyebrow: string; title: string }) => (
  <div className="px-3.5 pt-3 pb-3">
    <p className="text-[11px] text-ink/60">{eyebrow}</p>
    <p className="text-[14px] font-medium tracking-[-0.01em]">{title}</p>
  </div>
);

function BriefCard({ t }: { t: Copy }) {
  const lead = [
    <span key="c" className="flex -space-x-2">{["#F3EBDD", "#C46A3A", "#7A8B5A"].map((c) => <i key={c} className="h-3.5 w-3.5 rounded-full ring-1 ring-black/10" style={{ background: c }} />)}</span>,
    <span key="t" className="font-serif text-[15px] font-bold leading-none text-[#3B3024]">Aa</span>,
    <span key="p" className="h-2 w-2 rounded-full bg-[#C46A3A]" />,
  ];
  return (
    <div className={`${css.glass} w-[300px] rounded-[18px] p-1.5`}>
      <CardHead {...t.cards.brief} />
      <ul className={`${css.pane} rounded-[13px] px-3 py-1`}>
        {t.cards.briefRows.map(([k, v], i) => (
          <li key={k} className="flex items-center gap-3 py-2.5">
            <span className="grid w-6 shrink-0 place-items-center">{lead[i]}</span>
            <span>
              <span className="block text-[12.5px] font-medium leading-tight">{k}</span>
              <span className="block text-[11px] text-ink/60">{v}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function AskCard({ t }: { t: Copy }) {
  const c = t.cards.ask;
  return (
    <div className={`${css.glass} rounded-[20px] p-1.5`}>
      <CardHead eyebrow={c.eyebrow} title={c.title} />
      <div className="relative space-y-1.5">
        <div className="rounded-[13px] bg-white px-4 py-3.5">
          <p className="text-[11px] text-graphite">{c.you}</p>
          <p className="mt-0.5 text-[17px] font-medium tracking-[-0.025em]">{c.say}</p>
        </div>
        <span className="absolute left-1/2 top-[74px] z-10 grid h-7 w-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-lg bg-white text-[12px] shadow-md" aria-hidden>↓</span>
        <div className="flex items-center justify-between rounded-[13px] bg-white px-4 py-3.5">
          <div>
            <p className="text-[11px] text-graphite">{c.gets}</p>
            <p className="mt-0.5 font-serif text-[24px] font-bold leading-tight text-[#3B3024]">Somun</p>
          </div>
          <Image src="/landing/somun.svg" alt="" width={84} height={56} unoptimized />
        </div>
        <p className="rounded-[13px] bg-white/80 py-3 text-center text-[13px] font-medium">{c.button}</p>
      </div>
    </div>
  );
}

function ShotsCard({ t }: { t: Copy }) {
  const c = t.cards.shots;
  return (
    <div className={`${css.glass} w-[300px] rounded-[18px] p-1.5`}>
      <CardHead eyebrow={c.eyebrow} title={c.title} />
      <ul className={`${css.pane} rounded-[13px] px-3 py-1`}>
        {["tote-bag", "coffee-cup", "apron"].map((f, i) => (
          <li key={f} className="flex items-center gap-3 py-2">
            <Image src={`/landing/somun-${f}.webp`} alt="" width={34} height={34} className="h-[34px] w-[34px] rounded-lg object-cover" />
            <span className="flex-1 text-[12.5px] font-medium">{t.cards.items[i]}</span>
            <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-medium ${i === 2 ? "bg-[#ffe2b8] text-[#8a4b00]" : "bg-[#cfeeda] text-[#13663a]"}`}>{i === 2 ? c.busy : c.done}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ── Three steps ──────────────────────────────────────────────────── */

const WAVES: number[][] = [
  [8, 0, 22, 12, 4],
  [18, 18, 18, 18, 18],
  [30, 24, 34, 14, 6],
];

/** Dotted guides with small squares that move in a wave, one behaviour per column. */
function Pixels({ kind }: { kind: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const on = useInView(ref);
  return (
    <div ref={ref} className="flex h-12 gap-[11px]" aria-hidden>
      {WAVES[kind].map((y, i) => (
        <span key={i} className="relative w-[5px]">
          <span className={`${css.dots} absolute inset-y-1 left-[2px] w-px opacity-60`} />
          <motion.span
            className="absolute left-0 top-0 h-[5px] w-[5px] bg-ink"
            initial={{ y }}
            animate={on ? { y: kind === 0 ? [y, 34 - y, y] : kind === 1 ? [18, i % 2 ? 6 : 30, 18, 18] : [38, y / 3, 38] } : { y }}
            transition={{ duration: kind === 1 ? 3.6 : 2.8, delay: i * 0.16, repeat: Infinity, ease: "easeInOut" }}
          />
        </span>
      ))}
    </div>
  );
}

function Three({ t }: { t: Copy }) {
  return (
    <section id="how" className={`${WRAP} scroll-mt-10 pt-32 md:pt-40`}>
      <Rise><TwoLine a={t.three.a} b={t.three.b} /></Rise>
      <div className="mt-14 grid gap-y-12 md:grid-cols-3">
        {t.three.cols.map((c, i) => (
          <Rise key={c.tag} delay={i * 0.08} className="border-l border-line pl-6 pr-8">
            <Pixels kind={i} />
            <p className={`${LABEL} mt-12`}>{c.tag}</p>
            <p className="mt-3 max-w-[20rem] text-[14.5px] leading-relaxed text-graphite">
              <span className="text-ink">{c.strong}</span> {c.rest}
            </p>
          </Rise>
        ))}
      </div>
    </section>
  );
}

/* ── The kit ──────────────────────────────────────────────────────── */

function Kit({ t }: { t: Copy }) {
  const k = t.kit;
  return (
    <section className={`${WRAP} pt-32 md:pt-40`}>
      <Rise className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className={`${LABEL} mb-4`}>{k.eyebrow}</p>
          <TwoLine a={k.a} b={k.b} />
        </div>
        <p className="max-w-[25rem] text-[14.5px] leading-relaxed">{k.side}</p>
      </Rise>
      <div className="mt-10 grid gap-2.5 md:grid-cols-2">
        <Rise>
          <Tall image="rust" title={k.flow.title} body={k.flow.body}><Flow nodes={k.flow.nodes} vals={k.flow.vals} /></Tall>
        </Rise>
        <Rise delay={0.08}>
          <Tall image="mist" title={k.globe.title} body={k.globe.body}><Globe /></Tall>
        </Rise>
      </div>
      <div className="mt-2.5 grid gap-2.5 md:grid-cols-3">
        {k.small.map((s, i) => (
          <Rise key={s.title} delay={i * 0.06} className="flex min-h-[270px] flex-col rounded-[14px] bg-[#f3f2ed] p-6">
            <SmallIcon kind={i} />
            <p className="mt-auto text-[15px] leading-snug text-graphite">
              {s.title}
              <br />
              {s.sub}
            </p>
            <p className="mt-3 text-[14.5px] leading-relaxed">{s.body}</p>
          </Rise>
        ))}
      </div>
    </section>
  );
}

function Tall({ image, title, body, children }: { image: string; title: string; body: string; children: React.ReactNode }) {
  return (
    <div className="relative aspect-[4/5] overflow-hidden rounded-[14px] bg-[#5a2410] text-paper sm:aspect-square">
      <Image src={`/landing/${image}.webp`} alt="" fill sizes="(min-width: 768px) 600px, 100vw" className="object-cover" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent" />
      <div className="absolute inset-x-0 top-0 bottom-[31%] sm:bottom-[24%]">{children}</div>
      <div className="absolute inset-x-6 bottom-6">
        <p className="text-[15px] text-paper/75">{title}</p>
        <p className="mt-1.5 max-w-[26rem] text-[14.5px] leading-relaxed">{body}</p>
      </div>
    </div>
  );
}

function Flow({ nodes, vals }: { nodes: string[]; vals: string[] }) {
  const ys = [70, 200, 330];
  return (
    <svg viewBox="0 0 560 420" className="h-full w-full" aria-hidden>
      {ys.map((y) => (
        <path key={y} className={css.dash} fill="none" stroke="#fff" strokeOpacity="0.7" strokeWidth="1.4" d={y === 200 ? "M262 200H388" : `M262 ${y}H306Q330 ${y} 330 ${y < 200 ? y + 24 : y - 24}V${y < 200 ? 176 : 224}Q330 200 354 200H388`} />
      ))}
      {ys.map((y, i) => (
        <g key={y}>
          <motion.rect x="110" y={y - 26} width="152" height="52" rx="3" fill="#2a0c03" stroke="#fff" initial={{ fillOpacity: 0.35, strokeOpacity: 0.3 }} animate={{ fillOpacity: [0.35, 0.7, 0.35], strokeOpacity: [0.3, 1, 0.3] }} transition={{ duration: 3.6, delay: i * 1.2, repeat: Infinity, ease: "easeInOut" }} />
          {[[110, y - 26], [262, y - 26], [110, y + 26], [262, y + 26]].map(([cx, cy]) => (
            <rect key={`${cx}${cy}`} x={cx - 2} y={cy - 2} width="4" height="4" fill="#fff" />
          ))}
          <text x="126" y={y - 4} fill="#fff" fillOpacity="0.7" fontSize="11" style={{ fontFamily: "var(--font-geist-mono)" }}>{nodes[i]}</text>
          <text x="126" y={y + 14} fill="#fff" fontSize="13" style={{ fontFamily: "var(--font-geist-mono)" }}>{vals[i]}</text>
        </g>
      ))}
      <motion.circle cx="428" cy="200" fill="none" stroke="#fff" initial={{ r: 40, opacity: 0.5 }} animate={{ r: [40, 66], opacity: [0.6, 0] }} transition={{ duration: 1.8, repeat: Infinity, ease: "easeOut" }} />
      <image href="/brand/mark.svg" x="388" y="160" width="80" height="80" />
    </svg>
  );
}

/** Products on a slowly turning wire globe: [picture, latitude, longitude] in degrees. */
const SPOTS: [string, number, number][] = [
  ["somun-tote-bag", 38, 10],
  ["ostim-mug", 12, 75],
  ["somun-coffee-cup", -28, 40],
  ["ostim-varsity-jacket", 30, 140],
  ["somun-business-card", -8, 195],
  ["ostim-cap", 48, 250],
  ["somun-paper-bag", -36, 150],
  ["ostim-backpack", 4, 300],
  ["somun-hoodie-2", -40, 270],
];
const R = 170;
const rad = (d: number) => (d * Math.PI) / 180;
const spot = (lat: number, lon: number) => {
  const x = Math.cos(rad(lat)) * Math.sin(rad(lon)) * R;
  const z = Math.cos(rad(lat)) * Math.cos(rad(lon));
  return { transform: `translate(${x.toFixed(1)}px, ${(-Math.sin(rad(lat)) * R).toFixed(1)}px) scale(${(0.72 + 0.28 * z).toFixed(3)})`, opacity: (0.35 + 0.65 * ((z + 1) / 2)).toFixed(3), zIndex: z > 0 ? 2 : 0 };
};
const MERIDIANS = [0, 30, 60, 90, 120, 150];

function Globe() {
  const box = useRef<HTMLDivElement>(null);
  const thumbs = useRef<(HTMLDivElement | null)[]>([]);
  const lines = useRef<(SVGEllipseElement | null)[]>([]);
  const on = useInView(box);
  const still = useReducedMotion();
  useAnimationFrame((ms) => {
    if (!on || still) return;
    const turn = ms / 90;
    SPOTS.forEach(([, lat, lon], i) => {
      const s = spot(lat, lon + turn);
      const el = thumbs.current[i];
      if (el) Object.assign(el.style, { transform: s.transform, opacity: s.opacity, zIndex: String(s.zIndex) });
    });
    MERIDIANS.forEach((m, i) => lines.current[i]?.setAttribute("rx", Math.abs(Math.sin(rad(m + turn)) * R).toFixed(1)));
  });
  return (
    <div ref={box} className="absolute inset-0 grid place-items-center" aria-hidden>
      <div className="relative h-[360px] w-[360px] scale-[0.68] sm:scale-100">
        <svg viewBox="-180 -180 360 360" className="absolute inset-0" fill="none" stroke="#fff" strokeWidth="1">
          <circle r={R} strokeOpacity="0.85" />
          {MERIDIANS.map((m, i) => (
            <ellipse key={m} ref={(el) => void (lines.current[i] = el)} rx={Math.abs(Math.sin(rad(m)) * R).toFixed(1)} ry={R} strokeOpacity="0.38" />
          ))}
          {[-45, -15, 15, 45].map((l) => (
            <line key={l} x1={(-Math.cos(rad(l)) * R).toFixed(1)} x2={(Math.cos(rad(l)) * R).toFixed(1)} y1={(-Math.sin(rad(l)) * R).toFixed(1)} y2={(-Math.sin(rad(l)) * R).toFixed(1)} strokeOpacity="0.38" />
          ))}
        </svg>
        {SPOTS.map(([src, lat, lon], i) => (
          <div key={src} ref={(el) => void (thumbs.current[i] = el)} style={spot(lat, lon)} className="absolute left-1/2 top-1/2 -ml-7 -mt-7 h-14 w-14 overflow-hidden rounded-full shadow-lg ring-2 ring-white/90">
            <Image src={`/landing/${src}.webp`} alt="" width={112} height={112} className="h-full w-full object-cover" />
          </div>
        ))}
      </div>
    </div>
  );
}

function SmallIcon({ kind }: { kind: number }) {
  return (
    <span className="grid h-9 w-9 place-items-center rounded-lg bg-white/80 text-ink">
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden>
        {kind === 0 && <path d="M5 1v3M13 1v3M5 14v3M13 14v3M1 5h3M14 5h3M1 13h3M14 13h3M5 5h8v8H5z" />}
        {kind === 1 && <path d="M2 2h5v5H2zM11 11h5v5h-5zM13.5 2a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM4.5 11a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z" />}
        {kind === 2 && <path d="M9 4C7 2.6 4.500 2.300 2 2.500v11.500c2.500-.2 5 .1 7 1.500 2-1.400 4.500-1.700 7-1.500V2.500C13.500 2.300 11 2.600 9 4zM9 4v11.500" />}
      </svg>
    </span>
  );
}

/* ── Gallery ──────────────────────────────────────────────────────── */

const SHOTS = {
  somun: ["tote-bag", "hoodie-2", "coffee-cup", "storefront", "paper-bag", "apron", "mug", "business-card"],
  ostim: ["varsity-jacket", "tote-bag-2", "hoodie", "mug", "backpack", "cap", "socks", "umbrella"],
};

function Gallery({ t }: { t: Copy }) {
  const [brand, setBrand] = useState<keyof typeof SHOTS>("somun");
  const names = { somun: "Somun", ostim: "OSTİM Teknik" };
  return (
    <section id="examples" className={`${WRAP} scroll-mt-10 pt-32 md:pt-40`}>
      <Rise className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className={`${LABEL} mb-4`}>{t.gallery.eyebrow}</p>
          <TwoLine a={t.gallery.a} b={t.gallery.b} />
        </div>
        <div className="max-w-[25rem]">
          <div className="flex w-fit rounded-full bg-black/[0.05] p-1 text-[13px] font-medium">
            {(Object.keys(SHOTS) as (keyof typeof SHOTS)[]).map((b) => (
              <button key={b} type="button" aria-pressed={b === brand} onClick={() => setBrand(b)} className="relative rounded-full px-4 py-1.5">
                {b === brand && <motion.span layoutId="gallery-tab" className="absolute inset-0 rounded-full bg-white shadow-sm" transition={{ duration: 0.4, ease: EASE }} />}
                <span className={`relative ${b === brand ? "" : "text-graphite"}`}>{names[b]}</span>
              </button>
            ))}
          </div>
          <p className="mt-3 min-h-[3em] text-[14.5px] leading-relaxed">{t.gallery[brand]}</p>
        </div>
      </Rise>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={brand} initial="hidden" animate="show" exit="exit" variants={{ show: { transition: { staggerChildren: 0.04 } }, exit: { opacity: 0, transition: { duration: 0.18 } } }} className="mt-8 grid grid-cols-2 gap-2.5 md:grid-cols-4">
          {SHOTS[brand].map((s) => (
            <motion.div key={s} variants={{ hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } } }} className="group relative aspect-[3/4] overflow-hidden rounded-[14px] bg-[#ecebe6]">
              <Image src={`/landing/${brand}-${s}.webp`} alt={`${names[brand]} ${s.replace(/-\d$/, "").replace(/-/g, " ")}`} fill sizes="(min-width: 768px) 300px, 50vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
            </motion.div>
          ))}
        </motion.div>
      </AnimatePresence>
      <a href={`${REPO}/tree/main/examples`} className="mt-6 inline-block text-[14px] font-medium underline decoration-line underline-offset-4 hover:decoration-ink">
        {t.gallery.all} →
      </a>
    </section>
  );
}

/* ── With an agent ────────────────────────────────────────────────── */

function Agent({ t }: { t: Copy }) {
  const a = t.agent;
  return (
    <section className={`${WRAP} pt-32 md:pt-40`}>
      <div className="grid gap-12 md:grid-cols-2 md:gap-2.5">
        <Rise className="flex flex-col">
          <p className={`${LABEL} mb-4`}>{a.eyebrow}</p>
          <TwoLine a={a.a} b={a.b} />
          <ol className="mt-12 max-w-[27rem] md:mt-auto">
            {a.steps.map(([title, body], i) => (
              <li key={title} className="flex gap-5 border-t border-line py-5">
                <span className="font-mono text-[12px] leading-6 text-graphite">{i + 1}</span>
                <span className="text-[14.5px] leading-relaxed">
                  {title}
                  <span className="block text-graphite">{body}</span>
                </span>
              </li>
            ))}
          </ol>
        </Rise>
        <Chat t={t} />
      </div>
    </section>
  );
}

function Chat({ t }: { t: Copy }) {
  const a = t.agent;
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, margin: "-25% 0px" });
  const step = (i: number) => ({ initial: { opacity: 0, y: 14 }, animate: seen ? { opacity: 1, y: 0 } : {}, transition: { duration: 0.6, ease: EASE, delay: i * 0.75 } });
  return (
    <div ref={ref} className="flex min-h-[600px] flex-col gap-3 rounded-[14px] bg-shell p-5 text-[14px] leading-relaxed text-paper sm:p-7">
      {a.chat.map(([who, text], i) => (
        <motion.p key={i} {...step(i)} className={who === "you" ? "max-w-[80%] self-end rounded-[14px] bg-white/10 px-4 py-2.5" : "max-w-[88%] py-1.5 text-paper/85"}>
          {text}
        </motion.p>
      ))}
      <motion.div {...step(a.chat.length)} className="mt-auto rounded-[14px] bg-white/[0.06] p-3">
        <div className="flex items-center gap-3 px-1 pb-3">
          <Image src="/brand/mark.svg" alt="" width={26} height={26} unoptimized />
          <span className="font-medium">{a.ready}</span>
          <span className="ml-auto font-mono text-[12px] text-paper/60">{a.path}</span>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {["tote-bag", "coffee-cup", "storefront", "apron"].map((s) => (
            <Image key={s} src={`/landing/somun-${s}.webp`} alt="" width={240} height={320} className="aspect-[3/4] w-full rounded-lg object-cover" />
          ))}
        </div>
      </motion.div>
    </div>
  );
}

/* ── Questions, last call, footer ─────────────────────────────────── */

function Faq({ t }: { t: Copy }) {
  return (
    <section id="faq" className={`${WRAP} grid scroll-mt-10 gap-10 pt-32 md:grid-cols-2 md:pt-40`}>
      <h2 className="text-[clamp(1.75rem,2.8vw,2.3rem)] font-medium leading-[1.12] tracking-[-0.04em]">{t.faq.a}</h2>
      <div>
        {t.faq.items.map(([q, a]) => (
          <details key={q} className="group border-t border-line last:border-b">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-[15.5px] font-medium [&::-webkit-details-marker]:hidden">
              {q}
              <span className="text-xl font-normal text-graphite transition-transform duration-300 group-open:rotate-45" aria-hidden>+</span>
            </summary>
            <p className="max-w-[34rem] pb-6 text-[14.5px] leading-relaxed text-graphite">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function End({ t }: { t: Copy }) {
  return (
    <section className={`${WRAP} pt-32 md:pt-40`}>
      <div className="relative flex min-h-[440px] flex-col justify-between gap-16 overflow-hidden rounded-[14px] bg-[#5a2410] p-7 text-paper md:p-10">
        <Image src="/landing/rust.webp" alt="" fill sizes="1240px" className="object-cover" />
        <h2 className="relative text-[clamp(2rem,4vw,3.2rem)] font-medium leading-[1.06] tracking-[-0.04em]">{t.end.a}</h2>
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <p className="max-w-xs text-[15px]">{t.end.b}</p>
          <Install t={t} />
        </div>
      </div>
    </section>
  );
}

function Footer({ t }: { t: Copy }) {
  const link = "hover:text-ink";
  return (
    <footer className={`${WRAP} flex flex-wrap items-center gap-x-8 gap-y-4 py-12 text-[13px] text-graphite`}>
      <Lockup size={26} />
      <span>{t.footer.line}</span>
      <div className="flex flex-wrap gap-6 md:ml-auto">
        <Link href="/studio" className={link}>{t.footer.studio}</Link>
        <a href={`${REPO}/blob/main/docs/GUIDE.md`} className={link}>{t.footer.guide}</a>
        <a href={REPO} className={link}>GitHub</a>
        <a href={`${REPO}/blob/main/LICENSE`} className={link}>{t.footer.license}</a>
      </div>
    </footer>
  );
}
