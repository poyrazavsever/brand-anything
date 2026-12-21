/** Largest logo file the studio accepts. */
export const MAX_LOGO_BYTES = 8 * 1024 * 1024;

/** "data:…;base64,…" → bytes (undefined for anything else or files over the limit). */
export function decodeDataUri(uri: unknown): Uint8Array | undefined {
  if (typeof uri !== "string") return undefined;
  const m = uri.match(/^data:[\w/+.-]*(;charset=[\w-]+)?(;base64)?,([\s\S]*)$/);
  if (!m) return undefined;
  const bytes = m[2] ? Buffer.from(m[3], "base64") : Buffer.from(decodeURIComponent(m[3]), "utf8");
  return bytes.length && bytes.length <= MAX_LOGO_BYTES ? new Uint8Array(bytes) : undefined;
}
