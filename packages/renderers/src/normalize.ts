/**
 * Turns a logo SVG made in any editor (Illustrator, Figma, Inkscape…) into the
 * flat form the pipeline reads: absolute paths with solid fills, in paint
 * order, with every transform applied. Handles groups and nested transforms,
 * `<style>` classes and inline styles, inherited fills, gradients (as their
 * average color), `<use>` references, opacity and the common shapes.
 *
 * What it can't turn into filled shapes (live text, strokes, embedded
 * pictures) is reported in `lost`, so callers can fall back to a raster trace.
 */
import { parseColor, toHex } from "@brand-anything/vectorize";
import { pathOps } from "./pdf";

interface El {
  tag: string;
  attrs: Record<string, string>;
  children: El[];
  text: string;
}

type Matrix = [number, number, number, number, number, number];
const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

export interface NormalizedSvg {
  /** Flat SVG (viewBox moved to 0 0, same size), or "" when nothing fillable was found. */
  svg: string;
  /** Filled shapes written. */
  shapes: number;
  /** Content that could not be kept as filled shapes. */
  lost: { text: number; strokes: number; images: number };
  /** The first embedded PNG (`<image href="data:image/png;base64,…">`), for SVGs that only wrap a picture. */
  embeddedPng?: Uint8Array;
  /** viewBox size. */
  width: number;
  height: number;
}

const NAMED: Record<string, string> = {
  black: "#000000", white: "#FFFFFF", red: "#FF0000", green: "#008000", blue: "#0000FF", yellow: "#FFFF00",
  orange: "#FFA500", purple: "#800080", gray: "#808080", grey: "#808080", navy: "#000080", teal: "#008080",
  maroon: "#800000", olive: "#808000", silver: "#C0C0C0", lime: "#00FF00", aqua: "#00FFFF", cyan: "#00FFFF",
  fuchsia: "#FF00FF", magenta: "#FF00FF", pink: "#FFC0CB", brown: "#A52A2A", gold: "#FFD700",
};

// ── A small XML reader (enough for SVG files) ───────────────────────────

