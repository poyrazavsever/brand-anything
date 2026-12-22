/** Baseline JPEG encoder (4:4:4, Annex K tables): small previews and photos without dependencies. */
import type { RasterImage } from "@brand-anything/vectorize";

const ZIGZAG = [
  0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45,
  38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63,
];
const LUMA = [
  16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62, 18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49,
  64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99,
];
const CHROMA = [17, 18, 24, 47, 99, 99, 99, 99, 18, 21, 26, 66, 99, 99, 99, 99, 24, 26, 56, 99, 99, 99, 99, 99, 47, 66, 99, 99, 99, 99, 99, 99, ...Array<number>(32).fill(99)];

const DC_BITS = [
  [0, 1, 5, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  [0, 3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0],
];
const DC_VALS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const AC_BITS = [
  [0, 2, 1, 3, 3, 2, 4, 3, 5, 5, 4, 4, 0, 0, 1, 0x7d],
  [0, 2, 1, 2, 4, 4, 3, 4, 7, 5, 4, 4, 0, 1, 2, 0x77],
];
const bytesOf = (hex: string) => [...Buffer.from(hex, "hex")];
const AC_VALS = [
  bytesOf(
    "01020300041105122131410613516107227114328191a1082342b1c11552d1f02433627282090a161718191a25262728292a3435363738393a434445464748494a535455565758595a636465666768696a737475767778797a838485868788898a92939495969798999aa2a3a4a5a6a7a8a9aab2b3b4b5b6b7b8b9bac2c3c4c5c6c7c8c9cad2d3d4d5d6d7d8d9dae1e2e3e4e5e6e7e8e9eaf1f2f3f4f5f6f7f8f9fa",
  ),
  bytesOf(
    "0001020311040521310612415107617113223281081442 91a1b1c109233352f0156272d10a162434e125f11718191a262728292a35363738393a434445464748494a535455565758595a636465666768696a737475767778797a82838485868788898a92939495969798999aa2a3a4a5a6a7a8a9aab2b3b4b5b6b7b8b9bac2c3c4c5c6c7c8c9cad2d3d4d5d6d7d8d9dae2e3e4e5e6e7e8e9eaf2f3f4f5f6f7f8f9fa".replace(
      / /g,
      "",
    ),
  ),
];

type Code = [code: number, length: number];
function codes(bits: number[], vals: number[]): Code[] {
  const out: Code[] = [];
  let [code, k] = [0, 0];
  bits.forEach((n, i) => {
    for (let j = 0; j < n; j++) out[vals[k++]] = [code++, i + 1];
    code <<= 1;
  });
  return out;
}

// C[u][x]: the orthonormal DCT basis.
const COS = Array.from({ length: 8 }, (_, u) => Float64Array.from({ length: 8 }, (_, x) => Math.cos(((2 * x + 1) * u * Math.PI) / 16) * (u ? 0.5 : Math.SQRT1_2 / 2)));

/** JPEG of the picture on white. `quality` 1–100. */
export function encodeJpeg(img: RasterImage, quality = 86): Uint8Array {
  const { width: w, height: h, data } = img;
  const s = quality < 50 ? 5000 / quality : 200 - 2 * quality;
  const quant = [LUMA, CHROMA].map((t) => t.map((v) => Math.min(255, Math.max(1, Math.floor((v * s + 50) / 100)))));
  const out: number[] = [0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0];
  quant.forEach((q, i) => out.push(0xff, 0xdb, 0, 67, i, ...ZIGZAG.map((z) => q[z])));
  out.push(0xff, 0xc0, 0, 17, 8, h >> 8, h & 255, w >> 8, w & 255, 3, 1, 0x11, 0, 2, 0x11, 1, 3, 0x11, 1);
  for (const c of [0, 1]) {
    out.push(0xff, 0xc4, 0, 19 + DC_VALS.length, c, ...DC_BITS[c], ...DC_VALS);
    out.push(0xff, 0xc4, 0, 19 + AC_VALS[c].length, 0x10 | c, ...AC_BITS[c], ...AC_VALS[c]);
  }
  out.push(0xff, 0xda, 0, 12, 3, 1, 0, 2, 0x11, 3, 0x11, 0, 63, 0);
  const dc = DC_BITS.map((b) => codes(b, DC_VALS));
  const ac = AC_BITS.map((b, i) => codes(b, AC_VALS[i]));

  let [acc, n] = [0, 0];
  const put = (code: number, len: number) => {
    acc = (acc << len) | code;
    n += len;
    while (n >= 8) {
      const b = (acc >> (n - 8)) & 255;
      out.push(b);
      if (b === 255) out.push(0);
      n -= 8;
    }
    acc &= (1 << n) - 1;
  };
  const value = (v: number, bits: number) => put(v < 0 ? v + (1 << bits) - 1 : v, bits);
  const size = (v: number) => 32 - Math.clz32(Math.abs(v));

  const last = [0, 0, 0];
  const px = [new Float64Array(64), new Float64Array(64), new Float64Array(64)];
  const tmp = new Float64Array(64);
  const q = new Int32Array(64);
  for (let by = 0; by < h; by += 8)
    for (let bx = 0; bx < w; bx += 8) {
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 8; x++) {
          const o = (Math.min(h - 1, by + y) * w + Math.min(w - 1, bx + x)) * 4;
          const a = data[o + 3] / 255;
          const [r, g, b] = [255 + (data[o] - 255) * a, 255 + (data[o + 1] - 255) * a, 255 + (data[o + 2] - 255) * a];
          const i = y * 8 + x;
          px[0][i] = 0.299 * r + 0.587 * g + 0.114 * b - 128;
          px[1][i] = -0.168736 * r - 0.331264 * g + 0.5 * b;
          px[2][i] = 0.5 * r - 0.418688 * g - 0.081312 * b;
        }
      for (let c = 0; c < 3; c++) {
        const t = c ? 1 : 0;
        const p = px[c];
        for (let u = 0; u < 8; u++)
          for (let y = 0; y < 8; y++) {
            let sum = 0;
            for (let x = 0; x < 8; x++) sum += p[y * 8 + x] * COS[u][x];
            tmp[y * 8 + u] = sum;
          }
        for (let v = 0; v < 8; v++)
          for (let u = 0; u < 8; u++) {
            let sum = 0;
            for (let y = 0; y < 8; y++) sum += tmp[y * 8 + u] * COS[v][y];
            q[v * 8 + u] = Math.round(sum / quant[t][v * 8 + u]);
          }
        const diff = q[0] - last[c];
        last[c] = q[0];
        const bits = size(diff);
        put(...dc[t][bits]);
        if (bits) value(diff, bits);
        let run = 0;
        for (let k = 1; k < 64; k++) {
          const v = q[ZIGZAG[k]];
          if (!v) {
            run++;
            continue;
          }
          for (; run > 15; run -= 16) put(...ac[t][0xf0]);
          const b = size(v);
          put(...ac[t][(run << 4) | b]);
          value(v, b);
          run = 0;
        }
        if (run) put(...ac[t][0]);
      }
    }
  if (n) put((1 << (8 - n)) - 1, 8 - n);
  out.push(0xff, 0xd9);
  return Uint8Array.from(out);
}

