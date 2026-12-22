/** Raster pictures for image nodes: size sniffing and box fitting. */
import { decodePng, isPng } from "@brand-anything/vectorize";
import { encodeJpeg, shrink } from "./jpeg";
import type { ImageNode, Picture } from "./ir";

/** Reads a PNG or JPEG file's pixel size; undefined for other formats (WebP…). */
export function pictureFrom(bytes: Uint8Array): Picture | undefined {
  if (isPng(bytes)) {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    return { format: "png", bytes, width: dv.getUint32(16), height: dv.getUint32(20) };
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    // Walk the markers to the first start-of-frame (SOF0–SOF15, minus DHT/JPG/DAC).
    let i = 2;
    while (i + 9 < bytes.length) {
      if (bytes[i] !== 0xff) return undefined;
      const marker = bytes[i + 1];
      const len = (bytes[i + 2] << 8) | bytes[i + 3];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker))
        return { format: "jpeg", bytes, height: (bytes[i + 5] << 8) | bytes[i + 6], width: (bytes[i + 7] << 8) | bytes[i + 8] };
      i += 2 + len;
    }
  }
  return undefined;
}

/** Where the picture lands: its full drawn rectangle (may overflow the box for "cover"). */
export function imageRect(n: ImageNode): { x: number; y: number; w: number; h: number } {
  const s = (n.fit === "cover" ? Math.max : Math.min)(n.w / n.image.width, n.h / n.image.height);
  const [w, h] = [n.image.width * s, n.image.height * s];
  return { x: n.x + (n.w - w) / 2, y: n.y + (n.h - h) / 2, w, h };
}

/** A photo as a smaller JPEG for embedding; its pixels are kept for the PNG previews. */
export function photoPicture(png: Uint8Array, maxW = 1400, quality = 86): Picture {
  const pixels = shrink(decodePng(png), maxW);
  return { format: "jpeg", bytes: encodeJpeg(pixels, quality), width: pixels.width, height: pixels.height, pixels };
}

/** RGBA pixels of a picture (a JPEG has them only when it was made here). */
export function picturePixels(p: Picture) {
  return p.pixels ?? (p.format === "png" ? decodePng(p.bytes) : undefined);
}
