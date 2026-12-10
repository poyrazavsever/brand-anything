"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { APPLICATIONS, type BrandColor, type BrandFont } from "@brand-anything/core";
import type { KitStatus } from "@brand-anything/providers";
import type { KitSummary } from "@/lib/kits";
import { Lockup } from "./logo";
import { StaggerGrid, Toast, itemVariants, pop } from "./motion-kit";

/**
 * The finished kit as a page to look at and share on this machine: the
 * identity first, then everything made from it, each file downloadable.
 * Read-only; changes happen in the studio.
 */

async function get<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `İstek başarısız (${res.status})`);
  return data as T;
}

const ROLE: Record<BrandColor["role"], string> = { background: "Zemin", text: "Metin", primary: "Ana renk", accent: "Vurgu", support: "Destek" };

const VARIANT: Record<string, { label: string; dark?: boolean }> = {
  "logo.svg": { label: "Ana" },
  "logo-transparent.svg": { label: "Şeffaf zemin" },
  "logo-mono.svg": { label: "Tek renk" },
  "logo-reverse.svg": { label: "Koyu zemin", dark: true },
  "mascot.svg": { label: "Ana" },
  "mascot-transparent.svg": { label: "Şeffaf zemin" },
  "mascot-mono.svg": { label: "Tek renk" },
  "mascot-reverse.svg": { label: "Koyu zemin", dark: true },
};
const variantOf = (file: string) => VARIANT[file.split("/").pop() ?? ""] ?? { label: file.split("/").pop() ?? file };

function rgbOf(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const;
}
/** Dark text on light colours, light text on dark ones. */
function inkOn(hex: string) {
  const [r, g, b] = rgbOf(hex).map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? "#111111" : "#FFFFFF";
}

function fontHref(fonts: (BrandFont | undefined)[]) {
  const families = [...new Set(fonts.filter((f): f is BrandFont => !!f && f.source.startsWith("google:")).map((f) => f.family))];
  if (!families.length) return undefined;
  return `https://fonts.googleapis.com/css2?${families.map((f) => `family=${encodeURIComponent(f).replace(/%20/g, "+")}:wght@400;600;800`).join("&")}&display=swap`;
}

function Reveal({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.section>
  );
}

function Heading({ n, title, hint }: { n: string; title: string; hint?: string }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4">
      <h2 className="font-display text-3xl font-extrabold md:text-4xl">
        <span className="mr-3 text-base font-semibold text-stock">{n}</span>
        {title}
      </h2>
      {hint && <p className="text-sm text-graphite">{hint}</p>}
    </div>
  );
}

const Download = ({ href, children = "↓" }: { href: string; children?: React.ReactNode }) => (
  <a href={href} download className="rounded-full px-3 py-1 text-sm font-semibold text-graphite ring-1 ring-line transition hover:bg-ink hover:text-paper">
    {children}
  </a>
);

interface Shot {
  src: string;
  alt: string;
  download?: string;
}

