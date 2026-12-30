import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { unzipSync } from "fflate";
import { projects, explore } from "../lib/store";
import {
  catalog,
  codes,
  countries,
  revision,
  totals,
  kinds,
  prompt,
  auditURL,
  origin,
  type Result,
} from "../lib/core";
import { choose, inspect, lookup, campaignIds } from "../lib/mission";
import { evidence } from "../lib/schema";
import { z } from "zod";
import { permit, readJSON } from "../lib/intake";
import { stage } from "../lib/review";
import { score, suite } from "../lib/benchmark";
import { locales } from "../lib/locales";
import shapes from "../lib/map.json";
const record: Result = {
  mission: "eca-1",
  revision,
  source: auditURL,
  first: 7000,
  second: 18189,
  answer: 160,
  outcome: "observed",
  model: "Undisclosed",
};
test("EU-27 counts and integer sums reconcile with the checked-in extract", () => {
  const all = [...projects().values()];
  assert.equal(codes.length, 27);
  assert.equal(totals.projects, all.length);
  assert.equal(totals.linked, catalog.sources.ftsdata.matchedProjects);
  assert.equal(
    totals.amount,
    all.reduce((a, p) => a + p.amount, 0),
  );
  assert.equal(
    totals.projects,
    JSON.parse(
      gunzipSync(readFileSync("public/data/projects.json.gz")).toString(),
    ).length,
  );
  for (const cc of codes) {
    assert(shapes.eu[cc]);
    const ps = all.filter((p) => p.country === cc);
    assert(ps.length > 0);
    assert.equal(countries[cc].projects, ps.length);
    assert.equal(
      countries[cc].amount,
      ps.reduce((a, p) => a + p.amount, 0),
    );
  }
  const refs = new Set();
  for (const p of all) {
    assert(!("doc" in p));
    assert(
      !p.links ||
        (Number.isSafeInteger(p.links) && p.links > 0 && p.links <= p.docs),
    );
    assert(Number.isSafeInteger(p.amount) && Number.isSafeInteger(p.cost));
    for (const [ref, value] of p.fts || []) {
      assert(!refs.has(ref));
      refs.add(ref);
      assert(Number.isSafeInteger(value));
    }
    assert.deepEqual(
      Object.keys(p).filter(
        (k) =>
          ![
            "id",
            "name",
            "title",
            "country",
            "status",
            "amount",
            "cost",
            "org",
            "orgId",
            "papers",
            "docs",
            "start",
            "end",
            "links",
            "doi",
            "fts",
            "participants",
          ].includes(k),
      ),
      [],
    );
  }
});
test("all assignments resolve to safe primary sources with reproducible answers", () => {
  const ids = new Set<string>();
  for (const k of kinds) {
    const pool = campaignIds(k);
    assert(pool.length > 0);
    for (const id of pool) {
      assert(!ids.has(id));
      ids.add(id);
      const { mission: m, key } = lookup(id)!;
      assert.equal(m.kind, k);
      const u = new URL(m.source);
      assert.equal(u.protocol, "https:");
      assert(u.hostname.endsWith(".europa.eu"));
      if (m.kind === "output") {
        assert(m.source.endsWith("/results"));
        assert(
          ![m.source, ...m.more].some((link) =>
            link.includes("downloadPublic"),
          ),
        );
        assert.match(m.question, /Never open/);
      }
      if (m.kind === "notice")
        assert.deepEqual(
          m.more.map((link) => link.split("/").at(-1)),
          ["html", "pdf", "xml"],
        );
      assert.equal(
        inspect({
          ...record,
          mission: id,
          source: m.source,
          first: key[0],
          second: key[1],
          answer: key[2],
        }).status,
        "matches-snapshot",
      );
    }
  }
  console.log(ids.size, "unique assignments checked");
});
test("grant source, project filtering and unavailable total cost", () => {
  assert.equal(
    explore(new URLSearchParams("q=GanESS")).results[0].id,
    "101039048",
  );
  assert.equal(explore(new URLSearchParams("q=101039048&country=PT")).total, 0);
  const p = [...projects().values()].find((x) => x.cost === 0)!;
  assert.deepEqual(lookup("grant-" + p.id)?.key, [p.amount, null, null]);
  assert.equal(choose("grant", "FR")?.country, "FR");
  assert.equal(lookup("grant-../unsafe"), undefined);
  for (const id of campaignIds("audit"))
    assert.notEqual(choose("audit", undefined, false, id)?.id, id);
});
test("strict evidence, arithmetic, revision, null handling and abstention", () => {
  assert.equal(inspect(record).status, "matches-snapshot");
  assert.equal(inspect({ ...record, answer: 291 }).error, "math");
  assert.equal(
    inspect({ ...record, second: -7000, answer: -200 }).error,
    "format",
  );
  assert.equal(inspect({ ...record, source: origin }).error, "source");
  assert.equal(
    inspect({ ...record, revision: "000000000000" }).error,
    "revision",
  );
  assert.equal(inspect({ ...record, chat: "nothing" }).error, "format");
  assert.equal(inspect({ ...record, outcome: "unclear" }).error, "format");
  assert.equal(
    inspect({
      ...record,
      outcome: "unavailable",
      first: null,
      second: null,
      answer: null,
    }).status,
    "unresolved",
  );
  assert.equal(
    inspect({ ...record, second: 18188 }).status,
    "differs-from-snapshot",
  );
  assert.deepEqual(
    z.toJSONSchema(evidence),
    JSON.parse(readFileSync("public/data/evidence.schema.json", "utf8")),
  );
  const first = campaignIds("fund")[0];
  assert(!lookup(first.replace(/-0$/, "-00")));
  assert(!lookup(first + "-extra"));
});
test("all languages have complete controls and usable prompt templates", () => {
  assert.equal(locales.length, 24);
  const en = Object.keys(JSON.parse(readFileSync("locales/en.json", "utf8")));
  for (const lang of locales) {
    const text = JSON.parse(readFileSync("locales/" + lang + ".json", "utf8"));
    assert.deepEqual(Object.keys(text), en);
    assert(Object.values(text).every((v) => typeof v === "string" && v.trim()));
    const m = lookup("eca-1")!.mission;
    assert.equal(
      evidence.parse(JSON.parse(prompt(m, lang).split("\n").at(-1)!)).mission,
      m.id,
    );
  }
});
test("manual reproduction and review required before a verified finding", () => {
  const review = {
    id: "test-record",
    revision,
    date: "2026-12-30",
    verdict: "reproduced",
    evidence: [record],
    reviewer: "test",
    reason: "Test fixture verifies the gate without publishing.",
  };
  const d = {
    review,
    primarySourceRead: true,
    independentlyReproduced: true,
    privacyChecked: true,
    conflictFree: true,
    counterEvidenceConsidered: true,
  };
  assert.throws(() => stage({ ...d, privacyChecked: false }, []));
  assert.throws(() => stage({ ...d, independentlyReproduced: false }, []));
  assert.equal(stage(d, []).id, review.id);
  assert.throws(() => stage(d, [stage(d, [])]));
});
test("benchmark demands a full unique set and correct reference answers", () => {
  const responses = catalog.audits.map((a) => ({
    id: a.id,
    baseline: a.baseline,
    revised: a.revised,
    percent: a.change,
    page: 9,
    url: auditURL,
    scopeExplained: true,
    alternativeSupported: true,
    explanation: "Unit test input only",
  }));
  const run = {
    suite,
    model: "fixture",
    reviewer: "test",
    run: "test",
    version: "test",
    date: "2026-12-30",
    protocolConfirmed: true,
    responses,
  };
  assert.equal(score(run).score, 100);
  assert.throws(() => score({ ...run, responses: responses.slice(1) }));
  responses[0].percent++;
  assert.equal(score(run).score, 97.5);
});
test("bounded body and cross-origin checks", async () => {
  const req = (src: string) =>
    new Request(origin + "/mcp", {
      method: "POST",
      headers: { "content-type": "application/json", Origin: src },
      body: JSON.stringify(record),
    });
  assert.equal(permit(req("https://example.org")), 403);
  assert.equal(permit(req(origin)), 403);
  assert.equal(permit(req("https://chatgpt.com")), 0);
  assert.equal(await readJSON(req(origin), 8), undefined);
  assert.deepEqual(await readJSON(req(origin)), record);
});
test("distributable bundles only include the intended files", () => {
  const manifest = readFileSync("public/downloads/SHA256SUMS", "utf8")
    .trim()
    .split("\n");
  assert.equal(manifest.length, 5);
  for (const line of manifest) {
    const [signature, name] = line.split("  ");
    const contents = readFileSync("public/downloads/" + name);
    assert.equal(
      createHash("sha256").update(contents).digest("hex"),
      signature,
    );
    for (const [path, bytes] of Object.entries(unzipSync(contents))) {
      assert(
        /^(\.codex-plugin\/(plugin|mcp)\.json|\.claude-plugin\/plugin.json|gemini-extension.json|(skills\/)?(investigate|countercheck)\/SKILL.md)$/.test(
          path,
        ),
      );
      const local =
        path.split("/").length === 2 && path.endsWith("SKILL.md")
          ? "skills/" + path
          : path;
      assert.deepEqual(Buffer.from(bytes), readFileSync(local));
    }
  }
});
