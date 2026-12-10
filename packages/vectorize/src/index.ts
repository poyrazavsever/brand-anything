/**
 * SVG clean-up for generated logos: snap every color to the approved palette,
 * drop the background and provenance metadata, and derive the standard
 * variants. Pure string work on the flat path SVGs vector models return; no
 * dependencies, so it runs the same in the CLI, the web server and tests.
 */
import type { BrandColor } from "@brand-anything/core";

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
function lab([r, g, b]: RGB): RGB {
  const lin = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  const x = f((R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047);
  const y = f(R * 0.2126 + G * 0.7152 + B * 0.0722);
  const z = f((R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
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
 * Colors are snapped first, so every variant uses exact palette values.
 */
export function logoVariants(svg: string, palette: BrandColor[]): LogoVariants {
  const role = (r: BrandColor["role"]) => palette.find((c) => c.role === r)?.hex.toUpperCase();
  const ink = role("text") ?? "#111111";
  const paper = role("background") ?? "#FFFFFF";
  const snapped = snapToPalette(svg, palette);
  const bare = stripBackground(snapped);
  const reverse = withBackground(
    bare.replace(COLOR, (c) => {
      const hex = toHex(parseColor(c)!);
      return hex === ink ? paper : hex === paper ? ink : hex;
    }),
    ink,
  );
  return {
    "logo.svg": backgroundColor(snapped) ? snapped : withBackground(snapped, paper),
    "logo-transparent.svg": bare,
    // Background-colored shapes are knockouts (eye whites etc.); keep them.
    "logo-mono.svg": bare.replace(COLOR, (c) => (toHex(parseColor(c)!) === paper ? paper : ink)),
    "logo-reverse.svg": reverse,
  };
}
