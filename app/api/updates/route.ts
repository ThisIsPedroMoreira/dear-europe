import { feeders, type FeedKind } from "@/lib/reference";
import { summary } from "@/lib/updates";
export const maxDuration = 120;
export async function GET(req: Request) {
  const query = new URL(req.url).searchParams;
  const kind = (query.get("kind") || "grant") as FeedKind;
  if (!feeders.includes(kind))
    return Response.json({ error: "unsupported" }, { status: 400 });
  const data = await summary(kind);
  return Response.json(data, {
    headers: {
      "Cache-Control": "public, max-age=15",
      "Vercel-CDN-Cache-Control":
        "public, s-maxage=60, stale-while-revalidate=30",
    },
  });
}
