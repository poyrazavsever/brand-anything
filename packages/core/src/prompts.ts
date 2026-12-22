import type { BrandSpec, ProductEdit } from "./spec";
import { REFERENCES } from "./references";
import { APPLICATIONS } from "./catalog";
import { ON_PRODUCT, designId, designsOf, isPlainDesign, resolveDesign } from "./products";

export type JobModel = "recraft_v4_1" | "gpt_image_2" | "gpt_image_2_6" | "seedream_v5_pro";

export type JobStage = "logo" | "mascot" | "app-icon" | "mockup" | "reference";

/**
 * Generation happens in two phases. `candidates` are options the user picks
 * from (logo, mascot); `kit` jobs build on the approved picks and only appear
 * in the plan once those approvals exist.
 */
export type JobPhase = "candidates" | "kit";

/** Approvals the kit phase waits on, in the order the user should give them. */
export type ApprovalSlot = "logo" | "mascot";

export interface GenerationJob {
  id: string;
  stage: JobStage;
  phase: JobPhase;
  model: JobModel;
  prompt: string;
  params: Record<string, unknown>;
  /** Models and settings this job ran with before: images made with them still count as up to date. */
  was?: { model: JobModel; params: Record<string, unknown> }[];
  /**
   * Jobs that must finish first. Their outputs are passed to this job as
   * image references when the model accepts them.
   */
  dependsOn?: string[];
  /**
   * Kit files (paths relative to the kit folder) sent as image references
   * after the artwork, e.g. the brand's existing logo as a PNG.
   */
  inputs?: string[];
  /**
   * Design id ("hoodie", "hoodie-2") whose print files (one PNG per page) are passed as image
   * references ahead of the dependencies: the mockup shows the real design.
   */
  artwork?: string;
}

/** English prompt text for the picked references (titles and blurbs are Turkish UI copy). */
const describe = (ids: string[]) =>
  REFERENCES.filter((r) => ids.includes(r.id)).map((r) => r.prompt).join("; ");

/** Joins prompt parts as sentences, dropping empty ones (e.g. a blank user note). */
const sentences = (...parts: (string | undefined | false)[]) =>
  parts
    .map((p) => (p || "").trim())
    .filter(Boolean)
    .map((p) => p[0].toUpperCase() + p.slice(1))
    .map((p) => (/[.!?]$/.test(p) ? p : `${p}.`))
    .join(" ");

/** "Pati Kahve" → "PK"; a single word gives its first two letters. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? words.slice(0, 3).map((w) => w[0]) : [...(words[0] ?? "")].slice(0, 2);
  return letters.join("").toUpperCase();
}

function axesLine(spec: BrandSpec) {
  const a = spec.axes;
  const word = (v: number, l: string, r: string) => (v < 35 ? l : v > 65 ? r : `balanced ${l}/${r}`);
  return [
    word(a.restrainedExpressive, "restrained", "expressive"),
    word(a.geometricOrganic, "geometric", "organic"),
    word(a.familiarExperimental, "familiar", "experimental"),
    word(a.seriousPlayful, "serious", "playful"),
    word(a.luxuryAccessible, "luxury", "accessible"),
  ].join(", ");
}

function logoPrompt(typeId: string, typePrompt: string, spec: BrandSpec, context: string): string {
  const style = "Flat vector design, clean lines, no shadows, no texture";
  if (typeId === "lt-wordmark")
    return sentences(
      `Wordmark logo: the brand name "${spec.name}" in custom lettering`,
      context,
      "Distinctive letterforms with one ownable detail, legible at small sizes, spelled exactly as given",
      spec.logoType.note,
      `${style}, no other text`,
    );
  if (typeId === "lt-lettermark")
    return sentences(
      `Lettermark monogram logo built from the letters "${initials(spec.name)}"`,
      context,
      "The letters interlock into one compact, ownable shape that reads at 16px",
      spec.logoType.note,
      `${style}, no other text`,
    );
  if (typeId === "lt-signature")
    return sentences(
      `Signature logo: the brand name "${spec.name}" written by hand as a confident script signature`,
      context,
      "Fluid, natural pen or brush stroke, legible, spelled exactly as given",
      spec.logoType.note,
      `${style}, no other text`,
    );
  if (typeId === "lt-combination")
    return sentences(
      `Combination logo: a simple symbol beside the brand name "${spec.name}"`,
      context,
      "The symbol works on its own too; the name is set in a clean, distinctive typeface and spelled exactly as given",
      spec.logoType.note,
      `${style}, no other text`,
    );
  if (typeId === "lt-stacked" || typeId === "lt-stencil")
    return sentences(
      `${typeId === "lt-stacked" ? "Stacked wordmark logo: the brand name" : "Stencil wordmark logo: the brand name"} "${spec.name}"${typeId === "lt-stacked" ? " set as a tight block over two lines" : " in stencil letters with bridged cuts"}`,
      context,
      "Legible, compact, spelled exactly as given",
      spec.logoType.note,
      `${style}, no other text`,
    );
  if (typeId === "lt-letter-shape")
    return sentences(
      `Logo: the letter "${initials(spec.name).slice(0, 1)}" inside a simple container shape (circle, square or shield)`,
      context,
      "One bold letter, the shape and the letter read as one unit at 16px",
      spec.logoType.note,
      `${style}, no other text`,
    );
  return sentences(
    `${typePrompt} logo mark`,
    context,
    "One concrete ownable silhouette, single idea, scalable to 16px",
    spec.logoType.note,
    `${style}, no text`,
  );
}

/** The existing logo as a PNG, the image reference kit jobs get instead of a logo candidate. */
export const EXISTING_LOGO_PNG = "logo/approved/logo.png";

