import type { GenerationJob } from "./prompts";
import { REFERENCES, type ReferenceCategory, type ReferenceCard } from "./references";

/**
 * Preview images for the reference library, made once by the maintainers
 * (`pnpm ba refs`) and shipped with the studio. Prompts come from each card's
 * English `prompt` and its swatch; the Turkish title and blurb never go in.
 * Every image shows an invented example, never a real brand.
 */

/** Medium quality at 1k: plenty for a card tile, about a third of the price of high. */
export const REFERENCE_IMAGE_PARAMS = { aspect_ratio: "4:3", quality: "medium", resolution: "1k" } as const;

const SCENE: Record<ReferenceCategory, (style: string, colors: string) => string> = {
  "style-universe": (s, c) =>
    `Brand identity moodboard in this visual style: ${s}. A tidy flat-lay of brand pieces for an invented brand: a simple logo mark, colour swatch chips, a type specimen card, a small package and a phone showing an app screen. Palette ${c}.`,
  "logo-type": (s, c) =>
    `One example logo in this logo style: ${s}. The logo is for an invented brand called "Kora", centered alone on a plain background, clean vector look, generous margins. Palette ${c}.`,
  mascot: (s, c) =>
    `One brand mascot character of this kind: ${s}. Full body, friendly pose, centered on a plain soft background, clean flat illustration ready for stickers. Palette ${c}.`,
  "app-icon": (s, c) =>
    `One app icon in this style: ${s}. A single rounded-square app icon with a simple abstract symbol, centered on a plain soft background with a gentle shadow. Palette ${c}.`,
  "ui-style": (s, c) =>
    `Product UI in this interface style: ${s}. A landing page hero on a desktop browser screen with a matching phone screen beside it, straight-on view. Palette ${c}.`,
};

const RULES = "Original design, no real brands, no logos of existing companies, no watermark. Any small text is simple placeholder lines; only short words may be legible.";

export function referenceImagePrompt(card: ReferenceCard): string {
  return `${SCENE[card.category](card.prompt, card.swatch.join(", "))} ${RULES}`;
}

export function referenceImageJob(card: ReferenceCard): GenerationJob {
  return {
    id: card.id,
    stage: "reference",
    phase: "kit",
    model: "gpt_image_2",
    prompt: referenceImagePrompt(card),
    params: { ...REFERENCE_IMAGE_PARAMS },
  };
}

/** Jobs for the chosen cards: by id, by category, or all. */
export function referenceImageJobs(filter: { ids?: string[]; categories?: ReferenceCategory[] } = {}): GenerationJob[] {
  const unknown = filter.ids?.filter((id) => !REFERENCES.some((c) => c.id === id)) ?? [];
  if (unknown.length) throw new Error(`Bilinmeyen referans: ${unknown.join(", ")}`);
  // "No mascot" is a choice, not a look: it keeps its drawn card.
  return REFERENCES.filter((c) => c.id !== "ms-none" && (!filter.ids?.length || filter.ids.includes(c.id)) && (!filter.categories?.length || filter.categories.includes(c.category))).map(referenceImageJob);
}
