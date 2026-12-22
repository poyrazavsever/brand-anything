/**
 * A logo or mascot SVG as drawable nodes, so templates can place it at any
 * size. Reads the flat SVGs our pipeline writes (path/rect/circle/ellipse/
 * polygon with solid fills, optional translate).
 */
import { parseColor, toHex } from "@brand-anything/vectorize";
import type { Node } from "./ir";

export interface Mark {
  /** viewBox origin and size, in the SVG's own units. */
  x: number;
  y: number;
  w: number;
  h: number;
  nodes: Node[];
}

const ELEMENT = /<(path|rect|circle|ellipse|polygon)\b[^>]*?\/?>/g;
const attr = (el: string, name: string) => el.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
const num = (el: string, name: string) => parseFloat(attr(el, name) ?? "0") || 0;
const f = (n: number) => String(Math.round(n * 1000) / 1000);

/** An ellipse as four cubic arcs. */
export function ellipsePath(cx: number, cy: number, rx: number, ry: number): string {
  const k = 0.5522847498;
  const [ox, oy] = [rx * k, ry * k];
  return (
    `M${f(cx - rx)} ${f(cy)}` +
    `C${f(cx - rx)} ${f(cy - oy)} ${f(cx - ox)} ${f(cy - ry)} ${f(cx)} ${f(cy - ry)}` +
    `C${f(cx + ox)} ${f(cy - ry)} ${f(cx + rx)} ${f(cy - oy)} ${f(cx + rx)} ${f(cy)}` +
    `C${f(cx + rx)} ${f(cy + oy)} ${f(cx + ox)} ${f(cy + ry)} ${f(cx)} ${f(cy + ry)}` +
    `C${f(cx - ox)} ${f(cy + ry)} ${f(cx - rx)} ${f(cy + oy)} ${f(cx - rx)} ${f(cy)}Z`
  );
}

function fillOf(el: string): string | undefined {
  const raw = attr(el, "style")?.match(/fill\s*:\s*([^;]+)/)?.[1]?.trim() ?? attr(el, "fill") ?? "#000000";
  if (raw === "none" || raw.startsWith("url(")) return undefined;
  const rgb = parseColor(raw);
  return rgb ? toHex(rgb) : undefined;
}

export function markFromSvg(svg: string): Mark {
  const vb = svg.match(/viewBox="\s*([-\d.]+)[\s,]+([-\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*"/);
  const [x, y, w, h] = vb
    ? vb.slice(1).map(Number)
    : [0, 0, parseFloat(attr(svg, "width") ?? "100"), parseFloat(attr(svg, "height") ?? "100")];
  const nodes: Node[] = [];
  for (const m of svg.matchAll(ELEMENT)) {
    const el = m[0];
    const fill = fillOf(el);
    if (!fill) continue;
    const evenOdd = /fill-rule="evenodd"|fill-rule\s*:\s*evenodd/.test(el);
    let node: Node | undefined;
    switch (m[1]) {
      case "path":
        node = { kind: "path", d: attr(el, "d") ?? "", fill, evenOdd };
        break;
      case "rect":
        node = { kind: "rect", x: num(el, "x"), y: num(el, "y"), w: num(el, "width"), h: num(el, "height"), fill, r: num(el, "rx") || undefined };
        break;
      case "circle":
        node = { kind: "path", d: ellipsePath(num(el, "cx"), num(el, "cy"), num(el, "r"), num(el, "r")), fill };
        break;
      case "ellipse":
        node = { kind: "path", d: ellipsePath(num(el, "cx"), num(el, "cy"), num(el, "rx"), num(el, "ry")), fill };
        break;
      case "polygon": {
        const v = (attr(el, "points") ?? "").trim().split(/[\s,]+/).map(Number);
        const pts = Array.from({ length: Math.floor(v.length / 2) }, (_, i) => `${f(v[2 * i])} ${f(v[2 * i + 1])}`);
        node = { kind: "path", d: `M${pts.join("L")}Z`, fill, evenOdd };
        break;
      }
    }
    const t = attr(el, "transform")?.match(/translate\(\s*([-\d.eE]+)(?:[\s,]+([-\d.eE]+))?\s*\)/);
    const [tx, ty] = t ? [parseFloat(t[1]), parseFloat(t[2] ?? "0")] : [0, 0];
    if (node) nodes.push(tx || ty ? { kind: "group", x: tx, y: ty, scale: 1, children: [node] } : node);
  }
  return { x, y, w, h, nodes };
}