/** The brand brings its own logo: no logo candidates, the kit builds on it. */
export const hasExistingLogo = (spec: BrandSpec) => !!spec.existingLogo;

/** The kit has a logo to build on: an existing one, or an approved candidate. */
export const logoReady = (spec: BrandSpec) => hasExistingLogo(spec) || !!spec.approvals.logo;

/** Logo types whose mark spells the brand name. */
const NAMED_TYPES = ["lt-wordmark", "lt-signature", "lt-combination", "lt-stacked", "lt-stencil"];

/**
 * The approved logo already spells the name (by its type), so layouts don't
 * set it again. Callers also treat a wide mark as one that does.
 */
export function logoSpellsName(spec: BrandSpec): boolean {
  if (spec.existingLogo) return spec.existingLogo.spellsName;
  const type = logoCandidates(spec).find((c) => c.id === spec.approvals.logo)?.typeId;
  return !!type && NAMED_TYPES.includes(type);
}

/** Steers each candidate somewhere different, so the options are real alternatives. */
const DIRECTIONS = [
  "Direction: the most direct, iconic route",
  "Direction: a clever negative-space or double-meaning idea",
  "Direction: a more playful, unexpected interpretation",
];

export const MASCOT_CANDIDATES = 2;

/** Logo candidates: spread over the chosen logo types, 3 to 6 in total. */
export function logoCandidates(spec: BrandSpec): { id: string; typeId: string; variant: number }[] {
  if (hasExistingLogo(spec)) return [];
  const types = (spec.logoType.ids.length ? spec.logoType.ids : ["lt-symbol"]).slice(0, 3);
  const perType = types.length === 1 ? 3 : 2;
  const out: { id: string; typeId: string; variant: number }[] = [];
  for (let v = 0; v < perType; v++) for (const typeId of types) out.push({ id: `logo-${out.length + 1}`, typeId, variant: v });
  return out;
}

export function mascotArchetype(spec: BrandSpec): string | undefined {
  return spec.mascot.ids.find((id) => id !== "ms-none");
}

/** Approved candidate ids, ignoring approvals that no longer match a candidate in the plan. */
export function approvedIds(spec: BrandSpec, plan: GenerationJob[] = planJobs(spec)): Partial<Record<ApprovalSlot, string>> {
  const ok = (slot: ApprovalSlot) => {
    const id = spec.approvals?.[slot];
    return id && plan.some((j) => j.id === id && j.stage === slot && j.phase === "candidates") ? id : undefined;
  };
  return { logo: ok("logo"), mascot: ok("mascot") };
}

/** Which picks the user still has to approve before the kit phase can run. */
export function pendingApprovals(spec: BrandSpec, plan: GenerationJob[] = planJobs(spec)): ApprovalSlot[] {
  const a = approvedIds(spec, plan);
  const slots: ApprovalSlot[] = [];
  if (!a.logo && !hasExistingLogo(spec)) slots.push("logo");
  if (mascotArchetype(spec) && !a.mascot) slots.push("mascot");
  return slots;
}

