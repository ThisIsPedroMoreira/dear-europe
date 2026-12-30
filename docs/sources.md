# Source register and replication

See the [machine-readable catalog](../public/data/catalog.json) for the precise URLs, TED POST body, retrieval dates, archive date, input SHA-256 values, source-specific extracts and country summaries. Download [normalized projects](../public/data/projects.json.gz) and decompress once as UTF-8 JSON. Values named amount and cost and FTS amounts are integer euro cents. Audit observations use millions of euros at 2019 prices. No currency conversion is applied.

## Horizon Europe

The [EU data portal record](https://data.europa.eu/data/datasets/cordis-eu-research-projects-under-horizon-europe-2021-2027?locale=en) supplies the three CORDIS CSV archives. The launch archive date is 27 November 2026. This is a ZIP member date, distinct from our retrieval date.

Read the four CORDIS files using the exact quoted field separator and LF record boundaries. Require a consistent field count and numeric project IDs. Some text contains unescaped quotation marks. A generic CSV reader can shift a project ID into a different column. Preserve the interior quotation marks as published. Require one coordinator row per project ID. Normalize EL to GR for the map. Retain all signed, closed and terminated projects where the coordinator country is one of the EU-27. The snapshot contains 24,628 global project rows and 21,236 in scope. This is a project cohort, not a population-wide measure of public spending.

- `id`, acronym, title, status and start/end dates follow project.csv. A terminated project may still show its original scheduled end.
- `amount` uses ecMaxContribution. The country summary includes all statuses. A ceiling on a terminated project must not be interpreted as a continuing obligation.
- `cost` uses totalCost. Where the feed supplies zero, the site reports unavailable and computes no difference. Confirm the current fact sheet independently.
- `orgId` is the published participant identifier. Only public bodies, research organisations and higher education coordinator names are retained (PUB, REC, HES). The explorer is an index of coordinating beneficiaries. It is not a registry of every consortium member. No address, tax ID, personal contact or geolocation field is retained.
- `participants` counts organization rows. `docs` and `papers` count associated dataset rows, without a claim about quality or uniqueness. The field `links` counts distinct Commission document links on deliverable records when present. Only a DOI is retained as a publication reference when available. Reuse of underlying documents may require permission.

## Independent comparison

The [cross-check](../pipeline/crosscheck.py) reads [CORDIS project JSON](https://cordis.europa.eu/data/cordis-HORIZONprojects-json.zip) independently of the CSVs. The 30 December 2026 verification used SHA-256 `50418d83661f8a7eb711977b82aa6d33e24e1cb530d28d8af03ecfcd78f769a8`. All 24,628 IDs were examined. The same 21,236 in-scope projects agreed on coordinator country, coordinator ID, published institutional name where retained, status, acronym, title, total cost and maximum contribution. The two exports come from the same institution. Agreement does not verify actual spending or completion.

The first CSV import misread internal quotation marks in some long text fields. Revision `a881f6afe189` restores 28 deliverable and 24 publication rows in scope and corrects quotation marks. Project counts, country totals and contribution amounts are unchanged. The fixed release has 58,872 deliverable rows and 92,557 publication rows. The set has 35,411 fixed assignments.

## Deliverable listings

Version 1.0.1 (data revision `e3bf53300e70`) drops the individual document identifiers. A publicly listed attachment encountered during testing carried a sensitive dissemination marking. The [Commission’s description of dissemination levels](https://ec.europa.eu/info/funding-tenders/opportunities/docs/2021-2027/horizon/temp-form/af/af_he-ppi_v8.0_en.pdf#page=50) distinguishes public and sensitive deliverables. We cannot infer the current rights or the circumstances from an index entry. Do not fetch, quote or redistribute attachments. Older Git versions contain link identifiers and instructions which are superseded. No project attachment is included in the repository.

Count distinct document identifiers separately for each grant using eligible Commission download links with the PPGMS application identifier. Only the resulting counts are stored. There were 58,204 such links across 10,670 projects. For independent reproduction, open only the project's CORDIS Results page. Count the distinct values of `documentIds` in the link targets under Deliverables without following those links. Exclude publications, third-party links and repeated targets. If the index is inaccessible or incomplete, abstain. A listing cannot establish delivery quality, publication rights or compliance.

## Financial Transparency System

[FTS help and download](https://ec.europa.eu/budget/financial-transparency-system/help.html#download-data) and [FAQ](https://ec.europa.eu/budget/financial-transparency-system/faq.html). Use the 2025 CSV. Match the exact programme name `1.0.11 - Horizon Europe` and exact project ID. Keep one contracted amount (A) per budget reference when all matching rows agree. Drop placeholder and ambiguous references. Never sum beneficiary rows with a repeated commitment. The mission for each of the 3,352 linked projects uses the first reference in lexical order. The explorer shows all matching references. These contextual values overlap the CORDIS cohort and do not enter the headline total.

## Transport

[European Court of Auditors Special Report 02/2026](https://www.eca.europa.eu/en/publications/SR-2026-02), Table 1, PDF page 9. Extract eight project rows and verify changes from columns b to c. Preserve the published percentage versus column a separately. Check footnotes on the completeness of Rail Baltica, indexation of Fehmarn Belt and the section excluded from the E59 figures. Never conflate an estimate with an EU contribution.

## Procurement

Use the [TED Search API](https://docs.ted.europa.eu/ODS/latest/reuse/search-api-demo.html). The source is page one of 100 results published on 27 November 2026. Retain one EU buyer country, one EUR currency, a nonzero result value and an extractable English category. The launch sample has 50 notices. Country is the buyer country. Only a category segment, notice number, country and value are displayed. The API can reorder a page over time. This convenience sample is not representative and does not establish that EU funds financed a contract. Verify the complete notice including lots, changes, VAT and scope. The [official direct links](https://ted.europa.eu/en/simap/developers-corner-for-reusers) provide HTML, PDF and XML when the landing page is inaccessible. Preserve the canonical notice URL for evidence.

## Cohesion

[DG REGIO 2014–2020 Kohesio projects](https://cohesiondata.ec.europa.eu/d/557j-pmg8). Query the source for grouped counts, avoiding beneficiary records. Filter to exact single-country values from the EU-27 list. Exclude cross-border country strings and groups with a missing fund. A combined fund code stays separate. Compare count(*) against distinct operation identifiers within each of the 95 launch groups. An operation may have multiple records. Do not sum groups to infer programme totals.

## Refresh and integrity

The extract revision is the first 12 hexadecimal characters of SHA-256 of canonical uncompressed project JSON followed by canonical supplemental tables. Canonical encoding uses sorted keys, compact separators and UTF-8. Retrieval timestamps and the gzip header do not enter this identifier. The ID versions assignments and is not proof of authenticity. Inspect Git history and official sources. The raw archives are intentionally not mirrored. Exact re-ingestion of replaced files requires an authorized copy matching the catalog hash.

A maintainer can run the **Refresh official data** workflow manually. Inspect the artifact, run checks locally and review the public diff before committing. A source schema change should fail loudly. Update the fixed FTS year, procurement window or audit report only with documented methodological review.
