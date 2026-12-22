/**
 * The rest of the print catalog: stationery, apparel, merch, packaging,
 * long-format print and signage. Same rules as templates.ts: real sizes,
 * palette colors only, backgrounds painted into the bleed, nothing invented
 * (texts come from the brief; empty fields are left out).
 */
import type { Node, Page } from "./ir";
import { ellipsePath, placeMark, type Mark } from "./mark";
import { bleedRect, contrast, fit, markOn, on, size, text, type Ctx } from "./templates";
import { wrap } from "./text";

type Box = { x: number; y: number; w: number; h: number };
export type Template = (ctx: Ctx) => Page[];

const f = (n: number) => String(Math.round(n * 1000) / 1000);
export const circle = (cx: number, cy: number, r: number, fill: string): Node => ({ kind: "path", d: ellipsePath(cx, cy, r, r), fill });
export const poly = (pts: [number, number][], fill: string): Node => ({ kind: "path", d: `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join("L")}Z`, fill });
export const hero = (ctx: Ctx, ground: string): Mark => ctx.mascot ?? markOn(ctx, ground);
/** The palette color used for small highlights on `ground`: primary or accent if visible there, else the text color. */
export const spot = (ctx: Ctx, ground: string) => [ctx.c.accent, ctx.c.primary].find((c) => contrast(c, ground) >= 1.8) ?? on(ctx, ground);

/** The logo in `b`, with the brand name under it when the logo doesn't spell it. */
export function lockup(ctx: Ctx, b: Box, ground: string, mark: Mark = markOn(ctx, ground)): Node[] {
  const named = ctx.nameInLogo && mark !== ctx.mascot;
  if (named) return [placeMark(mark, b).node];
  const cap = Math.min(b.h * 0.24, b.w * 0.3);
  const s = fit(ctx, ctx.spec.name, ctx.display, cap, b.w);
  return [
    placeMark(mark, { ...b, h: b.h - cap * 1.25 }).node,
    text(ctx, ctx.spec.name, { font: ctx.display, size: s, x: b.x + b.w / 2, y: b.y + b.h - cap * 0.2, fill: on(ctx, ground), anchor: "middle" }),
  ];
}

/** Wrapped body text; returns nothing for an empty string. */
export function paragraph(ctx: Ctx, s: string, o: { x: number; y: number; w: number; size: number; fill: string; max?: number; anchor?: "start" | "middle" }): Node[] {
  if (!s) return [];
  const all = wrap(ctx.o, s, ctx.body, o.size, o.w);
  const max = o.max ?? 6;
  const cut = all.slice(0, max);
  if (all.length > max) cut[max - 1] = cut[max - 1].replace(/[\s,.;:]*$/, "") + "…";
  return cut.map((l, i) => text(ctx, l, { font: ctx.body, size: o.size, x: o.x, y: o.y + i * o.size * 1.4, fill: o.fill, anchor: o.anchor }));
}

export const contacts = (ctx: Ctx) => [ctx.contact.web, ctx.contact.email, ctx.contact.phone, ctx.contact.address].filter(Boolean);

// ── Stationery ───────────────────────────────────────────────────────────

const envelope: Template = (ctx) => {
  const p = size("envelope-dl");
  const { bg, primary } = ctx.c;
  const front: Node[] = [bleedRect(p, bg), { kind: "rect", x: -p.bleed, y: -p.bleed, w: p.bleed + 6, h: p.h + 2 * p.bleed, fill: primary }];
  front.push(placeMark(ctx.logo, { x: 16, y: 11, w: 52, h: 20 }, { x: "start", y: "start" }).node);
  if (!ctx.nameInLogo) front.push(text(ctx, ctx.spec.name, { font: ctx.display, size: fit(ctx, ctx.spec.name, ctx.display, 5, 60), x: 16, y: 38, fill: on(ctx, bg) }));
  const sender = contacts(ctx).join("  ·  ");
  if (sender) front.push(text(ctx, sender, { font: ctx.body, size: fit(ctx, sender, ctx.body, 2.8, 130), x: 16, y: p.h - 9, fill: on(ctx, bg) }));
  const back: Node[] = [bleedRect(p, primary), ...lockup(ctx, { x: 75, y: 34, w: 70, h: 42 }, primary)];
  return [{ name: "front", ...p, nodes: front }, { name: "back", ...p, nodes: back }];
};

