/**
 * More print templates: wearables, giveaways, office paper and outdoor
 * pieces. Same rules as templates.ts.
 */
import type { Node, Page } from "./ir";
import { ellipsePath, placeMark, type Mark } from "./mark";
import { circle, contacts, hero, lockup, paragraph, poly, spot, wide, type Template } from "./more-templates";
import { patternGroup } from "./patterns";
import { bleedRect, fit, markOn, on, poster, size, text, type Ctx } from "./templates";

const rect = (x: number, y: number, w: number, h: number, fill: string, r?: number): Node => ({ kind: "rect", x, y, w, h, fill, ...(r ? { r } : {}) });
const single = (id: string, draw: (ctx: Ctx, p: ReturnType<typeof size>) => Node[]): Template => (ctx) => {
  const p = size(id);
  return [{ name: "page", ...p, nodes: draw(ctx, p) }];
};
const web = (ctx: Ctx, o: { size: number; x: number; y: number; w: number; ground: string; anchor?: "start" | "middle" | "end" }): Node[] =>
  ctx.contact.web ? [text(ctx, ctx.contact.web, { font: ctx.body, size: fit(ctx, ctx.contact.web, ctx.body, o.size, o.w), x: o.x, y: o.y, fill: on(ctx, o.ground), anchor: o.anchor })] : [];

const beanie = single("beanie", (ctx, p) => [placeMark(ctx.logo, { x: 5, y: 4, w: p.w - 10, h: p.h - 8 }).node]);

/** One leg, printed all over: stripes at the top, the mark on the shin. */
const socks = single("socks", (ctx, p) => {
  const { primary, bg } = ctx.c;
  return [
    rect(0, 0, p.w, p.h, primary),
    rect(0, 14, p.w, 7, bg),
    rect(0, 26, p.w, 3.5, spot(ctx, primary)),
    placeMark(hero(ctx, primary), { x: 16, y: 48, w: p.w - 32, h: 48 }).node,
  ];
});

const backpack = single("backpack", (ctx, p) => lockup(ctx, { x: 25, y: 35, w: p.w - 50, h: p.h - 70 }, ctx.c.bg, ctx.mascot ?? ctx.logo));

/** Eight panels seen from above; every second one carries the mark. */
const umbrella = single("umbrella", (ctx, p) => {
  const { primary, bg } = ctx.c;
  const c = p.w / 2;
  const nodes: Node[] = [];
  const corner = (i: number): [number, number] => {
    const a = ((i - 0.5) * Math.PI) / 4;
    return [c + c * Math.sin(a), c - c * Math.cos(a)];
  };
  for (let i = 0; i < 8; i++) nodes.push(poly([[c, c], corner(i), corner(i + 1)], i % 2 ? bg : primary));
  // Upright marks on the top and bottom panels, seen from the front and the back.
  for (const y of [c * 0.24, c * 1.42]) nodes.push(placeMark(hero(ctx, primary), { x: c - 80, y, w: 160, h: 170 }).node);
  return nodes;
});

const mousepad = single("mousepad", (ctx, p) => {
  const { primary, ink } = ctx.c;
  return [bleedRect(p, primary), bleedRect(p, ink, p.h - 22, p.h + p.bleed), placeMark(hero(ctx, primary), { x: 60, y: 42, w: p.w - 120, h: 92 }).node, ...web(ctx, { size: 6, x: p.w / 2, y: p.h - 9, w: p.w - 40, ground: ink, anchor: "middle" })];
});

const coaster: Template = (ctx) => {
  const p = size("coaster");
  const c = p.w / 2;
  const { primary, bg } = ctx.c;
  const side = (name: string, ground: string, line: string, mark: Mark): Page => ({
    name,
    ...p,
    nodes: [circle(c, c, c, ground), { kind: "path", d: ellipsePath(c, c, c - 5, c - 5) + ellipsePath(c, c, c - 5.8, c - 5.8), fill: line, evenOdd: true }, placeMark(mark, { x: 21, y: 24, w: p.w - 42, h: p.h - 48 }).node],
  });
  return [side("front", primary, on(ctx, primary), hero(ctx, primary)), side("back", bg, spot(ctx, bg), ctx.logo)];
};