/**
 * Turns a finished brand spec into the ordered list of provider jobs.
 * Agents (Claude Code / Codex / Antigravity) and the CLI execute this plan;
 * it is the single orchestration contract.
 */
/** How multi-page artwork should be staged in the mockup (English, prompt text). */
const ARTWORK_PAGES: Record<string, string> = {
  "business-card": "front and back; show two cards, one of each side",
  tshirt: "front chest print and back print; show the shirt so both are visible",
  mug: "a wrap-around print; the artwork wraps the mug's body",
  "tote-bag": "printed on one side of the bag",
  "envelope-dl": "front and back; show two envelopes, one of each side",
  notebook: "front and back covers; show two notebooks",
  stamp: "the imprint in one ink; show the rubber stamp next to its imprint on paper",
  sweatshirt: "front chest print and back print; show the garment so both are visible",
  hoodie: "front chest print and back print; show the garment so both are visible",
  cap: "embroidered on the front panel",
  apron: "printed on the chest",
  thermos: "a wrap-around print; the artwork wraps the body",
  "paper-bag": "front and back; show two bags, one of each side",
  keychain: "front and back of one round charm",
  sticker: "three separate stickers; show all of them",
  pin: "two separate round badges; show both",
  pen: "a small print along the barrel",
  "phone-case": "the back of the case; the camera sits at the top left",
  "wall-clock": "the clock face; add only the two hands",
  box: "the first is the unfolded carton artwork, the second its cut and fold guide; show the folded, closed box, front panel and one side, and never print the guide lines",
  bottle: "a wrap-around label; the artwork wraps the bottle",
  "coffee-cup": "a wrap-around print; the artwork wraps the cup",
  pouch: "front and back; show two pouches, one of each side",
  "basket-tag": "front and back; show two tags on strings",
  booklet: "cover, an inside page and the back cover; show the closed booklet and an open one",
  "book-cover": "front and back covers; show two copies",
  storefront: "the shop's fascia sign, mounted above the entrance",
  wayfinding: "three separate wall signs; show all of them",
  vehicle: "the side of a delivery van",
  polo: "front chest print and back print; show the shirt so both are visible",
  beanie: "a patch on the folded cuff",
  socks: "printed all over the leg; show a pair, both socks identical with the same print, and nothing printed on the background",
  backpack: "printed on the front pocket",
  umbrella: "the canopy seen from above; show it open",
  "water-bottle": "a wrap-around print that covers the whole body; add no logo that is not in the artwork",
  coaster: "front and back of one round coaster; show two, one of each side",
  lanyard: "the flat strap; show it folded into a lanyard with a clip",
  folder: "front and back; show two folders",
  invitation: "front and back; show two cards, one of each side",
  tape: "a repeat along the roll; show the roll and a sealed carton",
  "beach-flag": "the sail of a feather flag on its pole",
  billboard: "a roadside billboard seen from the front",
  "door-sign": "a plate mounted next to an office door",
  "long-sleeve": "front chest print and back print; show the shirt so both are visible",
  "tank-top": "front chest print and back print; show the garment so both are visible",
  "varsity-jacket": "front chest print and back print; show the jacket so both are visible",
  "bucket-hat": "embroidered on the front",
  scarf: "the whole scarf laid flat; show it folded or draped",
  bandana: "the whole square; show it folded or tied",
  "spiral-notebook": "the front cover; show it with a metal spiral binding",
  "sticky-notes": "one sheet; show the pad",
  "thank-you-card": "front and back; show two cards, one of each side",
  "gift-card": "front and back; show two cards, one of each side",
  pencil: "the print along the barrel; show a few pencils",
  marker: "a print around the barrel",
  "espresso-cup": "a wrap-around print; the artwork wraps the cup",
  "enamel-mug": "a wrap-around print; the artwork wraps the mug's body",
  tumbler: "a wrap-around print; the artwork wraps the body",
  "drawstring-bag": "printed on the front of the bag",
  "laptop-sleeve": "printed on the front of the sleeve",
  "card-holder": "stamped on the front",
  "earbuds-case": "the front of the case",
  lighter: "the front of the lighter",
  candle: "a wrap-around label; the artwork wraps the glass",
  "playing-cards": "the back of every card; show a deck and a few fanned cards",
  skateboard: "the underside graphic of the deck; the deck has rounded ends",
  "wrapping-paper": "a sheet of wrapping paper; show a roll and a wrapped gift",
  can: "a wrap-around print; the artwork wraps the can",
  tin: "a wrap-around print; the artwork wraps the tin",
  "mailer-box": "the lid; show the closed box",
  "pizza-box": "the lid; show the closed box",
  "chocolate-bar": "the front of the wrapper",
  postcard: "front and back; show two cards, one of each side",
  ticket: "one ticket with a tear-off stub; show a few",
  flag: "the whole flag; show it waving on a pole",
  "a-frame": "the panel of an A-frame sign on a sidewalk",
  "bus-stop": "the poster in the light box of a bus shelter",
  "table-tent": "one side of a folded card standing on a table",
  "window-sticker": "a round sticker on a shop window",
};

