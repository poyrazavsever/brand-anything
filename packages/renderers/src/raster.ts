/**
 * Rasterizes a print page to RGBA pixels: the trim area only (no bleed, no
 * crop marks), transparent where nothing is printed. Used for previews and as
 * the artwork image a mockup model is asked to print onto a product.
 *
 * Paths go through pathOps (absolute, cubic only, arcs already converted),
 * are flattened to polygons and filled with a scanline rasterizer: SS
 * sub-scanlines per pixel row, exact horizontal span coverage.
 */
import { encodePng, type RasterImage } from "@brand-anything/vectorize";
import type { Node, Page } from "./ir";
import { pathOps, roundRectOps } from "./pdf";
import { imageRect, picturePixels } from "./picture";

type Pt = [number, number];
type Matrix = [number, number, number]; // scale, dx, dy (groups only scale uniformly)

const SS = 4;

export function flatten(ops: string, m: Matrix, px: number): Pt[][] {
  const t = ops.split(/\s+/).filter(Boolean);
  const rings: Pt[][] = [];
  let ring: Pt[] = [];
  let cur: Pt = [0, 0];
  const stack: number[] = [];
  const map = (x: number, y: number): Pt => [(x * m[0] + m[1]) * px, (y * m[0] + m[2]) * px];
  const flush = () => {
    if (ring.length > 2) rings.push(ring);
    ring = [];
  };
  for (const tok of t) {
    if (tok === "m") {
      flush();
      const [y, x] = [stack.pop()!, stack.pop()!];
      cur = map(x, y);
      ring.push(cur);
    } else if (tok === "l") {
      const [y, x] = [stack.pop()!, stack.pop()!];
      cur = map(x, y);
      ring.push(cur);
    } else if (tok === "c") {
      const v = stack.splice(-6);
      const p1 = map(v[0], v[1]);
      const p2 = map(v[2], v[3]);
      const p3 = map(v[4], v[5]);
      const len = Math.hypot(p1[0] - cur[0], p1[1] - cur[1]) + Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) + Math.hypot(p3[0] - p2[0], p3[1] - p2[1]);
      const steps = Math.max(2, Math.min(64, Math.ceil(len / 2)));
      const p0 = cur;
      for (let s = 1; s <= steps; s++) {
        const k = s / steps;
        const u = 1 - k;
        ring.push([
          u * u * u * p0[0] + 3 * u * u * k * p1[0] + 3 * u * k * k * p2[0] + k * k * k * p3[0],
          u * u * u * p0[1] + 3 * u * u * k * p1[1] + 3 * u * k * k * p2[1] + k * k * k * p3[1],
        ]);
      }
      cur = p3;
    } else if (tok === "h") {
      flush();
    } else if (tok === "re") {
      const [h, w, y, x] = [stack.pop()!, stack.pop()!, stack.pop()!, stack.pop()!];
      flush();
      rings.push([map(x, y), map(x + w, y), map(x + w, y + h), map(x, y + h)]);
    } else {
      stack.push(parseFloat(tok));
    }
  }
  flush();
  return rings;
}

/** Coverage (0–1) of the polygons in each pixel, inside the given row band. */
export function fill(rings: Pt[][], evenOdd: boolean, width: number, height: number, cov: Float32Array): [number, number] {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const r of rings) for (const p of r) [minY, maxY] = [Math.min(minY, p[1]), Math.max(maxY, p[1])];
  const y0 = Math.max(0, Math.floor(minY));
  const y1 = Math.min(height, Math.ceil(maxY));
  if (y0 >= y1) return [0, 0];
  cov.fill(0, y0 * width, y1 * width);
  const edges: [number, number, number, number, number][] = []; // x0, y0, x1, y1, dir
  for (const r of rings)
    for (let i = 0; i < r.length; i++) {
      const a = r[i];
      const b = r[(i + 1) % r.length];
      if (a[1] === b[1]) continue;
      edges.push(a[1] < b[1] ? [a[0], a[1], b[0], b[1], 1] : [b[0], b[1], a[0], a[1], -1]);
    }
  const xs: [number, number][] = [];
  for (let row = y0; row < y1; row++) {
    for (let s = 0; s < SS; s++) {
      const sy = row + (s + 0.5) / SS;
      xs.length = 0;
      for (const e of edges) if (sy >= e[1] && sy < e[3]) xs.push([e[0] + ((sy - e[1]) / (e[3] - e[1])) * (e[2] - e[0]), e[4]]);
      if (xs.length < 2) continue;
      xs.sort((a, b) => a[0] - b[0]);
      let wind = 0;
      for (let i = 0; i < xs.length - 1; i++) {
        wind = evenOdd ? wind ^ 1 : wind + xs[i][1];
        if (!wind) continue;
        span(Math.max(0, xs[i][0]), Math.min(width, xs[i + 1][0]), row * width, cov);
      }
    }
  }
  return [y0, y1];
}

