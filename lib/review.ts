import { z } from "zod";
import { referenceSchema } from "./reference";
import { evidence } from "./schema";
import { codes, revision, type Review } from "./core";
import { inspect, lookup } from "./mission";
const ref = z.string().regex(/^[a-z0-9-]{5,70}$/);
const reviewer = z.string().regex(/^[a-zA-Z0-9_-]{2,39}$/);
const schema = z.strictObject({
  reference: referenceSchema.optional(),
  id: ref,
  revision: z.string(),
  country: z.enum(codes).optional(),
  date: z.iso.date(),
  verdict: z.enum(["reproduced", "unresolved", "corrected"]),
  evidence: z.array(evidence).min(1).max(5),
  reviewer,
  reason: z.string().min(30).max(1500),
  supersedes: ref.optional(),
});
export function validateReview(value: unknown, earlier: Review[]) {
  const r = schema.parse(value);
  if (earlier.some((x) => x.id === r.id)) throw Error("Duplicate review ID");
  const m = r.evidence[0].mission;
  const previous = earlier.find((x) => x.id === r.supersedes);
  if (r.supersedes && (!previous || previous.evidence[0].mission !== m))
    throw Error("Correction must reference an earlier review for this mission");
  if (r.verdict === "corrected" && !previous)
    throw Error("Missing correction history");
  if (earlier.some((x) => x.supersedes === r.supersedes && r.supersedes))
    throw Error("Conflicting corrections");
  if (
    earlier.some(
      (x) =>
        x.revision === r.revision &&
        x.evidence[0].mission === m &&
        !earlier.some((y) => y.supersedes === x.id) &&
        x.id !== r.supersedes,
    )
  )
    throw Error("Already reviewed. Cite the superseded record.");
  if (r.evidence.some((x) => x.revision !== r.revision || x.mission !== m))
    throw Error("Mixed assignments");
  if (r.revision !== revision && !r.reference) {
    if (/-v[a-f0-9]{12}$/.test(m)) throw Error("Missing feed reference");
    return r;
  }
  const task = lookup(m, r.reference);
  if (!task || task.mission.country !== r.country)
    throw Error("Unknown mission or incorrect country");
  for (const e of r.evidence) {
    const check = inspect(e, r.reference);
    if (!check.status) throw Error("Invalid evidence");
    if (
      r.verdict === "reproduced" &&
      !["matches-snapshot", "needs-document-review"].includes(check.status)
    )
      throw Error("Resolve the conflicting evidence first");
    if (r.verdict === "reproduced" && e.first !== r.evidence[0].first)
      throw Error("Document page disagreement");
  }
  return r;
}
export function stage(value: unknown, earlier: Review[]) {
  const draft = z
    .strictObject({
      review: schema,
      primarySourceRead: z.literal(true),
      independentlyReproduced: z.boolean(),
      privacyChecked: z.literal(true),
      conflictFree: z.literal(true),
      counterEvidenceConsidered: z.literal(true),
    })
    .parse(value);
  const r = validateReview(draft.review, earlier);
  if (!r.reference && r.revision !== revision)
    throw Error("Not the current revision");
  if (r.verdict === "reproduced" && !draft.independentlyReproduced)
    throw Error("Requires independent human reproduction");
  return r;
}
