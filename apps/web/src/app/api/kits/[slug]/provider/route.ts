import { chooseProvider, guard, status, validSlug } from "@/lib/kits";

/** POST { provider } → the provider this kit is generated with, until its first image is made. Spends nothing. */
export async function POST(req: Request, ctx: RouteContext<"/api/kits/[slug]/provider">) {
  const denied = guard(req);
  if (denied) return denied;
  const { slug } = await ctx.params;
  if (!validSlug(slug)) return Response.json({ error: "Geçersiz kit" }, { status: 400 });
  const body = (await req.json().catch(() => ({}))) as { provider?: unknown };
  try {
    await chooseProvider(slug, String(body.provider));
    return Response.json(await status(slug));
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 409 });
  }
}
