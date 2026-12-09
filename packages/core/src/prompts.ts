import type { BrandSpec } from "./spec";
import { REFERENCES } from "./references";
import { APPLICATIONS } from "./catalog";

export type JobModel = "recraft_v4_1" | "gpt_image_2" | "seedream_v5_pro";

export interface GenerationJob {
  id: string;
  stage: "logo" | "mascot" | "app-icon" | "mockup";
  model: JobModel;
  prompt: string;
  params: Record<string, unknown>;
  dependsOn?: string[];
}

const titles = (ids: string[]) =>
  REFERENCES.filter((r) => ids.includes(r.id)).map((r) => `${r.title} (${r.blurb})`).join("; ");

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

/**
 * Turns a finished brand spec into the ordered list of provider jobs.
 * Agents (Claude Code / Codex / Antigravity) and the CLI execute this plan;
 * it is the single orchestration contract.
 */
export function planJobs(spec: BrandSpec): GenerationJob[] {
  const hex = spec.palette.colors.map((c) => c.hex);
  const bg = spec.palette.colors.find((c) => c.role === "background")?.hex ?? "#F7F7F5";
  const context = `Brand: ${spec.idea || spec.name}. Audience: ${spec.audience || "general"}. Personality: ${axesLine(spec)}. Style worlds: ${titles(spec.styleUniverse.ids) || "unspecified"}.`;
  const jobs: GenerationJob[] = [];

  const logoTypes = spec.logoType.ids.length ? spec.logoType.ids : ["lt-symbol"];
  logoTypes.slice(0, 3).forEach((lt, i) => {
    const ref = REFERENCES.find((r) => r.id === lt);
    jobs.push({
      id: `logo-${i + 1}`,
      stage: "logo",
      model: "recraft_v4_1",
      prompt: `${ref?.title ?? "Symbol"} logo mark. ${context} One concrete ownable silhouette, single idea, scalable to 16px. ${spec.logoType.note} Flat vector design, clean lines, no shadows, no texture, no text.`,
      params: { model_type: "vector", colors: hex.slice(0, 3), background_color: bg, aspect_ratio: "1:1", resolution: "2k" },
    });
  });

  const mascot = spec.mascot.ids.find((id) => id !== "ms-none");
  if (mascot) {
    jobs.push({
      id: "mascot",
      stage: "mascot",
      model: "gpt_image_2",
      prompt: `Original mascot character, archetype: ${titles([mascot])}. ${context} Full body, front three-quarter, clean studio background in ${bg}, palette limited to ${hex.join(", ")}. ${spec.mascot.note} No text.`,
      params: { aspect_ratio: "1:1", quality: "high", resolution: "2k" },
    });
  }

  const iconStyle = titles(spec.appIcon.ids) || "flat";
  jobs.push({
    id: "app-icon",
    stage: "app-icon",
    model: "gpt_image_2",
    prompt: `Premium app icon, single rounded-square squircle tile centered on plain dark background, tile fills 70% of frame, style: ${iconStyle}. ${context} Strict palette ${hex.join(", ")}. Bold silhouette readable at 64px. ${spec.appIcon.note} No text, no letters.`,
    params: { aspect_ratio: "1:1", quality: "high", resolution: "2k" },
    dependsOn: mascot ? ["mascot"] : ["logo-1"],
  });

  for (const appId of spec.applications) {
    const app = APPLICATIONS.find((a) => a.id === appId);
    if (!app || app.group === "digital") continue; // digital items are rendered deterministically
    jobs.push({
      id: `mockup-${app.id}`,
      stage: "mockup",
      model: "seedream_v5_pro",
      prompt: `Photorealistic studio product mockup of a ${app.name} branded with the supplied logo, ${context} Brand colors ${hex.join(", ")}. Soft daylight, premium editorial set, logo placed exactly as supplied, no extra text.`,
      params: { aspect_ratio: "4:5" },
      dependsOn: ["logo-1"],
    });
  }
  return jobs;
}
