import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cents, parseGrants, parseFunds, parseNotices } from "../lib/providers";
import {
  recordID,
  referenceSchema,
  feedFor,
  type Reference,
} from "../lib/reference";
import { lookup, inspect } from "../lib/mission";
import { identify, isStale, nextCheck, drawMission } from "../lib/updates";
import { stage } from "../lib/review";
import { catalog, type Result } from "../lib/core";
import { locales } from "../lib/locales";
import candidates from "../lib/seed.json";

test("currency handling rejects thousands separators and fractional cents", () => {
  assert.equal(cents("1234.5"), 123450);
  assert.equal(cents("0.01"), 1);
  assert.equal(cents("0"), 0);
  for (const v of ["1,900.25", "0.1001", null, true, NaN, -1, "1e7", "12.3.4"])
    assert.equal(cents(v), undefined);
});

test("rolling sources can only become tasks through the approved schema", () => {
  const record = {
    "publication-number": "908379-2026",
    "publication-date": "2026-12-30+01:00",
    "total-value-cur": ["EUR"],
    "buyer-country": ["ITA"],
    "total-value": 4134376.17,
    "form-type": "result",
  };
  const source = { notices: [record], timedOut: false };
  const result = parseNotices(source);
  assert.deepEqual(result, [
    {
      kind: "notice",
      ref: "908379-2026",
      day: "2026-12-30",
      amount: 413437617,
      country: "IT",
    },
  ]);
  assert.throws(() => parseNotices({ ...source, timedOut: true }));
  for (const change of [
    { "total-value-cur": ["GBP"] },
    { "buyer-country": ["ITA", "GRC"] },
    { "form-type": "planning" },
    { "publication-number": "not a notice" },
    { "total-value": -5 },
  ]) {
    assert.equal(
      parseNotices({ notices: [{ ...record, ...change }] }).length,
      0,
    );
  }
  const project = {
    id: "101353161",
    acronym: "METACARE",
    title: "META‐ENHANCED TEST FOR ADVANCED CARE",
    contentUpdateDate: "2026-12-24 11:32:37",
    ecMaxContribution: "4101655.82",
    totalCost: "0",
    relations: {
      associations: [
        { attributes: { type: "coordinator" }, address: { country: "IT" } },
        {
          attributes: { type: "relatedLegalBasis" },
          frameworkProgramme: "HORIZON",
        },
      ],
    },
  };
  const grants = parseGrants({ content: { hits: [{ source: project }] } });
  assert.equal(grants.length, 1);
  assert(!("relations" in grants[0]));
  assert.equal(
    parseGrants({
      content: {
        hits: [{ source: { ...project, relations: { associations: [] } } }],
      },
    }).length,
    0,
  );
  assert.equal(
    parseFunds(
      [
        {
          country: "Austria",
          fund_code: "ERDF",
          records: "1440",
          operations: "1440",
        },
      ],
      "2024-12-09",
    ).length,
    1,
  );
  assert.throws(() =>
    parseFunds(
      [
        {
          country: "Austria",
          fund_code: "ERDF",
          records: "1",
          operations: "2",
        },
      ],
      "2024-12-09",
    ),
  );
});

