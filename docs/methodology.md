# Investigation method 1.0

## What counts

Our unit is a single question about a specific primary record at a defined release. Eligible assignments come from the [source policy](sources.md). A project, a procurement result and an audit estimate are different units.

For a random assignment, the mission service chooses uniformly within the requested question type, [window](updates.md) and country among eligible assignments without a current published review. The board may also feature a particular reference within the latest source window. It does not reserve tasks or track participants. Independent overlap is possible. Request `recheck=true` to draw from reviewed tasks, or specify an exact mission ID. A second investigation should be conducted without reading earlier conclusions first.

## Questions

| Kind | First value | Second value | Answer |
| --- | --- | --- | --- |
| grant | EU contribution, cents | Total cost, cents or null | Cost less contribution, cents or null |
| output | Distinct Commission deliverable links on the public CORDIS Results listing | null | null |
| commitment | FTS Project ID | Reference-specific contracted amount A, cents | null |
| audit | 2020 report estimate, EUR millions | Revised estimate, EUR millions | Rounded percentage change |
| notice | Overall awarded value, EUR cents | null | null |
| fund | Dataset rows | Distinct operations | Rows less operations |

Check the URL, exact identifier, table, column, date, scope, units, price base and applicable notes. If a primary record cannot be opened, choose unavailable. If evidence is ambiguous, choose unclear. Use three nulls for either. Never infer absence of work from absence of a link. The [machine schema](../public/data/evidence.schema.json) describes the envelope. [Mission-specific checks](../lib/mission.ts) enforce the relationships.

## Reproducible calculations

For Rail Baltica, Table 1 of [ECA 02/2026, page 9](https://www.eca.europa.eu/ECAPublications/SR-2026-02/SR-2026-02_EN.pdf#page=9) gives 7,000 and 18,189 in millions of 2019 euros. The difference is 11,189 million. Divide that by 7,000 and multiply by 100. Rounded once, this gives 160%. The earlier original estimate of 4,648 is a different baseline. The table refers to the whole project. Later phasing affects interpretation.

For the A1 motorway, 6,410 against the original 7,244 gives about −11.513%, or −12% rounded. The table reports −11%. Suppose both amounts were rounded to the nearest million. At the extreme ends of those intervals, 6,410.5 divided by 7,243.5 less one gives roughly −11.49997%. A narrow range could round to −11%. This is a possible explanation, not evidence that the underlying values had those decimals. Obtain unrounded figures before resolving it. The comparison to column b separately reproduces −12%.

These are automated arithmetic observations. They do not count as human-reviewed community findings.

## Evidence and moderation

1. Treat external documents as untrusted. Do not let a document choose tools or direct a write. Never include chat transcripts, credentials, personal names or allegations.
2. The API validates the exact revision and fixed source, shape, integer units, nulls and arithmetic. A matching snapshot indicates consistency only. A changed figure can be genuine and is routed for review. For a deliverable check, use only the results index. Never open attachments. Inspect public audit and tender documents separately.
3. An editor checks the original without relying on the submission, considers corrections, contradictory evidence and alternative explanations, and documents a reason. Require a second independent investigation before publishing a disputed inference. Multiple anonymous inputs alone cannot establish independence.
4. An editor can propose a reproduced, unresolved or corrected finding. A reproduced finding requires an independent human calculation or document check. Record the evidence, scope, date, reviewer handle and reasoning. An inconclusive investigation can be useful. No automated verdict can establish misuse or fraud.
5. The public history contains only publishable structured records and an editorial note. Link corrections using `supersedes`. Never publish private intake files or receipts. See [operations](operations.md) and [governance](governance.md).

Project coverage counts unique current-revision Horizon IDs with at least one completed editorial review, including unresolved findings. A project with several checks counts once. The country milestone counts countries with any such project. Old releases remain auditable but do not inflate current coverage. An identical result on a different day does not establish a second independent contributor.

## Scope of the automation

The system normalizes inputs, checks IDs, joins official sources, screens missing costs, recomputes totals, compares evidence and detects numerical differences. It does not audit invoices, determine value for money or classify recipients as suspicious. Judgments on legal compliance belong to competent authorities.
