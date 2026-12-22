import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import type { GenerationJob } from "@brand-anything/core";
import { decodePng, encodePng } from "@brand-anything/vectorize";
import type { Provider, ProviderRequest, RemoteJob } from "./types";

/** Credit prices as Higgsfield quotes them, so demo estimates look real. */
const PRICE: Record<GenerationJob["model"], number> = { recraft_v4_1: 2.5, gpt_image_2: 7, gpt_image_2_6: 2, seedream_v5_pro: 2.5 };

const esc = (s: string) => s.replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * A stand-in provider that spends nothing: every job "finishes" after a short
 * delay with a placeholder in the job's colors: SVG from the vector model, PNG
 * from raster models, like the real ones. For trying the studio and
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
    const art = j.req.job.artwork ? j.req.imageReferences.filter((r) => r.endsWith(".png") && existsSync(r)) : [];
    if (art.length) return { id, status: "completed", resultUrl: `data:image/png;base64,${this.staged(art, id).toString("base64")}` };
    if (j.req.job.model !== "recraft_v4_1")
      return { id, status: "completed", resultUrl: `data:image/png;base64,${this.raster(j.req, id).toString("base64")}` };
    return { id, status: "completed", resultUrl: `data:image/svg+xml;base64,${Buffer.from(this.picture(j.req, id)).toString("base64")}` };
  }

  private look({ job }: ProviderRequest, id: string) {
    const colors = Array.isArray(job.params.colors) ? (job.params.colors as string[]) : [];
    const hue = parseInt(id.slice(0, 6), 16) % 360;
    return {
      bg: (job.params.background_color as string) ?? colors[0] ?? "#F4F1EA",
      ink: colors[1] ?? "#111111",
      accent: colors[2] ?? hsl(hue, 0.8, 0.55),
      shape: parseInt(id.slice(6, 8), 16) % 3,
    };
  }

  /**
   * A stand-in mockup that shows the real artwork: the print pages laid side
   * by side on a soft backdrop with a shadow (3:4, like the real model's output).
   */
  private staged(files: string[], id: string): Buffer {
    const [W, H] = [600, 800];
    const hue = parseInt(id.slice(0, 6), 16) % 360;
    const bg = rgb(hsl(hue, 0.25, 0.9));
    const data = new Uint8Array(W * H * 4);
    for (let i = 0; i < W * H; i++) data.set([bg[0], bg[1], bg[2], 255], i * 4);
    const pages = files.map((f) => decodePng(readFileSync(f)));
    const gap = 24;
    const box = (W - 80 - gap * (pages.length - 1)) / pages.length;
    pages.forEach((p, k) => {
      const s = Math.min(box / p.width, (H - 200) / p.height);
      const [w, h] = [Math.round(p.width * s), Math.round(p.height * s)];
      const x0 = Math.round(40 + k * (box + gap) + (box - w) / 2);
      const y0 = Math.round((H - h) / 2);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const sx = Math.min(p.width - 1, Math.floor(x / s));
          const sy = Math.min(p.height - 1, Math.floor(y / s));
          const src = (sy * p.width + sx) * 4;
          const a = p.data[src + 3] / 255;
          // shadow below the sheet, then the artwork over a white sheet (garments print on white)
          const o = ((y0 + y) * W + x0 + x) * 4;
          for (let c = 0; c < 3; c++) data[o + c] = Math.round(p.data[src + c] * a + 255 * (1 - a));
          const so = ((Math.min(H - 1, y0 + y + 10)) * W + Math.min(W - 1, x0 + x + 6)) * 4;
          if (y >= h - 10 || x >= w - 6) for (let c = 0; c < 3; c++) data[so + c] = Math.round(data[so + c] * 0.8);
        }
    });
    return encodePng({ width: W, height: H, data });
  }

  /** The same character as `picture`, painted as a 512px PNG with soft edges. */
  private raster(req: ProviderRequest, id: string): Buffer {
    const { bg, ink, accent, shape } = this.look(req, id);
    const [B, I, A] = [bg, ink, accent].map(rgb);
    const n = 512;
    const data = new Uint8Array(n * n * 4);
    const inShape = (x: number, y: number) =>
      shape === 0
        ? Math.hypot(x - 256, y - 235) < 125
        : shape === 1
          ? Math.abs(x - 256) < 115 && Math.abs(y - 235) < 115 && Math.hypot(Math.max(0, Math.abs(x - 256) - 55), Math.max(0, Math.abs(y - 235) - 55)) < 60
          : y < 350 && y > 100 && Math.abs(x - 256) < ((y - 100) / 250) * 139;
    const eye = (x: number, y: number) => Math.hypot(x - 220, y - 225) < 17 || Math.hypot(x - 292, y - 225) < 17;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        // 2×2 supersampling for anti-aliased edges, as a real render has
        const acc = [0, 0, 0];
        for (const [dx, dy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
          const [px, py] = [x + dx, y + dy];
          const c = eye(px, py) ? I : inShape(px, py) ? A : B;
          acc[0] += c[0] / 4;
          acc[1] += c[1] / 4;
          acc[2] += c[2] / 4;
        }
        data.set([Math.round(acc[0]), Math.round(acc[1]), Math.round(acc[2]), 255], (y * n + x) * 4);
      }
    return encodePng({ width: n, height: n, data });
  }

  private picture(req: ProviderRequest, id: string): string {
    const { job, imageReferences } = req;
    const { bg, ink, accent, shape: pick } = this.look(req, id);
    const shape = [
      `<circle cx="512" cy="470" r="250" fill="${accent}"/>`,
      `<rect x="282" y="240" width="460" height="460" rx="120" fill="${accent}"/>`,
      `<path d="M512 200 L790 700 L234 700 Z" fill="${accent}"/>`,
    ][pick];
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
<path fill="${bg}" d="M 0 0 L 1024 0 L 1024 1024 L 0 1024 L 0 0 z"/>
${shape}
<circle cx="440" cy="450" r="34" fill="${ink}"/><circle cx="584" cy="450" r="34" fill="${ink}"/>
<text x="512" y="860" text-anchor="middle" font-family="sans-serif" font-size="56" font-weight="700" fill="${ink}">${esc(job.id)}</text>
<text x="512" y="930" text-anchor="middle" font-family="sans-serif" font-size="30" fill="${ink}">demo · ${esc(job.model)}${imageReferences.length ? " · ref" : ""}</text>
</svg>`;
  }
}

function rgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? [...h].map((c) => c + c).join("") : h;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) || 0) as [number, number, number];
}

function hsl(h: number, s: number, l: number): string {
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const v = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(v * 255).toString(16).padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}
