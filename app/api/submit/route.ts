import { collect, permit, readJSON } from "@/lib/intake";
import { inspect } from "@/lib/mission";
export async function POST(req: Request) {
  const status = permit(req);
  if (status)
    return Response.json(
      { error: status === 429 ? "busy" : "request" },
      { status },
    );
  const value = await readJSON(req);
  if (new URL(req.url).searchParams.get("validate") === "true") {
    const check = inspect(value);
    return check.value
      ? Response.json({ status: check.status })
      : Response.json({ error: check.error }, { status: 400 });
  }
  if (req.headers.get("x-dear-europe-consent") !== "review")
    return Response.json({ error: "consent" }, { status: 400 });
  const res = await collect(value);
  return Response.json(res.body, {
    status: res.status,
    headers: { "Cache-Control": "no-store" },
  });
}
