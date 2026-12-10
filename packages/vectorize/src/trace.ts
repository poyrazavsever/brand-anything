/**
 * Raster → palette-exact SVG, for marks that image models return as PNG
 * (mascots, app icons). Every pixel is snapped to the nearest palette color,
 * speckles are voted away, then colors are traced as stacked layers along
 * pixel edges, simplified and drawn with curves where the outline is smooth.
 */
import type { BrandColor } from "@brand-anything/core";
import type { Point } from "./geometry";
import { lab, parseColor } from "./index";
import type { RasterImage } from "./png";

export interface TraceOptions {
  /** Longest side of the working grid, in pixels. Default 512. */
  size?: number;
  /** Rings smaller than this many grid pixels are dropped. Default 0.004% of the grid. */
  minArea?: number;
  /** Simplification tolerance, in grid pixels. Default 0.9. */
  tolerance?: number;
}

export function traceRaster(img: RasterImage, palette: BrandColor[], opts: TraceOptions = {}): string {
  if (!palette.length) throw new Error("İzleme için palet gerekli");
  const scale = Math.min(1, (opts.size ?? 512) / Math.max(img.width, img.height));
  const W = Math.max(1, Math.round(img.width * scale));
  const H = Math.max(1, Math.round(img.height * scale));
  const labels = quantize(img, W, H, palette);
  const clean = modeFilter(modeFilter(labels, W, H), W, H);
  const bg = borderLabel(clean, W, H);
  const minArea = opts.minArea ?? Math.max(4, W * H * 0.00004);
  const tol = opts.tolerance ?? 0.9;

  const areas = new Map<number, number>();
  for (const l of clean) areas.set(l, (areas.get(l) ?? 0) + 1);
  const order = [...areas.entries()].filter(([l]) => l >= 0 && l !== bg).sort((a, b) => b[1] - a[1]);

  const parts: string[] = [];
  if (bg >= 0) parts.push(`<rect width="${W}" height="${H}" fill="${palette[bg].hex.toUpperCase()}"/>`);
  // Stacked layers, biggest first: each layer also covers what the layers
  // above it will paint, so shapes sit on each other (no seams, and the mono
  // variant can tell a dot on a disc from a dot beside it).
  const rank = new Map<number, number>(order.map(([l], i) => [l, i]));
  order.forEach(([l], layer) => {
    const mask = new Uint8Array(W * H);
    for (let i = 0; i < mask.length; i++) mask[i] = (rank.get(clean[i]) ?? -1) >= layer ? 1 : 0;
    const d = edgeLoops(mask, W, H)
      .filter((loop) => Math.abs(area(loop)) >= minArea)
      .map((loop) => ringPath(simplifyClosed(midpoints(loop), tol)))
      .join("");
    if (d) parts.push(`<path fill="${palette[l].hex.toUpperCase()}" fill-rule="evenodd" d="${d}"/>`);
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${img.width}" height="${img.height}">${parts.join("")}</svg>`;
}

/** Box-downsamples to W×H and labels each pixel with its nearest palette index (-1 = transparent). */
function quantize(img: RasterImage, W: number, H: number, palette: BrandColor[]): Int16Array {
  const pal = palette.map((c) => lab(parseColor(c.hex)!));
  const cache = new Map<number, number>();
  const nearestIndex = (r: number, g: number, b: number) => {
    const key = (r << 16) | (g << 8) | b;
    let k = cache.get(key);
    if (k === undefined) {
      const c = lab([r, g, b]);
      let best = Infinity;
      k = 0;
      pal.forEach((q, i) => {
        const d = (c[0] - q[0]) ** 2 + (c[1] - q[1]) ** 2 + (c[2] - q[2]) ** 2;
        if (d < best) [best, k] = [d, i];
      });
      cache.set(key, k);
    }
    return k;
  };
  const out = new Int16Array(W * H);
  const fx = img.width / W;
  const fy = img.height / H;
  for (let y = 0; y < H; y++) {
    const y0 = Math.floor(y * fy);
    const y1 = Math.max(y0 + 1, Math.floor((y + 1) * fy));
    for (let x = 0; x < W; x++) {
      const x0 = Math.floor(x * fx);
      const x1 = Math.max(x0 + 1, Math.floor((x + 1) * fx));
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      for (let sy = y0; sy < y1; sy++)
        for (let sx = x0; sx < x1; sx++) {
          const o = (sy * img.width + sx) * 4;
          r += img.data[o];
          g += img.data[o + 1];
          b += img.data[o + 2];
          a += img.data[o + 3];
          n++;
        }
      out[y * W + x] = a / n < 128 ? -1 : nearestIndex(Math.round(r / n), Math.round(g / n), Math.round(b / n));
    }
  }
  return out;
}

/** A pixel takes the label most of its 3×3 neighbourhood agrees on (≥5 of 9). */
function modeFilter(src: Int16Array, W: number, H: number): Int16Array {
  const out = src.slice();
  const counts = new Map<number, number>();
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      counts.clear();
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const l = src[(y + dy) * W + x + dx];
          counts.set(l, (counts.get(l) ?? 0) + 1);
        }
      for (const [l, n] of counts) if (n >= 5) out[y * W + x] = l;
    }
  return out;
}

