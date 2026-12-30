import { languages } from "@/lib/locales";
import { resolveMission } from "@/lib/updates";
export const maxDuration = 120;
export async function GET(req: Request) {
  const query = new URL(req.url).searchParams;
  const m = await resolveMission(query);
  const lang = query.get("lang") || "en";
  if (!m || !Object.hasOwn(languages, lang))
    return Response.json({ error: "unavailable" }, { status: 404 });
  return Response.json(m, { headers: { "Cache-Control": "no-store" } });
}