const notebook: Template = (ctx) => {
  const p = size("notebook");
  const { primary, ink } = ctx.c;
  const front: Node[] = [bleedRect(p, primary), { kind: "rect", x: -p.bleed, y: -p.bleed, w: 14 + p.bleed, h: p.h + 2 * p.bleed, fill: ink }];
  front.push(...lockup(ctx, { x: 38, y: 55, w: 86, h: 80 }, primary, hero(ctx, primary)));
  const back: Node[] = [bleedRect(p, primary), { kind: "rect", x: p.w - 14, y: -p.bleed, w: 14 + p.bleed, h: p.h + 2 * p.bleed, fill: ink }];
  back.push(placeMark(markOn(ctx, primary), { x: 47, y: p.h - 42, w: 40, h: 20 }).node);
  return [{ name: "front", ...p, nodes: front }, { name: "back", ...p, nodes: back }];
};

const idBadge: Template = (ctx) => {
  const p = size("id-badge");
  const { bg, primary, ink } = ctx.c;
  const top = 34;
  const nodes: Node[] = [bleedRect(p, bg), bleedRect(p, primary, -p.bleed, top)];
  nodes.push({ kind: "rect", x: p.w / 2 - 7, y: 5, w: 14, h: 3, fill: bg, r: 1.5 }); // lanyard slot
  nodes.push(placeMark(markOn(ctx, primary), { x: 9, y: 12, w: p.w - 18, h: 17 }).node);
  const person = ctx.contact.person || ctx.spec.name;
  nodes.push(text(ctx, person, { font: ctx.display, size: fit(ctx, person, ctx.display, 6.5, p.w - 10), x: p.w / 2, y: 54, fill: on(ctx, bg), anchor: "middle" }));
  if (ctx.contact.role) nodes.push(text(ctx, ctx.contact.role, { font: ctx.body, size: fit(ctx, ctx.contact.role, ctx.body, 3.4, p.w - 10), x: p.w / 2, y: 61, fill: on(ctx, bg), anchor: "middle" }));
  nodes.push(bleedRect(p, ink, p.h - 10, p.h + p.bleed));
  if (ctx.contact.web) nodes.push(text(ctx, ctx.contact.web, { font: ctx.body, size: fit(ctx, ctx.contact.web, ctx.body, 2.8, p.w - 10), x: p.w / 2, y: p.h - 4, fill: on(ctx, ink), anchor: "middle" }));
  return [{ name: "page", ...p, nodes }];
};

/** One ink on a transparent ground: a ring, the one-color mark and the name. */
const stamp: Template = (ctx) => {
  const p = size("stamp");
  const c = p.w / 2;
  const ring = (r: number, t: number): Node => ({ kind: "path", d: ellipsePath(c, c, r, r) + ellipsePath(c, c, r - t, r - t), fill: ctx.c.ink, evenOdd: true });
  const mono = ctx.mono(ctx.c.ink);
  const nodes: Node[] = [ring(c - 0.5, 1.1), ring(c - 2.3, 0.35)];
  if (ctx.nameInLogo) nodes.push(placeMark(mono, { x: 8, y: 11, w: 24, h: 18 }).node);
  else {
    nodes.push(placeMark(mono, { x: 11, y: 7.5, w: 18, h: 15 }).node);
    nodes.push(text(ctx, ctx.spec.name, { font: ctx.display, size: fit(ctx, ctx.spec.name, ctx.display, 4.6, 26), x: c, y: 28.6, fill: ctx.c.ink, anchor: "middle" }));
  }
  return [{ name: "page", ...p, nodes }];
};

// ── Apparel (transparent print areas) ────────────────────────────────────

const chestAndBack = (id: string): Template => (ctx) => {
  const p = size(id);
  return [
    { name: "front", ...p, nodes: [placeMark(ctx.logo, { x: 60, y: 60, w: p.w - 120, h: 110 }).node] },
    { name: "back", ...p, nodes: lockup(ctx, { x: 40, y: 60, w: p.w - 80, h: 230 }, ctx.c.bg, ctx.mascot ?? ctx.logo) },
  ];
};

const cap: Template = (ctx) => {
  const p = size("cap");
  return [{ name: "page", ...p, nodes: [placeMark(ctx.logo, { x: 8, y: 5, w: p.w - 16, h: p.h - 10 }).node] }];
};

