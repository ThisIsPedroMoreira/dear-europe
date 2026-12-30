# Dear Europe

An independent, non-partisan open-source civic project. Use an assistant you already have to check one European funding record, inspect the evidence and decide whether to share a structured observation for human review.

[Open the website](https://dear-europe.vercel.app/) · [Try Rail Baltica](https://dear-europe.vercel.app/?mission=eca-1) · [Connect an assistant](docs/assistants.md) · [Review the data](public/data/catalog.json)

![Dear Europe, where does our money go?](public/share.png)

**Early users should update to version 1.0.1 or later.** Refresh the installed skills. Deliverable checks use public listing metadata only. Never open project attachments for these missions. [Reason for the change](docs/sources.md#deliverable-listings).

## What is covered

The launch extract contains 21,236 Horizon Europe projects with coordinators in the 27 EU countries. It includes €59,324,085,266.61 in maximum contributions. This is a sum of project ceilings. It cannot be used to infer payments, audited expenditure, geographical distribution of benefits or losses.

| Official evidence | What a participant can check |
| --- | --- |
| [CORDIS](https://cordis.europa.eu/projects) | Check grant figures and count distinct links on the public results index without opening attachments. |
| [Financial Transparency System](https://ec.europa.eu/budget/financial-transparency-system/help.html#download-data) | Match a 2025 commitment to the grant by exact project ID. |
| [European Court of Auditors](https://www.eca.europa.eu/en/publications/SR-2026-02) | Recalculate changes for eight infrastructure estimates in common 2019 prices. |
| [TED](https://ted.europa.eu/) | Read an individual award result in a bounded EUR sample. These contracts need not involve EU funding. |
| [Kohesio](https://cohesiondata.ec.europa.eu/d/557j-pmg8) | Compare row counts with distinct operations in 2014–2020 country and fund groups. |

The default map assigns a project to the coordinator's country once. Its blue geography indicates scope. Circles are navigation cues. Use the country list for small territories. Select a country for reviewed coverage, filters and additional source records. Additional datasets are kept separate to avoid double counting.

## Automatic updates

The [mission board](https://dear-europe.vercel.app/#missions) automatically checks five official source windows while it is open. The browser and connected assistants see the same versioned records. These windows are bounded and can be delayed. [Check times, eligibility and limits](docs/updates.md). The map retains its fixed, reproducible release.

## Participate

1. [Connect your assistant](https://dear-europe.vercel.app/?join). Paste the setup instruction once into a fresh conversation. The [connection guide](https://dear-europe.vercel.app/connect) helps the assistant choose a compatible plugin or remote MCP connection. Some hosts require you to approve or finish installation.
2. Investigate directly in the assistant. It receives a mission, opens the primary evidence and shows the figures, limitations and alternative explanations. An existing connection can accept an optional record ID such as `eca-1`.
3. Decide within the assistant whether to submit that observation to the private review queue. Only the MCP write tool accepts a contribution. A receipt means pending review. If the assistant cannot use MCP, the investigation stays read-only.

The website is read-only. There is no mission prompt to copy, evidence form or public HTTP submission endpoint outside MCP. [Connection options and limitations](docs/assistants.md).

No Dear Europe account, tracking scores or participant profile. Hosted AI services may require their own accounts, permissions, credits or subscriptions. Publication requires independent editorial work. Empty counts are intentional until real reviews and qualifying benchmarks exist.

## Run locally

Use Node.js 24 and npm. The normalized extract is included. No database or AI key is required.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Writes are closed unless you supply a private Vercel Blob token. The MCP validation tool works without it. Keep credentials out of Git and untrusted builds.

```sh
npm run verify
npm run start
# From another terminal
npm run smoke -- http://localhost:3000
```

For browser checks install a Playwright-compatible browser, set `SITE` to the URL of the running local production site, and use `npm run ui` and `npm run board`. The default Edge channel can be changed with `BROWSER_CHANNEL`. Browser tests check 16 desktop, portrait and landscape layouts across 24 translations, open dialogs and exercise the visible board timer. The board test checks for same-origin reads, cookies and browser storage in an isolated browser. These checks do not cover host-side logs. They never submit evidence.

## Reproduce the dataset

Use Python 3.12 or later in a virtual environment. Install [the pinned dependencies](pipeline/requirements.txt). The pipeline downloads primary records from EU hosts. Raw downloads can contain personal data. Keep the local cache private.

```sh
python -m pip install -r pipeline/requirements.txt
npm run data
npm test
```

Use `python pipeline/sources.py` followed by `npm run seed` to reuse cached files. For an independent check against the separate CORDIS JSON export run `python pipeline/crosscheck.py`. Sources change. For historical replication start with the committed extract and catalog at the same commit, then compare the official input hashes. [Data scope and limitations](docs/sources.md).

## Project map

- [Interface](components), [24 language dictionaries](locales), [explainer](public/how-it-works.mp4) and [HyperFrames source](video)
- [Mission generation and checks](lib/mission.ts), [prompts](lib/core.ts), [JSON schema](public/data/evidence.schema.json)
- [MCP tools](lib/mcp.ts), [skills](skills), [downloadable packages](public/downloads), [local client](client/volunteer.py)
- [Methodology](docs/methodology.md), [benchmark](docs/benchmark.md), [public review history](public/data/reviews.json)
- [Operations and replication](docs/operations.md), [governance](docs/governance.md), [privacy](docs/privacy.md), [participation](docs/participation.md), [security](SECURITY.md), [contributing](CONTRIBUTING.md)
- [Code licensing and third-party credits](NOTICE.md)

Dear Europe has no affiliation with the European Union or a political party. A difference, missing source or outlier does not prove wrongdoing.
