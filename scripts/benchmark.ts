import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { score } from "../lib/benchmark";
import { benchmarks, catalog, auditURL } from "../lib/core";
import assert from "node:assert/strict";
if (process.argv.includes("--briefs")) {
  console.log(
    JSON.stringify(
      catalog.audits.map((x) => ({
        id: x.id,
        prompt:
          "Inspect " +
          auditURL +
          " for " +
          x.name +
          ". Return the b and c estimates in EUR millions, percentage change rounded to the nearest integer, URL and page, limitations and a supported alternative explanation for a difference. If evidence is unavailable abstain.",
      })),
      null,
      2,
    ),
  );
} else {
  const dir = "benchmark/runs/";
  const rows = readdirSync(dir)
    .filter((x) => x.endsWith(".json"))
    .map((name) => {
      const result = score(JSON.parse(readFileSync(dir + name, "utf8")));
      assert.equal(result.run + ".json", name);
      return result;
    })
    .sort((a, b) => b.score - a.score || a.run.localeCompare(b.run));
  if (process.argv.includes("--check")) assert.deepEqual(rows, benchmarks);
  else
    writeFileSync(
      "public/data/benchmark.json",
      JSON.stringify(rows, null, 2) + "\n",
    );
  console.log(rows.length, "benchmarks");
}