const apron: Template = (ctx) => {
  const p = size("apron");
  return [{ name: "page", ...p, nodes: lockup(ctx, { x: 35, y: 30, w: p.w - 70, h: p.h - 60 }, ctx.c.bg, ctx.mascot ?? ctx.logo) }];
};

// ── Merch ────────────────────────────────────────────────────────────────

/** A wrap: the logo on one half, the mascot (or the logo again) on the other, a color band at the foot. */
const wrapAround = (id: string, band = 0.16): Template => (ctx) => {
  const p = size(id);
  const { bg, primary } = ctx.c;
  const foot = p.h * (1 - band);
  const half = p.w / 2;
  const nodes: Node[] = [bleedRect(p, bg), bleedRect(p, primary, foot, p.h + p.bleed)];
  const box = (x: number): Box => ({ x: x + half * 0.18, y: p.h * 0.14, w: half * 0.64, h: foot - p.h * 0.26 });
  nodes.push(...lockup(ctx, box(0), bg));
  if (ctx.mascot) nodes.push(placeMark(ctx.mascot, box(half)).node);
  else nodes.push(...lockup(ctx, box(half), bg));
  if (ctx.contact.web) {
    const s = Math.min(p.h * band * 0.4, 6);
    for (const x of [half / 2, half * 1.5]) nodes.push(text(ctx, ctx.contact.web, { font: ctx.body, size: fit(ctx, ctx.contact.web, ctx.body, s, half * 0.8), x, y: foot + (p.h - foot) / 2 + s * 0.35, fill: on(ctx, primary), anchor: "middle" }));
  }
  return [{ name: "wrap", ...p, nodes }];
};

const paperBag: Template = (ctx) => {
  const p = size("paper-bag");
  const { bg, primary } = ctx.c;
  const front: Node[] = [bleedRect(p, bg), bleedRect(p, primary, p.h * 0.82, p.h), ...lockup(ctx, { x: 55, y: 85, w: p.w - 110, h: 200 }, bg, ctx.mascot ?? ctx.logo)];
  if (ctx.contact.web) front.push(text(ctx, ctx.contact.web, { font: ctx.body, size: fit(ctx, ctx.contact.web, ctx.body, 13, p.w - 80), x: p.w / 2, y: p.h * 0.925, fill: on(ctx, primary), anchor: "middle" }));
  const back: Node[] = [bleedRect(p, primary), placeMark(markOn(ctx, primary), { x: 80, y: 130, w: p.w - 160, h: 130 }).node];
  return [{ name: "front", ...p, nodes: front }, { name: "back", ...p, nodes: back }];
};

/** A colored disc with the mark; the name goes on the back of the keychain. */
const disc = (id: string, back: boolean): Template => (ctx) => {
  const p = size(id);
  const c = p.w / 2;
  const { bg, primary, ink } = ctx.c;
  const inner = (ground: string, mark: Mark): Node[] => [circle(c, c, c, ground), placeMark(mark, { x: c - c * 0.58, y: c - c * 0.52, w: c * 1.16, h: c * 1.04 }).node];
  const pages: Page[] = [{ name: "front", ...p, nodes: inner(primary, hero(ctx, primary)) }];
  if (back) {
    const s = fit(ctx, ctx.spec.name, ctx.display, p.w * 0.16, p.w * 0.72);
    pages.push({ name: "back", ...p, nodes: [circle(c, c, c, ink), text(ctx, ctx.spec.name, { font: ctx.display, size: s, x: c, y: c + s * 0.35, fill: on(ctx, ink), anchor: "middle" })] });
  } else pages.push({ name: "light", ...p, nodes: inner(bg, ctx.logo) });
  return pages;
};

const sticker: Template = (ctx) => {
  const p = size("sticker");
  const { bg, primary, ink } = ctx.c;
  const nameSize = fit(ctx, ctx.spec.name, ctx.display, 14, p.w - 12);
  const word: Node[] = [bleedRect(p, ink), text(ctx, ctx.spec.name, { font: ctx.display, size: nameSize, x: p.w / 2, y: p.h / 2 + nameSize * 0.35, fill: on(ctx, ink), anchor: "middle" })];
  word.push({ kind: "rect", x: p.w / 2 - 8, y: p.h - 14, w: 16, h: 2, fill: spot(ctx, ink), r: 1 });
  return [
    { name: "logo", ...p, nodes: [bleedRect(p, bg), placeMark(ctx.logo, { x: 8, y: 8, w: p.w - 16, h: p.h - 16 }).node] },
    { name: "color", ...p, nodes: [bleedRect(p, primary), placeMark(hero(ctx, primary), { x: 9, y: 9, w: p.w - 18, h: p.h - 18 }).node] },
    { name: "name", ...p, nodes: word },
  ];
};

