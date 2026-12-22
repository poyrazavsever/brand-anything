/**
 * A small PDF writer for our drawing model: vector paths and rectangles in
 * RGB, one page per Page, with MediaBox/BleedBox/TrimBox set and crop marks
 * outside the bleed. Output is deterministic (no dates), so unchanged
 * designs give byte-identical files.
 */
import { deflateSync } from "node:zlib";
import { parseColor } from "@brand-anything/vectorize";
import type { Node, Page, Picture } from "./ir";
import { imageRect, picturePixels } from "./picture";

const PT = 72 / 25.4; // points per mm
/** Room around the bleed for crop marks, mm. */
const MARGIN = 10;

const f = (n: number) => {
  const r = Math.round(n * 1000) / 1000;
  return Object.is(r, -0) ? "0" : String(r);
};

function rgb(hex: string): string {
  const [r, g, b] = parseColor(hex) ?? [0, 0, 0];
  return `${f(r / 255)} ${f(g / 255)} ${f(b / 255)} rg`;
}

/** SVG arc (endpoint form) → cubic Béziers (W3C SVG implementation notes, F.6). */
function arc(x1: number, y1: number, rx: number, ry: number, phi: number, large: boolean, sweep: boolean, x2: number, y2: number): number[][] {
  if (!rx || !ry) return [[x1, y1, x2, y2, x2, y2]];
  [rx, ry] = [Math.abs(rx), Math.abs(ry)];
  const [s, c] = [Math.sin((phi * Math.PI) / 180), Math.cos((phi * Math.PI) / 180)];
  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const xp = c * dx + s * dy;
  const yp = -s * dx + c * dy;
  const lam = (xp * xp) / (rx * rx) + (yp * yp) / (ry * ry);
  if (lam > 1) [rx, ry] = [rx * Math.sqrt(lam), ry * Math.sqrt(lam)];
  const sign = large === sweep ? -1 : 1;
  const num = rx * rx * ry * ry - rx * rx * yp * yp - ry * ry * xp * xp;
  const co = sign * Math.sqrt(Math.max(0, num / (rx * rx * yp * yp + ry * ry * xp * xp)));
  const cxp = (co * rx * yp) / ry;
  const cyp = (-co * ry * xp) / rx;
  const cx = c * cxp - s * cyp + (x1 + x2) / 2;
  const cy = s * cxp + c * cyp + (y1 + y2) / 2;
  const ang = (ux: number, uy: number, vx: number, vy: number) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const t1 = ang(1, 0, (xp - cxp) / rx, (yp - cyp) / ry);
  let dt = ang((xp - cxp) / rx, (yp - cyp) / ry, (-xp - cxp) / rx, (-yp - cyp) / ry);
  if (!sweep && dt > 0) dt -= 2 * Math.PI;
  if (sweep && dt < 0) dt += 2 * Math.PI;
  const n = Math.ceil(Math.abs(dt) / (Math.PI / 2));
  const out: number[][] = [];
  const step = dt / n;
  const k = (4 / 3) * Math.tan(step / 4);
  const pt = (t: number) => [cx + rx * Math.cos(t) * c - ry * Math.sin(t) * s, cy + rx * Math.cos(t) * s + ry * Math.sin(t) * c];
  const dpt = (t: number) => [-rx * Math.sin(t) * c - ry * Math.cos(t) * s, -rx * Math.sin(t) * s + ry * Math.cos(t) * c];
  for (let i = 0; i < n; i++) {
    const [a, b] = [t1 + i * step, t1 + (i + 1) * step];
    const [p0, p3, d0, d3] = [pt(a), pt(b), dpt(a), dpt(b)];
    out.push([p0[0] + k * d0[0], p0[1] + k * d0[1], p3[0] - k * d3[0], p3[1] - k * d3[1], p3[0], p3[1]]);
  }
  return out;
}

