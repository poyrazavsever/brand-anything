/**
 * Brand patterns: repeats built from the brand's own mark, name and palette.
 * Every pattern tiles without a seam (left meets right, top meets bottom), so
 * the same drawing works as a cut sheet, a mug wrap or a fabric repeat.
 */
import type { PatternId } from "@brand-anything/core";
import type { Node } from "./ir";
import { ellipsePath, symbolOf, trimMark, type Mark } from "./mark";
import { pathOps, roundRectOps } from "./pdf";
import { contrast, mix, on, text, type Ctx } from "./templates";

export interface PatternOptions {
  id: PatternId;
  ground: string;
  w: number;
  h: number;
  tone: "soft" | "bold";
  /** 1 = as designed; bigger number, bigger motif. */
  density?: number;
  /** The sheet itself repeats (fabric, wraps): nothing may be cut at its edges. */
  repeat?: boolean;
  /** false = no brand mark inside the pattern (there is one on top of it): plain discs instead. */
  marks?: boolean;
}

type P = [number, number];
const poly = (pts: P[]) => `M${pts.map((p) => p.map(f).join(" ")).join("L")}Z`;
const oval = (cx: number, cy: number, r: number) => ellipsePath(cx, cy, r, r);

/** Deterministic 0–1 per cell. */
const rnd = (i: number, j: number, k = 0) => {
  let h = Math.imul(i + 1, 374761393) + Math.imul(j + 1, 668265263) + Math.imul(k + 1, 2147483629);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const mod = (a: number, n: number) => ((a % n) + n) % n;
const f = (n: number) => String(Math.round(n * 1000) / 1000);

/** The path run through a point mapping (arcs and shorthands resolved first). */
function mapOps(ops: string, map: (x: number, y: number) => P): string {
  const out: string[] = [];
  const st: number[] = [];
  const pair = (i: number) => map(st[i], st[i + 1]).map(f).join(" ");
  for (const t of ops.split(/\s+/).filter(Boolean)) {
    if (t === "m" || t === "l") out.push((t === "m" ? "M" : "L") + pair(0));
    else if (t === "c") out.push(`C${pair(0)} ${pair(2)} ${pair(4)}`);
    else if (t === "h") out.push("Z");
    else {
      st.push(parseFloat(t));
      continue;
    }
    st.length = 0;
  }
  return out.join("");
}

/** Every shape of a mark as paths in a unit box around (0, 0), turned by `deg`. */
function motif(mark: Mark, deg: number): { d: string; fill: string; evenOdd?: boolean }[] {
  const s = 1000 / Math.hypot(mark.w, mark.h);
  const [c, n] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  const out: { d: string; fill: string; evenOdd?: boolean }[] = [];
  const visit = (nodes: Node[], k: number, ox: number, oy: number) => {
    for (const e of nodes) {
      if (e.kind === "group") visit(e.children, k * e.scale, ox + e.x * k, oy + e.y * k);
      else if (e.kind !== "image") {
        const ops = e.kind === "path" ? pathOps(e.d) : roundRectOps(e.x, e.y, e.w, e.h, e.r ?? 0);
        const d = mapOps(ops, (x, y) => {
          const [u, v] = [(ox + x * k - mark.x - mark.w / 2) * s, (oy + y * k - mark.y - mark.h / 2) * s];
          return [u * c - v * n, u * n + v * c];
        });
        out.push({ d, fill: e.fill, evenOdd: e.kind === "path" ? e.evenOdd : undefined });
      }
    }
  };
  visit(mark.nodes, 1, 0, 0);
  return out;
}

/** Palette colors that show on the ground, the most natural partner first. */
function partners(ctx: Ctx, ground: string): string[] {
  const all = [ctx.c.primary, ctx.base.bg, ctx.c.accent, ctx.base.ink, ...ctx.spec.palette.colors.map((c) => c.hex.toUpperCase())];
  const seen = [...new Set(all)].filter((c) => contrast(c, ground) >= 1.3);
  return seen.length ? seen : [on(ctx, ground)];
}

/** The motif a repeat is made of: the symbol, the mascot or, for a plain wordmark, the initials. */
function patternMark(ctx: Ctx, color: string, own: boolean): Mark {
  if (own && ctx.base.fixed) return ctx.base.fixed;
  const mono = ctx.mono(color);
  const symbol = symbolOf(mono) ?? (mono.w / mono.h < 1.9 ? mono : undefined);
  if (symbol) return symbol;
  const letters = ctx.spec.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => [...w][0].toLocaleUpperCase("tr")).join("") || "•";
  return trimMark({ x: 0, y: 0, w: 400, h: 200, nodes: [text(ctx, letters, { font: ctx.display, size: 100, x: 200, y: 140, fill: color, anchor: "middle" })] });
}