function borderLabel(labels: Int16Array, W: number, H: number): number {
  const counts = new Map<number, number>();
  const add = (i: number) => counts.set(labels[i], (counts.get(labels[i]) ?? 0) + 1);
  for (let x = 0; x < W; x++) add(x), add((H - 1) * W + x);
  for (let y = 0; y < H; y++) add(y * W), add(y * W + W - 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

/**
 * Closed outlines of a binary mask along pixel edges, inside on the left.
 * At a corner where two regions touch diagonally the walk turns left, so
 * they stay separate outlines.
 */
export function edgeLoops(mask: Uint8Array, W: number, H: number): Point[][] {
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && mask[y * W + x] === 1;
  const from: number[] = [];
  const to: number[] = [];
  const out = new Map<number, number[]>();
  const key = (x: number, y: number) => y * (W + 1) + x;
  const edge = (x1: number, y1: number, x2: number, y2: number) => {
    const a = key(x1, y1);
    from.push(a);
    to.push(key(x2, y2));
    const list = out.get(a);
    if (list) list.push(from.length - 1);
    else out.set(a, [from.length - 1]);
  };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!inside(x, y)) continue;
      if (!inside(x, y - 1)) edge(x + 1, y, x, y);
      if (!inside(x + 1, y)) edge(x + 1, y + 1, x + 1, y);
      if (!inside(x, y + 1)) edge(x, y + 1, x + 1, y + 1);
      if (!inside(x - 1, y)) edge(x, y, x, y + 1);
    }

  const used = new Uint8Array(from.length);
  const xy = (k: number): Point => [k % (W + 1), Math.floor(k / (W + 1))];
  const dir = (e: number): Point => {
    const [a, b] = [xy(from[e]), xy(to[e])];
    return [b[0] - a[0], b[1] - a[1]];
  };
  const loops: Point[][] = [];
  for (let s = 0; s < from.length; s++) {
    if (used[s]) continue;
    const loop: Point[] = [];
    let e = s;
    while (!used[e]) {
      used[e] = 1;
      loop.push(xy(from[e]));
      const [dx, dy] = dir(e);
      const next = (out.get(to[e]) ?? []).filter((n) => !used[n]);
      if (!next.length) break;
      // Prefer left, then straight, then right (y points down).
      const rank = (n: number) => {
        const [nx, ny] = dir(n);
        return nx === dy && ny === -dx ? 0 : nx === dx && ny === dy ? 1 : 2;
      };
      e = next.sort((a, b) => rank(a) - rank(b))[0];
    }
    if (loop.length > 2) loops.push(loop);
  }
  return loops;
}

function area(p: Point[]): number {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i];
    const [x2, y2] = p[(i + 1) % p.length];
    a += x1 * y2 - x2 * y1;
  }
  return a / 2;
}

/** Edge midpoints instead of pixel corners: stair-steps become diagonals. */
function midpoints(p: Point[]): Point[] {
  return p.map((a, i) => {
    const b = p[(i + 1) % p.length];
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  });
}

function rdp(p: Point[], eps: number): Point[] {
  if (p.length < 3) return p;
  const [a, b] = [p[0], p[p.length - 1]];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  let far = 0;
  let fd = -1;
  for (let i = 1; i < p.length - 1; i++) {
    const d = Math.abs((b[0] - a[0]) * (a[1] - p[i][1]) - (a[0] - p[i][0]) * (b[1] - a[1])) / len;
    if (d > fd) [far, fd] = [i, d];
  }
  if (fd <= eps) return [a, b];
  const left = rdp(p.slice(0, far + 1), eps);
  return [...left.slice(0, -1), ...rdp(p.slice(far), eps)];
}

function simplifyClosed(p: Point[], eps: number): Point[] {
  if (p.length < 4) return p;
  let far = 0;
  let fd = -1;
  for (let i = 1; i < p.length; i++) {
    const d = (p[i][0] - p[0][0]) ** 2 + (p[i][1] - p[0][1]) ** 2;
    if (d > fd) [far, fd] = [i, d];
  }
  const a = rdp(p.slice(0, far + 1), eps);
  const b = rdp([...p.slice(far), p[0]], eps);
  return [...a.slice(0, -1), ...b.slice(0, -1)];
}

const f = (v: number) => String(Math.round(v * 10) / 10);

/** Quadratic curves through segment midpoints where the outline bends gently; sharp corners stay sharp. */
function ringPath(p: Point[]): string {
  const n = p.length;
  if (n < 3) return "";
  const mid = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const start = mid(p[n - 1], p[0]);
  let d = `M${f(start[0])} ${f(start[1])}`;
  for (let i = 0; i < n; i++) {
    const prev = p[(i - 1 + n) % n];
    const cur = p[i];
    const next = p[(i + 1) % n];
    const u: Point = [cur[0] - prev[0], cur[1] - prev[1]];
    const v: Point = [next[0] - cur[0], next[1] - cur[1]];
    const cos = (u[0] * v[0] + u[1] * v[1]) / ((Math.hypot(...u) * Math.hypot(...v)) || 1);
    const m = mid(cur, next);
    d += cos > 0.64 // bends less than ~50°
      ? `Q${f(cur[0])} ${f(cur[1])} ${f(m[0])} ${f(m[1])}`
      : `L${f(cur[0])} ${f(cur[1])}L${f(m[0])} ${f(m[1])}`;
  }
  return d + "Z";
}