const magnet = single("magnet", (ctx, p) => [bleedRect(p, ctx.c.primary), ...lockup(ctx, { x: 9, y: 9, w: p.w - 18, h: p.h - 18 }, ctx.c.primary, hero(ctx, ctx.c.primary))]);

/** The strap, flat: the mark and the web address in turn. */
const lanyard = single("lanyard", (ctx, p) => {
  const { primary } = ctx.c;
  const nodes: Node[] = [rect(0, 0, p.w, p.h, primary)];
  const step = p.w / 5;
  for (let i = 0; i < 5; i++) {
    if (i % 2 === 0 || !ctx.contact.web) nodes.push(placeMark(markOn(ctx, primary), { x: i * step + 12, y: 4, w: step - 24, h: p.h - 8 }).node);
    else nodes.push(...web(ctx, { size: 6, x: (i + 0.5) * step, y: p.h / 2 + 2, w: step - 10, ground: primary, anchor: "middle" }));
  }
  return nodes;
});

const folder: Template = (ctx) => {
  const p = size("folder");
  const { primary, ink, bg } = ctx.c;
  const front: Node[] = [bleedRect(p, primary), poly([[p.w * 0.55, p.h + p.bleed], [p.w + p.bleed, p.h * 0.62], [p.w + p.bleed, p.h + p.bleed]], ink), ...lockup(ctx, { x: 45, y: 80, w: p.w - 90, h: 90 }, primary, hero(ctx, primary))];
  const back: Node[] = [bleedRect(p, bg), bleedRect(p, primary, p.h - 16, p.h + p.bleed), placeMark(ctx.logo, { x: 20, y: 24, w: 60, h: 28 }, { x: "start", y: "start" }).node];
  contacts(ctx).reverse().forEach((l, i) => back.push(text(ctx, l, { font: ctx.body, size: fit(ctx, l, ctx.body, 5, p.w - 40), x: 20, y: p.h - 28 - i * 7.5, fill: on(ctx, bg) })));
  return [{ name: "front", ...p, nodes: front }, { name: "back", ...p, nodes: back }];
};

/** A frame, the logo and blank lines to fill in. */
const certificate = single("certificate", (ctx, p) => {
  const { bg, primary } = ctx.c;
  const fg = on(ctx, bg);
  const nodes: Node[] = [bleedRect(p, primary), rect(9, 9, p.w - 18, p.h - 18, bg), rect(13, 13, p.w - 26, 0.6, primary), rect(13, p.h - 13.6, p.w - 26, 0.6, primary), rect(13, 13, 0.6, p.h - 26, primary), rect(p.w - 13.6, 13, 0.6, p.h - 26, primary)];
  nodes.push(...lockup(ctx, { x: p.w / 2 - 55, y: 26, w: 110, h: 50 }, bg, ctx.logo));
  nodes.push(text(ctx, "SERTİFİKA", { font: ctx.display, size: 17, x: p.w / 2, y: 108, fill: fg, anchor: "middle", tracking: 0.12 }), rect(p.w / 2 - 14, 115, 28, 1, spot(ctx, bg)));
  nodes.push(rect(70, 142, p.w - 140, 0.35, fg));
  for (const [x, label] of [[45, "Tarih"], [p.w - 105, "İmza"]] as const) nodes.push(rect(x, 176, 60, 0.35, fg), text(ctx, label, { font: ctx.body, size: 4, x: x + 30, y: 182, fill: fg, anchor: "middle" }));
  return nodes;
});

