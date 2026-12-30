import { unstable_cache } from "next/cache";
import { createHash, randomInt } from "node:crypto";
import seed from "./seed.json";
import {
  catalog,
  current,
  reviewed,
  revision,
  sources,
  type Country,
} from "./core";
import { fixedIds, inspect, lookup, select } from "./mission";
import {
  official,
  parseFunds,
  parseGrants,
  parseNotices,
  tedQuery,
} from "./providers";
import {
  feedFor,
  feeders,
  recordID,
  referenceSchema,
  type Feed,
  type FeedKind,
  type Reference,
} from "./reference";
import { evidence } from "./schema";

type Bulk = "fund" | "output" | "commitment";
const intervals: Record<FeedKind, number> = {
  grant: 300,
  notice: 300,
  fund: 3600,
  output: 3600,
  commitment: 3600,
};
// Independent UTC periods share cache entries across visitors and MCP calls.
// The first request of a new period waits for a new check, even after an idle day.
export function nextCheck(kind: FeedKind, now = Date.now()) {
  const period = intervals[kind] * 1000;
  return (Math.floor(now / period) + 1) * period;
}
const bytesFor: Record<FeedKind, number> = {
  grant: 6_000_000,
  notice: 3_000_000,
  fund: 200_000,
  output: 16_000_000,
  commitment: 135_000_000,
};
const hash = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
const headers = {
  "User-Agent": "DearEurope/1.0 (+https://dear-europe.vercel.app/connect)",
};
const http = (url: string, options: RequestInit = {}, timeout = 15000) =>
  fetch(url, {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(timeout),
    headers,
    ...options,
  });
async function read(r: Response, max: number) {
  if (!r.ok || !r.body || Number(r.headers.get("content-length")) > max)
    throw Error("Feed not available");
  const reader = r.body.getReader(),
    blocks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const block = await reader.read();
    if (block.done) break;
    size += block.value.length;
    if (size > max) {
      await reader.cancel();
      throw Error("Provider response exceeded cap");
    }
    blocks.push(block.value);
  }
  return Buffer.concat(blocks);
}
const dateOf = (source: string | null) => {
  if (!source || !Number.isFinite(Date.parse(source))) return;
  return new Date(source).toISOString().slice(0, 10);
};
function ready(
  records: Reference[],
  kind: FeedKind,
  hash: string,
  sourceURL: string,
  upstreamDate?: string,
): Feed {
  const unique = [
    ...new Map(records.map((row) => [recordID(row).id, row])).values(),
  ];
  if (!unique.length || unique.some((r) => r.kind !== kind))
    throw Error("No eligible records or source format changed");
  return {
    kind,
    checkedAt: new Date().toISOString(),
    hash,
    sourceURL,
    records: unique,
    ...(upstreamDate ? { upstreamDate } : {}),
  };
}

async function windowFeed(kind: "grant" | "notice") {
  const url = official[kind];
  const res =
    kind === "grant"
      ? await http(url)
      : await http(url, {
          method: "POST",
          headers: { ...headers, "Content-Type": "application/json" },
          body: JSON.stringify(tedQuery),
        });
  const raw = await read(res, bytesFor[kind]);
  const data = JSON.parse(raw.toString("utf8"));
  const entries = kind === "grant" ? parseGrants(data) : parseNotices(data);
  return ready(entries, kind, hash(raw), url);
}