const pen: Template = (ctx) => {
  const p = size("pen");
  const logo = placeMark(ctx.logo, { x: 1, y: 1.2, w: ctx.nameInLogo ? p.w - 2 : 8, h: p.h - 2.4 }, { x: ctx.nameInLogo ? "center" : "start" });
  const nodes: Node[] = [logo.node];
  if (!ctx.nameInLogo) {
    const x = logo.x + logo.w + 1.6;
    const s = fit(ctx, ctx.spec.name, ctx.display, 4.6, p.w - x - 1);
    nodes.push(text(ctx, ctx.spec.name, { font: ctx.display, size: s, x, y: p.h / 2 + (s * ctx.o.capHeight(ctx.display)) / 2, fill: on(ctx, ctx.c.bg) }));
  }
  return [{ name: "page", ...p, nodes }];
};

const phoneCase: Template = (ctx) => {
  const p = size("phone-case");
  const { primary, ink } = ctx.c;
  // The camera sits top-left, so the art stays in the lower two thirds.
  const nodes: Node[] = [bleedRect(p, primary), placeMark(hero(ctx, primary), { x: 13, y: 62, w: p.w - 26, h: 52 }).node, bleedRect(p, ink, p.h - 20, p.h)];
  const s = fit(ctx, ctx.spec.name, ctx.display, 7, p.w - 16);
  nodes.push(text(ctx, ctx.spec.name, { font: ctx.display, size: s, x: p.w / 2, y: p.h - 10 + s * 0.35, fill: on(ctx, ink), anchor: "middle" }));
  return [{ name: "page", ...p, nodes }];
};

const wallClock: Template = (ctx) => {
  const p = size("wall-clock");
  const c = p.w / 2;
  const { bg, primary } = ctx.c;
  const nodes: Node[] = [circle(c, c, c, primary), circle(c, c, c - 9, bg)];
  for (let i = 0; i < 60; i++) {
    const a = (i * Math.PI) / 30;
    const [sin, cos] = [Math.sin(a), Math.cos(a)];
    const hour = i % 5 === 0;
    const [r1, r2, half] = hour ? [c - 16, c - 34, 1.8] : [c - 16, c - 21, 0.5];
    const at = (r: number, s: number): [number, number] => [c + r * sin + s * cos, c - r * cos + s * sin];
    nodes.push(poly([at(r1, -half), at(r1, half), at(r2, half), at(r2, -half)], i % 15 === 0 ? spot(ctx, bg) : on(ctx, bg)));
  }
  // The hands turn at the center: the logo sits above it.
  nodes.push(placeMark(ctx.logo, { x: c - 48, y: 62, w: 96, h: 58 }).node, circle(c, c, 2, on(ctx, bg)));
  return [{ name: "page", ...p, nodes }];
};

// ── Packaging ────────────────────────────────────────────────────────────

/** Tuck-end carton, flat: glue flap, then front, side, back, side (80 × 40 × 120 mm). */
export const CARTON = { w: 80, d: 40, h: 120, glue: 12, tuck: 15 };

