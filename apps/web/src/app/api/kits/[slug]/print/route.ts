import { guard, printKit, status, validSlug } from "@/lib/kits";

/** POST → renders print-ready PDF/SVG files for the kit. Local work, no credits. */
export async function POST(req: Request, ctx: RouteContext<"/api/kits/[slug]/print">) {
  const denied = guard(req);
  if (denied) return denied;
  const { slug } = await ctx.params;
  if (!validSlug(slug)) return Response.json({ error: "Geçersiz kit" }, { status: 400 });
  try {
    await printKit(slug);
    return Response.json(await status(slug));
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 409 });
  }
}
