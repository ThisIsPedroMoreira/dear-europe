import { get, list, del } from "@vercel/blob";
import { readFileSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { inspect, lookup } from "../lib/mission";
import { revision, published, type Result } from "../lib/core";
import { referenceSchema, type Reference } from "../lib/reference";
import { stage, validateReview } from "../lib/review";
const [action, ...paths] = process.argv.slice(2);
const pathPattern = /^inbox\/\d{4}-\d{2}-\d{2}\/[a-f0-9]{64}\.json$/;
const draft = "private/review.json";
async function main() {
  if (action === "check") {
    published.forEach((v, i) => validateReview(v, published.slice(0, i)));
    console.log(published.length, "published records checked");
    return;
  }
  if (action === "stage") {
    const row = stage(JSON.parse(readFileSync(draft, "utf8")), published);
    writeFileSync(
      "public/data/reviews.json",
      JSON.stringify([...published, row], null, 2) + "\n",
    );
    console.log(
      "Prepared a public change locally. Inspect the diff, remove any private details and seek editorial review.",
    );
    return;
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN)
    throw Error(
      "Provide production Blob access only in a trusted local shell.",
    );
  if (action === "list") {
    const r = await list({ prefix: "inbox/", limit: 1000 });
    for (const item of r.blobs) console.log(item.pathname);
    console.log(
      r.blobs.length,
      "pending items",
      r.hasMore ? "(truncated)" : "",
    );
    return;
  }
  if (
    paths.length < 1 ||
    paths.length > 5 ||
    !paths.every((p) => pathPattern.test(p))
  )
    throw Error("Specify 1 to 5 exact inbox paths.");
  if (action === "discard") {
    if (paths.length !== 1) throw Error("Discard one exact path at a time");
    await del(paths[0]);
    console.log("Removed from the private inbox");
    return;
  }
  if (action !== "prepare" || existsSync(draft))
    throw Error("Use prepare with no existing private/review.json");
  const evidence: Result[] = [];
  let reference: Reference | undefined;
  for (const path of new Set(paths)) {
    const item = await get(path, { access: "private", useCache: false });
    if (item?.statusCode !== 200) throw Error("Unable to read item");
    const received = await new Response(item.stream).json();
    const ref = referenceSchema.optional().parse(received.reference);
    const checked = inspect(received.evidence, ref);
    if (evidence.length && evidence[0].revision !== received.evidence.revision)
      throw Error("Different revisions");
    reference = ref;
    if (!checked.value)
      throw Error(
        "Invalid or stale submission. Review against its original release.",
      );
    evidence.push(checked.value);
    console.log(checked.status, path);
  }
  const mission = lookup(evidence[0].mission, reference)!.mission;
  if (evidence.some((v) => v.mission !== mission.id))
    throw Error("Different missions");
  const out = {
    primarySourceRead: false,
    independentlyReproduced: false,
    privacyChecked: false,
    conflictFree: false,
    counterEvidenceConsidered: false,
    review: {
      id: randomUUID(),
      date: new Date().toISOString().slice(0, 10),
      reference,
      revision: mission.revision,
      country: mission.country,
      reviewer: "",
      verdict: "unresolved",
      reason: "",
      evidence,
    },
  };
  mkdirSync("private", { recursive: true });
  writeFileSync(draft, JSON.stringify(out, null, 2) + "\n", {
    flag: "wx",
    mode: 0o600,
  });
  console.log(
    mission.locator,
    mission.source,
    "Inspect primary evidence, record the scope and limitations, and complete " +
      draft,
  );
}
main().catch((e) => {
  console.error(e instanceof Error ? e.message : "Review failed");
  process.exitCode = 1;
});
