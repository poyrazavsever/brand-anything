"use client";

import { useRef, useState } from "react";
import type { BrandColor, BrandSpec } from "@brand-anything/core";
import { AnimatePresence, motion } from "motion/react";
import { SelectCard, StaggerGrid, itemVariants, pop } from "./motion-kit";

/** The brand's existing logo as the studio keeps it (localStorage) until a kit is made. */
export interface StoredLogo {
  name: string;
  /** The file as uploaded (SVG) or converted to PNG (raster formats), as a data URI. */
  data: string;
  /** The same logo drawn by the browser: the fallback when an SVG holds live text or strokes. */
  png?: string;
  /** Flat vector the kit will use, for the preview. */
  svg: string;
  palette: BrandColor[];
  colors: { hex: string; weight: number }[];
  hash: string;
  aspect: number;
  warnings: string[];
}

export const LOGO_STORAGE_KEY = "brand-anything:logo";

const LONG_SIDE = 1600;

const readAs = (file: Blob, how: "text" | "dataUrl") =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    if (how === "text") r.readAsText(file);
    else r.readAsDataURL(file);
  });

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Görsel açılamadı"));
    img.src = src;
  });

/** Draws the image onto a transparent canvas, longest side LONG_SIDE (rasters are never upscaled). */
function toPng(img: HTMLImageElement, ratio: number, upscale: boolean): string {
  const nat = Math.max(img.naturalWidth, img.naturalHeight) || LONG_SIDE;
  const long = upscale ? LONG_SIDE : Math.min(LONG_SIDE, nat);
  const [w, h] = ratio >= 1 ? [long, Math.round(long / ratio)] : [Math.round(long * ratio), long];
  const c = document.createElement("canvas");
  c.width = Math.max(1, w);
  c.height = Math.max(1, h);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/png");
}

/** SVG stays SVG (plus a browser-drawn PNG); JPG, WebP, GIF… become PNG. */
async function readLogoFile(file: File): Promise<{ data: string; png?: string }> {
  const isSvg = file.type === "image/svg+xml" || /\.svg$/i.test(file.name);
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    if (isSvg) {
      const text = await readAs(file, "text");
      const vb = text.match(/viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
      const ratio = vb ? Number(vb[1]) / Number(vb[2]) : img.naturalWidth / img.naturalHeight || 1;
      return { data: await readAs(file, "dataUrl"), png: toPng(img, ratio, true) };
    }
    const png = file.type === "image/png" ? await readAs(file, "dataUrl") : toPng(img, img.naturalWidth / img.naturalHeight || 1, false);
    return { data: png };
  } finally {
    URL.revokeObjectURL(url);
  }
}

const svgUri = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

