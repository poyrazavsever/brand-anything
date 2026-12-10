/**
 * Text → outlines. Print files carry the brand's letters as paths, so they
 * print the same anywhere. Fonts come from Google Fonts (static TTF per
 * weight) and are cached next to the kit.
 */
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import * as fontkit from "fontkit";
import type { FontRef } from "./ir";

export interface Outliner {
  /** Advance width of the text, mm. */
  measure(text: string, font: FontRef, size: number, tracking?: number): number;
  /** Path data for the text with its baseline starting at (x, y), mm. */
  outline(text: string, font: FontRef, size: number, x: number, y: number, tracking?: number): string;
  /** Height of capitals as a fraction of the font size. */
  capHeight(font: FontRef): number;
}

const key = (f: FontRef) => `${f.family}@${f.weight}`;

// fontkit's types don't cover layout runs and variations well; we use a small slice.
type Glyph = { path: { scale(x: number, y: number): { translate(x: number, y: number): { toSVG(): string } } } };
type FkFont = {
  unitsPerEm: number;
  capHeight: number;
  familyName: string;
  variationAxes?: Record<string, unknown>;
  getVariation?(v: Record<string, number>): FkFont;
  layout(text: string): { glyphs: Glyph[]; positions: { xAdvance: number; xOffset: number; yOffset: number }[] };
};

/** Outliner over loaded font files, keyed "Family@weight". Falls back to the nearest weight, then to any font. */
export function fontkitOutliner(files: Map<string, Uint8Array>): Outliner {
  const fonts = new Map<string, FkFont>();
  for (const [k, buf] of files) {
    let font = fontkit.create(Buffer.from(buf)) as unknown as FkFont;
    const weight = Number(k.split("@")[1]);
    if (font.variationAxes && "wght" in font.variationAxes && font.getVariation) font = font.getVariation({ wght: weight });
    fonts.set(k, font);
  }
  if (!fonts.size) throw new Error("Yazı tipi yüklenemedi");
  const pick = (f: FontRef): FkFont => {
    const exact = fonts.get(key(f));
    if (exact) return exact;
    const same = [...fonts.entries()].filter(([k]) => k.startsWith(`${f.family}@`));
    const pool = same.length ? same : [...fonts.entries()];
    return pool.sort((a, b) => Math.abs(Number(a[0].split("@")[1]) - f.weight) - Math.abs(Number(b[0].split("@")[1]) - f.weight))[0][1];
  };
  const run = (text: string, f: FontRef, size: number, tracking: number) => {
    const font = pick(f);
    const s = size / font.unitsPerEm;
    const { glyphs, positions } = font.layout(text.normalize("NFC"));
    return { font, s, glyphs, positions, track: tracking * size };
  };
  return {
    measure(text, f, size, tracking = 0) {
      const { s, positions, track } = run(text, f, size, tracking);
      return positions.reduce((w, p) => w + p.xAdvance * s + track, 0) - (positions.length ? track : 0);
    },
    outline(text, f, size, x, y, tracking = 0) {
      const { s, glyphs, positions, track } = run(text, f, size, tracking);
      let pen = x;
      let d = "";
      glyphs.forEach((g, i) => {
        const p = positions[i];
        d += g.path.scale(s, -s).translate(pen + p.xOffset * s, y - p.yOffset * s).toSVG();
        pen += p.xAdvance * s + track;
      });
      return d;
    },
    capHeight(f) {
      const font = pick(f);
      return (font.capHeight || font.unitsPerEm * 0.7) / font.unitsPerEm;
    },
  };
}

/**
 * Downloads the TTF for each family/weight from Google Fonts into `cacheDir`
 * (once) and returns the files. Google serves static TTFs per weight to
 * clients that don't announce WOFF2 support.
 */
export async function loadGoogleFonts(refs: FontRef[], cacheDir: string): Promise<Map<string, Uint8Array>> {
  await mkdir(cacheDir, { recursive: true });
  const out = new Map<string, Uint8Array>();
  for (const ref of refs) {
    if (out.has(key(ref))) continue;
    const file = join(cacheDir, `${ref.family.replace(/\s+/g, "")}-${ref.weight}.ttf`);
    if (!existsSync(file)) {
      const css = await fetch(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(ref.family)}:wght@${ref.weight}`).then((r) =>
        r.ok ? r.text() : Promise.reject(new Error(`${ref.family} ${ref.weight} Google Fonts'ta bulunamadı (${r.status})`)),
      );
      const url = css.match(/src:\s*url\(([^)]+\.ttf)\)/)?.[1];
      if (!url) throw new Error(`${ref.family} için TTF adresi bulunamadı`);
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${ref.family} indirilemedi (${res.status})`);
      await writeFile(file, Buffer.from(await res.arrayBuffer()));
    }
    out.set(key(ref), await readFile(file));
  }
  return out;
}

/** Greedy word wrap to `width` mm. */
export function wrap(o: Outliner, text: string, font: FontRef, size: number, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && o.measure(next, font, size) > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}
