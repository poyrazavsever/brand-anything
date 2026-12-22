import { estimate, guard, validSlug } from "@/lib/kits";

/** POST { only?, force? } → credit estimate for what such a run would generate now. Creates no jobs. */
export async function POST(req: Request, ctx: RouteContext<"/api/kits/[slug]/estimate">) {
  const denied = guard(req);
  if (denied) return denied;
  const { slug } = await ctx.params;
  if (!validSlug(slug)) return Response.json({ error: "Geçersiz kit" }, { status: 400 });
  try {
    const body = (await req.json().catch(() => ({}))) as { only?: unknown; force?: unknown };
    const only = Array.isArray(body.only) ? body.only.filter((x): x is string => typeof x === "string") : undefined;
    return Response.json(await estimate(slug, { only, force: body.force === true }));
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
