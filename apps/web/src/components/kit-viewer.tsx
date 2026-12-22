"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { motion } from "motion/react";
import { type BrandColor, type BrandFont } from "@brand-anything/core";
import type { KitStatus } from "@brand-anything/providers";
import { Icon, NavItem, NavLabel, StudioShell, kitHref, scrollPanel, useKits } from "./shell";
import { StaggerGrid, Toast, itemVariants, pop } from "./motion-kit";
import { DigitalGrid, type Status } from "./generate";
import { Lightbox, type Shot } from "./lightbox";
import { Products } from "./products";

/**
 * The finished kit as a page to look at and share on this machine: the
 * identity first, then everything made from it, each file downloadable.
 * Products are edited here too; the brief is changed in the studio.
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

const anchor = (title: string) => `bolum-${title.toLocaleLowerCase("tr").replace(/\s+/g, "-")}`;

/** The sidebar's section list: follows the scroll, and jumps on click. */
function SectionNav({ titles }: { titles: string[] }) {
  const [active, setActive] = useState(titles[0]);
  const key = titles.join("|");
  useEffect(() => {
    const seen = new IntersectionObserver((entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.getAttribute("data-section")!)), { rootMargin: "-12% 0px -75% 0px" });
    document.querySelectorAll("[data-section]").forEach((el) => seen.observe(el));
    return () => seen.disconnect();
  }, [key]);
  return (
    <>
      <NavLabel>Kit</NavLabel>
      {titles.map((t, i) => (
        <NavItem
          key={t}
          active={t === active}
          onClick={() => {
            setActive(t);
            if (i === 0) scrollPanel({ top: 0, behavior: "smooth" });
            else document.getElementById(anchor(t))?.scrollIntoView({ behavior: "smooth", block: "start" });
          }}
        >
          <span className="truncate">{t}</span>
        </NavItem>
      ))}
    </>
  );
}