/** The picture scaled down (area average) so its width is at most `maxW`. */
export function shrink(img: RasterImage, maxW: number): RasterImage {
  if (img.width <= maxW) return img;
  const w = Math.round(maxW);
  const h = Math.max(1, Math.round((img.height * w) / img.width));
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const [y0, y1] = [Math.floor((y * img.height) / h), Math.max(Math.floor((y * img.height) / h) + 1, Math.floor(((y + 1) * img.height) / h))];
    for (let x = 0; x < w; x++) {
      const [x0, x1] = [Math.floor((x * img.width) / w), Math.max(Math.floor((x * img.width) / w) + 1, Math.floor(((x + 1) * img.width) / w))];
      let [r, g, b, a, n] = [0, 0, 0, 0, 0];
      for (let sy = y0; sy < y1; sy++)
        for (let sx = x0; sx < x1; sx++) {
          const o = (sy * img.width + sx) * 4;
          const al = img.data[o + 3];
          r += img.data[o] * al;
          g += img.data[o + 1] * al;
          b += img.data[o + 2] * al;
          a += al;
          n++;
        }
      data.set(a ? [r / a, g / a, b / a, a / n] : [0, 0, 0, 0], (y * w + x) * 4);
    }
  }
  return { width: w, height: h, data };
}
