/**
 * Just enough SVG geometry to know what lies under what: shapes are read in
 * paint order, flattened to polygons and scan-filled onto a coarse grid.
 * Handles the flat output vector models return (path/rect/circle/ellipse/
 * polygon, absolute or relative commands, `translate` transforms).
 */

export type Point = [number, number];

export interface Shape {
  /** Where the element sits in the SVG string. */
  start: number;
  end: number;
  /** Raw fill value, as written. */
  fill?: string;
  evenOdd: boolean;
  rings: Point[][];
}

const SHAPE = /<(path|rect|circle|ellipse|polygon)\b[^>]*?\/?>/g;

const attr = (el: string, name: string) => el.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
const num = (el: string, name: string, fallback = 0) => {
  const v = attr(el, name);
  return v === undefined ? fallback : parseFloat(v);
};

function translate(el: string): Point {
  const m = attr(el, "transform")?.match(/translate\(\s*([-\d.eE]+)(?:[\s,]+([-\d.eE]+))?\s*\)/);
  return m ? [parseFloat(m[1]), parseFloat(m[2] ?? "0")] : [0, 0];
}

function fillOf(el: string): string | undefined {
  const style = attr(el, "style")?.match(/fill\s*:\s*([^;]+)/)?.[1]?.trim();
  return style ?? attr(el, "fill");
}

function ellipse(cx: number, cy: number, rx: number, ry: number): Point[] {
  return Array.from({ length: 32 }, (_, i) => {
    const a = (i / 32) * Math.PI * 2;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)] as Point;
  });
}

const STEPS = 8;
function cubic(p0: Point, p1: Point, p2: Point, p3: Point, out: Point[]) {
  for (let i = 1; i <= STEPS; i++) {
    const t = i / STEPS;
    const u = 1 - t;
    out.push([
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ]);
  }
}
function quad(p0: Point, p1: Point, p2: Point, out: Point[]) {
  for (let i = 1; i <= STEPS; i++) {
    const t = i / STEPS;
    const u = 1 - t;
    out.push([u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]);
  }
}

/** Flattens path data to closed polygons. Arcs become straight lines (good enough for coverage). */
export function pathRings(d: string): Point[][] {
  const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? [];
  const rings: Point[][] = [];
  let ring: Point[] = [];
  let cur: Point = [0, 0];
  let start: Point = [0, 0];
  let ctrl: Point | undefined; // last control point, for S/T
  let cmd = "";
  let i = 0;
  const n = () => parseFloat(tokens[i++]);
  const close = () => {
    if (ring.length > 2) rings.push(ring);
    ring = [];
  };
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i])) cmd = tokens[i++];
    const rel = cmd === cmd.toLowerCase();
    const at = (x: number, y: number): Point => (rel ? [cur[0] + x, cur[1] + y] : [x, y]);
    switch (cmd.toUpperCase()) {
      case "M": {
        close();
        cur = at(n(), n());
        start = cur;
        ring = [cur];
        cmd = rel ? "l" : "L"; // further pairs are line-tos
        ctrl = undefined;
        break;
      }
      case "L":
        cur = at(n(), n());
        ring.push(cur);
        ctrl = undefined;
        break;
      case "H": {
        const x = n();
        cur = [rel ? cur[0] + x : x, cur[1]];
        ring.push(cur);
        ctrl = undefined;
        break;
      }
      case "V": {
        const y = n();
        cur = [cur[0], rel ? cur[1] + y : y];
        ring.push(cur);
        ctrl = undefined;
        break;
      }
      case "C": {
        const p1 = at(n(), n());
        const p2 = at(n(), n());
        const p3 = at(n(), n());
        cubic(cur, p1, p2, p3, ring);
        [cur, ctrl] = [p3, p2];
        break;
      }
      case "S": {
        const p1: Point = ctrl ? [2 * cur[0] - ctrl[0], 2 * cur[1] - ctrl[1]] : cur;
        const p2 = at(n(), n());
        const p3 = at(n(), n());
        cubic(cur, p1, p2, p3, ring);
        [cur, ctrl] = [p3, p2];
        break;
      }
      case "Q": {
        const p1 = at(n(), n());
        const p2 = at(n(), n());
        quad(cur, p1, p2, ring);
        [cur, ctrl] = [p2, p1];
        break;
      }
      case "T": {
        const p1: Point = ctrl ? [2 * cur[0] - ctrl[0], 2 * cur[1] - ctrl[1]] : cur;
        const p2 = at(n(), n());
        quad(cur, p1, p2, ring);
        [cur, ctrl] = [p2, p1];
        break;
      }
      case "A": {
        i += 5; // rx ry rotation large-arc sweep
        cur = at(n(), n());
        ring.push(cur);
        ctrl = undefined;
        break;
      }
      case "Z":
        close();
        cur = start;
        ring = [cur];
        ctrl = undefined;
        break;
      default:
        i++; // unknown token: skip it
    }
  }
  close();
  return rings;
}