/** The pattern filling (0, 0)–(w, h). Shapes may cross the edges: clip it. */
export function patternNodes(ctx: Ctx, o: PatternOptions): Node[] {
  const { w, h, ground } = o;
  const ink = on(ctx, ground);
  const soft = o.tone === "soft";
  const colors = soft ? [mix(ink, ground, 0.16), mix(ink, ground, 0.1), mix(ink, ground, 0.22)] : partners(ctx, ground);
  const at = (i: number) => colors[mod(i, colors.length)];
  // Motif size follows the sheet, but never outgrows a narrow strip.
  const cell = Math.min((Math.sqrt(w * h) / 5) * (o.density ?? 1), Math.min(w, h) * 0.95);
  const even = (n: number) => Math.max(2, 2 * Math.round(n / 2));
  const cols = even(w / cell);
  const rows = h / cell < 1.5 ? 1 : even(h / cell);
  const [cw, ch] = [w / cols, h / rows];
  const u = Math.min(cw, ch);
  const nodes: Node[] = [];
  const path = (d: string, fill: string, evenOdd?: boolean) => nodes.push({ kind: "path", d, fill, evenOdd });
  const cache = new Map<string, Node[]>();
  const stamp = (cx: number, cy: number, size: number, color: string, deg = 0) => {
    if (o.marks === false) return path(oval(cx, cy, size * 0.42), color);
    const key = `${color}:${deg}`;
    let shapes = cache.get(key);
    if (!shapes) cache.set(key, (shapes = motif(patternMark(ctx, color, !soft), deg).map((s) => ({ kind: "path", ...s }))));
    nodes.push({ kind: "group", x: cx, y: cy, scale: size / 1000, children: shapes });
  };
  const cells = (each: (i: number, j: number, a: number, b: number) => void) => {
    for (let j = -1; j <= rows; j++) for (let i = -1; i <= cols; i++) each(i, j, mod(i, cols), mod(j, rows));
  };

  switch (o.id) {
    case "repeat":
      cells((i, j, a, b) => stamp((i + 0.5) * cw, (j + (rows > 1 && a % 2 ? 1 : 0.5)) * ch, u * 0.7, soft ? colors[0] : at(a % 2 && colors.length > 1 ? 1 : 0), 0 * b));
      break;
    case "scatter":
      cells((i, j, a, b) => {
        const [r1, r2, r3, r4] = [rnd(a, b), rnd(a, b, 1), rnd(a, b, 2), rnd(a, b, 3)];
        stamp((i + 0.3 + r1 * 0.4) * cw, (j + 0.3 + r2 * 0.4) * ch, u * (0.5 + r3 * 0.42), at(Math.floor(r4 * 3)), Math.floor(r1 * 12) * 30);
        if (r3 < 0.7) path(oval((i + r4) * cw, (j + 0.02 + r3 * 0.06) * ch, u * 0.045), at(a + b));
      });
      break;
    case "checker":
      cells((i, j, a, b) => {
        const dark = (a + b) % 2 === 0;
        if (dark) nodes.push({ kind: "rect", x: i * cw, y: j * ch, w: cw + 0.02, h: ch + 0.02, fill: at(0) });
        stamp((i + 0.5) * cw, (j + 0.5) * ch, u * 0.62, dark ? ground : at(0));
      });
      break;
    case "name": {
      const lines = rows > 1 ? even(rows * 1.15) : 1;
      const lh = h / lines;
      const label = `${ctx.spec.name}   `;
      const size = lh * 0.62;
      const wide = ctx.o.measure(label, ctx.display, size) || 1;
      const n = Math.max(1, Math.round(w / wide));
      const fit = (size * (w / n)) / wide;
      const s = Math.min(fit, lh * 0.95);
      for (let j = 0; j < lines; j++)
        for (let i = -1; i <= n; i++) {
          const x = ((i + (j % 2 ? 0.5 : 0)) * w) / n;
          nodes.push(text(ctx, ctx.spec.name, { font: ctx.display, size: s, x, y: (j + 0.5) * lh + s * 0.35, fill: soft ? at(j) : at(j % 3 === 1 ? 1 : 0) }));
        }
      break;
    }
    case "oversize": {
      if (o.repeat) {
        // Whole marks, one per side of a wrap, staggered on fabric.
        const n = Math.max(1, Math.round(w / h));
        const s = Math.min(w / n, h) * Math.min(0.95, 0.86 * (o.density ?? 1));
        for (let i = 0; i < n; i++) stamp(((i + 0.5) * w) / n, h / 2, s, colors[0], -12);
        break;
      }
      const size = Math.max(w, h) * 1.05 * (o.density ?? 1);
      stamp(w * 0.72, h * 0.6, size, colors[0], -12);
      break;
    }
    case "arcs":
      cells((i, j, a, b) => {
        const [r, c] = [Math.floor(rnd(a, b) * 6), at(Math.floor(rnd(a, b, 1) * 3))];
        const [x, y] = [i * cw, j * ch];
        if (r === 5) return stamp(x + cw / 2, y + ch / 2, u * 0.68, c);
        if (r === 4) return void path(oval(x + cw / 2, y + ch / 2, u * 0.3), c);
        // A quarter disc in one of the four corners.
        const [cx, cy, sx, sy] = [x + (r % 2 ? cw : 0), y + (r > 1 ? ch : 0), r % 2 ? -cw : cw, r > 1 ? -ch : ch];
        const k = 0.5523;
        path(`M${f(cx)} ${f(cy)}L${f(cx + sx)} ${f(cy)}C${f(cx + sx)} ${f(cy + sy * k)} ${f(cx + sx * k)} ${f(cy + sy)} ${f(cx)} ${f(cy + sy)}Z`, c);
      });
      break;
    case "confetti":
      cells((i, j, a, b) => {
        for (let k = 0; k < 3; k++) {
          const [x, y] = [(i + rnd(a, b, k * 5)) * cw, (j + rnd(a, b, k * 5 + 1)) * ch];
          const [s, c, t] = [u * (0.1 + rnd(a, b, k * 5 + 2) * 0.12), at(Math.floor(rnd(a, b, k * 5 + 3) * 4)), rnd(a, b, k * 5 + 4) * Math.PI * 2];
          const spin = ([p, q]: P): P => [x + p * Math.cos(t) - q * Math.sin(t), y + p * Math.sin(t) + q * Math.cos(t)];
          if (k === 0) path(oval(x, y, s * 0.7), c);
          else if (k === 1) path(poly(([[-s * 1.5, -s * 0.3], [s * 1.5, -s * 0.3], [s * 1.5, s * 0.3], [-s * 1.5, s * 0.3]] as P[]).map(spin)), c);
          else path(poly(([[0, -s], [s * 0.9, s * 0.6], [-s * 0.9, s * 0.6]] as P[]).map(spin)), c);
        }
      });
      break;
    case "terrazzo":
      cells((i, j, a, b) => {
        for (let k = 0; k < 2; k++) {
          const [x, y] = [(i + rnd(a, b, k * 9)) * cw, (j + rnd(a, b, k * 9 + 1)) * ch];
          const s = u * (k ? 0.13 : 0.32) * (0.7 + rnd(a, b, k * 9 + 2) * 0.6);
          const pts: P[] = [];
          for (let q = 0; q < 6; q++) {
            const t = ((q + rnd(a, b, k * 9 + 3 + q) * 0.6) / 6) * Math.PI * 2;
            const r = s * (0.65 + rnd(b, a, k * 9 + 3 + q) * 0.5);
            pts.push([x + r * Math.cos(t), y + r * Math.sin(t)]);
          }
          path(poly(pts), at(Math.floor(rnd(a, b, k * 9 + 8) * 4)));
        }
      });
      break;
    case "stripes": {
      const lean = Math.max(1, Math.round(h / cw)) * cw;
      for (let i = -Math.ceil(lean / cw) - 1; i <= cols; i++) {
        const x = i * cw;
        path(poly([[x + lean, 0], [x + lean + cw * 0.42, 0], [x + cw * 0.42, h], [x, h]]), at(0));
        if (colors.length > 1) path(poly([[x + lean + cw * 0.56, 0], [x + lean + cw * 0.66, 0], [x + cw * 0.66, h], [x + cw * 0.56, h]]), at(1));
      }
      break;
    }
    case "bands":
      for (let j = 0; j < Math.max(1, rows); j++) {
        const y = j * ch;
        [[0.08, 0.34, 0], [0.5, 0.1, 1], [0.7, 0.05, 2]].forEach(([p, t, c]) => nodes.push({ kind: "rect", x: 0, y: y + p * ch, w, h: t * ch, fill: at(c) }));
      }
      break;
    case "zigzag":
    case "waves": {
      const n = Math.max(1, Math.round(rows * 1.3));
      const lh = h / n;
      const amp = lh * 0.24;
      const steps = o.id === "waves" ? 16 : 2;
      const line = (i: number, base: number): P => {
        const t = i / steps;
        const v = o.id === "waves" ? Math.sin(t * Math.PI * 2) : i % 2 ? 1 : -1;
        return [t * cw, base + v * amp];
      };
      for (let j = -1; j <= n; j++) {
        const pts = (y: number) => Array.from({ length: (cols + 2) * steps + 1 }, (_, i) => line(i - steps, y));
        path(poly([...pts((j + 0.36) * lh), ...pts((j + 0.36) * lh + lh * 0.3).reverse()]), at(mod(j, n) % 2 && n % 2 === 0 ? 1 : 0));
      }
      break;
    }
    case "dots":
      cells((i, j, a, b) => {
        path(oval((i + 0.5) * cw, (j + 0.5) * ch, u * 0.23), at(0));
        path(oval(i * cw, j * ch, u * ((a + b) % 2 ? 0.08 : 0.13)), at(1));
      });
      break;
    case "grid":
      for (let i = 0; i <= cols; i++) nodes.push({ kind: "rect", x: i * cw - u * 0.03, y: 0, w: u * 0.06, h, fill: at(i % 2) });
      for (let j = 0; j <= rows; j++) nodes.push({ kind: "rect", x: 0, y: j * ch - u * 0.03, w, h: u * 0.06, fill: at(j % 2) });
      cells((i, j, a, b) => { if ((a + b) % 2 === 0) stamp((i + 0.5) * cw, (j + 0.5) * ch, u * 0.5, at(0)); });
      break;
  }
  return nodes;
}

/** The pattern cut to a shape (the whole sheet by default). */
export const patternGroup = (ctx: Ctx, o: PatternOptions & { x?: number; y?: number; clip?: string }): Node => ({
  kind: "group",
  x: o.x ?? 0,
  y: o.y ?? 0,
  scale: 1,
  clip: o.clip ?? `M0 0L${f(o.w)} 0L${f(o.w)} ${f(o.h)}L0 ${f(o.h)}Z`,
  children: patternNodes(ctx, o),
});
