import { connection } from "next/server";
import { exportKit } from "@brand-anything/providers";
import { guard, kitDir, validSlug } from "@/lib/kits";

/** GET → the finished kit as <slug>-kit.zip. */
export async function GET(req: Request, ctx: RouteContext<"/api/kits/[slug]/export">) {
  await connection();
  const denied = guard(req);
  if (denied) return denied;
  const { slug } = await ctx.params;
  if (!validSlug(slug)) return new Response("Geçersiz kit", { status: 400 });
  try {
    const data = await exportKit(kitDir(slug), slug);
    return new Response(new Uint8Array(data), {
      headers: { "content-type": "application/zip", "content-disposition": `attachment; filename="${slug}-kit.zip"`, "cache-control": "no-store" },
    });
  } catch (e) {
    return new Response(e instanceof Error ? e.message : String(e), { status: 404 });
  }
}