export function LogoPreview({ logo, className = "" }: { logo: StoredLogo; className?: string }) {
  return (
    <div className={`checker grid place-items-center rounded-2xl p-6 ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a data URI */}
      <img src={svgUri(logo.svg)} alt="Logon" className="max-h-full max-w-full object-contain" />
    </div>
  );
}

/**
 * "Logon hazır mı?" — the brand uploads its logo (the kit is built on it,
 * with its own colors) or asks for one to be made.
 */
export function LogoSourceStep({
  spec,
  update,
  logo,
  setLogo,
  onNext,
}: {
  spec: BrandSpec;
  update: (p: Partial<BrandSpec>) => void;
  logo?: StoredLogo;
  setLogo: (l?: StoredLogo) => void;
  onNext: () => void;
}) {
  const [wantsUpload, setWantsUpload] = useState(!!spec.existingLogo);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const has = !!spec.existingLogo && !!logo && logo.hash === spec.existingLogo.hash;

  const choose = (existing: boolean) => {
    setWantsUpload(existing);
    if (!existing) {
      update({ existingLogo: undefined, ...(spec.palette.pickId === "from-logo" ? { palette: { colors: [] } } : {}) });
      setTimeout(onNext, 260);
    } else if (logo) {
      update({ existingLogo: { file: "", hash: logo.hash, spellsName: spec.existingLogo?.spellsName ?? logo.aspect > 2.2 } });
    }
  };

  const upload = async (file?: File) => {
    if (!file) return;
    setError(undefined);
    if (file.size > 8 * 1024 * 1024) return setError("Dosya 8 MB'tan büyük.");
    if (!/^image\//.test(file.type) && !/\.svg$/i.test(file.name)) return setError("SVG, PNG, JPG ya da WebP bir dosya seç.");
    setBusy(true);
    try {
      const { data, png } = await readLogoFile(file);
      const res = await fetch("/api/logo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ data, png }) });
      const r = await res.json();
      if (!res.ok) throw new Error(r.error ?? `HTTP ${res.status}`);
      const stored: StoredLogo = { name: file.name, data, png, ...r };
      setLogo(stored);
      const keepPalette = spec.palette.colors.length && spec.palette.pickId !== "from-logo";
      update({
        existingLogo: { file: "", hash: stored.hash, spellsName: stored.aspect > 2.2 },
        ...(keepPalette ? {} : { palette: { pickId: "from-logo", colors: stored.palette } }),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-6">
      <StaggerGrid className="grid gap-4 sm:grid-cols-2">
        <SelectCard selected={wantsUpload} onSelect={() => choose(true)} className="p-6 text-left">
          <p className="font-display text-2xl font-medium tracking-[-0.03em]">Evet, logom var</p>
          <p className="mt-2 text-graphite">Yükle; logo seti, baskı dosyaları ve mockup&apos;lar onunla, kendi renkleriyle hazırlanır. Logo adayı üretilmez.</p>
        </SelectCard>
        <SelectCard selected={!wantsUpload && !spec.existingLogo} onSelect={() => choose(false)} className="p-6 text-left">
          <p className="font-display text-2xl font-medium tracking-[-0.03em]">Hayır, birlikte oluşturalım</p>
          <p className="mt-2 text-graphite">Logo tipini sen seçersin; adaylar üretilir, beğendiğinle kit tamamlanır.</p>
        </SelectCard>
      </StaggerGrid>

      <AnimatePresence initial={false}>
        {wantsUpload && (
          <motion.div
            key="upload"
            variants={itemVariants}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={pop}
            className="grid gap-5 rounded-2xl border border-line bg-white p-5 md:grid-cols-[1.2fr_1fr]"
          >
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);
                upload(e.dataTransfer.files[0]);
              }}
              className={`relative grid min-h-64 place-items-center overflow-hidden rounded-2xl border-2 border-dashed transition-colors ${drag ? "border-signal bg-signal/5" : "border-line"}`}
            >
              {has ? (
                <LogoPreview logo={logo!} className="absolute inset-0 rounded-none" />
              ) : (
                <div className="p-6 text-center">
                  <p className="font-semibold">{busy ? "Logo okunuyor…" : "Logo dosyanı buraya bırak"}</p>
                  <p className="mt-1 text-sm text-graphite">SVG en iyisi; PNG, JPG ve WebP de olur. En fazla 8 MB.</p>
                </div>
              )}
              <input ref={input} type="file" accept=".svg,image/svg+xml,image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={(e) => upload(e.target.files?.[0] ?? undefined)} />
            </div>

            <div className="flex flex-col gap-4">
              <button
                type="button"
                disabled={busy}
                onClick={() => input.current?.click()}
                className="self-start rounded-full bg-ink px-5 py-2.5 font-semibold text-paper disabled:opacity-40"
              >
                {busy ? "Okunuyor…" : has ? "Başka dosya seç" : "Dosya seç"}
              </button>
              {error && <p className="rounded-2xl bg-signal/15 px-4 py-3 text-sm">{error}</p>}
              {has && (
                <>
                  <div>
                    <p className="text-xs font-mono uppercase tracking-[0.06em] text-graphite">{logo!.name}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {logo!.colors.slice(0, 8).map((c) => (
                        <span key={c.hex} className="flex items-center gap-1.5 rounded-full bg-paper py-1 pl-1 pr-2.5 font-mono text-xs">
                          <span className="h-5 w-5 rounded-full ring-1 ring-black/10" style={{ background: c.hex }} />
                          {c.hex}
                        </span>
                      ))}
                    </div>
                  </div>
                  <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-paper p-3">
                    <input
                      type="checkbox"
                      className="mt-1 h-4 w-4 accent-[var(--ink)]"
                      checked={spec.existingLogo!.spellsName}
                      onChange={(e) => update({ existingLogo: { ...spec.existingLogo!, spellsName: e.target.checked } })}
                    />
                    <span>
                      <span className="block font-medium">Logoda markanın adı yazıyor</span>
                      <span className="block text-sm text-graphite">İşaretliyse kartvizit ve afişlerde ad logonun yanına bir daha yazılmaz.</span>
                    </span>
                  </label>
                  {logo!.warnings.map((w) => (
                    <p key={w} className="text-sm text-graphite">
                      {w}
                    </p>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setLogo(undefined);
                      update({ existingLogo: undefined, ...(spec.palette.pickId === "from-logo" ? { palette: { colors: [] } } : {}) });
                    }}
                    className="self-start text-sm font-semibold text-graphite underline-offset-4 hover:text-ink hover:underline"
                  >
                    Logoyu kaldır
                  </button>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
