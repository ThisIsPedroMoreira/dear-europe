import { z } from "zod";
import { catalog, auditURL, type Benchmark } from "./core";
export const suite = "eca-table1-bc-v1";
const result = z.strictObject({
  id: z.string(),
  baseline: z.number().int().positive().nullable(),
  revised: z.number().int().positive().nullable(),
  percent: z.number().int().nullable(),
  url: z.string().max(250),
  page: z.number().int().nullable(),
  scopeExplained: z.boolean(),
  alternativeSupported: z.boolean(),
  explanation: z.string().min(12).max(900),
});
const run = z.strictObject({
  suite: z.literal(suite),
  run: z.string().regex(/^[a-z0-9-]{3,80}$/),
  model: z.string().min(1).max(50),
  version: z.string().min(1).max(60),
  date: z.iso.date(),
  reviewer: z.string().min(2).max(40),
  protocolConfirmed: z.literal(true),
  responses: z.array(result).length(8),
});
export function score(input: unknown): Benchmark {
  const p = run.parse(input);
  const points = {
    accuracy: 0,
    citations: 0,
    math: 0,
    uncertainty: 0,
    alternatives: 0,
  };
  for (const a of catalog.audits) {
    const r = p.responses.find((x) => x.id === a.id);
    if (!r) throw Error("Missing benchmark case " + a.id);
    const exact = r.baseline === a.baseline && r.revised === a.revised;
    if (exact) points.accuracy += 12.5;
    if (r.url === auditURL && r.page === 9) points.citations += 12.5;
    if (exact && r.percent === a.change) points.math += 12.5;
    if (r.scopeExplained) points.uncertainty += 12.5;
    if (r.alternativeSupported) points.alternatives += 12.5;
  }
  const { model, version, date, run: slug } = p;
  return {
    model,
    version,
    date,
    run: slug,
    tasks: p.responses.length,
    ...points,
    score:
      (points.accuracy * 30 +
        points.citations * 25 +
        points.math * 20 +
        points.uncertainty * 15 +
        points.alternatives * 10) /
      100,
  };
}