const notepad = single("notepad", (ctx, p) => {
  const { bg, primary } = ctx.c;
  const nodes: Node[] = [bleedRect(p, bg), bleedRect(p, primary, -p.bleed, 7), placeMark(ctx.logo, { x: 14, y: 14, w: 46, h: 18 }, { x: "start", y: "center" }).node];
  for (let y = 48; y < p.h - 22; y += 8) nodes.push(rect(14, y, p.w - 28, 0.2, spot(ctx, bg)));
  nodes.push(...web(ctx, { size: 3.2, x: p.w / 2, y: p.h - 9, w: p.w - 28, ground: bg, anchor: "middle" }));
  return nodes;
});

const invitation: Template = (ctx) => {
  const p = size("invitation");
  const { bg, primary } = ctx.c;
  const front: Node[] = [bleedRect(p, primary), ...lockup(ctx, { x: 30, y: 22, w: p.w - 60, h: p.h - 44 }, primary, hero(ctx, primary))];
  const back: Node[] = [bleedRect(p, bg), rect(14, 16, 12, 1.2, spot(ctx, bg)), text(ctx, "Davetlisiniz", { font: ctx.display, size: 11, x: 14, y: 33, fill: on(ctx, bg) })];
  back.push(...paragraph(ctx, ctx.spec.idea, { x: 14, y: 46, w: p.w - 28, size: 4, fill: on(ctx, bg), max: 5 }), ...web(ctx, { size: 3.6, x: 14, y: p.h - 13, w: p.w - 70, ground: bg }));
  back.push(placeMark(ctx.logo, { x: p.w - 48, y: p.h - 28, w: 34, h: 16 }, { x: "end", y: "end" }).node);
  return [{ name: "front", ...p, nodes: front }, { name: "back", ...p, nodes: back }];
};

/** A repeat that runs along the roll. */
const tape = single("tape", (ctx, p) => {
  const { primary } = ctx.c;
  return [rect(0, 0, p.w, p.h, primary), ...[0, 1].flatMap((i) => wide(ctx, { x: (i * p.w) / 2 + 16, y: 13, w: p.w / 2 - 32, h: p.h - 26 }, primary))];
});

/** The sail: straight at the pole, curved outside. */
const beachFlag = single("beach-flag", (ctx, p) => {
  const { primary, ink } = ctx.c;
  const sail = `M0 0C${p.w * 0.62} 20 ${p.w} 260 ${p.w} 620L${p.w} ${p.h - 260}L0 ${p.h}Z`;
  const foot = p.h - 420;
  return [
    { kind: "path", d: sail, fill: primary },
    { kind: "path", d: `M0 ${foot}L${p.w} ${foot - 160}L${p.w} ${p.h - 260}L0 ${p.h}Z`, fill: ink },
    ...lockup(ctx, { x: 70, y: 640, w: p.w - 140, h: 560 }, primary, hero(ctx, primary)),
  ];
});

const billboard = single("billboard", (ctx, p) => {
  const { bg, primary, ink } = ctx.c;
  const fg = on(ctx, bg);
  const nodes: Node[] = [bleedRect(p, bg), rect(p.w * 0.58, 0, p.w * 0.42, p.h, primary), rect(p.w * 0.58 - 40, 0, 40, p.h, ink)];
  nodes.push(placeMark(hero(ctx, primary), { x: p.w * 0.58 + 130, y: 260, w: p.w * 0.42 - 260, h: p.h - 520 }).node);
  const s = fit(ctx, ctx.spec.name, ctx.display, 260, p.w * 0.58 - 340);
  nodes.push(text(ctx, ctx.spec.name, { font: ctx.display, size: s, x: 150, y: 330 + s * 0.72, fill: fg }));
  nodes.push(...paragraph(ctx, ctx.spec.idea, { x: 150, y: 480 + s * 0.72, w: p.w * 0.58 - 340, size: 78, fill: fg, max: 5 }));
  nodes.push(...web(ctx, { size: 90, x: 150, y: p.h - 150, w: p.w * 0.58 - 340, ground: bg }));
  return nodes;
});

