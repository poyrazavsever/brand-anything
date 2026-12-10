import { randomUUID } from "node:crypto";
import type { GenerationJob } from "@brand-anything/core";
import type { Provider, ProviderRequest, RemoteJob } from "./types";

/** Credit prices as Higgsfield quotes them, so demo estimates look real. */
const PRICE: Record<GenerationJob["model"], number> = { recraft_v4_1: 10, gpt_image_2: 7, seedream_v5_pro: 2.5 };

const esc = (s: string) => s.replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * A stand-in provider that spends nothing: every job "finishes" after a short
 * delay with a placeholder SVG in the job's colors. For trying the studio and
 * developing the UI without a Higgsfield account (BRAND_PROVIDER=demo).
 */
export class DemoProvider implements Provider {
  readonly name = "demo";
  private jobs = new Map<string, { req: ProviderRequest; doneAt: number }>();

  constructor(private delayMs = 1500) {}

  validate() {}

  async estimate({ job }: ProviderRequest) {
    return PRICE[job.model];
  }

  async submit(req: ProviderRequest): Promise<RemoteJob> {
    const id = randomUUID();
    this.jobs.set(id, { req, doneAt: Date.now() + this.delayMs * (0.6 + Math.random() * 0.8) });
    return { id, status: "queued" };
  }

  async wait(id: string): Promise<RemoteJob> {
    const j = this.jobs.get(id);
    if (!j) return { id, status: "failed" };
    await new Promise((r) => setTimeout(r, Math.max(0, j.doneAt - Date.now())));
    return { id, status: "completed", resultUrl: `data:image/svg+xml;base64,${Buffer.from(this.picture(j.req, id)).toString("base64")}` };
  }

  private picture({ job, imageReferences }: ProviderRequest, id: string): string {
    const colors = Array.isArray(job.params.colors) ? (job.params.colors as string[]) : [];
    const bg = (job.params.background_color as string) ?? colors[0] ?? "#F4F1EA";
    const hue = parseInt(id.slice(0, 6), 16) % 360;
    const ink = colors[1] ?? "#111111";
    const accent = colors[2] ?? `hsl(${hue} 80% 55%)`;
    const shape = [
      `<circle cx="512" cy="470" r="250" fill="${accent}"/>`,
      `<rect x="282" y="240" width="460" height="460" rx="120" fill="${accent}"/>`,
      `<path d="M512 200 L790 700 L234 700 Z" fill="${accent}"/>`,
    ][parseInt(id.slice(6, 8), 16) % 3];
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
<path fill="${bg}" d="M 0 0 L 1024 0 L 1024 1024 L 0 1024 L 0 0 z"/>
${shape}
<circle cx="440" cy="450" r="34" fill="${ink}"/><circle cx="584" cy="450" r="34" fill="${ink}"/>
<text x="512" y="860" text-anchor="middle" font-family="sans-serif" font-size="56" font-weight="700" fill="${ink}">${esc(job.id)}</text>
<text x="512" y="930" text-anchor="middle" font-family="sans-serif" font-size="30" fill="${ink}">demo · ${esc(job.model)}${imageReferences.length ? " · ref" : ""}</text>
</svg>`;
  }
}
