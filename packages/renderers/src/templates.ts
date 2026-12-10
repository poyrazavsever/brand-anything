/**
 * Print templates: deterministic layouts at real size, built from the
 * approved logo (and mascot), the palette and the type pair. Every template
 * keeps text inside a safe area and paints backgrounds into the bleed.
 */
import { APPLICATIONS, type BrandSpec } from "@brand-anything/core";
import { parseColor } from "@brand-anything/vectorize";
import type { FontRef, Node, Page, PrintDoc } from "./ir";
import { placeMark, trimMark, type Mark } from "./mark";
import { wrap, type Outliner } from "./text";

export interface BrandAssets {
  spec: BrandSpec;
  /** Approved logo, palette-exact, transparent. */
  logo: Mark;
  /** The same logo for dark grounds (reverse variant without its background). */
  logoOnDark: Mark;
  /** Approved mascot, transparent, if there is one. */
  mascot?: Mark;
}

interface Ctx {
  spec: BrandSpec;
  o: Outliner;
  logo: Mark;
  logoOnDark: Mark;
  mascot?: Mark;
  /** The logo already spells the name (wordmark, combination…): don't set it again next to it. */
  nameInLogo: boolean;
  c: { bg: string; ink: string; primary: string; accent: string };
  display: FontRef;
  body: FontRef;
  contact: { person: string; role: string; email: string; phone: string; web: string; address: string };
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
const on = (ctx: Ctx, ground: string) => (contrast(ctx.c.ink, ground) >= contrast(ctx.c.bg, ground) ? ctx.c.ink : ctx.c.bg);

function text(ctx: Ctx, s: string, o: { font: FontRef; size: number; x: number; y: number; fill: string; anchor?: Anchor; tracking?: number }): Node {
  const w = ctx.o.measure(s, o.font, o.size, o.tracking);
  const x = o.anchor === "middle" ? o.x - w / 2 : o.anchor === "end" ? o.x - w : o.x;
  return { kind: "path", d: ctx.o.outline(s, o.font, o.size, x, o.y, o.tracking), fill: o.fill };
}

/** Largest size ≤ max at which the text fits in `width`. */
const fit = (ctx: Ctx, s: string, font: FontRef, max: number, width: number) => Math.min(max, (max * width) / Math.max(1e-6, ctx.o.measure(s, font, max)));

const bleedRect = (p: { w: number; h: number; bleed: number }, fill: string, y0 = -p.bleed, y1 = p.h + p.bleed): Node => ({
  kind: "rect",
  x: -p.bleed,
  y: y0,
  w: p.w + 2 * p.bleed,
  h: y1 - y0,
  fill,
});

const size = (id: string) => {
  const a = APPLICATIONS.find((x) => x.id === id)!;
  return { w: a.size!.w, h: a.size!.h, bleed: a.bleed ?? 0, name: a.name };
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
  const back: Node[] = [
    bleedRect({ w, h, bleed }, ground),
    bleedRect({ w, h, bleed }, ctx.c.primary, h - 3.5, h + bleed),
    placeMark(ctx.logoOnDark, { x: 6, y: 6, w: 22, h: 12 }, { x: "start", y: "start" }).node,
    text(ctx, ctx.contact.person, { font: ctx.display, size: 4.2, x: 6, y: 29, fill: fg }),
    text(ctx, ctx.contact.role, { font: ctx.body, size: 2.6, x: 6, y: 33.5, fill: accent }),
    text(ctx, ctx.contact.email, { font: ctx.body, size: 2.4, x: 6, y: 40.5, fill: fg }),
    text(ctx, ctx.contact.phone, { font: ctx.body, size: 2.4, x: 6, y: 44, fill: fg }),
    text(ctx, ctx.contact.web, { font: ctx.body, size: 2.4, x: 6, y: 47.5, fill: fg }),
  ];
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
  const lines = [ctx.contact.web, ctx.contact.email, ctx.contact.phone];
  lines.forEach((l, i) => nodes.push(text(ctx, l, { font: ctx.body, size: 3, x: w - 20, y: 22 + i * 5, fill: ctx.c.ink, anchor: "end" })));
  nodes.push({ kind: "rect", x: 20, y: 44, w: w - 40, h: 0.6, fill: ctx.c.primary });
  nodes.push(bleedRect({ w, h, bleed }, ctx.c.primary, h - 12, h + bleed));
  nodes.push(text(ctx, `${ctx.spec.name}  ·  ${ctx.contact.address}`, { font: ctx.body, size: 3, x: 20, y: h - 4.8, fill: on(ctx, ctx.c.primary) }));
  return [{ name: "page", w, h, bleed, nodes }];
}

function poster(id: string) {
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
    nodes.push(text(ctx, ctx.contact.web, { font: ctx.body, size: 6 * u, x: 20 * u, y: h - 16 * u, fill: fg }));
    if (ctx.mascot) nodes.push(placeMark(contrast(ctx.c.ink, band) >= contrast(ctx.c.bg, band) ? ctx.logo : ctx.logoOnDark, { x: w - 70 * u, y: h - 34 * u, w: 50 * u, h: 22 * u }, { x: "end", y: "end" }).node);
    return [{ name: "page", w, h, bleed, nodes }];
  };
}