/** Every filled shape of the SVG, in paint order. */
export function parseShapes(svg: string): Shape[] {
  const shapes: Shape[] = [];
  for (const m of svg.matchAll(SHAPE)) {
    const el = m[0];
    const [tx, ty] = translate(el);
    let rings: Point[][] = [];
    switch (m[1]) {
      case "path":
        rings = pathRings(attr(el, "d") ?? "");
        break;
      case "rect": {
        const [x, y, w, h] = [num(el, "x"), num(el, "y"), num(el, "width"), num(el, "height")];
        rings = [[[x, y], [x + w, y], [x + w, y + h], [x, y + h]]];
        break;
      }
      case "circle":
        rings = [ellipse(num(el, "cx"), num(el, "cy"), num(el, "r"), num(el, "r"))];
        break;
      case "ellipse":
        rings = [ellipse(num(el, "cx"), num(el, "cy"), num(el, "rx"), num(el, "ry"))];
        break;
      case "polygon": {
        const v = (attr(el, "points") ?? "").trim().split(/[\s,]+/).map(Number);
        rings = [Array.from({ length: Math.floor(v.length / 2) }, (_, k) => [v[2 * k], v[2 * k + 1]] as Point)];
        break;
      }
    }
    if (tx || ty) rings = rings.map((r) => r.map(([x, y]) => [x + tx, y + ty] as Point));
    shapes.push({
      start: m.index!,
      end: m.index! + el.length,
      fill: fillOf(el),
      evenOdd: /fill-rule="evenodd"|fill-rule\s*:\s*evenodd/.test(el),
      rings,
    });
  }
  return shapes;
}

/**
 * Grid cells (row-major indices on a `cols`×`rows` grid laid over the
 * `w`×`h` canvas) whose centers the shape covers.
 */
export function coverage(shape: Shape, w: number, h: number, cols: number, rows: number): number[] {
  const cells: number[] = [];
  const sx = w / cols;
  const sy = h / rows;
  for (let r = 0; r < rows; r++) {
    const y = (r + 0.5) * sy;
    const hits: [number, number][] = []; // x, winding
    for (const ring of shape.rings) {
      for (let k = 0; k < ring.length; k++) {
        const [x1, y1] = ring[k];
        const [x2, y2] = ring[(k + 1) % ring.length];
        if (y1 <= y !== y2 <= y) hits.push([x1 + ((y - y1) / (y2 - y1)) * (x2 - x1), y2 > y1 ? 1 : -1]);
      }
    }
    if (!hits.length) continue;
    hits.sort((a, b) => a[0] - b[0]);
    let wind = 0;
    for (let k = 0; k < hits.length - 1; k++) {
      wind += shape.evenOdd ? 1 : hits[k][1];
      const inside = shape.evenOdd ? wind % 2 === 1 : wind !== 0;
      if (!inside) continue;
      const c0 = Math.max(0, Math.ceil(hits[k][0] / sx - 0.5));
      const c1 = Math.min(cols - 1, Math.floor(hits[k + 1][0] / sx - 0.5));
      for (let c = c0; c <= c1; c++) cells.push(r * cols + c);
    }
  }
  return cells;
}