const doorSign = single("door-sign", (ctx, p) => {
  const { bg, primary } = ctx.c;
  const nodes: Node[] = [rect(0, 0, p.w, p.h, bg), rect(0, 0, 58, p.h, primary), placeMark(markOn(ctx, primary), { x: 8, y: 20, w: 42, h: p.h - 40 }).node];
  const who = ctx.contact.person || ctx.spec.name;
  nodes.push(text(ctx, who, { font: ctx.display, size: fit(ctx, who, ctx.display, 13, p.w - 82), x: 70, y: ctx.contact.role ? 50 : 55, fill: on(ctx, bg) }));
  if (ctx.contact.role) nodes.push(text(ctx, ctx.contact.role, { font: ctx.body, size: fit(ctx, ctx.contact.role, ctx.body, 7, p.w - 82), x: 70, y: 64, fill: on(ctx, bg) }));
  return nodes;
});

// ── Whole surfaces ───────────────────────────────────────────────────────

/** The mark centered on the brand color, with an optional strip at the foot that carries the web address. */
const surface = (id: string, o: { strip?: number; pad?: number; ground?: "primary" | "bg" } = {}): Template =>
  single(id, (ctx, p) => {
    const ground = o.ground === "bg" ? ctx.c.bg : ctx.c.primary;
    const foot = p.h * (1 - (o.strip ?? 0));
    const strip = o.ground === "bg" ? ctx.c.primary : ctx.c.ink;
    const pad = o.pad ?? 0.2;
    const nodes: Node[] = [bleedRect(p, ground)];
    if (o.strip) {
      const s = Math.min((p.h - foot) * 0.36, p.w * 0.05);
      nodes.push(bleedRect(p, strip, foot, p.h + p.bleed), ...web(ctx, { size: s, x: p.w / 2, y: foot + (p.h - foot) / 2 + s * 0.35, w: p.w * 0.8, ground: strip, anchor: "middle" }));
    }
    const inner = { x: p.w * pad, y: foot * pad, w: p.w * (1 - 2 * pad), h: foot * (1 - 2 * pad) };
    // Very wide or very tall sheets: keep the lockup compact in the middle.
    const h = Math.min(inner.h, inner.w * 0.8);
    nodes.push(...lockup(ctx, { ...inner, y: inner.y + (inner.h - h) / 2, h }, ground, o.ground === "bg" ? ctx.mascot ?? ctx.logo : hero(ctx, ground)));
    return nodes;
  });
/** Mark and name in one line, for long narrow things. */
const strip = (id: string, pad = 0.2): Template => single(id, (ctx, p) => [rect(0, 0, p.w, p.h, ctx.c.primary), ...wide(ctx, { x: p.w * 0.08, y: p.h * pad, w: p.w * 0.84, h: p.h * (1 - 2 * pad) }, ctx.c.primary)]);
/** The print alone, on a finished product. */
const print = (id: string, pad = 0.12): Template => single(id, (ctx, p) => [placeMark(ctx.logo, { x: p.w * pad, y: p.h * pad, w: p.w * (1 - 2 * pad), h: p.h * (1 - 2 * pad) }).node]);
/** A front in the brand color and a back for writing on. */
const card = (id: string, title?: string): Template => (ctx) => {
  const p = size(id);
  const { bg, primary } = ctx.c;
  const front: Node[] = [bleedRect(p, primary), ...lockup(ctx, { x: p.w * 0.2, y: p.h * 0.24, w: p.w * 0.6, h: p.h * 0.52 }, primary, hero(ctx, primary))];
  const m = Math.min(p.w, p.h) * 0.12;
  const back: Node[] = [bleedRect(p, bg)];
  if (title) back.push(text(ctx, title, { font: ctx.display, size: fit(ctx, title, ctx.display, p.h * 0.1, p.w - 2 * m), x: m, y: m + p.h * 0.09, fill: on(ctx, bg) }));
  back.push(...paragraph(ctx, ctx.spec.idea, { x: m, y: m + p.h * (title ? 0.2 : 0.08), w: p.w - 2 * m, size: Math.min(p.w, p.h) * 0.045, fill: on(ctx, bg), max: 5 }));
  back.push(placeMark(ctx.logo, { x: m, y: p.h - m - p.h * 0.14, w: p.w * 0.36, h: p.h * 0.14 }, { x: "start", y: "end" }).node);
  return [{ name: "front", ...p, nodes: front }, { name: "back", ...p, nodes: back }];
};
const roundel = (id: string): Template => single(id, (ctx, p) => {
  const c = p.w / 2;
  return [circle(c, c, c, ctx.c.primary), placeMark(hero(ctx, ctx.c.primary), { x: c * 0.45, y: c * 0.5, w: c * 1.1, h: c }).node];
});

