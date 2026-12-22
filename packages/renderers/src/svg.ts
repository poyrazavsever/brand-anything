import type { Node, Page } from "./ir";
import { imageRect } from "./picture";

const f = (n: number) => String(Math.round(n * 1000) / 1000);

// Clip ids count up within one page.
let clips = 0;

function node(n: Node): string {
  switch (n.kind) {
    case "rect":
      return `<rect x="${f(n.x)}" y="${f(n.y)}" width="${f(n.w)}" height="${f(n.h)}"${n.r ? ` rx="${f(n.r)}"` : ""} fill="${n.fill}"/>`;
    case "path":
      return n.d ? `<path d="${n.d}" fill="${n.fill}"${n.evenOdd ? ' fill-rule="evenodd"' : ""}/>` : "";
    case "group":
      if (n.clip) {
        const id = `c${clips++}`;
        return `<clipPath id="${id}" clipPathUnits="userSpaceOnUse"><path d="${n.clip}"/></clipPath><g transform="translate(${f(n.x)} ${f(n.y)}) scale(${Math.round(n.scale * 1e6) / 1e6})"><g clip-path="url(#${id})">${n.children.map(node).join("")}</g></g>`;
      }
      return `<g transform="translate(${f(n.x)} ${f(n.y)}) scale(${Math.round(n.scale * 1e6) / 1e6})">${n.children.map(node).join("")}</g>`;
    case "image": {
      const r = imageRect(n);
      const img = `<image x="${f(r.x)}" y="${f(r.y)}" width="${f(r.w)}" height="${f(r.h)}" href="data:image/${n.image.format};base64,${Buffer.from(n.image.bytes).toString("base64")}"/>`;
      return n.fit === "cover" ? `<svg x="${f(n.x)}" y="${f(n.y)}" width="${f(n.w)}" height="${f(n.h)}" viewBox="${f(n.x)} ${f(n.y)} ${f(n.w)} ${f(n.h)}" overflow="hidden">${img}</svg>` : img;
    }
  }
}

/** The page at real size including bleed (user units are millimetres; screen designs pass "px"). */
export function pageToSvg(p: Page, unit: "mm" | "px" = "mm"): string {
  clips = 0;
  const [W, H] = [p.w + 2 * p.bleed, p.h + 2 * p.bleed];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${f(W)}${unit}" height="${f(H)}${unit}" viewBox="${f(-p.bleed)} ${f(-p.bleed)} ${f(W)} ${f(H)}">${p.nodes.map(node).join("")}</svg>\n`;
}