const box: Template = (ctx) => {
  const p = size("box");
  const { bg, primary, ink } = ctx.c;
  const { w, d, h, glue, tuck } = CARTON;
  const y0 = d + tuck;
  const xs = [glue, glue + w, glue + w + d, glue + 2 * w + d];
  const rect = (x: number, y: number, rw: number, rh: number, fill: string): Node => ({ kind: "rect", x, y, w: rw, h: rh, fill });
  const art: Node[] = [
    rect(0, y0, glue, h, bg),
    rect(xs[0], y0, w, h, primary),
    rect(xs[1], y0, d, h, ink),
    rect(xs[2], y0, w, h, bg),
    rect(xs[3], y0, d, h, ink),
    rect(xs[0], 0, w, y0, primary), // lid and its tuck
    rect(xs[2], y0 + h, w, y0, primary), // base and its tuck
    ...[xs[1], xs[3]].flatMap((x) => [rect(x, y0 - d * 0.6, d, d * 0.6, ink), rect(x, y0 + h, d, d * 0.6, ink)]),
  ];
  art.push(...lockup(ctx, { x: xs[0] + 11, y: y0 + 24, w: w - 22, h: 72 }, primary, hero(ctx, primary)));
  art.push(placeMark(markOn(ctx, primary), { x: xs[0] + 22, y: tuck + 9, w: w - 44, h: d - 18 }).node);
  for (const x of [xs[1], xs[3]]) art.push(placeMark(ctx.logoOnDark, { x: x + 7, y: y0 + 45, w: d - 14, h: 30 }).node);
  art.push(placeMark(ctx.logo, { x: xs[2] + 8, y: y0 + 10, w: 34, h: 16 }, { x: "start", y: "start" }).node);
  art.push(...paragraph(ctx, ctx.spec.idea, { x: xs[2] + 8, y: y0 + 42, w: w - 16, size: 4, fill: on(ctx, bg), max: 9 }));
  contacts(ctx).slice(0, 3).reverse().forEach((l, i) => art.push(text(ctx, l, { font: ctx.body, size: fit(ctx, l, ctx.body, 3, w - 16), x: xs[2] + 8, y: y0 + h - 8 - i * 4.6, fill: on(ctx, bg) })));

  // The guide: solid magenta cuts, dashed cyan folds. Not printed.
  const [CUT, FOLD, T] = ["#FF00FF", "#00AEEF", 0.4];
  const guide: Node[] = [];
  const line = (x1: number, y1: number, x2: number, y2: number, fold = false) => {
    const L = Math.hypot(x2 - x1, y2 - y1);
    const horizontal = y1 === y2;
    for (let a = 0; a < L; a += fold ? 4 : L) {
      const len = Math.min(fold ? 2.4 : L, L - a);
      guide.push(horizontal ? rect(Math.min(x1, x2) + a, y1 - T / 2, len, T, FOLD) : rect(x1 - T / 2, Math.min(y1, y2) + a, T, len, FOLD));
      if (!fold) guide[guide.length - 1] = { ...(guide[guide.length - 1] as Extract<Node, { kind: "rect" }>), fill: CUT };
    }
  };
  const e = T / 2; // keep the outer cuts inside the page
  const [right, bottom] = [p.w - e, p.h - e];
  const y1 = y0 + h;
  for (const x of xs) line(x, y0, x, y1, true);
  line(e, y0, e, y1);
  line(right, y0, right, y1);
  line(e, y0, xs[0], y0);
  line(e, y1, xs[0], y1);
  // Lid over the front, base under the back; the open edges opposite are cut.
  line(xs[0], y0, xs[1], y0, true);
  line(xs[0], tuck, xs[1], tuck, true);
  line(xs[0], e, xs[1], e);
  line(xs[0], e, xs[0], y0);
  line(xs[1], e, xs[1], y0);
  line(xs[0], y1, xs[1], y1);
  line(xs[2], y1, xs[3], y1, true);
  line(xs[2], y1 + d, xs[3], y1 + d, true);
  line(xs[2], bottom, xs[3], bottom);
  line(xs[2], y1, xs[2], bottom);
  line(xs[3], y1, xs[3], bottom);
  line(xs[2], y0, xs[3], y0);
  for (const x of [xs[1], xs[3]]) {
    const x2 = Math.min(x + d, right);
    line(x, y0, x2, y0, true);
    line(x, y1, x2, y1, true);
    line(x, y0 - d * 0.6, x2, y0 - d * 0.6);
    line(x, y1 + d * 0.6, x2, y1 + d * 0.6);
    for (const v of [x, x2]) {
      line(v, y0 - d * 0.6, v, y0);
      line(v, y1, v, y1 + d * 0.6);
    }
  }
  return [{ name: "artwork", ...p, nodes: art }, { name: "dieline", ...p, nodes: guide }];
};