const ruler = single("ruler", (ctx, p) => {
  const { bg, primary } = ctx.c;
  const nodes: Node[] = [rect(0, 0, p.w, p.h, bg), rect(0, 13, p.w, p.h - 13, primary)];
  for (let i = 0; i <= 300; i++) nodes.push(rect(5 + i - 0.075, 0, 0.15, i % 10 === 0 ? 7 : i % 5 === 0 ? 5 : 3, on(ctx, bg)));
  for (let i = 0; i <= 30; i++) nodes.push(text(ctx, String(i), { font: ctx.body, size: 3, x: 5 + i * 10, y: 10.8, fill: on(ctx, bg), anchor: "middle" }));
  nodes.push(...wide(ctx, { x: 60, y: 17, w: p.w - 120, h: p.h - 21 }, primary));
  return nodes;
});

const scarf = single("scarf", (ctx, p) => {
  const { primary, bg, ink } = ctx.c;
  const nodes: Node[] = [rect(0, 0, p.w, p.h, primary)];
  for (const top of [90, p.h - 90 - 130]) for (const [i, c] of [bg, ink, bg].entries()) nodes.push(rect(0, top + i * 50, p.w, 30, c));
  for (const y of [330, p.h - 330 - 170]) nodes.push(placeMark(hero(ctx, primary), { x: 35, y, w: p.w - 70, h: 170 }).node);
  return nodes;
});

const bandana = single("bandana", (ctx, p) => {
  const { primary } = ctx.c;
  const line = on(ctx, primary);
  return [rect(0, 0, p.w, p.h, primary), rect(22, 22, p.w - 44, p.h - 44, line), rect(27, 27, p.w - 54, p.h - 54, primary), ...lockup(ctx, { x: 145, y: 150, w: p.w - 290, h: p.h - 300 }, primary, hero(ctx, primary))];
});

const ticket = single("ticket", (ctx, p) => {
  const { bg, primary } = ctx.c;
  const split = p.w * 0.72;
  const nodes: Node[] = [bleedRect(p, primary), rect(split, -p.bleed, p.w - split + p.bleed, p.h + 2 * p.bleed, bg)];
  for (let y = 2; y < p.h; y += 5) nodes.push(rect(split - 0.3, y, 0.6, 2.6, on(ctx, bg)));
  nodes.push(...lockup(ctx, { x: 14, y: 12, w: split - 28, h: p.h - 24 }, primary, hero(ctx, primary)), placeMark(ctx.logo, { x: split + 8, y: 14, w: p.w - split - 16, h: p.h - 28 }).node);
  return nodes;
});

/** Heading, logo and empty rows: the dishes are the restaurant's to fill in. */
const menu = single("menu", (ctx, p) => {
  const { bg, primary } = ctx.c;
  const nodes: Node[] = [bleedRect(p, bg), bleedRect(p, primary, -p.bleed, 62), ...lockup(ctx, { x: 60, y: 12, w: p.w - 120, h: 40 }, primary, markOn(ctx, primary))];
  nodes.push(text(ctx, "Menü", { font: ctx.display, size: 16, x: 20, y: 86, fill: on(ctx, bg) }));
  for (let y = 104; y < p.h - 30; y += 14) nodes.push(rect(20, y, 120, 0.25, on(ctx, bg)), rect(p.w - 42, y, 22, 0.25, on(ctx, bg)));
  nodes.push(...web(ctx, { size: 4.4, x: p.w / 2, y: p.h - 13, w: p.w - 40, ground: bg, anchor: "middle" }));
  return nodes;
});

