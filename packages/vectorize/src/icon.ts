import { parseShapes, type Point } from "./geometry";

const f = (n: number) => String(Math.round(n * 1000) / 1000);

function box(ring: Point[]) {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  let area = 0;
  ring.forEach(([x, y], i) => {
    const [nx, ny] = ring[(i + 1) % ring.length];
    area += x * ny - nx * y;
    [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
  });
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, area: Math.abs(area) / 2 };
}

/**
 * Image models like to draw an app icon as a rounded tile on a backdrop.
 * Platforms round the corners themselves, so the backdrop would show as a
 * frame: this crops a traced icon to its tile and squares the corners off in
 * the tile's color. An icon without such a tile is returned as it is.
 */
export function unframeIcon(svg: string): string {
  const vb = svg.match(/viewBox="\s*([-\d.]+)[\s,]+([-\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*"/)?.slice(1).map(Number);
  // What our tracer writes: a full-size backdrop rect, then the layers.
  const backdrop = svg.match(/<svg[^>]*>\s*(<rect\b[^>]*\/>)/)?.[1];
  if (!vb || !backdrop) return svg;
  const [vx, vy, vw, vh] = vb;
  const [back, tile] = parseShapes(svg);
  if (!tile || tile.fill === back.fill) return svg;
  const b = box(back.rings[0]);
  if (b.w < vw * 0.99 || b.h < vh * 0.99) return svg;

  // The tile's outline is its largest ring; the others are holes in it.
  const t = tile.rings.map(box).sort((a, z) => z.area - a.area)[0];
  const share = Math.max(t.w / vw, t.h / vh);
  const [cx, cy] = [t.x + t.w / 2, t.y + t.h / 2];
  const centered = Math.abs(cx - vx - vw / 2) < vw * 0.06 && Math.abs(cy - vy - vh / 2) < vh * 0.06;
  const square = Math.abs(t.w / t.h - 1) < 0.08;
  // A squircle fills over 90% of its box, a circle 79%: round art is the icon itself, not a tile.
  if (!centered || !square || share < 0.5 || share > 0.97 || t.area < t.w * t.h * 0.88) return svg;

  const side = Math.max(t.w, t.h); // covers the whole tile: nothing is drawn outside the crop
  const [x, y] = [cx - side / 2, cy - side / 2];
  const inner = side * 0.94;
  const corners = `<rect x="${f(x)}" y="${f(y)}" width="${f(side)}" height="${f(side)}" fill="${tile.fill}"/>`;
  // The backdrop stays only behind the tile, where holes through every layer show it.
  const behind = `<rect x="${f(cx - inner / 2)}" y="${f(cy - inner / 2)}" width="${f(inner)}" height="${f(inner)}" rx="${f(inner * 0.32)}" fill="${back.fill}"/>`;
  return svg
    .replace(backdrop, corners + behind)
    .replace(/viewBox="[^"]*"/, `viewBox="${f(x)} ${f(y)} ${f(side)} ${f(side)}"`);
}