/**
 * The mark scaled to fit inside the box (keeping its proportions), aligned
 * within it. Returns the group and the area it actually covers.
 */
export function placeMark(
  mark: Mark,
  box: { x: number; y: number; w: number; h: number },
  align: { x?: "start" | "center" | "end"; y?: "start" | "center" | "end" } = {},
): { node: Node; x: number; y: number; w: number; h: number } {
  const s = Math.min(box.w / mark.w, box.h / mark.h);
  const [w, h] = [mark.w * s, mark.h * s];
  const at = (a: "start" | "center" | "end" | undefined, start: number, room: number) => (a === "start" ? start : a === "end" ? start + room : start + room / 2);
  const x = at(align.x, box.x, box.w - w);
  const y = at(align.y, box.y, box.h - h);
  return { node: { kind: "group", x: x - mark.x * s, y: y - mark.y * s, scale: s, children: mark.nodes }, x, y, w, h };
}

/**
 * The symbol of a horizontal lockup (symbol left, name right), or undefined
 * when there is no clear one. Deliberately strict: a gap splits the shapes, the
 * left part is about square and clearly taller than everything right of it, so
 * the first letter of a wordmark never passes for a symbol.
 */
export function symbolOf(mark: Mark): Mark | undefined {
  const parts = mark.nodes.map((n) => ({ n, b: trimMark({ ...mark, nodes: [n] }) })).sort((p, q) => p.b.x - q.b.x);
  let right = -Infinity;
  for (let i = 0; i < parts.length; i++) {
    if (i && parts[i].b.x > right) {
      // Paint order matters, so keep the original order of the nodes.
      const pick = (ps: typeof parts) => trimMark({ ...mark, nodes: mark.nodes.filter((n) => ps.some((p) => p.n === n)) });
      const [left, rest] = [pick(parts.slice(0, i)), pick(parts.slice(i))];
      const ratio = left.w / left.h;
      return ratio > 0.6 && ratio < 1.5 && left.h > rest.h * 1.3 && rest.w > left.w ? left : undefined;
    }
    right = Math.max(right, parts[i].b.x + parts[i].b.w);
  }
  return undefined;
}

/** Tight bounds of the mark's drawn content, so placement ignores empty margins. */
export function trimMark(mark: Mark): Mark {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  const visit = (nodes: Node[], ox: number, oy: number, s: number) => {
    for (const n of nodes) {
      if (n.kind === "group") visit(n.children, ox + n.x * s, oy + n.y * s, s * n.scale);
      else if (n.kind === "rect") {
        x0 = Math.min(x0, ox + n.x * s);
        y0 = Math.min(y0, oy + n.y * s);
        x1 = Math.max(x1, ox + (n.x + n.w) * s);
        y1 = Math.max(y1, oy + (n.y + n.h) * s);
      } else if (n.kind === "path") {
        const nums = (n.d.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? []).map(Number);
        // Absolute paths only (what our pipeline writes); control points may overshoot slightly.
        for (let i = 0; i + 1 < nums.length; i += 2) {
          x0 = Math.min(x0, ox + nums[i] * s);
          x1 = Math.max(x1, ox + nums[i] * s);
          y0 = Math.min(y0, oy + nums[i + 1] * s);
          y1 = Math.max(y1, oy + nums[i + 1] * s);
        }
      }
    }
  };
  if (mark.nodes.some((n) => n.kind === "path" && /[a-df-y]/.test(n.d))) return mark; // relative commands: keep the viewBox
  visit(mark.nodes, 0, 0, 1);
  if (!isFinite(x0) || x1 <= x0 || y1 <= y0) return mark;
  // Never grow past the viewBox (control points can overshoot it).
  x0 = Math.max(x0, mark.x);
  y0 = Math.max(y0, mark.y);
  x1 = Math.min(x1, mark.x + mark.w);
  y1 = Math.min(y1, mark.y + mark.h);
  return { ...mark, x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