test("file-backed feed references are bounded, reproducible and usable after rotation", () => {
  const groups = referenceSchema
    .array()
    .parse([
      ...candidates.output,
      ...candidates.commitment,
      ...candidates.fund,
    ]);
  assert.equal(groups.length, new Set(groups.map((r) => recordID(r).id)).size);
  for (const ref of groups) {
    const { id, revision } = recordID(ref);
    assert.equal(feedFor(id), ref.kind);
    assert.equal(
      recordID(Object.fromEntries(Object.entries(ref).reverse()) as Reference)
        .id,
      id,
    );
    const task = lookup(id, ref)!;
    assert.equal(task.mission.country, ref.country);
    assert.equal(task.mission.revision, revision);
    assert(new URL(task.mission.source).hostname.endsWith(".europa.eu"));
    const [first, second, answer] = task.key ?? [1, null, null];
    const evidence: Result = {
      mission: id,
      revision,
      first,
      second,
      answer,
      source: task.mission.source,
      model: "Undisclosed",
      outcome: "observed",
    };
    assert(!inspect(evidence).value);
    assert.equal(
      inspect(evidence, ref).status,
      task.key ? "matches-snapshot" : "needs-document-review",
    );
    assert(
      !inspect({ ...evidence, source: "https://example.org/" }, ref).value,
    );
    assert(!lookup(id, { ...ref, day: "2000-01-01" }));
    if (ref.kind === "fund")
      assert.equal(
        identify(ref),
        "fund-" +
          ref.country +
          "-" +
          catalog.cohesion.findIndex(
            (row) => row.country === ref.country && row.fund === ref.ref,
          ),
      );
  }
  const ref = groups.find((row) => row.kind === "commitment")!;
  const { id, revision } = recordID(ref);
  const t = lookup(id, ref)!;
  const [first, second, answer] = t.key!;
  const observation = {
    mission: id,
    revision,
    source: t.mission.source,
    first,
    second,
    answer,
    outcome: "observed",
    model: "Undisclosed",
  };
  const draft = {
    review: {
      reference: ref,
      id: "test-fixture",
      country: ref.country,
      revision,
      date: "2026-12-30",
      verdict: "reproduced",
      evidence: [observation],
      reviewer: "test",
      reason: "Testing the independent review gate for a dated reference.",
    },
    primarySourceRead: true,
    independentlyReproduced: true,
    privacyChecked: true,
    conflictFree: true,
    counterEvidenceConsidered: true,
  };
  assert.equal(stage(draft, []).id, "test-fixture");
  assert.throws(() =>
    stage({ ...draft, review: { ...draft.review, reference: undefined } }, []),
  );
  assert.throws(() =>
    stage(
      {
        ...draft,
        review: { ...draft.review, reference: { ...ref, day: "2001-02-03" } },
      },
      [],
    ),
  );
});

test("UTC cache windows roll once at the boundary, even after a quiet period", () => {
  const start = Date.parse("2026-12-30T12:00:00Z");
  for (const kind of [
    "grant",
    "notice",
    "fund",
    "output",
    "commitment",
  ] as const) {
    const interval = ["grant", "notice"].includes(kind) ? 300000 : 3600000;
    assert.equal(nextCheck(kind, start - 1), start);
    assert.equal(nextCheck(kind, start), start + interval);
    assert.equal(nextCheck(kind, start + interval - 1), start + interval);
    assert.equal(
      nextCheck(kind, start + 86400000),
      start + 86400000 + interval,
    );
  }
});
test("assistant draws include new versions and count equivalent fixed checks once", () => {
  const fund = referenceSchema.parse(candidates.fund[0]);
  assert(fund.kind === "fund");
  const existing = identify(fund);
  const changed = { ...fund, rows: fund.rows + 1 };
  const fixed = [existing];
  const window = [fund, changed];
  const fresh = drawMission(fixed, window, (size) => {
    assert.equal(size, 2);
    return 1;
  });
  assert.equal(fresh?.id, recordID(changed).id);
  assert.equal(drawMission(fixed, window, () => 0)?.id, existing);
  assert.equal(drawMission([], window, () => 0)?.id, existing);
  assert.equal(drawMission(fixed, [])?.id, existing);
  assert.equal(drawMission([], []), undefined);
});
test("old feed data cannot be presented indefinitely as current", () => {
  const now = Date.now();
  const feed = {
    kind: "grant" as const,
    checkedAt: new Date(now).toISOString(),
    hash: "",
    sourceURL: "",
    records: [],
  };
  assert.equal(isStale(feed, now), false);
  assert.equal(isStale(feed, now + 720000), true);
  assert.equal(isStale({ ...feed, checkedAt: "invalid" }, now), true);
});

test("the browser is read-only and all locales use a single setup prompt and caption track", () => {
  for (const lang of locales) {
    const d = JSON.parse(readFileSync("locales/" + lang + ".json", "utf8"));
    assert.equal(d.invitation.split("@").length, 2);
    assert(!("paste" in d || "prompt" in d));
    assert.equal(
      readFileSync("public/captions/" + lang + ".vtt", "utf8").match(/ --> /g)
        ?.length,
      7,
    );
  }
  for (const name of [
    "Explorer",
    "Site",
    "Participate",
    "Shared",
    "useFeeds",
    "Findings",
  ]) {
    const code = readFileSync(
      "components/" + name + (name === "useFeeds" ? ".ts" : ".tsx"),
      "utf8",
    );
    assert(
      !/<(textarea|form|input)\b|\blocalStorage\b|method:\s*["'](POST|DELETE|PUT)|\/api\/submit/.test(
        code,
      ),
    );
  }
});