/** SVG path data → PDF path operators (absolute, cubic only). */
export function pathOps(d: string): string {
  const t = d.match(/[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? [];
  const ops: string[] = [];
  let [x, y, sx, sy] = [0, 0, 0, 0];
  let ctrl: [number, number] | undefined; // last cubic control (for S)
  let qctrl: [number, number] | undefined; // last quadratic control (for T)
  let cmd = "";
  let i = 0;
  const n = () => parseFloat(t[i++]);
  const curve = (x1: number, y1: number, x2: number, y2: number, x3: number, y3: number) => {
    ops.push(`${f(x1)} ${f(y1)} ${f(x2)} ${f(y2)} ${f(x3)} ${f(y3)} c`);
    [x, y] = [x3, y3];
  };
  const quad = (qx: number, qy: number, ex: number, ey: number) => {
    curve(x + (2 / 3) * (qx - x), y + (2 / 3) * (qy - y), ex + (2 / 3) * (qx - ex), ey + (2 / 3) * (qy - ey), ex, ey);
    qctrl = [qx, qy];
  };
  while (i < t.length) {
    if (/[a-zA-Z]/.test(t[i])) cmd = t[i++];
    const rel = cmd !== cmd.toUpperCase();
    const ax = (v: number) => (rel ? x + v : v);
    const ay = (v: number) => (rel ? y + v : v);
    const C = cmd.toUpperCase();
    if (C !== "S" && C !== "C") ctrl = undefined;
    if (C !== "Q" && C !== "T") qctrl = undefined;
    switch (C) {
      case "M": {
        [x, y] = [ax(n()), ay(n())];
        [sx, sy] = [x, y];
        ops.push(`${f(x)} ${f(y)} m`);
        cmd = rel ? "l" : "L";
        break;
      }
      case "L":
        [x, y] = [ax(n()), ay(n())];
        ops.push(`${f(x)} ${f(y)} l`);
        break;
      case "H":
        x = ax(n());
        ops.push(`${f(x)} ${f(y)} l`);
        break;
      case "V":
        y = ay(n());
        ops.push(`${f(x)} ${f(y)} l`);
        break;
      case "C": {
        const [x1, y1, x2, y2, x3, y3] = [ax(n()), ay(n()), ax(n()), ay(n()), ax(n()), ay(n())];
        curve(x1, y1, x2, y2, x3, y3);
        ctrl = [x2, y2];
        break;
      }
      case "S": {
        const [x1, y1] = ctrl ? [2 * x - ctrl[0], 2 * y - ctrl[1]] : [x, y];
        const [x2, y2, x3, y3] = [ax(n()), ay(n()), ax(n()), ay(n())];
        curve(x1, y1, x2, y2, x3, y3);
        ctrl = [x2, y2];
        break;
      }
      case "Q": {
        const [qx, qy, ex, ey] = [ax(n()), ay(n()), ax(n()), ay(n())];
        quad(qx, qy, ex, ey);
        break;
      }
      case "T": {
        const [qx, qy] = qctrl ? [2 * x - qctrl[0], 2 * y - qctrl[1]] : [x, y];
        quad(qx, qy, ax(n()), ay(n()));
        break;
      }
      case "A": {
        const [rx, ry, phi, large, sweep] = [n(), n(), n(), n(), n()];
        const [ex, ey] = [ax(n()), ay(n())];
        for (const c of arc(x, y, rx, ry, phi, !!large, !!sweep, ex, ey)) curve(c[0], c[1], c[2], c[3], c[4], c[5]);
        break;
      }
      case "Z":
        ops.push("h");
        [x, y] = [sx, sy];
        break;
      default:
        i++;
    }
  }
  return ops.join("\n");
}

export function roundRectOps(x: number, y: number, w: number, h: number, r: number): string {
  r = Math.min(r, w / 2, h / 2);
  const k = r * 0.4477; // r × (1 − 0.5523)
  return [
    `${f(x + r)} ${f(y)} m`,
    `${f(x + w - r)} ${f(y)} l`,
    `${f(x + w - k)} ${f(y)} ${f(x + w)} ${f(y + k)} ${f(x + w)} ${f(y + r)} c`,
    `${f(x + w)} ${f(y + h - r)} l`,
    `${f(x + w)} ${f(y + h - k)} ${f(x + w - k)} ${f(y + h)} ${f(x + w - r)} ${f(y + h)} c`,
    `${f(x + r)} ${f(y + h)} l`,
    `${f(x + k)} ${f(y + h)} ${f(x)} ${f(y + h - k)} ${f(x)} ${f(y + h - r)} c`,
    `${f(x)} ${f(y + r)} l`,
    `${f(x)} ${f(y + k)} ${f(x + k)} ${f(y)} ${f(x + r)} ${f(y)} c`,
    "h",
  ].join("\n");
}

function draw(n: Node, image: (p: Picture) => string): string {
  switch (n.kind) {
    case "rect":
      return `${rgb(n.fill)}\n${n.r ? roundRectOps(n.x, n.y, n.w, n.h, n.r) : `${f(n.x)} ${f(n.y)} ${f(n.w)} ${f(n.h)} re`}\nf`;
    case "path":
      return n.d ? `${rgb(n.fill)}\n${pathOps(n.d)}\n${n.evenOdd ? "f*" : "f"}` : "";
    case "group":
      return `q\n${f(n.scale)} 0 0 ${f(n.scale)} ${f(n.x)} ${f(n.y)} cm\n${n.clip ? `${pathOps(n.clip)}\nW n\n` : ""}${n.children.map((c) => draw(c, image)).join("\n")}\nQ`;
    case "image": {
      const r = imageRect(n);
      // y points down here, so the unit square is flipped back to draw upright
      return `q\n${f(n.x)} ${f(n.y)} ${f(n.w)} ${f(n.h)} re W n\n${f(r.w)} 0 0 ${f(-r.h)} ${f(r.x)} ${f(r.y + r.h)} cm\n/${image(n.image)} Do\nQ`;
    }
  }
}

/** Image XObject(s) for a picture: JPEG as is, PNG as Flate RGB with an alpha soft mask. */
function pictureObjects(p: Picture, add: (body: string | Buffer) => number): number {
  const stream = (dict: string, data: Uint8Array) =>
    add(Buffer.concat([Buffer.from(`<< ${dict} /Length ${data.length} >>\nstream\n`, "latin1"), data, Buffer.from("\nendstream", "latin1")]));
  const size = `/Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /BitsPerComponent 8`;
  if (p.format === "jpeg") return stream(`${size} /ColorSpace /DeviceRGB /Filter /DCTDecode`, p.bytes);
  const img = picturePixels(p)!;
  const n = img.width * img.height;
  const rgbBytes = Buffer.alloc(n * 3);
  const alpha = Buffer.alloc(n);
  let opaque = true;
  for (let i = 0; i < n; i++) {
    rgbBytes[i * 3] = img.data[i * 4];
    rgbBytes[i * 3 + 1] = img.data[i * 4 + 1];
    rgbBytes[i * 3 + 2] = img.data[i * 4 + 2];
    alpha[i] = img.data[i * 4 + 3];
    if (alpha[i] !== 255) opaque = false;
  }
  const mask = opaque ? "" : ` /SMask ${stream(`${size} /ColorSpace /DeviceGray /Filter /FlateDecode`, deflateSync(alpha))} 0 R`;
  return stream(`${size} /ColorSpace /DeviceRGB /Filter /FlateDecode${mask}`, deflateSync(rgbBytes));
}

/** Crop marks at the trim corners, kept outside the bleed. In trim coordinates (mm). */
function cropMarks(p: Page): string {
  const gap = p.bleed + 1;
  const len = MARGIN - 2;
  const lines: string[] = [];
  for (const x of [0, p.w])
    for (const y of [0, p.h]) {
      const dx = x === 0 ? -1 : 1;
      const dy = y === 0 ? -1 : 1;
      lines.push(`${f(x + dx * gap)} ${f(y)} m ${f(x + dx * (gap + len))} ${f(y)} l`);
      lines.push(`${f(x)} ${f(y + dy * gap)} m ${f(x)} ${f(y + dy * (gap + len))} l`);
    }
  return `q\n0 0 0 RG\n${f(0.25 / PT)} w\n${lines.join("\n")}\nS\nQ`;
}

export function pagesToPdf(pages: Page[], title = ""): Buffer {
  const objects: Buffer[] = [];
  const add = (body: string | Buffer) => {
    objects.push(typeof body === "string" ? Buffer.from(body, "latin1") : body);
    return objects.length;
  };
  const catalog = add(""); // filled in below
  const tree = add("");
  const kids: number[] = [];
  const pictures = new Map<Uint8Array, { name: string; obj: number }>();
  for (const p of pages) {
    const used = new Set<string>();
    const image = (pic: Picture) => {
      let x = pictures.get(pic.bytes);
      if (!x) pictures.set(pic.bytes, (x = { name: `Im${pictures.size + 1}`, obj: pictureObjects(pic, add) }));
      used.add(x.name);
      return x.name;
    };
    const marks = p.bleed > 0;
    const m = marks ? MARGIN : 0;
    const [W, H] = [p.w + 2 * (p.bleed + m), p.h + 2 * (p.bleed + m)];
    const o = p.bleed + m; // trim origin inside the media box, mm
    const content = [
      `${f(PT)} 0 0 ${f(-PT)} 0 ${f(H * PT)} cm`, // mm, y down
      `1 0 0 1 ${f(o)} ${f(o)} cm`,
      "q",
      `${f(-p.bleed)} ${f(-p.bleed)} ${f(p.w + 2 * p.bleed)} ${f(p.h + 2 * p.bleed)} re W n`,
      ...p.nodes.map((n) => draw(n, image)),
      "Q",
      marks ? cropMarks(p) : "",
    ].join("\n");
    const data = deflateSync(Buffer.from(content, "latin1"));
    const stream = add(Buffer.concat([Buffer.from(`<< /Length ${data.length} /Filter /FlateDecode >>\nstream\n`, "latin1"), data, Buffer.from("\nendstream", "latin1")]));
    const resources = (names: Set<string>) =>
      names.size ? `/XObject << ${[...pictures.values()].filter((x) => names.has(x.name)).map((x) => `/${x.name} ${x.obj} 0 R`).join(" ")} >>` : "";
    const box = (a: number, b: number) => `[${f(a * PT)} ${f(a * PT)} ${f((W - b) * PT)} ${f((H - b) * PT)}]`;
    kids.push(
      add(`<< /Type /Page /Parent ${tree} 0 R /MediaBox [0 0 ${f(W * PT)} ${f(H * PT)}] /BleedBox ${box(m, m)} /TrimBox ${box(o, o)} /Contents ${stream} 0 R /Resources << ${resources(used)} >> >>`),
    );
  }
  objects[catalog - 1] = Buffer.from(`<< /Type /Catalog /Pages ${tree} 0 R >>`, "latin1");
  objects[tree - 1] = Buffer.from(`<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(" ")}] /Count ${kids.length} >>`, "latin1");
  const hex = (s: string) => "<FEFF" + [...s].map((c) => c.charCodeAt(0).toString(16).padStart(4, "0")).join("").toUpperCase() + ">";
  const info = add(`<< /Title ${hex(title)} /Producer (Brand Anything) >>`);

  const parts: Buffer[] = [Buffer.from("%PDF-1.7\n%\xE2\xE3\xCF\xD3\n", "latin1")];
  let at = parts[0].length;
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(at);
    const chunk = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`, "latin1"), body, Buffer.from("\nendobj\n", "latin1")]);
    parts.push(chunk);
    at += chunk.length;
  });
  const xref = [`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`, ...offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`)].join("");
  parts.push(Buffer.from(`${xref}trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${at}\n%%EOF\n`, "latin1"));
  return Buffer.concat(parts);
}
