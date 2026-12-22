/**
 * Product designs: one application's color, pattern, mark, size and position
 * applied to its print pages. The mockup model prints exactly these pages on
 * the product, so what the editor shows is what the kit delivers.
 */
import { FIXED_POSITION, ON_PRODUCT, isPlainDesign, productRole, resolveDesign, type ProductEdit } from "@brand-anything/core";
import type { Node, Page } from "./ir";
import { placeMark, symbolOf, trimMark, type Mark } from "./mark";
import { patternGroup } from "./patterns";
import { TEMPLATES, bleedRect, contrast, markOn, placeLockup, type Ctx } from "./templates";

const KEY = { background: "bg", primary: "primary", text: "ink" } as const;
const roleOf = (id: string) => KEY[productRole(id)];

/** Layouts that hold only the mark: a pattern takes over the whole page (the named ones; [] = all of them). */
const ALL_OVER: Record<string, string[]> = Object.fromEntries(
  "mug espresso-cup enamel-mug tumbler thermos water-bottle bottle coffee-cup candle can tin paper-bag socks phone-case notebook spiral-notebook mousepad coaster pin keychain sticker magnet pouch tape bandana scarf cushion towel playing-cards skateboard frisbee yoga-mat luggage-tag wrapping-paper mailer-box pizza-box chocolate-bar poly-mailer napkin bookmark pencil marker earbuds-case powerbank usb-stick lighter lanyard placemat flag beach-flag window-sticker door-hanger table-tent"
    .split(" ")
    .map((id) => [id, [] as string[]]),
);
Object.assign(ALL_OVER, { "business-card": ["front"], "envelope-dl": ["back"], folder: ["front"], invitation: ["front"], "thank-you-card": ["front"], "gift-card": ["front"], postcard: ["front"], "basket-tag": ["front"], booklet: ["cover"], pouch: ["front"], coaster: ["front"], keychain: ["front"], sticker: ["logo", "color"] });
/** Wrapped around a body: one mark for each side that faces the viewer. */
const WRAPS = new Set("mug espresso-cup enamel-mug tumbler thermos water-bottle bottle coffee-cup candle can tin".split(" "));

/** The color the product has now. */
export const productColor = (ctx: Ctx, id: string, edit?: ProductEdit): string => (edit?.color ?? ctx.c[roleOf(id)]).toUpperCase();

/**
 * The page as an image for the editor and the mockup model. A design printed
 * on a colored product gets that color behind it: a white mark on nothing
 * would vanish. The PDF and SVG stay print-only.
 */
export function onProductColor(ctx: Ctx, id: string, given: ProductEdit | undefined, page: Page): Page {
  const edit = given && resolveDesign(id, given);
  if (!ON_PRODUCT.has(id) || !edit || isPlainDesign(edit) || page.name === "fabric" || (edit.pattern && edit.tone !== "soft")) return page;
  return { ...page, nodes: [{ kind: "rect", x: 0, y: 0, w: page.w, h: page.h, fill: productColor(ctx, id, edit) }, ...page.nodes] };
}

/** Marks this brand can offer in the editor. */
export const marksOf = (ctx: Ctx): NonNullable<ProductEdit["mark"]>[] => ["logo", ...(symbolOf(ctx.logo) ? (["symbol"] as const) : []), ...(ctx.mascot ? (["mascot"] as const) : [])];

const fillsOf = (nodes: Node[]): string[] => nodes.flatMap((n) => (n.kind === "group" ? fillsOf(n.children) : n.kind === "image" ? [] : [n.fill]));

/** The drawing context the template sees with a design applied. */
function designCtx(ctx: Ctx, id: string, edit: ProductEdit): Ctx {
  const next: Ctx = { ...ctx, base: { ...ctx.base }, c: { ...ctx.c } };
  if (edit.mark === "symbol") {
    const only = (m: Mark) => symbolOf(m) ?? m;
    if (symbolOf(ctx.logo)) next.nameInLogo = false;
    next.mascot = undefined;
    next.base.logo = only(ctx.logo);
    next.base.logoOnDark = only(ctx.logoOnDark);
    next.mono = (fill) => only(ctx.mono(fill));
  } else if (edit.mark === "logo") next.mascot = undefined;
  else if (edit.mark === "mascot" && ctx.mascot && !edit.mono) {
    next.nameInLogo = false;
    next.base.fixed = ctx.mascot;
  }
  if (edit.mono) {
    next.base.plain = true;
    next.mascot = undefined;
  }
  if (edit.color) next.c[roleOf(id)] = edit.color.toUpperCase();
  // Templates put `logo` on the paper color and `logoOnDark` on the ink color.
  next.logo = markOn(next, next.c.bg);
  next.logoOnDark = markOn(next, next.c.ink);
  // A mascot that sinks into the new color gives way to the logo.
  if (next.mascot && edit.color && edit.mark !== "mascot" && !fillsOf(next.mascot.nodes).some((c) => contrast(c, edit.color!) >= 1.6)) next.mascot = undefined;
  return next;
}

/** Resizes and shifts the marks of a page; its colored areas stay where they are. */
function place(page: Page, id: string, edit: ProductEdit): Page {
  if (edit.scale === 1 && !edit.x && !edit.y) return page;
  const [dx, dy] = FIXED_POSITION.has(id) ? [0, 0] : [edit.x * page.w, edit.y * page.h];
  const move = (nodes: Node[]): Node => {
    const b = trimMark({ x: 0, y: 0, w: page.w, h: page.h, nodes });
    return { kind: "group", x: (b.x + b.w / 2) * (1 - edit.scale) + dx, y: (b.y + b.h / 2) * (1 - edit.scale) + dy, scale: edit.scale, children: nodes };
  };
  if (ON_PRODUCT.has(id)) return { ...page, nodes: [move(page.nodes)] };
  return { ...page, nodes: page.nodes.map((n) => (n.kind === "group" && !n.clip ? move([n]) : n)) };
}

