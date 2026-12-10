import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { extname, relative, resolve, sep } from "node:path";
import { connection } from "next/server";
import { LANDING_SCRIPT } from "@brand-anything/providers";
import { guard, kitDir, validSlug } from "@/lib/kits";

const TYPES: Record<string, string> = {
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".json": "application/json",
  ".pdf": "application/pdf",
  ".html": "text/html; charset=utf-8",
};

// Generated markup is untrusted: SVGs never run script. The landing page runs
// exactly one script, the template's own (allowed by its hash: no other inline
// script or handler runs), may not fetch, post forms or be framed elsewhere,
// and loads only its own images and Google Fonts.
const LOCKED = "default-src 'none'; style-src 'unsafe-inline'; sandbox";
const PAGE = [
  "default-src 'none'",
  "img-src 'self' data:",
  "style-src 'unsafe-inline' https://fonts.googleapis.com",
  "font-src https://fonts.gstatic.com",
  `script-src 'sha256-${createHash("sha256").update(LANDING_SCRIPT).digest("base64")}'`,
  "form-action 'none'",
  "base-uri 'none'",
  "frame-ancestors 'self'",
].join("; ");

/** GET → a generated file from the kit folder (images, PDF, json and the landing page). */
export async function GET(req: Request, ctx: RouteContext<"/api/kits/[slug]/files/[...path]">) {
  await connection();
  const denied = guard(req);
  if (denied) return denied;
  const { slug, path } = await ctx.params;
  if (!validSlug(slug)) return new Response("Geçersiz kit", { status: 400 });
  const root = kitDir(slug);
  const file = resolve(root, ...path);
  const type = TYPES[extname(file).toLowerCase()];
  if (!type || relative(root, file).split(sep)[0] === ".." || !file.startsWith(root + sep)) return new Response("Yok", { status: 404 });
  try {
    const info = await stat(file);
    return new Response(new Uint8Array(await readFile(file)), {
      headers: {
        "content-type": type,
        "cache-control": "no-cache",
        etag: `"${info.size}-${info.mtimeMs}"`,
        "content-security-policy": type.startsWith("text/html") ? PAGE : LOCKED,
      },
    });
  } catch {
    return new Response("Yok", { status: 404 });
  }
}
