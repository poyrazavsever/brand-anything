import { inspectLogo } from "@brand-anything/providers";
import { guard } from "@/lib/kits";
import { decodeDataUri } from "@/lib/logo";

/**
 * POST { data, png? } → reads an uploaded logo without saving it: the flat
 * vector, its colors and a palette from them, for the studio's logo step.
 * `data` is the file as a data URI (SVG or PNG); `png` the same logo drawn by
 * the browser, used when the SVG holds live text or strokes.
 */
export async function POST(req: Request) {
  const denied = guard(req);
  if (denied) return denied;
  const body = (await req.json().catch(() => ({}))) as { data?: string; png?: string };
  const bytes = decodeDataUri(body.data);
  if (!bytes) return Response.json({ error: "Logo dosyası okunamadı." }, { status: 400 });
  try {
    const r = inspectLogo(bytes, decodeDataUri(body.png));
    return Response.json({ kind: r.kind, svg: r.svg, colors: r.colors, palette: r.palette, hash: r.hash, aspect: r.aspect, warnings: r.warnings });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 422 });
  }
}
