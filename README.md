# Dear Europe

An independent, non-partisan open-source civic project. Use an assistant you already have to check one European funding record, inspect the evidence and decide whether to share a structured observation for human review.

[Open the website](https://dear-europe.vercel.app/) · [Try Rail Baltica](https://dear-europe.vercel.app/?mission=eca-1) · [Connect an assistant](docs/assistants.md) · [Review the data](public/data/catalog.json)

![Dear Europe, where does our money go?](public/share.png)

## What is covered

The launch extract contains 21,236 Horizon Europe projects with coordinators in the 27 EU countries. It includes €59,324,085,266.61 in maximum contributions. This is a sum of project ceilings. It cannot be used to infer payments, audited expenditure, geographical distribution of benefits or losses.

| Official evidence | What a participant can check |
| --- | --- |
| [CORDIS](https://cordis.europa.eu/projects) | Check grant figures and locate a grant identifier inside a public deliverable. |
| [Financial Transparency System](https://ec.europa.eu/budget/financial-transparency-system/help.html#download-data) | Match a 2025 commitment to the grant by exact project ID. |
| [European Court of Auditors](https://www.eca.europa.eu/en/publications/SR-2026-02) | Recalculate changes for eight infrastructure estimates in common 2019 prices. |
| [TED](https://ted.europa.eu/) | Read an individual award result in a bounded EUR sample. These contracts need not involve EU funding. |
| [Kohesio](https://cohesiondata.ec.europa.eu/d/557j-pmg8) | Compare row counts with distinct operations in 2014–2020 country and fund groups. |

The default map assigns a project to the coordinator's country once. Its blue geography indicates scope. Circles are navigation cues. Use the country list for small territories. Select a country for reviewed coverage, filters and additional source records. Additional datasets are kept separate to avoid double counting.

## Participate

1. Open a [mission](https://dear-europe.vercel.app/#missions). Copy it into an assistant with public web access, or connect the [remote MCP endpoint](https://dear-europe.vercel.app/mcp) using Streamable HTTP. A direct browser GET to this endpoint intentionally returns 405.
2. Check the original source. Ask what could explain or invalidate the observation. Return just the structured JSON object to that mission.
3. Preview the fields. Submit only if you agree to review and possible publication of the evidence. Keep your receipt locally. A receipt means pending review.

No Dear Europe account, tracking scores or participant profile. Hosted AI services may require their own accounts, permissions, credits or subscriptions. Publication requires independent editorial work. Empty counts are intentional until real reviews and qualifying benchmarks exist.

## Run locally

Use Node.js 24 and npm. The normalized extract is included. No database or AI key is required.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Writes are closed unless you supply a private Vercel Blob token. The public validation endpoint works without it. Keep credentials out of Git and untrusted builds.

```sh
npm run verify
npm run start
# From another terminal
npm run smoke -- http://localhost:3000
```

For browser checks install a Playwright-compatible browser, set `SITE` to the URL of the running local production site, and use `npm run ui`. The default Edge channel can be changed with `BROWSER_CHANNEL`. Browser tests check all translations and open dialogs. They never submit evidence.

## Reproduce the dataset

Use Python 3.12 or later in a virtual environment. Install [the pinned dependencies](pipeline/requirements.txt). The pipeline downloads primary records from EU hosts. Raw downloads can contain personal data. Keep the local cache private.

```sh
python -m pip install -r pipeline/requirements.txt
npm run data
npm test
```

Use `python pipeline/sources.py` to reuse previously retrieved files. Sources change. For historical replication start with the committed extract and catalog at the same commit, then compare the official input hashes. [Data scope and limitations](docs/sources.md).

## Project map

- [Interface](components) and [24 language dictionaries](locales)
- [Mission generation and checks](lib/mission.ts), [prompts](lib/core.ts), [JSON schema](public/data/evidence.schema.json)
- [MCP tools](lib/mcp.ts), [skills](skills), [downloadable packages](public/downloads), [local client](client/volunteer.py)
- [Methodology](docs/methodology.md), [benchmark](docs/benchmark.md), [public review history](public/data/reviews.json)
- [Operations and replication](docs/operations.md), [governance](docs/governance.md), [privacy](docs/privacy.md), [participation](docs/participation.md), [security](SECURITY.md), [contributing](CONTRIBUTING.md)
- [Code licensing and third-party credits](NOTICE.md)

Dear Europe has no affiliation with the European Union or a political party. A difference, missing source or outlier does not prove wrongdoing.
