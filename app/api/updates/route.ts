import { feeders, type FeedKind } from "@/lib/reference";
import { summary } from "@/lib/updates";
export const maxDuration = 120;
export async function GET(req: Request) {
  const query = new URL(req.url).searchParams;
  const kind = (query.get("kind") || "grant") as FeedKind;
  if (!feeders.includes(kind))
    return Response.json({ error: "unsupported" }, { status: 400 });
  const data = await summary(kind);
  const ttl =
    data.status === "ok" && data.nextCheckAt
      ? Math.min(
          300,
          Math.max(
            0,
            Math.floor((Date.parse(data.nextCheckAt) - Date.now()) / 1000),
          ),
        )
      : 30;
  return Response.json(data, {
    headers: {
      "Cache-Control": "public, max-age=0, must-revalidate",
      "Vercel-CDN-Cache-Control":
        "public, s-maxage=" + ttl + ", must-revalidate",
    },
  });
}