function span(a: number, b: number, offset: number, cov: Float32Array) {
  if (b <= a) return;
  const w = 1 / SS;
  const ia = Math.floor(a);
  const ib = Math.floor(b);
  if (ia === ib) {
    cov[offset + ia] += (b - a) * w;
    return;
  }
  cov[offset + ia] += (ia + 1 - a) * w;
  for (let x = ia + 1; x < ib; x++) cov[offset + x] += w;
  if (ib < Math.ceil(b)) cov[offset + ib] += (b - ib) * w;
}

export function hexRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? [...h].map((c) => c + c).join("") : h;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as [number, number, number];
}

/** Draws the page's trim area at `widthPx` pixels wide. */
export function rasterizePage(page: Page, widthPx: number): RasterImage {
  const px = widthPx / page.w;
  const width = Math.round(widthPx);
  const height = Math.round(page.h * px);
  const data = new Uint8Array(width * height * 4);
  const cov = new Float32Array(width * height);

  let clip: Float32Array | undefined;
  const paint = (n: Node, m: Matrix) => {
    if (n.kind === "group") {
      const inner: Matrix = [m[0] * n.scale, m[1] + n.x * m[0], m[2] + n.y * m[0]];
      const outer = clip;
      if (n.clip) {
        const mask = new Float32Array(width * height);
        fill(flatten(pathOps(n.clip), inner, px), false, width, height, mask);
        if (outer) for (let i = 0; i < mask.length; i++) mask[i] *= outer[i];
        clip = mask;
      }
      for (const c of n.children) paint(c, inner);
      clip = outer;
      return;
    }
    if (n.kind === "image") {
      const r = imageRect(n);
      const src = picturePixels(n.image);
      // clip to the node's box; nearest-neighbour sampling is plenty for previews
      const x0 = Math.max(0, Math.round((Math.max(r.x, n.x) * m[0] + m[1]) * px));
      const x1 = Math.min(width, Math.round((Math.min(r.x + r.w, n.x + n.w) * m[0] + m[1]) * px));
      const y0 = Math.max(0, Math.round((Math.max(r.y, n.y) * m[0] + m[2]) * px));
      const y1 = Math.min(height, Math.round((Math.min(r.y + r.h, n.y + n.h) * m[0] + m[2]) * px));
      for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++) {
          const o = (y * width + x) * 4;
          if (!src) {
            data.set([200, 200, 200, 255], o); // JPEG: a neutral stand-in
            continue;
          }
          const u = ((x + 0.5) / px - m[1]) / m[0];
          const v = ((y + 0.5) / px - m[2]) / m[0];
          const sx = Math.min(src.width - 1, Math.max(0, Math.floor(((u - r.x) / r.w) * src.width)));
          const sy = Math.min(src.height - 1, Math.max(0, Math.floor(((v - r.y) / r.h) * src.height)));
          const s = (sy * src.width + sx) * 4;
          const a = src.data[s + 3] / 255;
          for (let c = 0; c < 3; c++) data[o + c] = Math.round(src.data[s + c] * a + data[o + c] * (1 - a));
          data[o + 3] = Math.max(data[o + 3], src.data[s + 3]);
        }
      return;
    }
    if (!/^#[0-9a-f]{3,6}$/i.test(n.fill)) return; // "none" and the like
    let ops: string;
    let evenOdd = false;
    if (n.kind === "rect") ops = n.r ? roundRectOps(n.x, n.y, n.w, n.h, n.r) : `${n.x} ${n.y} ${n.w} ${n.h} re`;
    else {
      if (!n.d) return;
      ops = pathOps(n.d);
      evenOdd = !!n.evenOdd;
    }
    const [y0, y1] = fill(flatten(ops, m, px), evenOdd, width, height, cov);
    const [r, g, b] = hexRgb(n.fill);
    for (let i = y0 * width; i < y1 * width; i++) {
      const a = Math.min(1, cov[i]) * (clip ? Math.min(1, clip[i]) : 1);
      if (a <= 0) continue;
      const o = i * 4;
      const da = data[o + 3] / 255;
      const oa = a + da * (1 - a);
      data[o] = Math.round((r * a + data[o] * da * (1 - a)) / oa);
      data[o + 1] = Math.round((g * a + data[o + 1] * da * (1 - a)) / oa);
      data[o + 2] = Math.round((b * a + data[o + 2] * da * (1 - a)) / oa);
      data[o + 3] = Math.round(oa * 255);
    }
  };
  for (const n of page.nodes) paint(n, [1, 0, 0]);
  return { width, height, data };
}

/** PNG of the page's trim area, longest side `maxPx` pixels. */
export function pageToPng(page: Page, maxPx = 1600): Buffer {
  const widthPx = page.w >= page.h ? maxPx : (maxPx * page.w) / page.h;
  return encodePng(rasterizePage(page, widthPx));
}
