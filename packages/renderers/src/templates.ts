/**
 * Print templates: deterministic layouts at real size, built from the
 * approved logo (and mascot), the palette and the type pair. Every template
 * keeps text inside a safe area and paints backgrounds into the bleed.
 */
import { APPLICATIONS, designId, designsOf, logoSpellsName, parseDesignId, type BrandSpec } from "@brand-anything/core";
import { parseColor } from "@brand-anything/vectorize";
import type { FontRef, Node, Page, PrintDoc } from "./ir";
import { placeMark, trimMark, type Mark } from "./mark";
import { EXTRA_TEMPLATES } from "./extra-templates";
import { MORE_TEMPLATES, lockup } from "./more-templates";
import { productPages } from "./products";
import { wrap, type Outliner } from "./text";

export interface BrandAssets {
  spec: BrandSpec;
  /** Approved logo, palette-exact, transparent. */
  logo: Mark;
  /** The same logo for dark grounds (reverse variant without its background). */
  logoOnDark: Mark;
  /** The one-color logo (mono variant), if at hand. */
  logoMono?: Mark;
  /** Approved mascot, transparent, if there is one. */
  mascot?: Mark;
  /** The generated app icon, vectorized (square, with its own ground), if there is one. */
  appIcon?: Mark;
}

export interface Ctx {
  spec: BrandSpec;
  o: Outliner;
  logo: Mark;
  logoOnDark: Mark;
  /** The one-color logo in the given color. */
  mono: (fill: string) => Mark;
  mascot?: Mark;
  appIcon?: Mark;
  /** The logo already spells the name (wordmark, combination…): don't set it again next to it. */
  nameInLogo: boolean;
  /** The colors a layout paints with. A product edit may swap one (a black mug), so readable pairs come from `base`. */
  c: { bg: string; ink: string; primary: string; accent: string };
  /** The palette's own paper and ink with their logo versions. `plain`: always one color; `fixed`: always this mark. */
  base: { bg: string; ink: string; logo: Mark; logoOnDark: Mark; plain?: boolean; fixed?: Mark };
  display: FontRef;
  body: FontRef;
  /** From the brief; empty fields are left out of every layout. */
  contact: BrandSpec["contact"];
}

type Anchor = "start" | "middle" | "end";