function Heading({ n, title, hint }: { n: string; title: string; hint?: string }) {
  return (
    <div id={anchor(title)} data-section={title} className="mb-6 flex scroll-mt-8 flex-wrap items-end justify-between gap-3 border-b border-line pb-4">
      <h2 className="font-display text-[26px] font-medium tracking-[-0.035em]">
        <span className="mr-3 align-middle font-mono text-xs text-graphite">{n}</span>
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

function Gallery({ shots, aspect = "aspect-[4/5]" }: { shots: Shot[]; aspect?: string }) {
  const [open, setOpen] = useState<number>();
  const onIndex = useCallback((i?: number) => setOpen(i), []);
  return (
    <>
      <StaggerGrid className="grid grid-cols-2 gap-4 md:grid-cols-3">
        {shots.map((s, i) => (
          <motion.figure key={s.src} variants={itemVariants} className="group">
            <button type="button" onClick={() => setOpen(i)} className={`relative block w-full overflow-hidden rounded-2xl border border-line bg-white ${aspect}`}>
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
          <motion.div key={f} variants={itemVariants} whileHover={{ y: -4 }} transition={pop} className="overflow-hidden rounded-2xl border border-line bg-white">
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
  const [kit, setKit] = useState<Status>();
  const [error, setError] = useState<string>();
  const [toast, setToast] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);

  useEffect(() => {
    let live = true;
    get<Status>(`/api/kits/${slug}`)
      .then(async (k) => {
        if (!live) return;
        setKit(k);
        // Print files and the brand book are local and free: bring stale ones up to date.
        const stale =
          (k.print.ready && k.print.printable.length > 0 && !k.print.upToDate) ||
          (k.digital.ready && k.digital.selected.length > 0 && !k.digital.upToDate) ||
          (k.brandbook.ready && !k.brandbook.upToDate);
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
      <StudioShell current={slug}>
        <div className="px-10 py-16">
        <p className={`text-graphite ${error ? "" : "animate-pulse"}`}>{error ? `Kit açılamadı: ${error}` : "Kit yükleniyor…"}</p>
        {error && (
          <Link href="/kits" className="mt-6 inline-block font-semibold underline">
            Tüm kitler
          </Link>
        )}
        </div>
      </StudioShell>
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

  const shotOf = (j: KitStatus["jobs"][number], alt: string): Shot => ({
    src: url(j.record!.file!, encodeURIComponent(j.record!.updatedAt)),
    alt,
    download: `/api/kits/${slug}/files/${j.record!.file}`,
  });
  const icon = kit.jobs.find((j) => j.job.id === "app-icon" && j.record?.status === "completed" && j.record.file);
  const book = kit.brandbook;
  const bookShots: Shot[] = book.pages.map((p, i) => ({ src: url(p), alt: `Kılavuz · sayfa ${i + 1}` }));
  const print = kit.print.files;

  const copy = (hex: string) => {
    navigator.clipboard?.writeText(hex).then(() => setToast(`${hex} kopyalandı`), () => setToast(hex));
  };

  let n = 0;
  const num = () => String(++n).padStart(2, "0");

  // Same conditions as the sections below, in order.
  const titles = [
    "Genel bakış",
    "Renkler",
    (display || body) && "Tipografi",
    kit.logoSet.length > 0 && "Logo seti",
    kit.mascotSet.length > 0 && "Maskot",
    icon && "Uygulama ikonu",
    kit.print.ready && kit.jobs.some((j) => j.job.stage === "mockup") && "Ürünler",
    print.length > 0 && "Baskı dosyaları",
    kit.digital.outputs.length > 0 && "Dijital",
    book.pdf && bookShots.length > 0 && "Marka kılavuzu",
  ].filter((t): t is string => !!t);

  return (
    <StudioShell
      current={slug}
      nav={<SectionNav titles={titles} />}
      toolbar={
        <>
          <p className="ml-1.5 min-w-0 truncate text-[13px]">
            <Link href="/kits" className="text-graphite hover:text-ink">Kitler</Link>
            <span className="text-graphite"> / </span>
            {spec.name}
          </p>
          <div className="ml-auto flex shrink-0 items-center gap-2 text-[13px] font-medium">
            <a href={`/studio?kit=${slug}`} className="hidden rounded-full px-3.5 py-1.5 ring-1 ring-line hover:bg-paper sm:block">
              Stüdyoda aç
            </a>
            {logo && (
              <a href={`/api/kits/${slug}/export`} className="rounded-full bg-ink px-3.5 py-1.5 text-paper hover:bg-[#333]">
                Kiti indir
              </a>
            )}
          </div>
        </>
      }
    >
      {/* React hoists this into <head>. */}
      {fonts && <link rel="stylesheet" href={fonts} precedence="default" />}

      {/* Hero: the identity on its own ground. */}
      <section data-section="Genel bakış" className="mx-auto max-w-6xl px-4 pt-4 md:px-6 md:pt-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="relative overflow-hidden rounded-3xl px-8 pt-14 pb-24 ring-1 ring-black/10 md:px-14"
          style={{ background: bg, color: ink }}
        >
          <div className="relative z-10 grid items-center gap-10 md:grid-cols-[1.2fr_1fr]">
            <div>
              <p className="text-xs font-semibold font-mono uppercase tracking-[0.06em] opacity-60">Marka kiti</p>
              <h1 className="mt-4 text-5xl font-extrabold leading-[0.95] tracking-tight md:text-7xl" style={{ fontFamily: display ? `"${display}", var(--font-geist)` : undefined }}>
                {spec.name}
              </h1>
              {spec.idea && (
                <p className="mt-5 max-w-lg text-lg opacity-75" style={{ fontFamily: body ? `"${body}", var(--font-geist)` : undefined }}>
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

      <div className="mx-auto max-w-6xl space-y-20 px-4 py-16 md:px-6">
        {rendering && <p className="shimmer rounded-2xl border border-line px-5 py-3 text-sm text-graphite">Baskı dosyaları ve kılavuz hazırlanıyor… (yerel, kredi harcamaz)</p>}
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
                  className="flex aspect-[3/4] flex-col justify-between rounded-2xl p-5 text-left ring-1 ring-line"
                  style={{ background: c.hex, color: inkOn(c.hex) }}
                >
                  <span className="text-xs font-semibold font-mono uppercase tracking-[0.06em] opacity-70">{ROLE[c.role]}</span>
                  <span>
                    <span className="block font-display text-xl font-medium tracking-[-0.03em]">{c.name}</span>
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
                  <div key={t.role} className="rounded-2xl border border-line bg-white p-8" style={{ fontFamily: `"${t.font!.family}", system-ui` }}>
                    <p className="font-sans text-xs font-semibold font-mono uppercase tracking-[0.06em] text-stock">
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
            <div className="flex flex-wrap items-end gap-6 rounded-2xl border border-line bg-white p-8">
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

        {kit.print.ready && kit.jobs.some((j) => j.job.stage === "mockup") && (
          // Not a Reveal: its transform would catch the editor's fixed layers.
          <section>
            <Heading n={num()} title="Ürünler" hint="Desenini, rengini, logosunu değiştir; aynı ürüne birden çok tasarım ekle." />
            <Products kit={kit} onKit={setKit} />
          </section>
        )}

        {print.length > 0 && (
          <Reveal>
            <Heading n={num()} title="Baskı dosyaları" hint="Taşmalı, kesim işaretli, yazılar eğriye çevrili." />
            <StaggerGrid className="grid gap-4 md:grid-cols-2">
              {print.map((p) => (
                <motion.div key={p.id} variants={itemVariants} className="flex gap-5 rounded-2xl border border-line bg-white p-5">
                  <div className="checker grid w-36 shrink-0 place-items-center rounded-2xl p-3">
                    {p.pngs[0] && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={url(p.pngs[0])} alt={p.name} className="max-h-40 shadow-md" />
                    )}
                  </div>
                  <div className="flex min-w-0 flex-col">
                    <p className="font-display text-xl font-medium tracking-[-0.03em]">{p.name}</p>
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

        {kit.digital.outputs.length > 0 && (
          <Reveal>
            <Heading n={num()} title="Dijital" hint="Favicon, ikonlar, sosyal medya, sunum, UI kit. Hepsi zip'te." />
            <DigitalGrid outputs={kit.digital.outputs} slug={slug} version={kit.digital.version} />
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

      </div>
      <Toast message={toast} />
    </StudioShell>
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
  const { kits, error } = useKits();
  const [query, setQuery] = useState("");
  const fold = (t: string) => t.toLocaleLowerCase("tr");
  const found = kits?.filter((k) => fold(`${k.name} ${k.idea}`).includes(fold(query.trim())));

  return (
    <StudioShell toolbar={<p className="ml-1.5 text-[13px]">Kitler</p>}>
      <div className="mx-auto w-full max-w-6xl px-5 pb-16 md:px-10">
        <div className="mx-auto max-w-[600px] pb-14 pt-[12vh] text-center">
          <h1 className="font-display text-[26px] font-medium tracking-[-0.035em]">Hangi markayla devam edelim?</h1>
          <p className="mt-2 text-[15px] text-graphite">Bu bilgisayardaki kitler. Birini aç ya da yeni bir marka başlat.</p>
          <div className="mt-8 flex items-center gap-3 rounded-full border border-line bg-white py-1.5 pl-5 pr-1.5 shadow-[0_1px_2px_rgb(0_0_0/0.04)] focus-within:border-stock focus-within:shadow-[0_0_0_4px_rgb(0_0_0/0.04)]">
            <Icon name="search" className="text-graphite" />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Kit ara" aria-label="Kit ara" className="min-w-0 flex-1 bg-transparent py-2 text-[15px] outline-none placeholder:text-graphite/60" />
            <a href="/studio?new=1" className="shrink-0 rounded-full bg-ink px-4 py-2 text-sm font-medium text-paper hover:bg-[#333]">
              Yeni kit
            </a>
          </div>
        </div>
        {error && <p className="text-center text-graphite">Kitler okunamadı: {error}</p>}
        {!kits && !error && <p className="animate-pulse text-center text-graphite">Yükleniyor…</p>}
        {kits?.length === 0 && <p className="text-center text-graphite">Henüz kit yok. İlkini “Yeni kit” ile başlat.</p>}
        {!!kits?.length && !found?.length && <p className="text-center text-graphite">“{query}” ile eşleşen kit yok.</p>}
        {!!found?.length && (
          <StaggerGrid className="grid gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {found.map((k) => (
              <motion.div key={k.slug} variants={itemVariants}>
                <a href={kitHref(k)} className="group block">
                  <div className="grid aspect-[4/3] place-items-center overflow-hidden rounded-2xl p-12 ring-1 ring-inset ring-black/[0.07]" style={{ background: k.colors[0] ?? "#fff" }}>
                    {k.logo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={`/api/kits/${k.slug}/files/${k.logo}`} alt="" className="max-h-full max-w-full object-contain transition-transform duration-500 group-hover:scale-[1.04]" />
                    ) : (
                      <span className="font-display text-3xl font-medium tracking-[-0.03em]" style={{ color: k.colors[1] }}>
                        {k.name}
                      </span>
                    )}
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <p className="min-w-0 truncate text-[15px] font-medium">{k.name}</p>
                    <span className="flex -space-x-1">
                      {k.colors.slice(0, 5).map((c, i) => (
                        <span key={c + i} className="h-3.5 w-3.5 rounded-full ring-1 ring-black/10" style={{ background: c }} />
                      ))}
                    </span>
                    <span className="ml-auto shrink-0 text-[13px] text-graphite">{k.phase === "kit" ? `${k.done}/${k.total} hazır` : "Aday seçimi"}</span>
                  </div>
                  <p className="mt-0.5 truncate text-[13px] text-graphite">
                    {ago(k.updatedAt)}
                    {k.idea && ` · ${k.idea}`}
                  </p>
                </a>
              </motion.div>
            ))}
          </StaggerGrid>
        )}
      </div>
    </StudioShell>
  );
}
