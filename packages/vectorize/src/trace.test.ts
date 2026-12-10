import assert from "node:assert/strict";
import { test } from "node:test";
import { deflateSync } from "node:zlib";
import type { BrandColor } from "@brand-anything/core";
import { colorsIn, coverage, decodePng, monoVariant, parseShapes, stripBackground, traceRaster, type RasterImage } from "./index";

const palette: BrandColor[] = [
  { name: "Cream", hex: "#FFF7E8", role: "background" },
  { name: "Ink", hex: "#1B1A17", role: "text" },
  { name: "Tomato", hex: "#FF4B3E", role: "primary" },
];
const [PAPER, INK] = ["#FFF7E8", "#1B1A17"];

/** Color that ends up on top at (x, y), drawing the SVG on a 100×100 grid. */
function colorAt(svg: string, x: number, y: number, size = 100): string | undefined {
  const vb = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/)!;
  const [w, h] = [Number(vb[1]), Number(vb[2])];
  const cell = Math.floor((y / h) * size) * size + Math.floor((x / w) * size);
  let top: string | undefined;
  for (const s of parseShapes(svg)) if (coverage(s, w, h, size, size).includes(cell)) top = s.fill;
  return top?.toUpperCase();
}

test("mono keeps details that sit on dark shapes", () => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
<circle cx="50" cy="50" r="40" fill="#1B1A17"/>
<circle cx="35" cy="60" r="6" fill="#FF4B3E"/>
<path d="M 30 20 h 40 v 20 h -40 z" fill="#FFF7E8"/>
<circle cx="50" cy="30" r="4" fill="#FF4B3E"/>
<path d="M 90 0 L 100 0 L 100 10 Z" fill="#FF4B3E"/>
</svg>`;
  const mono = monoVariant(svg, INK, PAPER);
  assert.equal(colorAt(mono, 50, 80), INK, "body");
  assert.equal(colorAt(mono, 35, 60), PAPER, "red cheek on the black body becomes a knockout");
  assert.equal(colorAt(mono, 40, 25), PAPER, "paper face stays paper");
  assert.equal(colorAt(mono, 50, 30), INK, "red nose on the paper face becomes ink");
  assert.equal(colorAt(mono, 98, 2), INK, "red shape on the empty canvas becomes ink");
  assert.deepEqual(colorsIn(mono).sort(), [INK, PAPER].sort());
});

test("mono understands relative commands and translate", () => {
  const svg = `<svg viewBox="0 0 100 100"><path transform="translate(10,10)" fill="#1B1A17" d="m0 0 h80 v80 h-80 z"/><path fill="#FF4B3E" d="M45 45 l10 0 l0 10 l-10 0 z"/></svg>`;
  const mono = monoVariant(svg, INK, PAPER);
  assert.equal(colorAt(mono, 50, 50), PAPER);
  assert.equal(colorAt(mono, 20, 20), INK);
});

// ── PNG + tracing ─────────────────────────────────────────────────────────

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf: Buffer) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function chunk(name: string, body: Buffer): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(body.length);
  head.write(name, 4, "latin1");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), body])));
  return Buffer.concat([head, body, crc]);
}
/** RGB PNG, every row with a different filter so the decoder's unfiltering is exercised. */
function encodePng(img: RasterImage): Buffer {
  const { width: w, height: h, data } = img;
  const rows: number[] = [];
  const at = (x: number, y: number, c: number) => (x < 0 || y < 0 ? 0 : data[(y * w + x) * 4 + c]);
  for (let y = 0; y < h; y++) {
    const filter = y % 5;
    rows.push(filter);
    for (let x = 0; x < w; x++)
      for (let c = 0; c < 3; c++) {
        const [v, a, b, d] = [at(x, y, c), at(x - 1, y, c), at(x, y - 1, c), at(x - 1, y - 1, c)];
        const p = a + b - d;
        const pred = [0, a, b, (a + b) >> 1, Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - d) ? a : Math.abs(p - b) <= Math.abs(p - d) ? b : d][filter];
        rows.push((v - pred) & 255);
      }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(Buffer.from(rows))), chunk("IEND", Buffer.alloc(0))]);
}

/** A cream canvas with a black disc, a tomato square inside it, a little noise and soft edges. */
function mascotImage(size = 200): RasterImage {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const o = (y * size + x) * 4;
      const r = Math.hypot(x - 100, y - 100);
      let c = [255, 247, 232];
      if (r < 70) c = [27, 26, 23];
      else if (r < 71.5) c = [140, 136, 128]; // anti-aliased rim
      if (x >= 80 && x < 120 && y >= 80 && y < 120) c = [250, 80, 64];
      if ((x * 7 + y * 13) % 97 === 0) c = [0, 200, 0]; // stray speckle
      data.set([...c, 255], o);
    }
  return { width: size, height: size, data };
}

test("PNG decodes back to the same pixels", () => {
  const img = mascotImage(60);
  const back = decodePng(encodePng(img));
  assert.equal(back.width, 60);
  assert.equal(back.height, 60);
  assert.deepEqual(back.data, img.data);
});

test("tracing turns a raster mark into palette-exact shapes", () => {
  const svg = traceRaster(decodePng(encodePng(mascotImage())), palette);
  assert.deepEqual(colorsIn(svg).sort(), [INK, PAPER, "#FF4B3E"].sort(), "only palette colors");
  assert.match(svg, /^<svg[^>]*viewBox="0 0 200 200"[^>]*><rect width="200" height="200" fill="#FFF7E8"\/>/, "background first");
  assert.equal(colorAt(svg, 100, 100), "#FF4B3E", "square");
  assert.equal(colorAt(svg, 100, 45), INK, "disc");
  assert.equal(colorAt(svg, 60, 140), INK, "disc");
  assert.equal(colorAt(svg, 10, 10), PAPER, "background");
  assert.ok(svg.length < 6000, `compact output (${svg.length} bytes)`);
});

test("tracing scales big images down and stacks layers", () => {
  const svg = traceRaster(mascotImage(), palette, { size: 100 });
  assert.match(svg, /viewBox="0 0 100 100" width="200" height="200"/);
  // the disc is drawn whole and the square sits on it: what a mono variant needs
  const disc = parseShapes(svg).find((s) => s.fill === INK)!;
  assert.ok(coverage(disc, 100, 100, 100, 100).includes(50 * 100 + 50));
  const mono = monoVariant(stripBackground(svg), INK, PAPER);
  assert.equal(colorAt(mono, 50, 50), PAPER, "square knocked out of the disc");
  assert.equal(colorAt(mono, 50, 20), INK);
});

test("holes stay open where the ground shows through", () => {
  const n = 60;
  const data = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const [x, y] = [i % n, Math.floor(i / n)];
    const ring = Math.hypot(x - 30, y - 30);
    data.set(ring < 20 && ring > 10 ? [27, 26, 23, 255] : [255, 247, 232, 255], i * 4);
  }
  const svg = traceRaster({ width: n, height: n, data }, palette);
  assert.equal(colorAt(svg, 30, 30), PAPER, "the middle of the ring is ground");
  assert.equal(colorAt(svg, 30, 15), INK);
});