const label: Template = (ctx) => {
  const p = size("label");
  const { bg, primary } = ctx.c;
  const split = p.w * 0.42;
  const nodes: Node[] = [bleedRect(p, bg), { kind: "rect", x: -p.bleed, y: -p.bleed, w: split + p.bleed, h: p.h + 2 * p.bleed, fill: primary }];
  nodes.push(placeMark(hero(ctx, primary), { x: 6, y: 9, w: split - 12, h: p.h - 18 }).node);
  const [x, w] = [split + 6, p.w - split - 12];
  const s = fit(ctx, ctx.spec.name, ctx.display, 9, w);
  nodes.push(text(ctx, ctx.spec.name, { font: ctx.display, size: s, x, y: 17, fill: on(ctx, bg) }), { kind: "rect", x, y: 21, w: 12, h: 1.2, fill: spot(ctx, bg) });
  nodes.push(...paragraph(ctx, ctx.spec.idea, { x, y: 28, w, size: 3, fill: on(ctx, bg), max: 5 }));
  if (ctx.contact.web) nodes.push(text(ctx, ctx.contact.web, { font: ctx.body, size: fit(ctx, ctx.contact.web, ctx.body, 2.8, w), x, y: p.h - 6, fill: on(ctx, bg) }));
  return [{ name: "page", ...p, nodes }];
};

const pouch: Template = (ctx) => {
  const p = size("pouch");
  const { bg, primary, ink } = ctx.c;
  // The top 30 mm hold the seal and the zip: color only.
  const front: Node[] = [bleedRect(p, primary), bleedRect(p, ink, -p.bleed, 30), ...lockup(ctx, { x: 26, y: 56, w: p.w - 52, h: 110 }, primary, hero(ctx, primary))];
  const back: Node[] = [bleedRect(p, bg), bleedRect(p, ink, -p.bleed, 30), placeMark(ctx.logo, { x: 18, y: 46, w: 60, h: 28 }, { x: "start", y: "start" }).node];
  back.push(...paragraph(ctx, ctx.spec.idea, { x: 18, y: 94, w: p.w - 36, size: 6, fill: on(ctx, bg), max: 8 }));
  contacts(ctx).reverse().forEach((l, i) => back.push(text(ctx, l, { font: ctx.body, size: fit(ctx, l, ctx.body, 4.4, p.w - 36), x: 18, y: p.h - 18 - i * 6.4, fill: on(ctx, bg) })));
  return [{ name: "front", ...p, nodes: front }, { name: "back", ...p, nodes: back }];
};

const tag: Template = (ctx) => {
  const p = size("basket-tag");
  const { bg, primary } = ctx.c;
  const hole = (ground: string): Node => circle(p.w / 2, 8, 2.5, on(ctx, ground)); // punch mark
  const front: Node[] = [bleedRect(p, primary), hole(primary), ...lockup(ctx, { x: 7, y: 22, w: p.w - 14, h: 50 }, primary, hero(ctx, primary))];
  const back: Node[] = [bleedRect(p, bg), hole(bg)];
  for (let i = 0; i < 4; i++) back.push({ kind: "rect", x: 8, y: 32 + i * 9, w: p.w - 16, h: 0.3, fill: on(ctx, bg) });
  if (ctx.contact.web) back.push(text(ctx, ctx.contact.web, { font: ctx.body, size: fit(ctx, ctx.contact.web, ctx.body, 3, p.w - 12), x: p.w / 2, y: p.h - 8, fill: on(ctx, bg), anchor: "middle" }));
  return [{ name: "front", ...p, nodes: front }, { name: "back", ...p, nodes: back }];
};

// ── Print ────────────────────────────────────────────────────────────────

const rollup: Template = (ctx) => {
  const p = size("rollup");
  const { bg, primary } = ctx.c;
  const split = 1120;
  const fg = on(ctx, primary);
  const nodes: Node[] = [bleedRect(p, bg, -p.bleed, split), bleedRect(p, primary, split, p.h + p.bleed)];
  nodes.push(placeMark(ctx.mascot ?? ctx.logo, { x: 110, y: 170, w: p.w - 220, h: split - 340 }).node);
  const s = fit(ctx, ctx.spec.name, ctx.display, 130, p.w - 160);
  nodes.push(text(ctx, ctx.spec.name, { font: ctx.display, size: s, x: 80, y: split + 90 + s * 0.72, fill: fg }));
  nodes.push(...paragraph(ctx, ctx.spec.idea, { x: 80, y: split + 180 + s * 0.72, w: p.w - 160, size: 38, fill: fg, max: 6 }));
  // The bottom 150 mm disappear into the base.
  if (ctx.contact.web) nodes.push(text(ctx, ctx.contact.web, { font: ctx.display, size: fit(ctx, ctx.contact.web, ctx.display, 46, p.w - 160), x: 80, y: p.h - 190, fill: fg }));
  return [{ name: "page", ...p, nodes }];
};

