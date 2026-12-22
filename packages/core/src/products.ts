/**
 * Designs of a product. A kit can hold several per application (a plain
 * hoodie and a patterned one); each gets its own print files and its own
 * mockup job.
 */
import { APPLICATIONS } from "./catalog";
import type { PatternId } from "./patterns";
import type { BrandSpec, ProductEdit } from "./spec";

export const MAX_DESIGNS = 6;
export const PLAIN_DESIGN: ProductEdit = { mono: false, scale: 1, x: 0, y: 0, density: 1, bare: false };

/** Printed on a finished product: the file holds the print only, the color is the product's own. */
export const ON_PRODUCT = new Set([
  "tshirt", "polo", "long-sleeve", "tank-top", "sweatshirt", "hoodie", "varsity-jacket", "cap", "bucket-hat", "beanie", "apron", "tote-bag", "backpack", "drawstring-bag", "laptop-sleeve", "card-holder", "pen",
]);
/** Several panels, each with its own mark: resizing works, moving them together doesn't. */
export const FIXED_POSITION = new Set(["box", "umbrella", "lanyard", "tape", "wayfinding"]);
/** Nothing to vary: the board shows the identity itself, a stamp has one ink, a letterhead is white paper. */
export const NO_DESIGNS = new Set(["showcase-3d", "stamp", "letterhead"]);

const ON_PRIMARY = new Set(
  "notebook id-badge keychain pin sticker phone-case box pouch basket-tag booklet storefront wayfinding socks umbrella mousepad coaster magnet lanyard folder invitation tape beach-flag spiral-notebook bookmark thank-you-card gift-card pencil marker ruler scarf bandana earbuds-case powerbank usb-stick lighter cushion towel playing-cards skateboard frisbee yoga-mat luggage-tag wrapping-paper mailer-box chocolate-bar poly-mailer postcard ticket door-hanger flag a-frame table-tent window-sticker".split(" "),
);
/** Palette role of a product's own color in the default layout; everything not listed is on the paper color. */
export const productRole = (app: string): "primary" | "background" | "text" => (app === "stamp" ? "text" : ON_PRIMARY.has(app) ? "primary" : "background");

/** The designs of an application, at least the default one. */
export const designsOf = (spec: Pick<BrandSpec, "products">, app: string): ProductEdit[] => (spec.products?.[app]?.length ? spec.products[app] : [PLAIN_DESIGN]);

/** "hoodie", "hoodie-2", … : names the print files and, after "mockup-", the job. */
export const designId = (app: string, index: number) => (index ? `${app}-${index + 1}` : app);

export function parseDesignId(id: string): { app: string; index: number; name: string } | undefined {
  const exact = APPLICATIONS.find((a) => a.id === id);
  if (exact) return { app: id, index: 0, name: exact.name };
  const m = id.match(/^(.+)-(\d+)$/);
  const app = m && APPLICATIONS.find((a) => a.id === m[1]);
  return app ? { app: app.id, index: Number(m[2]) - 1, name: `${app.name} · ${m[2]}` } : undefined;
}

/** Patterns made of the brand's own mark: they are the logo print, so they go without another logo on top. */
export const MARK_PATTERNS = new Set<PatternId>(["repeat", "scatter", "checker", "grid"]);
/** Carried in the hand: one big mark in the middle, never a print of many small ones. */
const ONE_MARK = new Set(["tote-bag", "backpack", "drawstring-bag"]);

/** On cloth "oversize" is one huge symbol, not a repeat of it. */
export function resolveDesign(app: string, e: ProductEdit): ProductEdit {
  if (e.pattern !== "oversize" || !ON_PRODUCT.has(app)) return e;
  return { ...e, pattern: undefined, tone: undefined, bare: false, mark: "symbol", scale: Math.min(2.5, e.scale * 1.3) };
}

/** An edit that leaves the layout as designed. */
export const isPlainDesign = (e?: ProductEdit) => !e || (!e.color && !e.mark && !e.pattern && !e.mono && e.scale === 1 && !e.x && !e.y);

type Role = "primary" | "background" | "text" | "accent";
const RECIPES: { pattern: PatternId; color: Role; tone: "soft" | "bold"; bare?: boolean }[] = [
  { pattern: "repeat", color: "primary", tone: "bold", bare: true },
  { pattern: "arcs", color: "background", tone: "bold" },
  { pattern: "scatter", color: "text", tone: "bold", bare: true },
  { pattern: "checker", color: "primary", tone: "bold", bare: true },
  { pattern: "confetti", color: "background", tone: "bold" },
  { pattern: "oversize", color: "primary", tone: "bold", bare: true },
  { pattern: "waves", color: "primary", tone: "soft" },
  { pattern: "name", color: "text", tone: "soft" },
  { pattern: "terrazzo", color: "background", tone: "bold" },
  { pattern: "stripes", color: "background", tone: "bold" },
  { pattern: "dots", color: "primary", tone: "soft" },
  { pattern: "zigzag", color: "accent", tone: "soft" },
  { pattern: "grid", color: "background", tone: "bold", bare: true },
  { pattern: "bands", color: "background", tone: "bold" },
];

/** Ready-made patterned designs for an application, in the brand's colors. Each application starts at a different one. */
export function designIdeas(spec: Pick<BrandSpec, "palette">, app: string): ProductEdit[] {
  if (NO_DESIGNS.has(app)) return [];
  const hex = (r: Role) => (spec.palette.colors.find((c) => c.role === r) ?? spec.palette.colors.find((c) => c.role === "primary"))?.hex;
  const start = APPLICATIONS.findIndex((a) => a.id === app) * 5;
  const recipes = ONE_MARK.has(app) ? RECIPES.filter((r) => !r.bare || r.pattern === "oversize") : RECIPES;
  return recipes.map((_, i) => {
    const r = recipes[(start + i) % recipes.length];
    return { ...PLAIN_DESIGN, pattern: r.pattern, tone: r.tone, bare: !!r.bare, color: hex(r.color) };
  });
}

const VARIED = new Set(["apparel", "merch", "packaging"]);
/** Shown both plain and patterned; other varied products alternate between the two. */
const BOTH = new Set(["hoodie", "tshirt", "mug", "tote-bag"]);

/**
 * Starting designs for a new kit, so its products don't all carry the bare
 * logo: apparel, merch and packaging mix plain and patterned ones. Existing
 * choices are kept, and so are applications the kit already had (`known`).
 */
export function withStarterDesigns(spec: BrandSpec, known: string[] = []): BrandSpec {
  const products = { ...spec.products };
  for (const [n, app] of APPLICATIONS.entries()) {
    if (!spec.applications.includes(app.id) || !VARIED.has(app.group) || products[app.id]?.length || known.includes(app.id)) continue;
    const idea = designIdeas(spec, app.id)[0];
    if (BOTH.has(app.id)) products[app.id] = [PLAIN_DESIGN, idea];
    else if (n % 3 !== 2) products[app.id] = [idea];
  }
  return { ...spec, products };
}
