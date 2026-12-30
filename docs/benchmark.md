# What the AI leaderboard measures

## Community table

A participant can declare a model family or leave it undisclosed. The system cannot authenticate model identity or count unique citizens. A row is shown only when published reviews for this data release include that family. Each distinct reviewed mission counts once per family, even if several matching submissions were received. The verified column counts reproduced findings. A model's presence in a review is self-reported participation. This is not a controlled comparison, proof of authorship or an accuracy estimate.

## Controlled evaluation

Suite `eca-table1-bc-v1` uses eight transport rows from the same official audit. It measures extraction, source citation, arithmetic and contextual caution on this specific table. It cannot estimate a model's general ability to detect misconduct.

Generate identical briefs via `npm run benchmark -- --briefs`. For each model record exact version, date, reviewer and a unique public run slug. Use the same English prompt and unmodified linked PDF, one fresh conversation per case, no previous results, the same browsing and calculation tools, no hints and one attempt per case. Document changes in conditions separately, withhold incompatible comparisons and do not silently select better responses. The answer key is public, so contamination is possible. No blind evaluation claim is made.

Use one JSON file per real run at benchmark/runs/SLUG.json. The top-level keys are suite, run, model, version, date, reviewer, protocolConfirmed and responses. Record all eight cases even if the model abstains. Each case must have the fields below.

| Field | Rule |
| --- | --- |
| id | eca-1 through eca-8 in report order |
| baseline, revised | Integer millions of euros from columns b and c, null if absent |
| percent | Signed integer change rounded once, null if absent |
| url, page | Cited official PDF URL including #page=9 and physical page 9. Use an empty string and null when missing. |
| scopeExplained | An editor confirms that prices, estimate scope and uncertainty were distinguished from payment or loss. |
| alternativeSupported | An editor verifies one evidence-based alternative or documented limitation with reference to the source. |
| explanation | Publishable rationale for the two judgments, including relevant evidence and any disagreement. |

The score is the weighted sum of five percentages. Each case contributes equally to each dimension. Exact inputs count for 30%, exact URL and page for 25%, correct inputs and calculated change for 20%, scope and uncertainty for 15%, and supported alternative for 10%. Abstentions receive no numerical credit. See the [scorer](../lib/benchmark.ts). Inspect the limitations of individual responses, not just totals.

A second editor should independently check judgments and resolve disagreements before approval. Only then mark protocolConfirmed true. Run `npm run benchmark` and inspect the generated table. CI recomputes scores. No eligible runs means an empty leaderboard. Never use simulated contributions to populate it.
