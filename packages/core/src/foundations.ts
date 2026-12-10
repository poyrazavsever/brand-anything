import type { BrandColor, BrandFont, BrandSpec } from "./spec";
import { REFERENCES } from "./references";

export interface PaletteOption {
  id: string;
  name: string;
  premise: string;
  tags: string[];
  colors: BrandColor[];
}

export interface TypePairOption {
  id: string;
  name: string;
  premise: string;
  tags: string[];
  display: BrandFont;
  body: BrandFont;
}

const c = (name: string, hex: string, role: BrandColor["role"]): BrandColor => ({ name, hex, role });

export const PALETTES: PaletteOption[] = [
  { id: "pal-swatch-ink", name: "Swatch Ink", premise: "Baskı provası nötrü + tek sıcak sinyal.", tags: ["restrained", "precise", "crafted", "playful"], colors: [c("Press Ink", "#111111", "text"), c("Proof Paper", "#F4F1EA", "background"), c("Signal Orange", "#FF5B1F", "primary"), c("Stock Grey", "#C9C3B6", "support")] },
  { id: "pal-liquid-glass", name: "Liquid Glass", premise: "Gece indigosu, parlayan mor ve aqua.", tags: ["expressive", "digital", "premium"], colors: [c("Midnight", "#12103A", "background"), c("Mist", "#EEF0FF", "text"), c("Violet", "#7B5CFF", "primary"), c("Aqua", "#3FE0D0", "accent")] },
  { id: "pal-playroom", name: "Playroom", premise: "Krem zemin, oyuncak renkleri.", tags: ["playful", "expressive", "organic"], colors: [c("Cream", "#FFF7E8", "background"), c("Toy Black", "#1B1A17", "text"), c("Tomato", "#FF4B3E", "primary"), c("Sunflower", "#FFC93C", "accent"), c("Cobalt", "#2F5BFF", "support")] },
  { id: "pal-corporate", name: "Clear Blue", premise: "Güven veren mavi, bol beyaz.", tags: ["restrained", "familiar", "geometric"], colors: [c("White", "#FFFFFF", "background"), c("Navy", "#0F172A", "text"), c("Blue", "#2563EB", "primary"), c("Sky", "#DBEAFE", "support")] },
  { id: "pal-editorial", name: "Oxblood Press", premise: "Kâğıt, mürekkep ve bordo.", tags: ["crafted", "premium", "restrained"], colors: [c("Paper", "#F6F1E7", "background"), c("Ink", "#1E1B16", "text"), c("Oxblood", "#9B3D2E", "primary"), c("Sand", "#D9CBB0", "support")] },
  { id: "pal-brutal", name: "Highlighter", premise: "Siyah kontur, fosforlu sarı ve pembe.", tags: ["expressive", "experimental", "geometric"], colors: [c("Bone", "#FFFDF2", "background"), c("Black", "#000000", "text"), c("Lemon", "#FFE14D", "primary"), c("Hot Pink", "#FF6BCB", "accent")] },
  { id: "pal-organic", name: "Terracotta Field", premise: "Toprak, kil ve zeytin.", tags: ["organic", "warm", "crafted"], colors: [c("Linen", "#F3EBDD", "background"), c("Bark", "#3B3024", "text"), c("Terracotta", "#C46A3A", "primary"), c("Olive", "#7A8B5A", "accent")] },
  { id: "pal-dark-tech", name: "Terminal", premise: "Koyu zemin, neon camgöbeği ve limon.", tags: ["technical", "digital", "precise"], colors: [c("Void", "#0A0A0B", "background"), c("Fog", "#EDEDED", "text"), c("Cyan", "#22D3EE", "primary"), c("Lime", "#A3E635", "accent")] },
  { id: "pal-gamified", name: "Level Up", premise: "Parlak yeşil, gökyüzü mavisi, altın.", tags: ["playful", "digital", "expressive"], colors: [c("White", "#FFFFFF", "background"), c("Charcoal", "#3C3C3C", "text"), c("Grass", "#58CC02", "primary"), c("Sky", "#1CB0F6", "accent"), c("Gold", "#FFC800", "support")] },
];

const g = (family: string, weight: number): BrandFont => ({ family, source: `google:${family}`, weight });

