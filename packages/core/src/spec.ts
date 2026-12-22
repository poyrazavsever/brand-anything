import { z } from "zod";
import { PATTERN_IDS } from "./patterns";
import { RENAMED_IDS } from "./references";

/** Every axis is 0..100 — 0 means fully the left label, 100 fully the right. */
export const AxesSchema = z.object({
  restrainedExpressive: z.number().min(0).max(100).default(50),
  geometricOrganic: z.number().min(0).max(100).default(50),
  familiarExperimental: z.number().min(0).max(100).default(50),
  seriousPlayful: z.number().min(0).max(100).default(50),
  luxuryAccessible: z.number().min(0).max(100).default(50),
});

export const ProductTypeSchema = z.enum([
  "saas",
  "mobile-app",
  "physical-product",
  "ecommerce",
  "service",
  "personal-brand",
  "event",
  "food-beverage",
  "nonprofit",
]);

export const ColorSchema = z.object({
  name: z.string(),
  hex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  role: z.enum(["background", "text", "primary", "accent", "support"]),
});

export const FontSchema = z.object({
  family: z.string(),
  source: z.string(), // e.g. "google:Inter" or "file:./fonts/x.woff2"
  weight: z.number(),
});

/** Selection made on a reference-driven step: chosen card ids + optional free note. */
export const PickSchema = z.object({
  ids: z.array(z.string().transform((id) => RENAMED_IDS[id] ?? id)).default([]),
  note: z.string().default(""),
});

/** What print items (business card, letterhead, posters) say. Every field is optional; empty ones are left out. */
export const ContactSchema = z.object({
  person: z.string().default(""),
  role: z.string().default(""),
  email: z.string().default(""),
  phone: z.string().default(""),
  web: z.string().default(""),
  address: z.string().default(""),
});

/**
 * A logo the brand already has. The kit is built on it instead of generated
 * candidates. `file` is the original inside the kit (logo/source.svg or .png),
 * empty until the studio has sent it; `hash` identifies its content.
 */
export const ExistingLogoSchema = z.object({
  file: z.string().default(""),
  hash: z.string().default(""),
  /** The logo spells the brand name, so layouts don't set the name again beside it. */
  spellsName: z.boolean().default(false),
});

/**
 * One design of a printed product: how it differs from the default layout.
 * Set in the kit page's product editor; applies to the print file, and the
 * mockup is generated from that file.
 */
export const ProductEditSchema = z.object({
  /** Fabric, cup or paper color. Unset: from the palette. */
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  /** Which mark is printed. Unset: the layout decides. */
  mark: z.enum(["logo", "symbol", "mascot"]).optional(),
  /** A pattern from PATTERNS: all over the product, or inside the layout's colored areas. */
  pattern: z.enum(PATTERN_IDS).optional(),
  /** Quiet tone on tone, or palette colors. Unset: what suits the product. */
  tone: z.enum(["soft", "bold"]).optional(),
  /** Size of the pattern, 1 = as designed. */
  density: z.number().min(0.4).max(2.5).default(1),
  /** The pattern alone, without the logo on it. */
  bare: z.boolean().default(false),
  /** One-color print. */
  mono: z.boolean().default(false),
  /** Size of the mark, 1 = as designed. */
  scale: z.number().min(0.3).max(2.5).default(1),
  /** Shift, as a share of the print area's width and height. */
  x: z.number().min(-0.5).max(0.5).default(0),
  y: z.number().min(-0.5).max(0.5).default(0),
});

/** Applications that were dropped; older brand.json files still list them. */
export const REMOVED_APPLICATIONS = ["landing-page"];

export const BrandSpecSchema = z.object({
  version: z.literal(1),
  name: z.string().min(1),
  idea: z.string().default(""),
  productType: ProductTypeSchema.optional(),
  audience: z.string().default(""),
  competitors: z.string().default(""),
  axes: AxesSchema,
  styleUniverse: PickSchema,
  palette: z.object({ pickId: z.string().optional(), colors: z.array(ColorSchema) }),
  typography: z.object({ pickId: z.string().optional(), display: FontSchema.optional(), body: FontSchema.optional() }),
  existingLogo: ExistingLogoSchema.optional(),
  logoType: PickSchema,
  mascot: PickSchema,
  appIcon: PickSchema,
  applications: z
    .array(z.string())
    .default([])
    .transform((ids) => ids.filter((id) => !REMOVED_APPLICATIONS.includes(id))),
  contact: ContactSchema.default({ person: "", role: "", email: "", phone: "", web: "", address: "" }),
  /** Designs by application id; an application without any has the default one. */
  products: z.record(z.string(), z.array(ProductEditSchema).max(6)).default({}),
  /** Candidate job ids the user picked, e.g. { logo: "logo-2" }. The kit phase builds on these. */
  approvals: z.object({ logo: z.string().optional(), mascot: z.string().optional() }).default({}),
});

export type Axes = z.infer<typeof AxesSchema>;
export type ProductType = z.infer<typeof ProductTypeSchema>;
export type BrandColor = z.infer<typeof ColorSchema>;
export type BrandFont = z.infer<typeof FontSchema>;
export type Pick = z.infer<typeof PickSchema>;
export type BrandSpec = z.infer<typeof BrandSpecSchema>;
export type ProductEdit = z.infer<typeof ProductEditSchema>;
export type Contact = z.infer<typeof ContactSchema>;
export type ExistingLogo = z.infer<typeof ExistingLogoSchema>;

export function emptySpec(): BrandSpec {
  return {
    version: 1,
    name: "",
    idea: "",
    audience: "",
    competitors: "",
    axes: {
      restrainedExpressive: 50,
      geometricOrganic: 50,
      familiarExperimental: 50,
      seriousPlayful: 50,
      luxuryAccessible: 50,
    },
    styleUniverse: { ids: [], note: "" },
    palette: { colors: [] },
    typography: {},
    logoType: { ids: [], note: "" },
    mascot: { ids: [], note: "" },
    appIcon: { ids: [], note: "" },
    applications: [],
    contact: { person: "", role: "", email: "", phone: "", web: "", address: "" },
    products: {},
    approvals: {},
  };
}