/** Extra care for one product, only for changed designs: the default layouts keep their prompt. */
const DESIGN_NOTES: Record<string, string> = {
  "laptop-sleeve": "Print only what the first artwork image shows, once, large and centered, in exactly its colors; add no other logo, lettering or label",
  sweatshirt: "Front and back prints keep the exact colors of the artwork",
  keychain: "Show exactly two finished keychains, each on its own metal ring, one from the front and one from the back; no loose discs",
};
/** A wrap with one mark per side: turned so that one of them faces the camera. */
const WRAPPED = new Set("mug espresso-cup enamel-mug tumbler thermos bottle coffee-cup candle can tin".split(" "));

/** What a changed design adds to a mockup prompt; nothing for the default layout, so existing mockups stay valid. */
function designLines(app: string, prompt: string, d: ProductEdit, paper: string): (string | false)[] {
  if (isPlainDesign(d)) return [];
  const cloth = ON_PRODUCT.has(app);
  return [
    cloth && (!d.pattern || d.tone === "soft") && !d.bare && `The plain background of the artwork is the color of the ${prompt} itself (${(d.color ?? paper).toUpperCase()}), not a printed rectangle`,
    cloth && !!d.pattern && d.tone !== "soft" && !d.bare && `The logo sits on its solid patch of ${(d.color ?? paper).toUpperCase()} on top of the pattern`,
    cloth && !!d.pattern && `${d.bare ? "The supplied artwork" : "The last artwork image"} is a seamless pattern tile: the whole ${prompt} is made in that pattern, repeated evenly over every visible panel at a natural scale, following the folds and seams`,
    cloth && !!d.pattern && d.bare && "No separate logo print on top of the pattern",
    !cloth && !!d.pattern && "Reproduce the pattern exactly: same motifs, spacing, scale and colors",
    WRAPPED.has(app) && !!d.pattern && !d.bare && "Turn the product so that one logo faces the camera, complete and centered; the other one is on the hidden side",
    DESIGN_NOTES[app],
  ];
}

/** Mascots and app icons: GPT Image 2.6 costs 2 credits on Higgsfield, GPT Image 2 cost 7. */
const CHARACTER = {
  model: "gpt_image_2_6",
  params: { aspect_ratio: "1:1", quality: "high", resolution: "2k" },
  was: [{ model: "gpt_image_2", params: { aspect_ratio: "1:1", quality: "high", resolution: "2k" } }],
} satisfies Pick<GenerationJob, "model" | "params" | "was">;