export const EXTRA_TEMPLATES: Record<string, Template> = {
  beanie, socks, backpack, umbrella, mousepad, coaster, magnet, lanyard, folder, certificate, notepad, invitation, tape, "beach-flag": beachFlag, billboard, "door-sign": doorSign,
  // stationery
  "envelope-c4": surface("envelope-c4", { ground: "bg", strip: 0.12, pad: 0.26 }),
  "spiral-notebook": surface("spiral-notebook", { strip: 0.12 }),
  "sticky-notes": single("sticky-notes", (ctx, p) => [rect(0, 0, p.w, p.h, ctx.c.bg), rect(0, p.h - 16, p.w, 16, ctx.c.primary), placeMark(markOn(ctx, ctx.c.primary), { x: 14, y: p.h - 13.5, w: p.w - 28, h: 11 }).node]),
  bookmark: surface("bookmark", { strip: 0.1, pad: 0.16 }),
  "thank-you-card": card("thank-you-card", "Teşekkürler"),
  "gift-card": card("gift-card", "Hediye kartı"),
  pencil: strip("pencil", 0.24),
  marker: strip("marker"),
  ruler,
  // apparel
  "bucket-hat": print("bucket-hat", 0.08),
  scarf,
  bandana,
  // merch
  "drawstring-bag": print("drawstring-bag", 0.18),
  "laptop-sleeve": print("laptop-sleeve", 0.2),
  "card-holder": print("card-holder", 0.2),
  "earbuds-case": surface("earbuds-case", { pad: 0.16 }),
  powerbank: surface("powerbank", { strip: 0.12, pad: 0.16 }),
  "usb-stick": strip("usb-stick", 0.18),
  lighter: surface("lighter", { pad: 0.16 }),
  cushion: surface("cushion", { pad: 0.24 }),
  towel: surface("towel", { strip: 0.1, pad: 0.2 }),
  "playing-cards": surface("playing-cards", { pad: 0.2 }),
  skateboard: surface("skateboard", { strip: 0.16, pad: 0.12 }),
  frisbee: roundel("frisbee"),
  "yoga-mat": surface("yoga-mat", { strip: 0.08, pad: 0.22 }),
  "luggage-tag": surface("luggage-tag", { strip: 0.16, pad: 0.16 }),
  // packaging
  "wrapping-paper": single("wrapping-paper", (ctx, p) => [rect(0, 0, p.w, p.h, ctx.c.primary), patternGroup(ctx, { id: "repeat", ground: ctx.c.primary, w: p.w, h: p.h, tone: "bold" })]),
  "mailer-box": surface("mailer-box", { strip: 0.14 }),
  "pizza-box": surface("pizza-box", { ground: "bg", strip: 0.12, pad: 0.18 }),
  "chocolate-bar": surface("chocolate-bar", { strip: 0.14, pad: 0.14 }),
  "poly-mailer": surface("poly-mailer", { strip: 0.12 }),
  napkin: surface("napkin", { ground: "bg", pad: 0.28 }),
  // print and signage
  postcard: card("postcard"),
  ticket,
  menu,
  placemat: surface("placemat", { ground: "bg", strip: 0.1, pad: 0.3 }),
  "door-hanger": surface("door-hanger", { strip: 0.14, pad: 0.18 }),
  flag: surface("flag", { pad: 0.24 }),
  "a-frame": surface("a-frame", { strip: 0.16 }),
  "bus-stop": (ctx) => poster("bus-stop")(ctx),
  "table-tent": surface("table-tent", { strip: 0.18, pad: 0.14 }),
  "window-sticker": roundel("window-sticker"),
};