function luminance(hex: string): number {
  const [r, g, b] = parseColor(hex)!.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** Ink or paper, whichever reads better on `ground`. */
export const on = (ctx: Ctx, ground: string) => (contrast(ctx.base.ink, ground) >= contrast(ctx.base.bg, ground) ? ctx.base.ink : ctx.base.bg);

export const recolor = (nodes: Node[], fill: string): Node[] =>
  nodes.map((n) => (n.kind === "group" ? { ...n, children: recolor(n.children, fill) } : n.kind === "image" ? n : { ...n, fill }));
const fillsOf = (nodes: Node[]): string[] => nodes.flatMap((n) => (n.kind === "group" ? fillsOf(n.children) : n.kind === "image" ? [] : [n.fill]));

/**
 * The logo version that reads on `ground`: the light or dark one, or, on a
 * brand color that swallows a part of it (a blue shape on the blue), the
 * one-color logo.
 */
export function markOn(ctx: Ctx, ground: string): Mark {
  const { base } = ctx;
  if (base.fixed) return base.fixed;
  if (base.plain) return ctx.mono(on(ctx, ground));
  if (ground === base.bg) return base.logo;
  if (ground === base.ink) return base.logoOnDark;
  const mark = on(ctx, ground) === base.ink ? base.logo : base.logoOnDark;
  return fillsOf(mark.nodes).every((c) => contrast(c, ground) >= 1.4) ? mark : ctx.mono(on(ctx, ground));
}

export function text(ctx: Ctx, s: string, o: { font: FontRef; size: number; x: number; y: number; fill: string; anchor?: Anchor; tracking?: number }): Node {
  const w = ctx.o.measure(s, o.font, o.size, o.tracking);
  const x = o.anchor === "middle" ? o.x - w / 2 : o.anchor === "end" ? o.x - w : o.x;
  return { kind: "path", d: ctx.o.outline(s, o.font, o.size, x, o.y, o.tracking), fill: o.fill };
}

/** Largest size ≤ max at which the text fits in `width`. */
export const fit = (ctx: Ctx, s: string, font: FontRef, max: number, width: number) => Math.min(max, (max * width) / Math.max(1e-6, ctx.o.measure(s, font, max)));

export const bleedRect = (p: { w: number; h: number; bleed: number }, fill: string, y0 = -p.bleed, y1 = p.h + p.bleed): Node => ({
  kind: "rect",
  x: -p.bleed,
  y: y0,
  w: p.w + 2 * p.bleed,
  h: y1 - y0,
  fill,
});

export const size = (id: string) => {
  const a = APPLICATIONS.find((x) => x.id === id)!;
  return { w: a.size!.w, h: a.size!.h, bleed: a.bleed ?? 0 };
};

// ── Templates ────────────────────────────────────────────────────────────

function businessCard(ctx: Ctx): Page[] {
  const { w, h, bleed } = size("business-card");
  const front: Node[] = [bleedRect({ w, h, bleed }, ctx.c.bg)];
  if (ctx.nameInLogo) front.push(placeMark(ctx.logo, { x: 12, y: 12, w: w - 24, h: h - 24 }).node);
  else {
    front.push(placeMark(ctx.logo, { x: 12, y: 8, w: w - 24, h: 26 }).node);
    const s = fit(ctx, ctx.spec.name, ctx.display, 6, w - 16);
    front.push(text(ctx, ctx.spec.name, { font: ctx.display, size: s, x: w / 2, y: 44, fill: on(ctx, ctx.c.bg), anchor: "middle" }));
  }

  const ground = ctx.c.ink;
  const fg = on(ctx, ground);
  const accent = contrast(ctx.c.primary, ground) >= 3 ? ctx.c.primary : fg;
  const k = ctx.contact;
  const back: Node[] = [
    bleedRect({ w, h, bleed }, ground),
    bleedRect({ w, h, bleed }, ctx.c.primary, h - 3.5, h + bleed),
    placeMark(ctx.logoOnDark, { x: 6, y: 6, w: 22, h: 12 }, { x: "start", y: "start" }).node,
  ];
  // Laid out from the bottom up, so missing lines close the gap instead of leaving holes.
  const info = [k.email, k.phone, k.web].filter(Boolean);
  let y = 47.5;
  const lines: Node[] = [];
  for (const l of [...info].reverse()) {
    lines.unshift(text(ctx, l, { font: ctx.body, size: 2.4, x: 6, y, fill: fg }));
    y -= 3.5;
  }
  y -= info.length ? 3.5 : 0;
  if (k.role) {
    lines.unshift(text(ctx, k.role, { font: ctx.body, size: 2.6, x: 6, y, fill: accent }));
    y -= 4.5;
  }
  const heading = k.person || ctx.spec.name;
  lines.unshift(text(ctx, heading, { font: ctx.display, size: fit(ctx, heading, ctx.display, 4.2, w - 12), x: 6, y, fill: fg }));
  back.push(...lines);
  return [
    { name: "front", w, h, bleed, nodes: front },
    { name: "back", w, h, bleed, nodes: back },
  ];
}

function letterhead(ctx: Ctx): Page[] {
  const { w, h, bleed } = size("letterhead");
  const nodes: Node[] = [];
  const logo = placeMark(ctx.logo, { x: 20, y: 16, w: 60, h: 22 }, { x: "start", y: "center" });
  nodes.push(logo.node);
  if (!ctx.nameInLogo)
    nodes.push(text(ctx, ctx.spec.name, { font: ctx.display, size: fit(ctx, ctx.spec.name, ctx.display, 7, 90), x: logo.x + logo.w + 5, y: 29.5, fill: ctx.c.ink }));
  const lines = [ctx.contact.web, ctx.contact.email, ctx.contact.phone].filter(Boolean);
  lines.forEach((l, i) => nodes.push(text(ctx, l, { font: ctx.body, size: 3, x: w - 20, y: 22 + i * 5, fill: ctx.c.ink, anchor: "end" })));
  nodes.push({ kind: "rect", x: 20, y: 44, w: w - 40, h: 0.6, fill: ctx.c.primary });
  nodes.push(bleedRect({ w, h, bleed }, ctx.c.primary, h - 12, h + bleed));
  const footer = [ctx.spec.name, ctx.contact.address, ctx.contact.person && [ctx.contact.person, ctx.contact.role].filter(Boolean).join(", ")].filter(Boolean).join("  ·  ");
  nodes.push(text(ctx, footer, { font: ctx.body, size: fit(ctx, footer, ctx.body, 3, w - 40), x: 20, y: h - 4.8, fill: on(ctx, ctx.c.primary) }));
  return [{ name: "page", w, h, bleed, nodes }];
}

export function poster(id: string) {
  return (ctx: Ctx): Page[] => {
    const { w, h, bleed } = size(id);
    const u = w / 297; // A3 is the reference
    const split = h * 0.64;
    const hero = ctx.mascot ?? ctx.logo;
    const band = ctx.c.primary;
    const fg = on(ctx, band);
    const nodes: Node[] = [bleedRect({ w, h, bleed }, ctx.c.bg, -bleed, split), placeMark(hero, { x: w * 0.14, y: h * 0.07, w: w * 0.72, h: split - h * 0.13 }).node];
    nodes.push(bleedRect({ w, h, bleed }, band, split, h + bleed));
    const nameSize = fit(ctx, ctx.spec.name, ctx.display, 30 * u, w - 40 * u);
    let y = split + 18 * u + nameSize * ctx.o.capHeight(ctx.display);
    nodes.push(text(ctx, ctx.spec.name, { font: ctx.display, size: nameSize, x: 20 * u, y, fill: fg }));
    const bodySize = 7.5 * u;
    wrap(ctx.o, ctx.spec.idea, ctx.body, bodySize, w - 40 * u)
      .slice(0, 4)
      .forEach((line, i) => {
        y += bodySize * (i === 0 ? 2.2 : 1.35);
        nodes.push(text(ctx, line, { font: ctx.body, size: bodySize, x: 20 * u, y, fill: fg }));
      });
    if (ctx.contact.web) nodes.push(text(ctx, ctx.contact.web, { font: ctx.body, size: 6 * u, x: 20 * u, y: h - 16 * u, fill: fg }));
    if (ctx.mascot) nodes.push(placeMark(markOn(ctx, band), { x: w - 70 * u, y: h - 34 * u, w: 50 * u, h: 22 * u }, { x: "end", y: "end" }).node);
    return [{ name: "page", w, h, bleed, nodes }];
  };
}

/** Tee: a chest mark on the front, the big mark and name on the back. Transparent print areas. */
function tshirt(ctx: Ctx): Page[] {
  const { w, h } = size("tshirt");
  const hero = ctx.mascot ?? ctx.logo;
  const back: Node[] = [placeMark(hero, { x: 40, y: 30, w: w - 80, h: 230 }).node];
  if (!ctx.nameInLogo || ctx.mascot) back.push(text(ctx, ctx.spec.name, { font: ctx.display, size: fit(ctx, ctx.spec.name, ctx.display, 30, w - 60), x: w / 2, y: 310, fill: on(ctx, ctx.c.bg), anchor: "middle" }));
  return [
    { name: "front", w, h, bleed: 0, nodes: [placeMark(ctx.logo, { x: w / 2 - 45, y: 40, w: 90, h: 70 }).node] },
    { name: "back", w, h, bleed: 0, nodes: back },
  ];
}

function toteBag(ctx: Ctx): Page[] {
  const { w, h } = size("tote-bag");
  const hero = ctx.mascot ?? ctx.logo;
  const nodes: Node[] = [placeMark(hero, { x: 60, y: 35, w: w - 120, h: 170 }).node];
  if (!ctx.nameInLogo || ctx.mascot) nodes.push(text(ctx, ctx.spec.name, { font: ctx.display, size: fit(ctx, ctx.spec.name, ctx.display, 24, w - 80), x: w / 2, y: 255, fill: on(ctx, ctx.c.bg), anchor: "middle" }));
  return [{ name: "print", w, h, bleed: 0, nodes }];
}

/** Mug wrap: logo on one side, mascot (or the name) on the other; the handle sits at the joins. */
function mug(ctx: Ctx): Page[] {
  const { w, h } = size("mug");
  const bleed = 2;
  const nodes: Node[] = [bleedRect({ w, h, bleed }, ctx.c.bg), placeMark(ctx.logo, { x: 15, y: 12, w: w / 2 - 30, h: h - 24 }).node];
  if (ctx.mascot) nodes.push(placeMark(ctx.mascot, { x: w / 2 + 15, y: 10, w: w / 2 - 30, h: h - 20 }).node);
  else
    nodes.push(text(ctx, ctx.spec.name, { font: ctx.display, size: fit(ctx, ctx.spec.name, ctx.display, 14, w / 2 - 24), x: (w * 3) / 4, y: h / 2 + 5, fill: on(ctx, ctx.c.bg), anchor: "middle" }));
  return [{ name: "wrap", w, h, bleed, nodes }];
}

/** a·t + b·(1 − t), hex colours. */
export function mix(a: string, b: string, t: number): string {
  const [x, y] = [parseColor(a)!, parseColor(b)!];
  return "#" + x.map((v, i) => Math.round(v * t + y[i] * (1 - t)).toString(16).padStart(2, "0")).join("").toUpperCase();
}

/** A page's nodes cut to its trim box: bleed rectangles end at the edge. */
function trimmed(page: Page): Node[] {
  return page.nodes.flatMap((n): Node[] => {
    if (n.kind !== "rect") return [n];
    const x0 = Math.max(0, n.x), y0 = Math.max(0, n.y);
    const x1 = Math.min(page.w, n.x + n.w), y1 = Math.min(page.h, n.y + n.h);
    return x1 > x0 && y1 > y0 ? [{ ...n, x: x0, y: y0, w: x1 - x0, h: y1 - y0 }] : [];
  });
}

/**
 * The showcase board: the identity as one bento grid of rounded tiles (logo,
 * mascot, palette, type, business card, name), each lifted by a soft shadow.
 * A presentation image in its own right, and the artwork the 3D render of
 * the grid is made from.
 */
function showcase(ctx: Ctx): Page[] {
  const { w, h } = size("showcase-3d");
  const { bg, ink, primary, accent } = ctx.c;
  const ground = mix(bg, ink, 0.9);
  const shadow = mix(ground, ink, 0.82);
  const M = 14, G = 7, R = 7;
  const cw = (w - 2 * M - 3 * G) / 4, ch = (h - 2 * M - 2 * G) / 3;
  const nodes: Node[] = [{ kind: "rect", x: 0, y: 0, w, h, fill: ground }];
  const tile = (col: number, row: number, cols: number, rows: number, fill: string) => {
    const t = { x: M + col * (cw + G), y: M + row * (ch + G), w: cols * cw + (cols - 1) * G, h: rows * ch + (rows - 1) * G };
    nodes.push({ kind: "rect", ...t, x: t.x + 1.2, y: t.y + 2.4, fill: shadow, r: R }, { kind: "rect", ...t, fill, r: R });
    return t;
  };

  // Logo, large.
  const a = tile(0, 0, 2, 2, bg);
  nodes.push(placeMark(ctx.logo, { x: a.x + a.w * 0.16, y: a.y + a.h * 0.2, w: a.w * 0.68, h: a.h * (ctx.nameInLogo ? 0.6 : 0.46) }).node);
  if (!ctx.nameInLogo)
    nodes.push(text(ctx, ctx.spec.name, { font: ctx.display, size: fit(ctx, ctx.spec.name, ctx.display, 13, a.w * 0.7), x: a.x + a.w / 2, y: a.y + a.h * 0.84, fill: on(ctx, bg), anchor: "middle" }));

  // Mascot (or the mark) on the primary colour.
  const b = tile(2, 0, 1, 2, primary);
  nodes.push(placeMark(ctx.mascot ?? markOn(ctx, primary), { x: b.x + 6, y: b.y + 10, w: b.w - 12, h: b.h - 20 }).node);

  // Palette chips.
  const c = tile(3, 0, 1, 1, bg);
  const colors = ctx.spec.palette.colors.slice(0, 5);
  const chipH = (c.h - 12 - (colors.length - 1) * 2) / Math.max(1, colors.length);
  colors.forEach((k, i) => {
    const y = c.y + 6 + i * (chipH + 2);
    const r = Math.min(3, chipH / 2);
    nodes.push({ kind: "rect", x: c.x + 5.6, y: y - 0.4, w: c.w - 11.2, h: chipH + 0.8, fill: mix(bg, ink, 0.85), r: r + 0.4 }); // hairline, so the ground colour shows
    nodes.push({ kind: "rect", x: c.x + 6, y, w: c.w - 12, h: chipH, fill: k.hex.toUpperCase(), r });
    if (chipH >= 6) nodes.push(text(ctx, k.hex.toUpperCase(), { font: ctx.body, size: Math.min(3, chipH * 0.4), x: c.x + 10, y: y + chipH / 2 + Math.min(3, chipH * 0.4) * 0.35, fill: contrast(ink, k.hex) >= contrast(bg, k.hex) ? ink : bg }));
  });

  // Type specimen.
  const d = tile(3, 1, 1, 1, ink);
  nodes.push(text(ctx, "Aa", { font: ctx.display, size: 30, x: d.x + 7, y: d.y + 36, fill: bg }));
  nodes.push(text(ctx, ctx.display.family, { font: ctx.body, size: fit(ctx, ctx.display.family, ctx.body, 4, d.w - 14), x: d.x + 7, y: d.y + d.h - 8, fill: mix(bg, ink, 0.7) }));

  // Business card, front and back, fanned on the accent colour.
  const e = tile(0, 2, 2, 1, accent);
  const card = TEMPLATES["business-card"](ctx);
  const k = Math.min((e.w - 24) / (2 * 85 + 8), (e.h - 14) / 55);
  card.forEach((page, i) => {
    const x = e.x + (e.w - k * (2 * 85 + 8)) / 2 + i * k * (85 + 8);
    const y = e.y + (e.h - k * 55) / 2;
    nodes.push({ kind: "rect", x: x + 0.8, y: y + 1.6, w: k * 85, h: k * 55, fill: mix(accent, ink, 0.7), r: 1.5 });
    nodes.push({ kind: "rect", x, y, w: k * 85, h: k * 55, fill: bg, r: 1.5 });
    nodes.push({ kind: "group", x, y, scale: k, children: trimmed(page) });
  });

  // The mark reversed, and the name or the web address.
  const f = tile(2, 2, 1, 1, ink);
  nodes.push(placeMark(ctx.logoOnDark, { x: f.x + 10, y: f.y + 12, w: f.w - 20, h: f.h - 24 }).node);
  const g = tile(3, 2, 1, 1, primary);
  const line = ctx.contact.web || ctx.spec.name;
  nodes.push(text(ctx, line, { font: ctx.display, size: fit(ctx, line, ctx.display, 9, g.w - 14), x: g.x + 7, y: g.y + g.h - 9, fill: on(ctx, primary) }));
  return [{ name: "board", w, h, bleed: 0, nodes }];
}

/** The mark (with the name under it, if it doesn't spell it) in a box on `ground`. */
export const placeLockup = (ctx: Ctx, b: { x: number; y: number; w: number; h: number }, ground: string): Node[] => lockup(ctx, b, ground, ctx.base.fixed ?? markOn(ctx, ground));

export const TEMPLATES: Record<string, (ctx: Ctx) => Page[]> = {
  "business-card": businessCard,
  letterhead,
  "poster-a3": poster("poster-a3"),
  "poster-a2": poster("poster-a2"),
  flyer: poster("flyer"),
  tshirt,
  "tote-bag": toteBag,
  mug,
  "showcase-3d": showcase,
  ...MORE_TEMPLATES,
  ...EXTRA_TEMPLATES,
};

/** Application ids that have a print template. */
export const PRINTABLE = Object.keys(TEMPLATES);

/** Print documents for the brief's selected applications that have a template, one per design. */
export function renderPrintDocs(assets: BrandAssets, o: Outliner, only?: string[]): PrintDoc[] {
  const ctx = makeCtx(assets, o);
  return (only ?? ctx.spec.applications)
    .filter((id) => TEMPLATES[id])
    .flatMap((id) => designsOf(ctx.spec, id).map((design, i) => ({ id: designId(id, i), name: parseDesignId(designId(id, i))!.name, pages: productPages(ctx, id, design) })));
}

/** Colours, fonts and trimmed marks every layout draws from. */
export function makeCtx(assets: BrandAssets, o: Outliner): Ctx {
  const { spec } = assets;
  const role = (r: string) => spec.palette.colors.find((c) => c.role === r)?.hex.toUpperCase();
  const ink = role("text") ?? "#111111";
  const bg = role("background") ?? "#FFFFFF";
  const primary = role("primary") ?? ink;
  const logo = trimMark(assets.logo);
  const mono = trimMark(assets.logoMono ?? assets.logo);
  const logoOnDark = trimMark(assets.logoOnDark);
  const ctx: Ctx = {
    spec,
    o,
    logo,
    logoOnDark,
    base: { bg, ink, logo, logoOnDark },
    mono: (fill) => (assets.logoMono ? { ...mono, nodes: recolor(mono.nodes, fill) } : contrast(fill, bg) < contrast(fill, ink) ? trimMark(assets.logoOnDark) : logo),
    mascot: assets.mascot && trimMark(assets.mascot),
    appIcon: assets.appIcon,
    // An existing logo says itself whether it spells the name; for generated ones a wide mark counts as a wordmark.
    nameInLogo: spec.existingLogo ? spec.existingLogo.spellsName : logo.w / logo.h > 1.8 || logoSpellsName(spec),
    c: { bg, ink, primary, accent: role("accent") ?? primary },
    display: { family: spec.typography.display?.family ?? "Inter", weight: spec.typography.display?.weight ?? 700 },
    body: { family: spec.typography.body?.family ?? spec.typography.display?.family ?? "Inter", weight: spec.typography.body?.weight ?? 400 },
    contact: Object.fromEntries(Object.entries(spec.contact).map(([key, v]) => [key, v.trim()])) as BrandSpec["contact"],
  };
  return ctx;
}

/** Fonts the templates will ask for. */
export function fontsFor(spec: BrandSpec): FontRef[] {
  const display = { family: spec.typography.display?.family ?? "Inter", weight: spec.typography.display?.weight ?? 700 };
  const body = { family: spec.typography.body?.family ?? display.family, weight: spec.typography.body?.weight ?? 400 };
  return [display, body];
}