export function planJobs(spec: BrandSpec): GenerationJob[] {
  const hex = spec.palette.colors.map((c) => c.hex);
  const bg = spec.palette.colors.find((c) => c.role === "background")?.hex ?? "#F7F7F5";
  const context = sentences(
    `Brand name: "${spec.name}"`,
    spec.idea && `What it is: ${spec.idea}`,
    `Audience: ${spec.audience || "general"}`,
    `Personality: ${axesLine(spec)}`,
    `Style worlds: ${describe(spec.styleUniverse.ids) || "unspecified"}`,
  );
  const jobs: GenerationJob[] = [];

  // ── Phase 1: candidates ─────────────────────────────────────────────
  for (const c of logoCandidates(spec)) {
    const ref = REFERENCES.find((r) => r.id === c.typeId);
    const vector = { model_type: "vector", colors: hex.slice(0, 3), background_color: bg, aspect_ratio: "1:1" };
    jobs.push({
      id: c.id,
      stage: "logo",
      phase: "candidates",
      model: "recraft_v4_1",
      prompt: sentences(logoPrompt(c.typeId, ref?.prompt ?? "symbol", spec, context), DIRECTIONS[c.variant % DIRECTIONS.length]),
      params: { ...vector, resolution: "1k" }, // vectors scale: 1k costs a quarter of 2k
      was: [{ model: "recraft_v4_1", params: { ...vector, resolution: "2k" } }],
    });
  }

  const mascot = mascotArchetype(spec);
  if (mascot) {
    for (let i = 0; i < MASCOT_CANDIDATES; i++) {
      jobs.push({
        id: `mascot-${i + 1}`,
        stage: "mascot",
        phase: "candidates",
        ...CHARACTER,
        prompt: sentences(
          `Original mascot character, archetype: ${describe([mascot])}`,
          context,
          `Full body, front three-quarter, clean studio background in ${bg}, palette limited to ${hex.join(", ")}`,
          spec.mascot.note,
          DIRECTIONS[i % DIRECTIONS.length],
          "No text",
        ),
      });
    }
  }

  // ── Phase 2: the kit, built on approved picks ───────────────────────
  const approved = approvedIds(spec, jobs);
  if (pendingApprovals(spec, jobs).length) return jobs;

  const iconStyle = describe(spec.appIcon.ids) || "flat";
  // The logo reaches kit jobs as the approved candidate (by job) or, for an existing logo, as a file.
  const logoRef: Pick<GenerationJob, "dependsOn" | "inputs"> = hasExistingLogo(spec) ? { inputs: [EXISTING_LOGO_PNG] } : { dependsOn: [approved.logo!] };
  jobs.push({
    id: "app-icon",
    stage: "app-icon",
    phase: "kit",
    ...CHARACTER,
    prompt: sentences(
      `Premium app icon artwork, full-bleed square that fills the whole frame edge to edge, square corners, no outer background, frame, border or tile around it, style: ${iconStyle}`,
      context,
      approved.mascot ? "Feature the supplied mascot character, large and centered" : "Use only the supplied logo mark, large and centered, its shape unchanged",
      `Strict palette ${hex.join(", ")}`,
      "One subject on a plain ground; add no other symbols, ornaments, scenery or patterns",
      "Bold silhouette readable at 32px",
      spec.appIcon.note,
      "No text, no letters",
    ),
    ...(approved.mascot ? { dependsOn: [approved.mascot] } : logoRef),
  });

  for (const appId of spec.applications) {
    const app = APPLICATIONS.find((a) => a.id === appId);
    if (!app || app.group === "digital") continue; // digital items are rendered deterministically
    designsOf(spec, app.id).slice(0, app.print ? undefined : 1).forEach((edit, i) => {
      const design = resolveDesign(app.id, edit);
      const pages = design.pattern && design.bare && ON_PRODUCT.has(app.id) ? undefined : ARTWORK_PAGES[app.id];
      jobs.push({
        id: `mockup-${designId(app.id, i)}`,
        stage: "mockup",
        phase: "kit",
        model: "seedream_v5_pro",
        prompt:
          app.id === "showcase-3d"
            ? sentences(
                "Turn the supplied flat brand board into a 3D rendered brand showcase",
                "The same bento grid of rounded tiles, now thick physical tiles seen from a gentle isometric angle, floating with soft contact shadows",
                "Keep every tile's artwork, logo, colors and text exactly as supplied; the business cards become real cards lying on their tile",
                context,
                "Clean studio light, subtle depth of field, premium Behance presentation, no extra text",
              )
            : app.print
          ? sentences(
              `Photorealistic studio product mockup of a ${app.prompt}`,
              `The first supplied images are the exact flat print artwork${pages ? ` (${pages})` : ""}: print it on the product exactly as given, same layout, colors, text and proportions`,
              ...designLines(app.id, app.prompt, design, bg),
              "Do not redraw, translate or add any graphics or text",
              context,
              "Soft daylight, premium editorial set, true-to-life materials",
            )
          : sentences(
              `Photorealistic studio product mockup of a ${app.prompt} branded with the supplied logo`,
              context,
              `Brand colors ${hex.join(", ")}`,
              "Soft daylight, premium editorial set, logo placed exactly as supplied, no extra text",
            ),
        params: { aspect_ratio: app.id === "showcase-3d" ? "4:3" : "3:4" }, // seedream_v5_pro has no 4:5
        ...logoRef,
        ...(app.print ? { artwork: designId(app.id, i) } : {}),
      });
    });
  }
  return jobs;
}
