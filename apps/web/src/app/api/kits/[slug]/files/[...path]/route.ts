import { readFile, stat } from "node:fs/promises";
import { extname, relative, resolve, sep } from "node:path";
import { connection } from "next/server";
import { guard, kitDir, validSlug } from "@/lib/kits";

const TYPES: Record<string, string> = {
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".json": "application/json",
  ".pdf": "application/pdf",
};

/** GET → a generated file from the kit folder (images, PDF and json only). */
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
        // Generated SVGs are untrusted markup: never let them run script.
        "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      },
    });
  } catch {
    return new Response("Yok", { status: 404 });
  }
}