const batchSource = {
  output: sources.deliverables,
  commitment: sources.ftsdata,
  fund: sources.kohesio,
};
const updatedBulk = unstable_cache(
  async (kind: Bulk, url: string, year: number, validator: string) => {
    const response = await http(url, {}, 75000);
    const bytes = await read(response, bytesFor[kind]);
    const digest = hash(bytes);
    const day =
      dateOf(response.headers.get("last-modified")) ||
      new Date().toISOString().slice(0, 10);
    if (kind === "fund")
      return {
        rows: parseFunds(JSON.parse(bytes.toString("utf8")), day),
        digest,
      };
    const files = await import("./batches");
    const rows =
      kind === "output"
        ? files.parseOutputs(bytes)
        : files.parseCommitments(bytes, year);
    if (!rows.length) throw Error("Unexpected batch");
    return { rows, digest };
  },
  ["dear-europe-file-v3", revision],
  { revalidate: 86400 },
);
async function batchFeed(kind: Bulk) {
  const base = batchSource[kind];
  const previous = base.validators;
  let url: string = base.url;
  let year = 2025;
  // Probe the next annual public FTS file once that year has ended.
  if (kind === "commitment") {
    const candidate = Math.max(2025, new Date().getUTCFullYear() - 1);
    if (candidate > 2025) {
      const later = url.replace("2025_", candidate + "_");
      const next = await http(later, { method: "HEAD" });
      if (next.ok && Number(next.headers.get("content-length")) > 1_000_000) {
        url = later;
        year = candidate;
      } else if (![403, 404].includes(next.status))
        throw Error("Annual release could not be identified");
    }
  }
  // The Socrata aggregate is small. A HEAD query can take as long as a GET.
  if (kind === "fund") {
    const r = await http(url, {}, 50000);
    const bytes = await read(r, bytesFor[kind]);
    const day = dateOf(r.headers.get("last-modified"));
    const records = parseFunds(
      JSON.parse(bytes.toString("utf8")),
      day || base.retrieved,
    );
    return ready(records, kind, hash(bytes), url, day);
  }
  const head = await http(url, { method: "HEAD" });
  if (!head.ok) throw Error("Source metadata unavailable");
  const etag = head.headers.get("etag"),
    last = head.headers.get("last-modified"),
    size = Number(head.headers.get("content-length"));
  const sameFile =
    url === base.url &&
    size === previous.size &&
    last &&
    last === previous.lastModified &&
    (!previous.etag ||
      previous.etag.replace(/^W\//, "") === etag?.replace(/^W\//, ""));
  if (sameFile) {
    const rows = referenceSchema.array().parse(seed[kind]);
    return ready(rows, kind, base.sha256, url, dateOf(last));
  }
  if (!last && !etag) throw Error("No stable release validator");
  const newer = await updatedBulk(
    kind,
    url,
    year,
    JSON.stringify([last, etag, size]),
  );
  return ready(newer.rows, kind, newer.digest, url, dateOf(last));
}

const loaders = Object.fromEntries(
  feeders.map((kind) => [
    kind,
    unstable_cache(
      async (_periodEndsAt: number) =>
        kind === "grant" || kind === "notice"
          ? windowFeed(kind)
          : batchFeed(kind),
      ["dear-europe-official-v5", kind, revision],
      { revalidate: intervals[kind] },
    ),
  ]),
) as Record<FeedKind, (periodEndsAt: number) => Promise<Feed>>;
export function isStale(feed: Feed, now = Date.now()) {
  return (
    !Number.isFinite(Date.parse(feed.checkedAt)) ||
    now - Date.parse(feed.checkedAt) > (intervals[feed.kind] * 2 + 90) * 1000
  );
}
const recent = new Map<
  FeedKind,
  { until: number; promise: Promise<Feed | undefined> }
>();
export function readFeed(kind: FeedKind) {
  const now = Date.now();
  const previous = recent.get(kind);
  if (previous && previous.until > now) return previous.promise;
  const until = nextCheck(kind, now);
  const entry = {
    until,
    promise: loaders[kind](until).catch(() => {
      // Share a brief failure cooldown. Do not cache failures for a whole hour.
      entry.until = Math.min(until, Date.now() + 60_000);
      return undefined;
    }),
  };
  recent.set(kind, entry);
  return entry.promise;
}
export function identify(r: Reference) {
  // Do not assign multiple IDs to the same observation in the frozen release.
  if (r.kind === "fund") {
    const i = catalog.cohesion.findIndex(
      (v) =>
        v.country === r.country &&
        v.fund === r.ref &&
        v.rows === r.rows &&
        v.operations === r.operations,
    );
    if (i >= 0) return "fund-" + r.country + "-" + i;
  }
  if (r.kind === "output") {
    const frozen = lookup("output-" + r.ref);
    if (frozen?.mission.country === r.country && frozen.key[0] === r.links)
      return frozen.mission.id;
  }
  if (r.kind === "grant" || r.kind === "notice") {
    const frozen = lookup(r.kind + "-" + r.ref);
    if (
      frozen?.mission.country === r.country &&
      frozen.key?.[0] === r.amount &&
      (r.kind === "notice" || frozen.key[1] === (r.cost || null))
    )
      return frozen.mission.id;
  }
  return recordID(r).id;
}
function item(r: Reference) {
  const id = identify(r);
  return {
    id,
    country: r.country,
    day: r.day,
    name:
      r.kind === "grant"
        ? r.name
        : r.kind === "commitment"
          ? r.budget
          : r.kind === "fund"
            ? r.country + " · " + r.ref
            : r.kind === "output"
              ? r.ref
              : r.ref,
    reviewed: reviewed.has(id),
  };
}
export async function summary(kind: FeedKind) {
  const nextCheckAt = new Date(nextCheck(kind)).toISOString();
  const feed = await readFeed(kind);
  if (!feed)
    return {
      kind,
      status: "unavailable",
      nextCheckAt: new Date(Date.now() + 60_000).toISOString(),
      items: [],
      refreshSeconds: intervals[kind],
    };
  const { records, ...source } = feed;
  return {
    ...source,
    nextCheckAt,
    status: isStale(feed) ? "stale" : "ok",
    refreshSeconds: intervals[kind],
    ...(kind === "notice" ? { post: tedQuery } : {}),
    items: records.map(item),
  };
}
export async function referenceFor(id: string) {
  const kind = feedFor(id);
  if (!kind) return;
  const published = current.find(
    (r) => r.evidence[0].mission === id,
  )?.reference;
  if (published) return published;
  const feed = await readFeed(kind);
  if (!feed || isStale(feed)) return;
  return feed.records.find((row) => identify(row) === id);
}
// In the default assistant pool, a mission gets one chance regardless of whether
// it also appeared in the fixed release. An explicit latest request never falls back.
export function drawMission(
  fixed: readonly string[],
  rolling: readonly Reference[],
  pick = (n: number) => randomInt(n),
) {
  const extra = fixed.length
    ? rolling.filter((r) => feedFor(identify(r)))
    : rolling;
  const size = fixed.length + extra.length;
  if (!size) return;
  const index = pick(size);
  if (index < fixed.length) return lookup(fixed[index])?.mission;
  const ref = extra[index - fixed.length];
  const code = identify(ref);
  return lookup(code, feedFor(code) ? ref : undefined)?.mission;
}
export async function resolveMission(q: URLSearchParams, mixCurrent = false) {
  const id = q.get("id");
  if (id) return lookup(id, await referenceFor(id))?.mission;
  const latest = q.get("latest") === "true";
  const kind = (q.get("kind") || "grant") as FeedKind;
  if (!latest && (!mixCurrent || !feeders.includes(kind))) return select(q);
  if (!feeders.includes(kind)) return;
  const cc = q.get("country") as Country | null;
  const recheck = q.get("recheck") === "true";
  const fixed = latest ? [] : fixedIds(kind, cc || undefined, recheck);
  const matches = (r: Reference) =>
    r.kind === kind && (!cc || r.country === cc);
  if (recheck && !latest) {
    // A published investigation remains reproducible when its provider window rotates.
    return drawMission(
      fixed,
      current.flatMap((r) =>
        r.reference && matches(r.reference) ? [r.reference] : [],
      ),
    );
  }
  const feed = await readFeed(kind);
  if (!feed || isStale(feed)) return drawMission(fixed, []);
  return drawMission(
    fixed,
    feed.records.filter(
      (r) => matches(r) && reviewed.has(identify(r)) === recheck,
    ),
  );
}
export async function inspectSubmission(input: unknown) {
  const parsed = evidence.safeParse(input);
  const reference = parsed.success
    ? await referenceFor(parsed.data.mission)
    : undefined;
  return { reference, ...inspect(input, reference) };
}