function decodeEntities(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function parseXml(src: string): El {
  const root: El = { tag: "#root", attrs: {}, children: [], text: "" };
  const stack = [root];
  const clean = src
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\?[\s\S]*?\?>/g, "")
    .replace(/<!DOCTYPE[^>[]*(\[[\s\S]*?\])?>/gi, "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_, t: string) => t.replace(/</g, "&lt;"));
  const TAG = /<(\/?)([a-zA-Z_][\w:.-]*)((?:\s+[^\s=/>]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>/g;
  let last = 0;
  for (const m of clean.matchAll(TAG)) {
    stack.at(-1)!.text += decodeEntities(clean.slice(last, m.index));
    last = m.index! + m[0].length;
    const [, close, rawTag, rawAttrs, self] = m;
    const tag = rawTag.replace(/^svg:/, "").toLowerCase();
    if (close) {
      // Pop to the matching element (tolerates small nesting mistakes).
      const i = stack.map((e) => e.tag).lastIndexOf(tag);
      if (i > 0) stack.length = i;
      continue;
    }
    const attrs: Record<string, string> = {};
    for (const a of rawAttrs.matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g))
      attrs[a[1].toLowerCase()] = decodeEntities(a[2] ?? a[3] ?? a[4] ?? "");
    const el: El = { tag, attrs, children: [], text: "" };
    stack.at(-1)!.children.push(el);
    if (!self) stack.push(el);
  }
  return root;
}

function walk(el: El, fn: (e: El) => void) {
  fn(el);
  el.children.forEach((c) => walk(c, fn));
}

// ── Styles ──────────────────────────────────────────────────────────────

type Decls = Record<string, string>;

function parseDecls(s: string): Decls {
  const out: Decls = {};
  for (const part of s.split(";")) {
    const i = part.indexOf(":");
    if (i > 0) out[part.slice(0, i).trim().toLowerCase()] = part.slice(i + 1).replace(/!important/, "").trim();
  }
  return out;
}

interface Rule {
  sel: string;
  decls: Decls;
}

function parseCss(css: string): Rule[] {
  const rules: Rule[] = [];
  for (const m of css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    const decls = parseDecls(m[2]);
    for (const sel of m[1].split(",")) rules.push({ sel: sel.trim(), decls });
  }
  return rules;
}

/** Simple selectors only: tag, .class, #id, tag.class (the forms editors write). */
function matches(sel: string, el: El): boolean {
  const m = sel.match(/^([a-z][\w-]*)?((?:[.#][\w-]+)*)$/i);
  if (!m) return false;
  if (m[1] && m[1].toLowerCase() !== el.tag) return false;
  const classes = (el.attrs.class ?? "").split(/\s+/);
  for (const part of m[2].match(/[.#][\w-]+/g) ?? []) {
    if (part[0] === "." && !classes.includes(part.slice(1))) return false;
    if (part[0] === "#" && el.attrs.id !== part.slice(1)) return false;
  }
  return !!(m[1] || m[2]);
}

const PROPS = ["fill", "fill-opacity", "opacity", "fill-rule", "stroke", "stroke-width", "display", "visibility", "color", "stop-color", "stop-opacity"];

/** Presentation attributes, then CSS rules, then the inline style. */
function styleOf(el: El, rules: Rule[]): Decls {
  const out: Decls = {};
  for (const p of PROPS) if (el.attrs[p] !== undefined) out[p] = el.attrs[p];
  for (const r of rules) if (matches(r.sel, el)) Object.assign(out, r.decls);
  if (el.attrs.style) Object.assign(out, parseDecls(el.attrs.style));
  return out;
}

// ── Geometry ────────────────────────────────────────────────────────────

const multiply = (a: Matrix, b: Matrix): Matrix => [
  a[0] * b[0] + a[2] * b[1],
  a[1] * b[0] + a[3] * b[1],
  a[0] * b[2] + a[2] * b[3],
  a[1] * b[2] + a[3] * b[3],
  a[0] * b[4] + a[2] * b[5] + a[4],
  a[1] * b[4] + a[3] * b[5] + a[5],
];

export function parseTransform(t: string | undefined): Matrix {
  let m = IDENTITY;
  for (const [, name, args] of (t ?? "").matchAll(/(\w+)\s*\(([^)]*)\)/g)) {
    const v = (args.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? []).map(Number);
    let n: Matrix = IDENTITY;
    switch (name) {
      case "matrix":
        if (v.length === 6) n = v as Matrix;
        break;
      case "translate":
        n = [1, 0, 0, 1, v[0] ?? 0, v[1] ?? 0];
        break;
      case "scale":
        n = [v[0] ?? 1, 0, 0, v[1] ?? v[0] ?? 1, 0, 0];
        break;
      case "rotate": {
        const a = ((v[0] ?? 0) * Math.PI) / 180;
        const r: Matrix = [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0];
        n = v.length >= 3 ? multiply(multiply([1, 0, 0, 1, v[1], v[2]], r), [1, 0, 0, 1, -v[1], -v[2]]) : r;
        break;
      }
      case "skewX":
        n = [1, 0, Math.tan(((v[0] ?? 0) * Math.PI) / 180), 1, 0, 0];
        break;
      case "skewY":
        n = [1, Math.tan(((v[0] ?? 0) * Math.PI) / 180), 0, 1, 0, 0];
        break;
    }
    m = multiply(m, n);
  }
  return m;
}

const f = (n: number) => String(Math.round(n * 1000) / 1000);
const len = (v: string | undefined, fallback = 0) => {
  const n = parseFloat(v ?? "");
  return Number.isFinite(n) ? n : fallback;
};

/** A shape element as path data in its own coordinates (undefined: not a fillable shape). */
function shapePath(el: El): string | undefined {
  const a = el.attrs;
  switch (el.tag) {
    case "path":
      return a.d;
    case "rect": {
      const [x, y, w, h] = [len(a.x), len(a.y), len(a.width), len(a.height)];
      if (w <= 0 || h <= 0) return undefined;
      let rx = len(a.rx, NaN);
      let ry = len(a.ry, NaN);
      if (Number.isNaN(rx)) rx = Number.isNaN(ry) ? 0 : ry;
      if (Number.isNaN(ry)) ry = rx;
      rx = Math.min(rx, w / 2);
      ry = Math.min(ry, h / 2);
      if (!rx || !ry) return `M${f(x)} ${f(y)}H${f(x + w)}V${f(y + h)}H${f(x)}Z`;
      return (
        `M${f(x + rx)} ${f(y)}H${f(x + w - rx)}A${f(rx)} ${f(ry)} 0 0 1 ${f(x + w)} ${f(y + ry)}` +
        `V${f(y + h - ry)}A${f(rx)} ${f(ry)} 0 0 1 ${f(x + w - rx)} ${f(y + h)}` +
        `H${f(x + rx)}A${f(rx)} ${f(ry)} 0 0 1 ${f(x)} ${f(y + h - ry)}` +
        `V${f(y + ry)}A${f(rx)} ${f(ry)} 0 0 1 ${f(x + rx)} ${f(y)}Z`
      );
    }
    case "circle":
    case "ellipse": {
      const [cx, cy] = [len(a.cx), len(a.cy)];
      const rx = el.tag === "circle" ? len(a.r) : len(a.rx);
      const ry = el.tag === "circle" ? len(a.r) : len(a.ry);
      if (rx <= 0 || ry <= 0) return undefined;
      return `M${f(cx - rx)} ${f(cy)}A${f(rx)} ${f(ry)} 0 1 0 ${f(cx + rx)} ${f(cy)}A${f(rx)} ${f(ry)} 0 1 0 ${f(cx - rx)} ${f(cy)}Z`;
    }
    case "polygon":
    case "polyline": {
      const v = (a.points ?? "").trim().split(/[\s,]+/).map(Number).filter(Number.isFinite);
      if (v.length < 6) return undefined;
      const pts = Array.from({ length: Math.floor(v.length / 2) }, (_, i) => `${f(v[2 * i])} ${f(v[2 * i + 1])}`);
      return `M${pts.join("L")}Z`;
    }
  }
  return undefined;
}

/** Path data → absolute path data with the matrix applied (cubic curves, arcs expanded). */
function transformPath(d: string, m: Matrix): string {
  const map = (x: number, y: number) => `${f(m[0] * x + m[2] * y + m[4])} ${f(m[1] * x + m[3] * y + m[5])}`;
  const out: string[] = [];
  for (const line of pathOps(d).split("\n")) {
    const t = line.trim().split(/\s+/);
    const op = t.at(-1);
    const n = t.slice(0, -1).map(Number);
    if (op === "m") out.push(`M${map(n[0], n[1])}`);
    else if (op === "l") out.push(`L${map(n[0], n[1])}`);
    else if (op === "c") out.push(`C${map(n[0], n[1])} ${map(n[2], n[3])} ${map(n[4], n[5])}`);
    else if (op === "h") out.push("Z");
  }
  return out.join("");
}

function blendOnWhite(hex: string, alpha: number): string {
  const c = parseColor(hex)!;
  return toHex(c.map((v) => Math.round(v * alpha + 255 * (1 - alpha))) as [number, number, number]);
}

// ── The walk ────────────────────────────────────────────────────────────

const NOT_RENDERED = new Set(["defs", "clippath", "mask", "symbol", "pattern", "lineargradient", "radialgradient", "marker", "metadata", "title", "desc", "style", "script", "filter"]);

export function normalizeSvg(src: string): NormalizedSvg {
  const doc = parseXml(src);
  const svg = doc.children.find((c) => c.tag === "svg");
  const lost = { text: 0, strokes: 0, images: 0 };
  if (!svg) return { svg: "", shapes: 0, lost, width: 0, height: 0 };

  const rules: Rule[] = [];
  const byId = new Map<string, El>();
  walk(svg, (e) => {
    if (e.tag === "style") rules.push(...parseCss(e.text));
    if (e.attrs.id) byId.set(e.attrs.id, e);
  });

  const vb = (svg.attrs.viewbox ?? "").trim().split(/[\s,]+/).map(Number);
  const [vx, vy, vw, vh] = vb.length === 4 && vb.every(Number.isFinite) ? vb : [0, 0, len(svg.attrs.width, 100), len(svg.attrs.height, 100)];

  /** A gradient's average stop color (follows href to the gradient holding the stops). */
  const gradientColor = (id: string, depth = 0): string | undefined => {
    const g = byId.get(id);
    if (!g || depth > 4) return undefined;
    const stops = g.children.filter((c) => c.tag === "stop");
    if (!stops.length) {
      const href = (g.attrs.href ?? g.attrs["xlink:href"])?.replace(/^#/, "");
      return href ? gradientColor(href, depth + 1) : undefined;
    }
    const rgbs = stops.flatMap((s) => {
      const st = styleOf(s, rules);
      const c = colorOf(st["stop-color"] ?? "#000000", st);
      return c ? [parseColor(c)!] : [];
    });
    if (!rgbs.length) return undefined;
    return toHex([0, 1, 2].map((i) => Math.round(rgbs.reduce((a, c) => a + c[i], 0) / rgbs.length)) as [number, number, number]);
  };

  function colorOf(raw: string, st: Decls): string | undefined {
    const v = raw.trim().toLowerCase();
    if (!v || v === "none" || v === "transparent") return undefined;
    if (v === "currentcolor") return colorOf(st.color ?? "#000000", {});
    const url = v.match(/^url\(\s*['"]?#([^'")\s]+)['"]?\s*\)/);
    if (url) return gradientColor(url[1]);
    if (NAMED[v]) return NAMED[v];
    const rgb = parseColor(v.startsWith("#") || v.startsWith("rgb") ? v : "");
    return rgb && rgb.every((x) => Number.isFinite(x)) ? toHex(rgb) : "#000000";
  }

  const shapes: string[] = [];
  let embeddedPng: Uint8Array | undefined;

  interface Ctx {
    m: Matrix;
    inherited: Decls;
    opacity: number;
    depth: number;
  }

  const visit = (el: El, ctx: Ctx) => {
    if (NOT_RENDERED.has(el.tag) || ctx.depth > 40) return;
    const own = styleOf(el, rules);
    if (own.display === "none" || own.visibility === "hidden") return;
    // Inherited properties (opacity is not inherited; it multiplies down the tree).
    const st: Decls = { ...ctx.inherited, ...own };
    delete st.opacity;
    const opacity = ctx.opacity * len(own.opacity, 1);
    let m = multiply(ctx.m, parseTransform(el.attrs.transform));

    if (el.tag === "use") {
      const ref = byId.get((el.attrs.href ?? el.attrs["xlink:href"] ?? "").replace(/^#/, ""));
      if (!ref) return;
      m = multiply(m, [1, 0, 0, 1, len(el.attrs.x), len(el.attrs.y)]);
      const target = ref.tag === "symbol" ? { ...ref, tag: "g" } : ref;
      visit(target, { m, inherited: st, opacity, depth: ctx.depth + 1 });
      return;
    }
    if (el.tag === "svg" && ctx.depth > 0) m = multiply(m, [1, 0, 0, 1, len(el.attrs.x), len(el.attrs.y)]);
    if (el.tag === "text" || el.tag === "tspan" || el.tag === "textpath") {
      if ((el.text + el.children.map((c) => c.text).join("")).trim()) lost.text++;
      return;
    }
    if (el.tag === "image") {
      const href = el.attrs.href ?? el.attrs["xlink:href"] ?? "";
      const data = href.match(/^data:image\/png;base64,(.+)$/)?.[1];
      if (data && !embeddedPng) embeddedPng = new Uint8Array(Buffer.from(data.replace(/\s+/g, ""), "base64"));
      lost.images++;
      return;
    }
    if (el.tag === "line") {
      if ((st.stroke ?? "none") !== "none") lost.strokes++;
      return;
    }

    const d = shapePath(el);
    if (d !== undefined) {
      const stroked = (st.stroke ?? "none") !== "none" && len(st["stroke-width"], 1) > 0;
      const fill = colorOf(st.fill ?? "#000000", st);
      const alpha = opacity * len(st["fill-opacity"], 1);
      if (stroked) lost.strokes++;
      if (fill && alpha > 0.04 && d.trim()) {
        const color = alpha < 0.98 ? blendOnWhite(fill, alpha) : fill;
        const evenOdd = (st["fill-rule"] ?? "").trim() === "evenodd";
        const path = transformPath(d, m);
        if (path) shapes.push(`<path d="${path}" fill="${color}"${evenOdd ? ' fill-rule="evenodd"' : ""}/>`);
      }
      return;
    }
    for (const c of el.children) visit(c, { m, inherited: st, opacity, depth: ctx.depth + 1 });
  };

  // Move the viewBox origin to 0,0: the rest of the pipeline assumes it.
  for (const c of svg.children) visit(c, { m: [1, 0, 0, 1, -vx, -vy], inherited: {}, opacity: 1, depth: 1 });

  const out = shapes.length
    ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f(vw)} ${f(vh)}">${shapes.join("")}</svg>`
    : "";
  return { svg: out, shapes: shapes.length, lost, embeddedPng, width: vw, height: vh };
}
