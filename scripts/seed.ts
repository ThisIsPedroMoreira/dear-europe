// Precompute the bounded candidate set from the same raw archives as the
// fixed extract. Production can skip unchanged bulk downloads.
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { parseCommitments, parseOutputs } from "../lib/batches";
import { parseFunds } from "../lib/providers";
import { sources } from "../lib/core";
import assert from "node:assert/strict";
function read(name: "ftsdata" | "deliverables" | "kohesio") {
  const data = readFileSync(".cache/" + name);
  assert.equal(
    createHash("sha256").update(data).digest("hex"),
    sources[name].sha256,
  );
  return data;
}
const entries = {
  output: parseOutputs(read("deliverables")),
  commitment: parseCommitments(read("ftsdata"), 2025),
  fund: parseFunds(
    JSON.parse(read("kohesio").toString()),
    new Date(sources.kohesio.validators.lastModified)
      .toISOString()
      .slice(0, 10),
  ),
};
for (const [kind, rows] of Object.entries(entries)) {
  assert(rows.length > 0, kind + " produced no records");
  console.log(kind, rows.length, "reference rows");
}
writeFileSync("lib/seed.json", JSON.stringify(entries, null, 2) + "\n");
