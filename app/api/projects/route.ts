import { explore, projects } from "@/lib/store";
export function GET(req: Request) {
  const query = new URL(req.url).searchParams;
  const id = query.get("id");
  const body = id ? projects().get(id) : explore(query);
  return body
    ? Response.json(body, {
        headers: { "Cache-Control": "public, max-age=60, s-maxage=600" },
      })
    : Response.json({ error: "unknown_project" }, { status: 404 });
}