/** Full-screen view of one image in a set: arrows, Esc, a shared-layout zoom from its tile. */
function Lightbox({ shots, index, onIndex }: { shots: Shot[]; index?: number; onIndex: (i?: number) => void }) {
  useEffect(() => {
    if (index === undefined) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onIndex(undefined);
      if (e.key === "ArrowRight") onIndex((index + 1) % shots.length);
      if (e.key === "ArrowLeft") onIndex((index - 1 + shots.length) % shots.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, shots.length, onIndex]);
  if (typeof document === "undefined") return null;
  const shot = index === undefined ? undefined : shots[index];
  return createPortal(
    <AnimatePresence>
      {shot && (
        <motion.div key="lightbox" className="fixed inset-0 z-50 flex flex-col bg-ink/90 p-4 backdrop-blur md:p-8" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="flex items-center justify-between text-paper">
            <p className="font-semibold">
              {shot.alt} <span className="ml-2 text-sm text-stock">{index! + 1} / {shots.length}</span>
            </p>
            <div className="flex gap-2">
              {shot.download && (
                <a href={shot.download} download className="rounded-full px-4 py-2 text-sm font-semibold ring-1 ring-graphite hover:bg-paper hover:text-ink">
                  İndir
                </a>
              )}
              <button type="button" onClick={() => onIndex(undefined)} className="rounded-full px-4 py-2 text-sm font-semibold ring-1 ring-graphite hover:bg-paper hover:text-ink">
                Kapat ✕
              </button>
            </div>
          </div>
          <button type="button" aria-label="Kapat" className="relative mt-4 min-h-0 flex-1" onClick={() => onIndex(undefined)}>
            <motion.img
              layoutId={shot.src}
              src={shot.src}
              alt={shot.alt}
              transition={pop}
              className="absolute inset-0 m-auto max-h-full max-w-full rounded-2xl object-contain"
              onClick={(e) => e.stopPropagation()}
            />
          </button>
          {shots.length > 1 && (
            <div className="mt-4 flex justify-center gap-2">
              {shots.map((s, i) => (
                <button key={s.src} type="button" aria-label={s.alt} onClick={() => onIndex(i)} className={`h-2 rounded-full transition-all ${i === index ? "w-8 bg-signal" : "w-2 bg-graphite"}`} />
              ))}
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

function Gallery({ shots, aspect = "aspect-[4/5]" }: { shots: Shot[]; aspect?: string }) {
  const [open, setOpen] = useState<number>();
  const onIndex = useCallback((i?: number) => setOpen(i), []);
  return (
    <>
      <StaggerGrid className="grid grid-cols-2 gap-4 md:grid-cols-3">
        {shots.map((s, i) => (
          <motion.figure key={s.src} variants={itemVariants} className="group">
            <button type="button" onClick={() => setOpen(i)} className={`relative block w-full overflow-hidden rounded-3xl border border-line bg-white ${aspect}`}>
              {open !== i && (
                <motion.img
                  layoutId={s.src}
                  src={s.src}
                  alt={s.alt}
                  transition={pop}
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                />
              )}
            </button>
            <figcaption className="mt-2 flex items-center justify-between gap-2 px-1">
              <span className="truncate text-sm font-semibold">{s.alt}</span>
              {s.download && <Download href={s.download} />}
            </figcaption>
          </motion.figure>
        ))}
      </StaggerGrid>
      <Lightbox shots={shots} index={open} onIndex={onIndex} />
    </>
  );
}

function MarkGrid({ files, url, dark }: { files: string[]; url: (f: string) => string; dark: string }) {
  return (
    <StaggerGrid className="grid grid-cols-2 gap-4 md:grid-cols-4">
      {files.map((f) => {
        const v = variantOf(f);
        return (
          <motion.div key={f} variants={itemVariants} whileHover={{ y: -4 }} transition={pop} className="overflow-hidden rounded-3xl border border-line bg-white">
            <div
              className={`grid aspect-square place-items-center p-8 ${f.includes("transparent") ? "checker" : ""}`}
              style={v.dark ? { background: dark } : undefined}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url(f)} alt={v.label} className="max-h-full max-w-full object-contain" />
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-sm font-semibold">{v.label}</span>
              <Download href={url(f)}>SVG ↓</Download>
            </div>
          </motion.div>
        );
      })}
    </StaggerGrid>
  );
}

export function KitViewer() {
  const { slug } = useParams<{ slug: string }>();
  const [kit, setKit] = useState<KitStatus>();
  const [error, setError] = useState<string>();
  const [toast, setToast] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);

  useEffect(() => {
    let live = true;
    get<KitStatus>(`/api/kits/${slug}`)
      .then(async (k) => {
        if (!live) return;
        setKit(k);
        // Print files, the book and the landing page are local and free: bring stale ones up to date.
        const stale =
          (k.print.ready && k.print.printable.length > 0 && !k.print.upToDate) ||
          (k.brandbook.ready && !k.brandbook.upToDate) ||
          (k.landing.ready && !k.landing.upToDate);
        if (!stale) return;
        setRendering(true);
        const res = await fetch(`/api/kits/${slug}/print`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
        if (live && res.ok) setKit(await res.json());
      })
      .catch((e: Error) => live && setError(e.message))
      .finally(() => live && setRendering(false));
    return () => {
      live = false;
    };
  }, [slug]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 1600);
    return () => clearTimeout(t);
  }, [toast]);

  if (!kit)
    return (
      <main className="mx-auto max-w-6xl flex-1 px-6 py-24">
        <p className={`text-graphite ${error ? "" : "animate-pulse"}`}>{error ? `Kit açılamadı: ${error}` : "Kit yükleniyor…"}</p>
        {error && (
          <Link href="/kits" className="mt-6 inline-block font-semibold underline">
            Tüm kitler
          </Link>
        )}
      </main>
    );

  const { spec } = kit;
  const version = encodeURIComponent(JSON.stringify(spec.approvals));
  const url = (f: string, v = version) => `/api/kits/${slug}/files/${f}?v=${v}`;
  const colors = spec.palette.colors;
  const pick = (role: BrandColor["role"]) => colors.find((c) => c.role === role)?.hex;
  const bg = pick("background") ?? "#F6F1E7";
  const ink = pick("text") ?? inkOn(bg);
  const primary = pick("primary") ?? colors[0]?.hex ?? ink;
  const display = spec.typography.display?.family;
  const body = spec.typography.body?.family;
  const fonts = fontHref([spec.typography.display, spec.typography.body]);
  const logo = kit.logoSet.find((f) => f.endsWith("/logo.svg"));
  const mascot = kit.mascotSet.find((f) => f.endsWith("/mascot.svg") || f.endsWith("/mascot-transparent.svg"));

  const done = (stage: string) => kit.jobs.filter((j) => j.job.stage === stage && j.record?.status === "completed" && j.record.file);
  const shotOf = (j: KitStatus["jobs"][number], alt: string): Shot => ({
    src: url(j.record!.file!, encodeURIComponent(j.record!.updatedAt)),
    alt,
    download: `/api/kits/${slug}/files/${j.record!.file}`,
  });
  const mockups = done("mockup").map((j) => shotOf(j, APPLICATIONS.find((a) => `mockup-${a.id}` === j.job.id)?.name ?? j.job.id));
  const icon = kit.jobs.find((j) => j.job.id === "app-icon" && j.record?.status === "completed" && j.record.file);
  const book = kit.brandbook;
  const bookShots: Shot[] = book.pages.map((p, i) => ({ src: url(p), alt: `Kılavuz · sayfa ${i + 1}` }));
  const print = kit.print.files;

  const copy = (hex: string) => {
    navigator.clipboard?.writeText(hex).then(() => setToast(`${hex} kopyalandı`), () => setToast(hex));
  };

  let n = 0;
  const num = () => String(++n).padStart(2, "0");

  return (
    <main className="flex-1">
      {/* React hoists this into <head>. */}
      {fonts && <link rel="stylesheet" href={fonts} precedence="default" />}

      <nav className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-6">
        <Lockup size={32} />
        <div className="flex flex-wrap items-center justify-end gap-2 text-sm font-semibold">
          <Link href="/kits" className="rounded-full px-4 py-2 hover:bg-white">
            Tüm kitler
          </Link>
          <Link href={`/studio?kit=${slug}`} className="rounded-full px-4 py-2 ring-1 ring-line hover:bg-white">
            Stüdyoda aç
          </Link>
          {logo && (
            <a href={`/api/kits/${slug}/export`} className="rounded-full bg-ink px-4 py-2 text-paper">
              Kiti indir (.zip)
            </a>
          )}
        </div>
      </nav>

      {/* Hero: the identity on its own ground. */}
      <section className="mx-auto max-w-6xl px-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="relative overflow-hidden rounded-[2.5rem] px-8 pt-14 pb-24 ring-1 ring-black/10 md:px-14"
          style={{ background: bg, color: ink }}
        >
          <div className="relative z-10 grid items-center gap-10 md:grid-cols-[1.2fr_1fr]">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] opacity-60">Marka kiti</p>
              <h1 className="mt-4 text-5xl font-extrabold leading-[0.95] tracking-tight md:text-7xl" style={{ fontFamily: display ? `"${display}", var(--font-bricolage)` : undefined }}>
                {spec.name}
              </h1>
              {spec.idea && (
                <p className="mt-5 max-w-lg text-lg opacity-75" style={{ fontFamily: body ? `"${body}", var(--font-inter)` : undefined }}>
                  {spec.idea}
                </p>
              )}
            </div>
            <div className="relative grid min-h-56 place-items-center">
              {logo ? (
                <motion.img
                  src={url(logo)}
                  alt={`${spec.name} logosu`}
                  initial={{ opacity: 0, y: 30, rotate: -4 }}
                  animate={{ opacity: 1, y: 0, rotate: 0 }}
                  transition={{ ...pop, delay: 0.25 }}
                  className="max-h-72 w-full object-contain"
                />
              ) : (
                <p className="rounded-2xl bg-white/60 px-5 py-4 text-sm">Logo henüz onaylanmadı: adaylar stüdyoda.</p>
              )}
              {mascot && (
                <motion.img
                  src={url(mascot)}
                  alt="Maskot"
                  initial={{ opacity: 0, scale: 0.5 }}
                  animate={{ opacity: 1, scale: 1, y: [0, -8, 0] }}
                  transition={{ opacity: { delay: 0.6 }, scale: { ...pop, delay: 0.6 }, y: { duration: 3.2, repeat: Infinity, ease: "easeInOut", delay: 1 } }}
                  className="absolute -bottom-10 -right-2 w-28 md:w-36"
                />
              )}
            </div>
          </div>
          {/* The palette as a band along the bottom edge. */}
          <div className="absolute inset-x-0 bottom-0 flex h-6">
            {colors.map((c, i) => (
              <motion.span
                key={c.hex + i}
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ ...pop, delay: 0.4 + i * 0.07 }}
                className="flex-1 origin-bottom"
                style={{ background: c.hex }}
              />
            ))}
          </div>
        </motion.div>
      </section>

      <div className="mx-auto max-w-6xl space-y-24 px-6 py-20">
        {rendering && <p className="shimmer rounded-2xl border border-line px-5 py-3 text-sm text-graphite">Baskı dosyaları, kılavuz ve landing page hazırlanıyor… (yerel, kredi harcamaz)</p>}
        <Reveal>
          <Heading n={num()} title="Renkler" hint="Bir renge tıkla, HEX kodu kopyalansın." />
          <StaggerGrid className="grid grid-cols-2 gap-4 md:grid-cols-5">
            {colors.map((c, i) => {
              const [r, g, b] = rgbOf(c.hex);
              return (
                <motion.button
                  key={c.hex + i}
                  type="button"
                  variants={itemVariants}
                  whileHover={{ y: -6 }}
                  whileTap={{ scale: 0.96 }}
                  transition={pop}
                  onClick={() => copy(c.hex)}
                  className="flex aspect-[3/4] flex-col justify-between rounded-3xl p-5 text-left ring-1 ring-line"
                  style={{ background: c.hex, color: inkOn(c.hex) }}
                >
                  <span className="text-xs font-semibold uppercase tracking-[0.16em] opacity-70">{ROLE[c.role]}</span>
                  <span>
                    <span className="block font-display text-xl font-extrabold">{c.name}</span>
                    <span className="mt-1 block font-mono text-sm">{c.hex.toUpperCase()}</span>
                    <span className="block font-mono text-xs opacity-70">
                      RGB {r} {g} {b}
                    </span>
                  </span>
                </motion.button>
              );
            })}
          </StaggerGrid>
        </Reveal>

        {(display || body) && (
          <Reveal>
            <Heading n={num()} title="Tipografi" />
            <div className="grid gap-4 md:grid-cols-2">
              {[
                { role: "Başlık", font: spec.typography.display, sample: spec.name },
                { role: "Metin", font: spec.typography.body, sample: spec.idea || "Hızlı kahverengi tilki tembel köpeğin üzerinden atlar." },
              ]
                .filter((t) => t.font)
                .map((t, i) => (
                  <div key={t.role} className="rounded-3xl border border-line bg-white p-8" style={{ fontFamily: `"${t.font!.family}", system-ui` }}>
                    <p className="font-sans text-xs font-semibold uppercase tracking-[0.16em] text-stock">
                      {t.role} · {t.font!.family}
                    </p>
                    <p className="mt-6 leading-none" style={{ fontSize: i === 0 ? 120 : 88, fontWeight: t.font!.weight, color: primary }}>
                      Aa
                    </p>
                    <p className="mt-6 text-xl" style={{ fontWeight: i === 0 ? t.font!.weight : 400 }}>
                      {t.sample}
                    </p>
                    <p className="mt-3 break-all text-sm text-graphite">ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ · abcçdefgğhıijklmnoöprsştuüvyz · 0123456789</p>
                  </div>
                ))}
            </div>
          </Reveal>
        )}

        {kit.logoSet.length > 0 && (
          <Reveal>
            <Heading n={num()} title="Logo seti" hint="Paletle birebir, vektör." />
            <MarkGrid files={kit.logoSet} url={url} dark={ink === "#FFFFFF" ? "#111111" : ink} />
          </Reveal>
        )}

        {kit.mascotSet.length > 0 && (
          <Reveal>
            <Heading n={num()} title="Maskot" />
            <MarkGrid files={kit.mascotSet} url={url} dark={ink === "#FFFFFF" ? "#111111" : ink} />
          </Reveal>
        )}

        {icon && (
          <Reveal>
            <Heading n={num()} title="Uygulama ikonu" />
            <div className="flex flex-wrap items-end gap-6 rounded-3xl border border-line bg-white p-8">
              {[160, 96, 56, 32].map((s, i) => (
                <motion.img
                  key={s}
                  src={shotOf(icon, "").src}
                  alt={`Uygulama ikonu ${s}px`}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ ...pop, delay: i * 0.08 }}
                  style={{ width: s, height: s, borderRadius: s * 0.22 }}
                  className="object-cover shadow-[0_12px_30px_-14px_rgb(17_17_17/0.5)]"
                />
              ))}
              <div className="ml-auto flex gap-2">
                <Download href={shotOf(icon, "").download!}>PNG ↓</Download>
                {kit.iconVector && <Download href={`/api/kits/${slug}/files/${kit.iconVector}`}>SVG ↓</Download>}
              </div>
            </div>
          </Reveal>
        )}

        {mockups.length > 0 && (
          <Reveal>
            <Heading n={num()} title="Uygulamalar" hint="Büyütmek için tıkla; ← → ile gez." />
            <Gallery shots={mockups} />
          </Reveal>
        )}

        {print.length > 0 && (
          <Reveal>
            <Heading n={num()} title="Baskı dosyaları" hint="Taşmalı, kesim işaretli, yazılar eğriye çevrili." />
            <StaggerGrid className="grid gap-4 md:grid-cols-2">
              {print.map((p) => (
                <motion.div key={p.id} variants={itemVariants} className="flex gap-5 rounded-3xl border border-line bg-white p-5">
                  <div className="checker grid w-36 shrink-0 place-items-center rounded-2xl p-3">
                    {p.pngs[0] && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={url(p.pngs[0])} alt={p.name} className="max-h-40 shadow-md" />
                    )}
                  </div>
                  <div className="flex min-w-0 flex-col">
                    <p className="font-display text-xl font-extrabold">{p.name}</p>
                    <p className="text-sm text-graphite">{p.size}</p>
                    <div className="mt-auto flex flex-wrap gap-2 pt-4">
                      <Download href={`/api/kits/${slug}/files/${p.pdf}`}>PDF ↓</Download>
                      {p.svgs.map((s, i) => (
                        <Download key={s} href={`/api/kits/${slug}/files/${s}`}>
                          SVG{p.svgs.length > 1 ? ` ${i + 1}` : ""} ↓
                        </Download>
                      ))}
                    </div>
                  </div>
                </motion.div>
              ))}
            </StaggerGrid>
          </Reveal>
        )}

        {book.pdf && bookShots.length > 0 && (
          <Reveal>
            <Heading n={num()} title="Marka kılavuzu" hint={`${bookShots.length} sayfa · A4`} />
            <div className="mb-5">
              <Download href={`/api/kits/${slug}/files/${book.pdf}`}>Kılavuzu indir (PDF) ↓</Download>
            </div>
            <Gallery shots={bookShots} aspect="aspect-[210/297]" />
          </Reveal>
        )}

        {kit.landing.html && (
          <Reveal>
            <Heading n={num()} title="Landing page" />
            <a
              href={`/api/kits/${slug}/files/${kit.landing.html}`}
              target="_blank"
              rel="noreferrer"
              className="group relative block aspect-[16/9] overflow-hidden rounded-3xl border border-line bg-white shadow-[0_24px_50px_-30px_rgb(17_17_17/0.5)]"
            >
              <iframe
                src={`/api/kits/${slug}/files/${kit.landing.html}`}
                title="Landing page"
                tabIndex={-1}
                sandbox="allow-scripts allow-same-origin"
                className="pointer-events-none absolute left-0 top-0 h-[400%] w-[400%] origin-top-left scale-25 transition-transform duration-700 group-hover:-translate-y-[4%]"
              />
              <span className="absolute bottom-4 right-4 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-paper">Yeni sekmede aç ↗</span>
            </a>
          </Reveal>
        )}
      </div>
      <Toast message={toast} />
    </main>
  );
}

