/**
 * SVG clean-up for generated logos: snap every color to the approved palette,
 * drop the background and provenance metadata, and derive the standard
 * variants. Pure string work on the flat path SVGs vector models return; no
 * dependencies, so it runs the same in the CLI, the web server and tests.
 */
import type { BrandColor } from "@brand-anything/core";
import { coverage, parseShapes } from "./geometry";

export { parseShapes, pathRings, coverage, type Shape, type Point } from "./geometry";
export { decodePng, encodePng, isPng, type RasterImage } from "./png";
export { traceRaster, type TraceOptions } from "./trace";
export { mergeColors, paletteFromLogo, rasterColors, svgColors, type ColorWeight } from "./logo-colors";

type RGB = [number, number, number];

const COLOR = /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b|rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*(?:,\s*[\d.]+\s*)?\)/g;

export function parseColor(c: string): RGB | undefined {
  if (c.startsWith("#")) {
    const h = c.length === 4 ? [...c.slice(1)].map((x) => x + x).join("") : c.slice(1);
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
  }
  const m = c.match(/\d+/g);
  return m && m.length >= 3 ? (m.slice(0, 3).map(Number) as RGB) : undefined;
}

export const toHex = ([r, g, b]: RGB) => "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();

/** sRGB → CIELAB (D65), so "nearest" means nearest to the eye. */
export function lab([r, g, b]: RGB): RGB {
  const lin = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  const x = f((R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047);
  const y = f(R * 0.2126 + G * 0.7152 + B * 0.0722);
  const z = f((R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

/** WCAG contrast ratio of two hex colors. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = parseColor(hex)!.map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

export function nearest(color: string, palette: BrandColor[]): BrandColor {
  const c = lab(parseColor(color)!);
  let best = palette[0];
  let bestD = Infinity;
  for (const p of palette) {
    const q = lab(parseColor(p.hex)!);
    const d = (c[0] - q[0]) ** 2 + (c[1] - q[1]) ** 2 + (c[2] - q[2]) ** 2;
    if (d < bestD) [best, bestD] = [p, d];
  }
  return best;
}

/** Colors used in the SVG, as upper-case hex. */
export function colorsIn(svg: string): string[] {
  return [...new Set((stripMetadata(svg).match(COLOR) ?? []).map((c) => toHex(parseColor(c)!)))];
}

export function stripMetadata(svg: string): string {
  return svg.replace(/<metadata[\s\S]*?<\/metadata>|<metadata\s*\/>/g, "").replace(/\s+xmlns:c2pa="[^"]*"/, "");
}

/** Replaces every color with its nearest palette color (exact hex). */
export function snapToPalette(svg: string, palette: BrandColor[]): string {
  if (!palette.length) return svg;
  return stripMetadata(svg).replace(COLOR, (c) => nearest(c, palette).hex.toUpperCase());
}

function viewBox(svg: string): [number, number] | undefined {
  const m = svg.match(/viewBox="\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*"/);
  return m ? [Number(m[1]), Number(m[2])] : undefined;
}

/** A path or rect covering the whole canvas: the background the model painted. */
function isBackground(el: string, [w, h]: [number, number]): boolean {
  if (el.startsWith("<rect")) {
    const n = (a: string) => Number(el.match(new RegExp(`\\s${a}="([\\d.]+)%?"`))?.[1] ?? NaN);
    return (n("width") >= w || /width="100%"/.test(el)) && (n("height") >= h || /height="100%"/.test(el));
  }
  const d = el.match(/\sd="([^"]*)"/)?.[1].replace(/[,\s]+/g, " ").trim().toUpperCase();
  return d === `M 0 0 L ${w} 0 L ${w} ${h} L 0 ${h} L 0 0 Z` || d === `M0 0H${w}V${h}H0Z` || d === `M 0 0 H ${w} V ${h} H 0 Z`;
}

export function stripBackground(svg: string): string {
  const vb = viewBox(svg);
  if (!vb) return svg;
  return svg.replace(/<(path|rect)\b[^>]*\/>/, (el) => (isBackground(el, vb) ? "" : el));
}

export function backgroundColor(svg: string): string | undefined {
  const vb = viewBox(svg);
  const el = vb && svg.match(/<(path|rect)\b[^>]*\/>/)?.[0];
  if (!el || !isBackground(el, vb!)) return undefined;
  const fill = el.match(/fill="([^"]+)"/)?.[1];
  return fill ? toHex(parseColor(fill)!) : undefined;
}

/** Every remaining color becomes `hex`. */
export function recolor(svg: string, hex: string): string {
  return svg.replace(COLOR, hex.toUpperCase());
}

function withBackground(svg: string, hex: string): string {
  const [w, h] = viewBox(svg) ?? [0, 0];
  return svg.replace(/(<svg\b[^>]*>)/, `$1<rect width="${w}" height="${h}" fill="${hex.toUpperCase()}"/>`);
}

/**
 * True when a shape lies on ink and ink also surrounds it, so knocking it out
 * reads as a detail. A shape touching the silhouette's edge would leave a
 * ghost of itself on the ground instead, so it stays ink.
 */
function enclosedByInk(cells: number[], isInk: Uint8Array, cols: number, rows: number): boolean {
  if (!cells.length) return false;
  let under = 0;
  for (const c of cells) under += isInk[c];
  if (under < cells.length * 0.85) return false;
  const inside = new Set(cells);
  let rim = 0;
  let rimInk = 0;
  for (const c of cells) {
    const [x, y] = [c % cols, Math.floor(c / cols)];
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      const n = ny * cols + nx;
      if (inside.has(n)) continue;
      rim++;
      if (nx >= 0 && ny >= 0 && nx < cols && ny < rows) rimInk += isInk[n];
    }
  }
  return rimInk >= rim * 0.9;
}

/**
 * One-color version that keeps details readable. Shapes are visited in paint
 * order on a coarse grid: a shape becomes ink, unless it sits on ink and ink
 * surrounds it, then it becomes paper (a knockout). A red cheek on a black
 * face stays visible instead of melting into the face. Paper-colored shapes
 * stay paper.
 */
export function monoVariant(svg: string, ink: string, paper: string): string {
  const flat = (part: string) => part.replace(COLOR, (c) => (toHex(parseColor(c)!) === paper ? paper : ink));
  const vb = viewBox(svg);
  if (!vb) return flat(svg);
  const [w, h] = vb;
  const cols = 240;
  const rows = Math.max(1, Math.round((cols * h) / w));
  const isInk = new Uint8Array(cols * rows); // empty canvas = paper
  let out = "";
  let last = 0;
  for (const shape of parseShapes(svg)) {
    const rgb = shape.fill?.match(COLOR) ? parseColor(shape.fill) : undefined;
    const el = svg.slice(shape.start, shape.end);
    out += flat(svg.slice(last, shape.start));
    last = shape.end;
    if (!rgb) {
      out += flat(el); // no solid fill (none, gradients…): nothing to layer
      continue;
    }
    const cells = coverage(shape, w, h, cols, rows);
    const mono = toHex(rgb) === paper || enclosedByInk(cells, isInk, cols, rows) ? paper : ink;
    for (const c of cells) isInk[c] = mono === ink ? 1 : 0;
    out += el.replace(COLOR, mono);
  }
  return out + flat(svg.slice(last));
}

export interface LogoVariants {
  /** Palette-exact, on the brand background. */
  "logo.svg": string;
  /** Palette-exact, no background. */
  "logo-transparent.svg": string;
  /** One color (brand text color), no background: stamps, embossing, fax. */
  "logo-mono.svg": string;
  /** For dark grounds: dark ink turned light, on the dark brand color. */
  "logo-reverse.svg": string;
}

/**
 * Builds the standard logo set from a generated SVG and the brand palette.
 * Colors are snapped first, so every variant uses exact palette values; with
 * `snap: false` (an existing logo) they stay as drawn, and the reverse
 * variant swaps the colors nearest to the text and background roles. When one
 * of its own colors would still sink into the dark ground (burgundy on
 * charcoal), the reverse variant is the one-color logo in paper.
 */
export function logoVariants(svg: string, palette: BrandColor[], opts: { snap?: boolean } = {}): LogoVariants {
  const role = (r: BrandColor["role"]) => palette.find((c) => c.role === r)?.hex.toUpperCase();
  const ink = role("text") ?? "#111111";
  const paper = role("background") ?? "#FFFFFF";
  // An existing logo keeps its own colors (snap: false); generated ones are snapped to the palette.
  const snap = opts.snap ?? true;
  const snapped = snap ? snapToPalette(svg, palette) : stripMetadata(svg);
  const bare = stripBackground(snapped);
  const swap = (hex: string) => {
    const role = snap || !palette.length ? hex : nearest(hex, palette).hex.toUpperCase();
    return role === ink ? paper : role === paper ? ink : hex;
  };
  const swapped = bare.replace(COLOR, (c) => swap(toHex(parseColor(c)!)));
  const sinks = !snap && colorsIn(swapped).some((c) => c !== ink && contrast(c, ink) < 2);
  const reverse = withBackground(sinks ? monoVariant(swapped, paper, ink) : swapped, ink);
  return {
    "logo.svg": backgroundColor(snapped) ? snapped : withBackground(snapped, paper),
    "logo-transparent.svg": bare,
    "logo-mono.svg": monoVariant(snap ? bare : stripBackground(snapToPalette(svg, palette)), ink, paper),
    "logo-reverse.svg": reverse,
  };
}
export { unframeIcon } from "./icon";
