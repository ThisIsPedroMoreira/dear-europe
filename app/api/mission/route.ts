import { select } from "@/lib/mission";
import { prompt } from "@/lib/core";
export function GET(req: Request) {
  const query = new URL(req.url).searchParams;
  const m = select(query);
  const lang = query.get("lang") || "en";
  if (!m || !/^[a-z]{2}$/.test(lang))
    return Response.json({ error: "unavailable" }, { status: 404 });
  return Response.json(
    { ...m, prompt: prompt(m, lang) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