const ago = (iso?: string) => {
  if (!iso) return "henüz üretim yok";
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (m < 1) return "az önce";
  if (m < 60) return `${m} dk önce`;
  if (m < 60 * 24) return `${Math.round(m / 60)} sa önce`;
  return new Date(iso).toLocaleDateString("tr-TR");
};

export function KitList() {
  const [kits, setKits] = useState<KitSummary[]>();
  const [error, setError] = useState<string>();
  useEffect(() => {
    get<KitSummary[]>("/api/kits").then(setKits, (e: Error) => setError(e.message));
  }, []);

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-6 pb-24">
      <nav className="flex items-center justify-between py-6">
        <Lockup size={32} />
        <Link href="/studio" className="rounded-full bg-signal px-5 py-2.5 text-sm font-semibold text-ink">
          Yeni kit
        </Link>
      </nav>
      <h1 className="mt-10 font-display text-5xl font-extrabold">Kitlerin</h1>
      <p className="mt-2 text-graphite">Bu bilgisayarda üretilen markalar. Birini aç, gez, indir.</p>
      {error && <p className="mt-10 text-graphite">Kitler okunamadı: {error}</p>}
      {!kits && !error && <p className="mt-10 animate-pulse text-graphite">Yükleniyor…</p>}
      {kits?.length === 0 && (
        <div className="mt-10 rounded-3xl border border-dashed border-line p-10 text-center">
          <p className="text-graphite">Henüz kit yok.</p>
          <Link href="/studio" className="mt-4 inline-block font-semibold underline">
            İlk kitini oluştur
          </Link>
        </div>
      )}
      {kits && kits.length > 0 && (
        <StaggerGrid className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {kits.map((k) => (
            <motion.div key={k.slug} variants={itemVariants} whileHover={{ y: -6 }} transition={pop}>
              <Link href={k.phase === "kit" ? `/kits/${k.slug}` : `/studio?kit=${k.slug}`} className="block overflow-hidden rounded-3xl border border-line bg-white">
                <div className="grid aspect-[4/3] place-items-center p-10" style={{ background: k.colors[0] ?? "#fff" }}>
                  {k.logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`/api/kits/${k.slug}/files/${k.logo}`} alt="" className="max-h-full max-w-full object-contain" />
                  ) : (
                    <span className="font-display text-3xl font-extrabold" style={{ color: k.colors[1] ? k.colors[1] : undefined }}>
                      {k.name}
                    </span>
                  )}
                </div>
                <div className="flex h-2">
                  {k.colors.map((c, i) => (
                    <span key={c + i} className="flex-1" style={{ background: c }} />
                  ))}
                </div>
                <div className="px-5 py-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate font-display text-xl font-extrabold">{k.name}</p>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${k.phase === "kit" ? "bg-done/15" : "bg-signal/30"}`}>
                      {k.phase === "kit" ? `${k.done}/${k.total} hazır` : "Aday seçimi"}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-sm text-graphite">{k.idea || "—"}</p>
                  <p className="mt-3 text-xs text-stock">{ago(k.updatedAt)}</p>
                </div>
              </Link>
            </motion.div>
          ))}
        </StaggerGrid>
      )}
    </main>
  );
}
