/**
 * The colors of an existing logo, and a brand palette built from them, so a
 * company that already has a logo keeps its own colors through the kit.
 */
import type { BrandColor } from "@brand-anything/core";
import { coverage, parseShapes } from "./geometry";
import { lab, parseColor, toHex } from "./index";
import type { RasterImage } from "./png";

export interface ColorWeight {
  hex: string;
  /** Share of the drawn area, 0..1. */
  weight: number;
}

type Lab = [number, number, number];
const dist = (a: Lab, b: Lab) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const chroma = (l: Lab) => Math.hypot(l[1], l[2]);

/** Folds colors closer than `threshold` (ΔE) into the heavier one. Heaviest first. */
export function mergeColors(list: ColorWeight[], threshold = 12): ColorWeight[] {
  const out: (ColorWeight & { lab: Lab })[] = [];
  for (const c of [...list].sort((a, b) => b.weight - a.weight)) {
    const l = lab(parseColor(c.hex)!) as Lab;
    const near = out.find((o) => dist(o.lab, l) < threshold);
    if (near) near.weight += c.weight;
    else out.push({ ...c, hex: c.hex.toUpperCase(), lab: l });
  }
  const total = out.reduce((a, c) => a + c.weight, 0) || 1;
  return out.map(({ hex, weight }) => ({ hex, weight: weight / total })).sort((a, b) => b.weight - a.weight);
}

/** Visible area of each fill in a flat SVG (later shapes cover earlier ones). */
export function svgColors(svg: string): ColorWeight[] {
  const vb = svg.match(/viewBox="\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*"/);
  const [w, h] = vb ? [Number(vb[1]), Number(vb[2])] : [100, 100];
  const cols = 200;
  const rows = Math.max(1, Math.round((cols * h) / w));
  const grid = new Int32Array(cols * rows).fill(-1);
  const fills: string[] = [];
  for (const s of parseShapes(svg)) {
    const rgb = s.fill ? parseColor(s.fill) : undefined;
    if (!rgb) continue;
    const hex = toHex(rgb);
    let i = fills.indexOf(hex);
    if (i < 0) i = fills.push(hex) - 1;
    for (const c of coverage(s, w, h, cols, rows)) grid[c] = i;
  }
  const counts = new Map<number, number>();
  for (const v of grid) if (v >= 0) counts.set(v, (counts.get(v) ?? 0) + 1);
  return mergeColors([...counts].map(([i, n]) => ({ hex: fills[i], weight: n })));
}

/** Colors of the opaque pixels of a raster logo (anti-aliased edges fold into their neighbours). */
export function rasterColors(img: RasterImage): ColorWeight[] {
  const step = Math.max(1, Math.floor(Math.sqrt((img.width * img.height) / 120_000)));
  const buckets = new Map<number, { r: number; g: number; b: number; n: number }>();
  for (let y = 0; y < img.height; y += step)
    for (let x = 0; x < img.width; x += step) {
      const i = (y * img.width + x) * 4;
      if (img.data[i + 3] < 200) continue;
      const [r, g, b] = [img.data[i], img.data[i + 1], img.data[i + 2]];
      const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      const k = buckets.get(key) ?? { r: 0, g: 0, b: 0, n: 0 };
      k.r += r;
      k.g += g;
      k.b += b;
      k.n++;
      buckets.set(key, k);
    }
  const list = [...buckets.values()].map((k) => ({ hex: toHex([k.r / k.n, k.g / k.n, k.b / k.n].map(Math.round) as [number, number, number]), weight: k.n }));
  // Drop the faint tail (edge pixels between two colors) before merging.
  const total = list.reduce((a, c) => a + c.weight, 0) || 1;
  return mergeColors(list.filter((c) => c.weight / total > 0.002), 14).filter((c) => c.weight > 0.01);
}

/**
 * A five-role palette from logo colors: the lightest becomes the background
 * (white if the logo has none), the darkest the text color, the most used
 * colorful ones primary, accent and support.
 */
export function paletteFromLogo(colors: ColorWeight[]): BrandColor[] {
  const list = mergeColors(colors).map((c) => ({ ...c, lab: lab(parseColor(c.hex)!) as Lab }));
  const light = list.filter((c) => c.lab[0] > 90 && chroma(c.lab) < 12).sort((a, b) => b.lab[0] - a.lab[0])[0];
  const dark = list.filter((c) => c.lab[0] < 30).sort((a, b) => a.lab[0] - b.lab[0])[0];
  const background = light?.hex ?? "#FFFFFF";
  const text = dark?.hex ?? "#141414";
  const rest = list.filter((c) => c !== light && c !== dark);
  const colorful = rest.filter((c) => chroma(c.lab) >= 12);
  const neutral = rest.filter((c) => chroma(c.lab) < 12);
  const ordered = [...colorful, ...neutral];
  const out: BrandColor[] = [
    { name: "Zemin", hex: background, role: "background" },
    { name: "Metin", hex: text, role: "text" },
  ];
  const roles: [BrandColor["role"], string][] = [
    ["primary", "Ana renk"],
    ["accent", "Vurgu"],
    ["support", "Destek"],
  ];
  ordered.slice(0, 3).forEach((c, i) => out.push({ name: roles[i][1], hex: c.hex, role: roles[i][0] }));
  // A one-color logo: its color is the primary.
  if (!ordered.length) out.push({ name: "Ana renk", hex: text, role: "primary" });
  return out;
}
