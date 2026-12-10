import { estimate, guard, validSlug } from "@/lib/kits";

/** POST → credit estimate for what a run would generate now. Creates no jobs. */
export async function POST(req: Request, ctx: RouteContext<"/api/kits/[slug]/estimate">) {
  const denied = guard(req);
  if (denied) return denied;
  const { slug } = await ctx.params;
  if (!validSlug(slug)) return Response.json({ error: "Geçersiz kit" }, { status: 400 });
  try {
    return Response.json(await estimate(slug));
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