/** Tee: a chest mark on the front, the big mark and name on the back. Transparent print areas. */
function tshirt(ctx: Ctx): Page[] {
  const { w, h } = size("tshirt");
  const hero = ctx.mascot ?? ctx.logo;
  const back: Node[] = [placeMark(hero, { x: 40, y: 30, w: w - 80, h: 230 }).node];
  if (!ctx.nameInLogo || ctx.mascot) back.push(text(ctx, ctx.spec.name, { font: ctx.display, size: fit(ctx, ctx.spec.name, ctx.display, 30, w - 60), x: w / 2, y: 310, fill: ctx.c.ink, anchor: "middle" }));
  return [
    { name: "front", w, h, bleed: 0, nodes: [placeMark(ctx.logo, { x: w / 2 - 45, y: 40, w: 90, h: 70 }).node] },
    { name: "back", w, h, bleed: 0, nodes: back },
  ];
}

function toteBag(ctx: Ctx): Page[] {
  const { w, h } = size("tote-bag");
  const hero = ctx.mascot ?? ctx.logo;
  const nodes: Node[] = [placeMark(hero, { x: 60, y: 35, w: w - 120, h: 170 }).node];
  if (!ctx.nameInLogo || ctx.mascot) nodes.push(text(ctx, ctx.spec.name, { font: ctx.display, size: fit(ctx, ctx.spec.name, ctx.display, 24, w - 80), x: w / 2, y: 255, fill: ctx.c.ink, anchor: "middle" }));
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

export const TEMPLATES: Record<string, (ctx: Ctx) => Page[]> = {
  "business-card": businessCard,
  letterhead,
  "poster-a3": poster("poster-a3"),
  "poster-a2": poster("poster-a2"),
  flyer: poster("flyer"),
  tshirt,
  "tote-bag": toteBag,
  mug,
};

/** Application ids that have a print template. */
export const PRINTABLE = Object.keys(TEMPLATES);

const ascii = (s: string) =>
  s
    .replace(/[ıİ]/g, "i")
    .replace(/[şŞ]/g, "s")
    .replace(/[ğĞ]/g, "g")
    .replace(/[çÇ]/g, "c")
    .replace(/[öÖ]/g, "o")
    .replace(/[üÜ]/g, "u")
    .normalize("NFKD")
    .replace(/[^\w]/g, "")
    .toLowerCase() || "marka";

/** Print documents for the brief's selected applications that have a template. */
export function renderPrintDocs(assets: BrandAssets, o: Outliner, only?: string[]): PrintDoc[] {
  const { spec } = assets;
  const role = (r: string) => spec.palette.colors.find((c) => c.role === r)?.hex.toUpperCase();
  const ink = role("text") ?? "#111111";
  const primary = role("primary") ?? ink;
  const logo = trimMark(assets.logo);
  const domain = `${ascii(spec.name)}.com`;
  const ctx: Ctx = {
    spec,
    o,
    logo,
    logoOnDark: trimMark(assets.logoOnDark),
    mascot: assets.mascot && trimMark(assets.mascot),
    nameInLogo: logo.w / logo.h > 1.8,
    c: { bg: role("background") ?? "#FFFFFF", ink, primary, accent: role("accent") ?? primary },
    display: { family: spec.typography.display?.family ?? "Inter", weight: spec.typography.display?.weight ?? 700 },
    body: { family: spec.typography.body?.family ?? spec.typography.display?.family ?? "Inter", weight: spec.typography.body?.weight ?? 400 },
    contact: { person: "Ad Soyad", role: "Kurucu", email: `merhaba@${domain}`, phone: "+90 555 000 00 00", web: domain, address: "Adres satırı, Şehir" },
  };
  return (only ?? spec.applications)
    .filter((id) => TEMPLATES[id])
    .map((id) => ({ id, name: APPLICATIONS.find((a) => a.id === id)!.name, pages: TEMPLATES[id](ctx) }));
}

/** Fonts the templates will ask for. */
export function fontsFor(spec: BrandSpec): FontRef[] {
  const display = { family: spec.typography.display?.family ?? "Inter", weight: spec.typography.display?.weight ?? 700 };
  const body = { family: spec.typography.body?.family ?? display.family, weight: spec.typography.body?.weight ?? 400 };
  return [display, body];
}
