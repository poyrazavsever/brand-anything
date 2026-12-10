/**
 * Minimal PNG decoder (non-interlaced, 8-bit; gray, RGB, palette, and their
 * alpha forms): what image models return. Uses only node:zlib.
 */
import { deflateSync, inflateSync } from "node:zlib";

export interface RasterImage {
  width: number;
  height: number;
  /** RGBA, row-major, 4 bytes per pixel. */
  data: Uint8Array;
}

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
const CHANNELS: Record<number, number> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };

export function isPng(buf: Uint8Array): boolean {
  return SIGNATURE.every((b, i) => buf[i] === b);
}

export function decodePng(buf: Uint8Array): RasterImage {
  if (!isPng(buf)) throw new Error("PNG değil");
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let width = 0;
  let height = 0;
  let depth = 0;
  let type = 0;
  let plte: Uint8Array | undefined;
  let trns: Uint8Array | undefined;
  const idat: Uint8Array[] = [];
  for (let at = 8; at < buf.length; ) {
    const len = view.getUint32(at);
    const name = String.fromCharCode(...buf.subarray(at + 4, at + 8));
    const body = buf.subarray(at + 8, at + 8 + len);
    if (name === "IHDR") {
      width = view.getUint32(at + 8);
      height = view.getUint32(at + 12);
      depth = body[8];
      type = body[9];
      if (body[12] !== 0) throw new Error("Taramalı (interlaced) PNG desteklenmiyor");
    } else if (name === "PLTE") plte = body;
    else if (name === "tRNS") trns = body;
    else if (name === "IDAT") idat.push(body);
    else if (name === "IEND") break;
    at += 12 + len;
  }
  if (depth !== 8 || !(type in CHANNELS)) throw new Error(`PNG biçimi desteklenmiyor (bit ${depth}, tür ${type})`);

  const ch = CHANNELS[type];
  const stride = width * ch;
  const raw = inflateSync(Buffer.concat(idat));
  const px = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const src = y * (stride + 1) + 1;
    const row = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? px[row + x - ch] : 0;
      const b = y > 0 ? px[row - stride + x] : 0;
      const c = x >= ch && y > 0 ? px[row - stride + x - ch] : 0;
      let v = raw[src + x];
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      px[row + x] = v & 255;
    }
  }

  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const o = i * 4;
    const s = i * ch;
    if (type === 0 || type === 4) {
      data[o] = data[o + 1] = data[o + 2] = px[s];
      data[o + 3] = type === 4 ? px[s + 1] : 255;
    } else if (type === 2 || type === 6) {
      data[o] = px[s];
      data[o + 1] = px[s + 1];
      data[o + 2] = px[s + 2];
      data[o + 3] = type === 6 ? px[s + 3] : 255;
    } else {
      const k = px[s];
      data[o] = plte?.[k * 3] ?? 0;
      data[o + 1] = plte?.[k * 3 + 1] ?? 0;
      data[o + 2] = plte?.[k * 3 + 2] ?? 0;
      data[o + 3] = trns && k < trns.length ? trns[k] : 255;
    }
  }
  return { width, height, data };
}

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function chunk(name: string, body: Uint8Array): Buffer {
  const out = Buffer.alloc(12 + body.length);
  out.writeUInt32BE(body.length, 0);
  out.write(name, 4, "latin1");
  out.set(body, 8);
  let c = 0xffffffff;
  for (const b of out.subarray(4, 8 + body.length)) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
  out.writeUInt32BE((c ^ 0xffffffff) >>> 0, 8 + body.length);
  return out;
}

/** Plain RGBA PNG (no filtering): for tests and fixtures. */
export function encodePng({ width, height, data }: RasterImage): Buffer {
  const rows = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) rows.set(data.subarray(y * width * 4, (y + 1) * width * 4), y * (width * 4 + 1) + 1);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from(SIGNATURE), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(rows)), chunk("IEND", new Uint8Array())]);
}
