# How new missions appear

The website and the MCP server use the same provider adapters and identifiers. The mission board has two views.

**Latest records** reads a bounded set of recent source records. When the board is on screen in an active tab, it checks again automatically. The website has no write tool. An assistant can call `get_updates` with a kind, then `get_mission` with that kind and `latest: true`, or supply an exact mission ID.

**Fixed release** uses the versioned extract committed to this repository. It includes the map, the project explorer and eight transport comparisons. Those comparisons concern a particular table in a particular edition of an official audit. They remain fixed. New records do not rewrite history, count as reviewed, or change the funding total. Map coverage counts reviewed assignments from the current fixed cohort only.

| Source | Eligible window | Nominal revalidation |
| --- | --- | --- |
| [CORDIS projects](https://cordis.europa.eu/projects) | First 40 projects returned by update date descending. Retain Horizon projects with one EU coordinator and usable amounts. | 5 minutes |
| [TED results](https://docs.ted.europa.eu/api/latest/search.html) | First 100 result notices sorted by publication date descending. Require a single EU buyer country and positive, unambiguous EUR total. The provider orders ties. | 5 minutes |
| [CORDIS deliverables](https://cordis.europa.eu/data/cordis-HORIZONprojectDeliverables-csv.zip) | Up to 80 recent additional official documents linked to projects in the fixed cohort. The fixed release already covers one selected document per eligible project. | 1 hour |
| [Financial Transparency System](https://ec.europa.eu/budget/financial-transparency-system/help.html#download-data) | Up to 80 additional references, ordered by publication date. Require a consistent contracted amount and project ID in the published file. For a new reporting year, probe the corresponding public annual CSV and verify its structure before use. | 1 hour |
| [Kohesio](https://cohesiondata.ec.europa.eu/d/557j-pmg8) | Current single-country and fund groups in the named 2014–2020 dataset. A source may remain unchanged for years. | 1 hour |

Intervals are targets for the server cache during use. The browser asks for the first two windows once a minute and for the remaining windows about every ten minutes while visible. It stops while hidden. The CDN and instance cache can add a delay. A request to an expired Next.js cache may receive the previous version while the provider refreshes. There is no continuously running worker, provider webhook, complete change log or guarantee that every record will be seen. Temporary outages, rate limits, large batches, changed file formats and records leaving the window can prevent inclusion. An update timestamp describes a source check. It cannot establish when money was spent or when a human checked a record.

The first two providers use bounded JSON searches. Larger CSV files are compared by Last-Modified, size and, where available, ETag. If these validators match the archived file, precomputed rows are used. A changed validator triggers a new bounded download and parsing. Validator checks cannot detect a change that preserves all validators. The sources, limits, queries and exclusions are public in [providers](../lib/providers.ts), [batches](../lib/batches.ts), [updates](../lib/updates.ts) and [the offline seed](../scripts/seed.ts). Public API examples include [current grant candidates](https://dear-europe.vercel.app/api/updates?kind=grant) and [current notices](https://dear-europe.vercel.app/api/updates?kind=notice).

## Reproducibility and failures

A source response carries a check time, URL and SHA-256 of the response bytes used for extraction. The notice endpoint also includes its POST body. Raw files may contain personal information and are not republished. A new task has a suffix derived from the first twelve hex characters of SHA-256 of the normalized, key-sorted public record. The suffix is a version label. It cannot prove authenticity. Equivalent checks use their original task IDs. A submission must refer to a currently resolvable assignment and match its version. The server attaches the source fields for a new task itself. A volunteer cannot replace them. The editor can reproduce those checks after the window rotates. Reviewed versions can be reopened through their ID. Corrections and previous snapshots remain in Git.

The server refuses new assignments from a feed older than two nominal intervals plus 90 seconds. When no usable response is available, the board marks the source delayed. The fixed release remains available. A superseded or expired task can require a new investigation. Do not copy answers into a new revision. Remote documents and metadata are untrusted.

Run `npm run live` after deployment. For a different target, use `npm run live -- http://127.0.0.1:3000`. The [diagnostic](../scripts/live.ts) checks all five provider windows, their assignment IDs, the web interface to the data, the MCP tools and non-persistent validation. Run a full fixed release refresh separately as described in [operations](operations.md). Availability and freshness also depend on shared [Vercel limits](https://vercel.com/docs/plans/hobby).