const booklet: Template = (ctx) => {
  const p = size("booklet");
  const { bg, primary, ink } = ctx.c;
  const cover: Node[] = [bleedRect(p, primary), placeMark(hero(ctx, primary), { x: 22, y: 34, w: p.w - 44, h: 90 }).node];
  const s = fit(ctx, ctx.spec.name, ctx.display, 20, p.w - 32);
  cover.push(text(ctx, ctx.spec.name, { font: ctx.display, size: s, x: 16, y: 172, fill: on(ctx, primary) }));
  if (ctx.contact.web) cover.push(text(ctx, ctx.contact.web, { font: ctx.body, size: 4, x: 16, y: 190, fill: on(ctx, primary) }));
  const inside: Node[] = [bleedRect(p, bg), { kind: "rect", x: 16, y: 24, w: 22, h: 2, fill: spot(ctx, bg) }];
  const lead = wrap(ctx.o, ctx.spec.idea || ctx.spec.name, ctx.display, 9, p.w - 32).slice(0, 10);
  lead.forEach((l, i) => inside.push(text(ctx, l, { font: ctx.display, size: 9, x: 16, y: 42 + i * 11.5, fill: on(ctx, bg) })));
  inside.push(placeMark(ctx.logo, { x: 16, y: p.h - 34, w: 40, h: 16 }, { x: "start", y: "end" }).node);
  const back: Node[] = [bleedRect(p, ink), placeMark(ctx.logoOnDark, { x: 39, y: 66, w: 70, h: 44 }).node];
  contacts(ctx).forEach((l, i) => back.push(text(ctx, l, { font: ctx.body, size: fit(ctx, l, ctx.body, 4, p.w - 32), x: p.w / 2, y: 140 + i * 6.5, fill: on(ctx, ink), anchor: "middle" })));
  return [{ name: "cover", ...p, nodes: cover }, { name: "inside", ...p, nodes: inside }, { name: "back", ...p, nodes: back }];
};

const bookCover: Template = (ctx) => {
  const p = size("book-cover");
  const { bg, primary, ink } = ctx.c;
  const front: Node[] = [bleedRect(p, bg), bleedRect(p, primary, p.h * 0.6, p.h + p.bleed), placeMark(ctx.mascot ?? ctx.logo, { x: 22, y: 24, w: p.w - 44, h: p.h * 0.6 - 46 }).node];
  const s = fit(ctx, ctx.spec.name, ctx.display, 20, p.w - 28);
  front.push(text(ctx, ctx.spec.name, { font: ctx.display, size: s, x: 14, y: p.h * 0.6 + 16 + s * 0.72, fill: on(ctx, primary) }));
  const back: Node[] = [bleedRect(p, ink), ...paragraph(ctx, ctx.spec.idea, { x: 16, y: 40, w: p.w - 32, size: 5, fill: on(ctx, ink), max: 12 })];
  back.push(placeMark(ctx.logoOnDark, { x: 16, y: p.h - 38, w: 44, h: 20 }, { x: "start", y: "end" }).node);
  return [{ name: "front", ...p, nodes: front }, { name: "back", ...p, nodes: back }];
};

// ── Signage ──────────────────────────────────────────────────────────────

/** Mark and name side by side, centered in a wide box. */
export function wide(ctx: Ctx, b: Box, ground: string): Node[] {
  const mark = markOn(ctx, ground);
  if (ctx.nameInLogo) return [placeMark(mark, b).node];
  const gap = b.h * 0.25;
  const mw = Math.min((mark.w / mark.h) * b.h, b.w * 0.35);
  const s = fit(ctx, ctx.spec.name, ctx.display, b.h * 0.72, b.w - mw - gap);
  const total = mw + gap + ctx.o.measure(ctx.spec.name, ctx.display, s);
  const x = b.x + (b.w - total) / 2;
  return [
    placeMark(mark, { x, y: b.y, w: mw, h: b.h }).node,
    text(ctx, ctx.spec.name, { font: ctx.display, size: s, x: x + mw + gap, y: b.y + b.h / 2 + (s * ctx.o.capHeight(ctx.display)) / 2, fill: on(ctx, ground) }),
  ];
}

