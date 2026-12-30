import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import type { Project } from "./core";
let cache: Map<string, Project> | undefined;
export function projects() {
  if (!cache) {
    const all: Project[] = JSON.parse(
      gunzipSync(
        readFileSync(join(process.cwd(), "public/data/projects.json.gz")),
      ).toString(),
    );
    cache = new Map(all.map((p) => [p.id, p]));
  }
  return cache;
}
const normalize = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
let index: { p: Project; search: string }[] | undefined;
export function explore(params: URLSearchParams) {
  const q = normalize((params.get("q") || "").trim().slice(0, 100));
  const cc = params.get("country"),
    filter = params.get("filter"),
    status = params.get("status");
  const page = Math.max(
    1,
    Math.min(5000, Number.parseInt(params.get("page") || "1", 10) || 1),
  );
  if (!index)
    index = [...projects().values()].map((p) => ({
      p,
      search: normalize([p.id, p.name, p.title, p.org, p.orgId].join(" ")),
    }));
  const results = index.filter(
    ({ p, search }) =>
      (!cc || p.country === cc) &&
      (!q || search.includes(q)) &&
      (!status || p.status === status) &&
      (filter === "output"
        ? p.links
        : filter === "commitment"
          ? p.fts
          : filter === "missing"
            ? !p.cost
            : filter === "outputsMissing"
              ? p.status === "CLOSED" && !p.docs && !p.papers
              : filter === "institution"
                ? p.org
                : true),
  );
  const sort = params.get("sort");
  if (sort === "amount") results.sort((a, b) => b.p.amount - a.p.amount);
  if (sort === "date")
    results.sort((a, b) => b.p.start.localeCompare(a.p.start));
  if (sort === "name")
    results.sort((a, b) => a.p.name.localeCompare(b.p.name, "en"));
  return {
    total: results.length,
    page,
    results: results.slice((page - 1) * 8, page * 8).map((x) => x.p),
  };
}