export const TYPE_PAIRS: TypePairOption[] = [
  { id: "tp-bricolage-inter", name: "Quirky Grotesk", premise: "Karakterli grotesk + nötr arayüz fontu.", tags: ["playful", "precise", "crafted"], display: g("Bricolage Grotesque", 800), body: g("Inter", 400) },
  { id: "tp-unbounded-manrope", name: "Wide Toy", premise: "Geniş, yuvarlak, app-native.", tags: ["playful", "digital", "expressive"], display: g("Unbounded", 700), body: g("Manrope", 400) },
  { id: "tp-fraunces-dmsans", name: "Soft Editorial", premise: "Yumuşak serif + temiz sans.", tags: ["crafted", "warm", "premium"], display: g("Fraunces", 700), body: g("DM Sans", 400) },
  { id: "tp-instrument-geist", name: "Quiet Luxury", premise: "İnce serif başlık, modern gövde.", tags: ["premium", "restrained"], display: g("Instrument Serif", 400), body: g("Geist", 400) },
  { id: "tp-space-plex", name: "Engineered", premise: "Teknik grotesk + IBM Plex.", tags: ["technical", "precise", "digital"], display: g("Space Grotesk", 700), body: g("IBM Plex Sans", 400) },
  { id: "tp-archivo-inter", name: "Swiss Black", premise: "Sıkı, siyah, grid dostu.", tags: ["geometric", "restrained", "familiar"], display: g("Archivo Black", 400), body: g("Inter", 400) },
  { id: "tp-syne-worksans", name: "Art School", premise: "Deneysel display, sakin gövde.", tags: ["experimental", "expressive"], display: g("Syne", 800), body: g("Work Sans", 400) },
  { id: "tp-nunito-nunitosans", name: "Friendly Round", premise: "Yuvarlak, sıcak, çocuk dostu.", tags: ["playful", "organic", "warm"], display: g("Nunito", 900), body: g("Nunito Sans", 400) },
];

/** Rank options by tag overlap with the chosen style universes. */
function rank<T extends { tags: string[] }>(items: T[], universeIds: string[]): T[] {
  const tags = new Set(
    REFERENCES.filter((r) => universeIds.includes(r.id)).flatMap((r) => r.tags),
  );
  return [...items]
    .map((it, i) => ({ it, i, s: it.tags.filter((t) => tags.has(t)).length }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.it);
}

export const rankPalettes = (u: string[]) => rank(PALETTES, u);
export const rankTypePairs = (u: string[]) => rank(TYPE_PAIRS, u);

/** What each product type tends to want from colour and type. */
const PRODUCT_TAGS: Record<string, string[]> = {
  saas: ["digital", "precise", "technical"],
  "mobile-app": ["digital", "playful"],
  "physical-product": ["crafted", "warm"],
  ecommerce: ["familiar", "warm"],
  service: ["restrained", "premium", "precise"],
  "personal-brand": ["crafted", "expressive"],
  event: ["expressive", "playful"],
  "food-beverage": ["warm", "organic", "crafted"],
  nonprofit: ["warm", "familiar", "organic"],
};

/** Personality axes as tags: only clear leanings count. */
const AXIS_TAGS: Record<keyof BrandSpec["axes"], [string, string]> = {
  restrainedExpressive: ["restrained", "expressive"],
  geometricOrganic: ["geometric", "organic"],
  familiarExperimental: ["familiar", "experimental"],
  seriousPlayful: ["precise", "playful"],
  luxuryAccessible: ["premium", "warm"],
};

/** Tag weights from the whole brief: style worlds count most, then personality, then product type. */
export function briefTags(spec: BrandSpec): Map<string, number> {
  const w = new Map<string, number>();
  const add = (t: string, n: number) => w.set(t, (w.get(t) ?? 0) + n);
  REFERENCES.filter((r) => spec.styleUniverse.ids.includes(r.id)).forEach((r) => r.tags.forEach((t) => add(t, 3)));
  for (const [axis, [left, right]] of Object.entries(AXIS_TAGS) as [keyof BrandSpec["axes"], [string, string]][]) {
    const v = spec.axes[axis];
    if (v <= 35) add(left, v <= 15 ? 2.5 : 1.5);
    if (v >= 65) add(right, v >= 85 ? 2.5 : 1.5);
  }
  (PRODUCT_TAGS[spec.productType ?? ""] ?? []).forEach((t) => add(t, 1));
  return w;
}

export interface Ranked<T> {
  option: T;
  /** 0 when nothing in the brief points at it. */
  score: number;
}

function rankBy<T extends { tags: string[] }>(items: T[], spec: BrandSpec): Ranked<T>[] {
  const w = briefTags(spec);
  return items
    .map((option, i) => ({ option, i, score: option.tags.reduce((s, t) => s + (w.get(t) ?? 0), 0) }))
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .map(({ option, score }) => ({ option, score }));
}

/** Palettes ranked for this brand: product type, personality and style worlds. */
export const palettesFor = (spec: BrandSpec) => rankBy(PALETTES, spec);
/** Type pairs ranked for this brand. */
export const typePairsFor = (spec: BrandSpec) => rankBy(TYPE_PAIRS, spec);