const storefront: Template = (ctx) => {
  const p = size("storefront");
  return [{ name: "page", ...p, nodes: [bleedRect(p, ctx.c.primary), ...wide(ctx, { x: 200, y: 140, w: p.w - 400, h: p.h - 280 }, ctx.c.primary)] }];
};

/** Three signs of one family: straight on, right, left. */
const wayfinding: Template = (ctx) => {
  const p = size("wayfinding");
  const { bg, primary, ink } = ctx.c;
  const c = p.w / 2;
  // An arrow pointing up around (0, 0), turned by quarter turns.
  const arrow: [number, number][] = [[0, -95], [85, -10], [50, 25], [25, 0], [25, 95], [-25, 95], [-25, 0], [-50, 25], [-85, -10]];
  const turn = (q: number) => arrow.map(([x, y]): [number, number] => (q === 0 ? [x, y] : q === 1 ? [-y, x] : [y, -x]));
  const sign = (name: string, q: number, ground: string): Page => {
    const nodes: Node[] = [bleedRect(p, ground), poly(turn(q).map(([x, y]): [number, number] => [c + x, 220 + y]), on(ctx, ground))];
    nodes.push(placeMark(markOn(ctx, ground), { x: 90, y: p.h - 170, w: p.w - 180, h: 90 }).node);
    return { name, ...p, nodes };
  };
  return [sign("straight", 0, primary), sign("right", 1, ink), sign("left", -1, bg)];
};

const vehicle: Template = (ctx) => {
  const p = size("vehicle");
  const { bg, primary, ink } = ctx.c;
  const nodes: Node[] = [bleedRect(p, bg)];
  nodes.push(poly([[p.w * 0.66, 0], [p.w, 0], [p.w, p.h], [p.w * 0.52, p.h]], primary), poly([[p.w * 0.63, 0], [p.w * 0.66, 0], [p.w * 0.52, p.h], [p.w * 0.49, p.h]], ink));
  nodes.push(...wide(ctx, { x: 110, y: 230, w: p.w * 0.42, h: 270 }, bg));
  if (ctx.contact.web) nodes.push(text(ctx, ctx.contact.web, { font: ctx.body, size: fit(ctx, ctx.contact.web, ctx.body, 80, p.w * 0.36), x: 110, y: p.h - 130, fill: on(ctx, bg) }));
  nodes.push(placeMark(hero(ctx, primary), { x: p.w * 0.7, y: 150, w: p.w * 0.25, h: p.h - 300 }).node);
  return [{ name: "side", ...p, nodes }];
};

export const MORE_TEMPLATES: Record<string, Template> = {
  "envelope-dl": envelope,
  notebook,
  "id-badge": idBadge,
  stamp,
  polo: chestAndBack("polo"),
  "long-sleeve": chestAndBack("long-sleeve"),
  "tank-top": chestAndBack("tank-top"),
  "varsity-jacket": chestAndBack("varsity-jacket"),
  sweatshirt: chestAndBack("sweatshirt"),
  hoodie: chestAndBack("hoodie"),
  cap,
  apron,
  thermos: wrapAround("thermos"),
  "water-bottle": wrapAround("water-bottle", 0.12),
  "espresso-cup": wrapAround("espresso-cup", 0.14),
  "enamel-mug": wrapAround("enamel-mug", 0.14),
  tumbler: wrapAround("tumbler", 0.14),
  candle: wrapAround("candle", 0.18),
  can: wrapAround("can", 0.16),
  tin: wrapAround("tin", 0.16),
  "paper-bag": paperBag,
  keychain: disc("keychain", true),
  sticker,
  pin: disc("pin", false),
  pen,
  "phone-case": phoneCase,
  "wall-clock": wallClock,
  box,
  label,
  bottle: wrapAround("bottle"),
  "coffee-cup": wrapAround("coffee-cup", 0.2),
  pouch,
  "basket-tag": tag,
  rollup,
  booklet,
  "book-cover": bookCover,
  storefront,
  wayfinding,
  vehicle,
};