/** The mark on a plate of the ground color, so it reads on top of a pattern. */
function plate(ctx: Ctx, ground: string, b: { x: number; y: number; w: number; h: number }): Node {
  return patch(ground, placeLockup(ctx, b, ground), b);
}

function patch(ground: string, nodes: Node[], b: { x?: number; y?: number; w: number; h: number }): Node {
  const t = trimMark({ x: b.x ?? 0, y: b.y ?? 0, w: b.w, h: b.h, nodes });
  const m = Math.min(t.w, t.h) * 0.28;
  return { kind: "group", x: 0, y: 0, scale: 1, children: [{ kind: "rect", x: t.x - m, y: t.y - m, w: t.w + 2 * m, h: t.h + 2 * m, fill: ground, r: m * 0.6 }, ...nodes] };
}

/** Size of the fabric repeat, mm. */
const FABRIC = 400;

function patterned(ctx: Ctx, id: string, edit: ProductEdit, pages: Page[]): Page[] {
  // One logo per product side: with a mark on top, the pattern itself has none.
  const o = { id: edit.pattern!, density: edit.density, marks: edit.bare };
  const ground = ctx.c[roleOf(id)];
  if (ON_PRODUCT.has(id)) {
    // The cloth itself is printed: a seamless tile next to the placed marks.
    const fabric: Page = { name: "fabric", w: FABRIC, h: FABRIC, bleed: 0, nodes: [{ kind: "rect", x: 0, y: 0, w: FABRIC, h: FABRIC, fill: ground }, patternGroup(ctx, { ...o, repeat: true, ground, w: FABRIC, h: FABRIC, tone: edit.tone ?? "bold" })] };
    if (edit.bare) return [fabric];
    // On a loud print the mark sits on a patch of the ground color.
    const patched = pages.map((p) => ({ ...p, nodes: [patch(ground, p.nodes, p)] }));
    return [...(edit.tone === "soft" ? pages : patched), fabric];
  }
  const names = ALL_OVER[id];
  return pages.map((page) => {
    const { w, h, bleed } = page;
    if (names && (!names.length || names.includes(page.name))) {
      // Round and shaped sheets keep their outline.
      const outline = page.nodes[0]?.kind === "path" ? page.nodes[0].d : undefined;
      const sheet = { ...o, repeat: WRAPS.has(id), ground, tone: edit.tone ?? ("bold" as const) };
      const nodes: Node[] = outline
        ? [{ kind: "path", d: outline, fill: ground }, patternGroup(ctx, { ...sheet, w, h, clip: outline })]
        : [bleedRect(page, ground), patternGroup(ctx, { ...sheet, x: -bleed, y: -bleed, w: w + 2 * bleed, h: h + 2 * bleed })];
      if (!edit.bare) {
        const boxes = WRAPS.has(id) ? [0.25, 0.75].map((c) => ({ x: w * (c - 0.14), y: h * 0.28, w: w * 0.28, h: h * 0.44 })) : [{ x: w * 0.27, y: h * 0.3, w: w * 0.46, h: h * 0.4 }];
        // Knitted fabric can't hold small lettering: socks get the mark without the name.
        nodes.push(...boxes.map((b) => (id === "socks" ? patch(ground, [placeMark(markOn(ctx, ground), b).node], b) : plate(ctx, ground, b))));
      }
      return { ...page, nodes };
    }
    // Elsewhere the layout stays and its larger color areas carry the pattern, always quiet: there is text on them.
    if (page.name === "dieline") return page;
    let hit = false;
    const nodes = page.nodes.flatMap((n): Node[] => {
      if (n.kind !== "rect" && n.kind !== "path") return [n];
      if (n.fill !== ctx.c.primary) return [n];
      const b = trimMark({ x: -bleed, y: -bleed, w: w + 2 * bleed, h: h + 2 * bleed, nodes: [n] });
      if (b.w * b.h < w * h * 0.04) return [n];
      hit = true;
      const clip = n.kind === "path" ? shift(n.d, b.x, b.y) : undefined;
      return [n, patternGroup(ctx, { ...o, ground: n.fill, tone: "soft", x: b.x, y: b.y, w: b.w, h: b.h, clip })];
    });
    if (hit || page.nodes[0]?.kind !== "rect") return { ...page, nodes };
    return { ...page, nodes: [page.nodes[0], patternGroup(ctx, { ...o, ground: page.nodes[0].fill, tone: "soft", x: -bleed, y: -bleed, w: w + 2 * bleed, h: h + 2 * bleed }), ...page.nodes.slice(1)] };
  });
}

/** An absolute path moved by (−x, −y). */
const shift = (d: string, x: number, y: number) => {
  let i = 0;
  return d.replace(/-?\d*\.?\d+(?:e-?\d+)?/g, (v) => `${Math.round((Number(v) - (i++ % 2 ? y : x)) * 1000) / 1000} `);
};

/** A product's print pages in one design (the default layout without one). */
export function productPages(ctx: Ctx, id: string, given?: ProductEdit): Page[] {
  const edit = given && resolveDesign(id, given);
  if (!edit || isPlainDesign(edit)) return TEMPLATES[id](ctx);
  const own = designCtx(ctx, id, edit);
  let pages = TEMPLATES[id](own);
  if (edit.pattern) pages = patterned(own, id, edit, pages);
  return pages.map((p) => (p.name === "fabric" ? p : place(p, id, edit)));
}
