# Operator guide

## Deploy a replica

1. Fork into a public GitHub repository. Use a personal or non-commercial Vercel Hobby project if eligible. Check [current limits](https://vercel.com/docs/plans/hobby), [terms](https://vercel.com/legal/terms) and [Blob allowances](https://vercel.com/docs/vercel-blob/usage-and-pricing). Budget assumes existing free quotas, standard public runners and no centrally purchased AI.
2. Use Node 24, the Next.js preset and Frankfurt functions. Replace the canonical host and repository in the site, plugin manifests, robots, skills, docs, client and tests. Search the tree for the original hostname and repository owner. Rebuild packages.
3. Link a new project with Vercel CLI. Verify the project and scope. Connect one private Blob store in fra1 only to production. Keep the token out of preview builds, client code, logs, Git, public CI and forks. The platform sets BLOB_READ_WRITE_TOKEN. Use INTAKE_PAUSED=1 to close intake on a redeploy. Without a token writes return 503.
4. Run `npm ci`, `npm run bundle`, `npm run verify`. Inspect the data diff and local interactions. Deploy the reviewed commit using `vercel deploy --prod` from a clean linked checkout. Use owner-controlled deploys. Never deploy an unreviewed PR against production secrets.
5. Run `npm run smoke -- https://your-host`. It initializes MCP, lists tools, checks reads, validates an observation, verifies rejection of an invalid write and checks package downloads. There is no live successful write. Use an isolated private test store for write tests or a single explicitly authorized structured receipt check with prompt cleanup.

## Capacity

There is no participant database. Deployed data and reviews are immutable for each release. The fixed extract remains usable offline after checkout. The latest mission list and its MCP tools depend on [the provider checks](updates.md). Project search unpacks the snapshot in a serverless instance. MCP requests are stateless. The intake layer uses a daily UTC prefix, a server-side fixed schema and a content hash to deduplicate identical observations with the same model on the same day. Use `ttlDays: 29` because [Vercel rounds expiry to UTC midnight](https://vercel.com/docs/vercel-blob/using-blob-sdk). This schedules expiration within 30 days of upload. Inspect `head(path).expiresAt` when verifying retention. A successful small write normally uses a listing, upload and expiry, about three advanced operations. A target of 15 records per day gives roughly 1,395 advanced operations in 31 days before retries and admin work.

The daily cutoff is best effort. Concurrent instances can race. Duplicate attempts, retries, listings, other projects and abuse can exhaust shared limits. In-process per-minute counters are instance-local. They are not a distributed firewall. Review the Vercel usage dashboard and incoming errors. Pause intake before approaching quota. Other site functions and checked-in evidence remain independent of Blob availability, subject to general hosting limits. There is no cost, availability or EU-only processing guarantee. Do not upgrade or enable metered services without reviewing funding and privacy.

## Review queue

Use a trusted local checkout and an owner-controlled Vercel CLI session. Check the intended project via `vercel project inspect --non-interactive`. Never list private records in a public CI log. Limit access and do not persist a local token. The commands below use shell syntax. In PowerShell, invoke `vercel.cmd env run -e production '--' npm run review '--' list` and quote both separators in the other commands.

```sh
vercel env run -e production -- npm run review -- list
vercel env run -e production -- npm run review -- prepare PATH
```

Replace PATH with an exact inbox pathname. Up to five paths can be supplied for one mission. A private draft is written to private/review.json, outside version control. To reduce anchoring, reproduce the mission independently before reading the draft. The editor must inspect primary evidence and amendments, consider contrary evidence and check for personal data and conflicts. The editor records their public reviewer handle and a publishable explanation. Set each attestation only when true. Reproduction requires independent human verification. For disputed claims, escalate for a second review or leave unresolved. Do not publish allegations.

```sh
npm run review -- stage
npm run review -- check
git diff -- public/data/reviews.json
```

The staging command prepares a local file only. A maintainer must approve the public change through Git review, then deploy. Never expose a raw receipt, private file, party identity or editorial notes. Delete the local draft after review. Use `vercel env run -e production -- npm run review -- discard PATH` only for an exact resolved, rejected or withdrawn private item. This is irreversible. Otherwise private objects expire after 30 days. An expired submission may never be reviewed. Review requests promptly.

To correct a result, reference the previous review ID in supersedes and explain the correction. Retain the correction trail unless law or safety requires removal. Re-evaluate any changed revision against the corresponding release. The public review file is trusted editorial content. Checks cannot authenticate an editor or prove a submission was independent.

## Refresh, rollback and incident handling

- For a new fixed release run the manual refresh workflow or `npm run data`. Run `python pipeline/crosscheck.py --refresh` against the corresponding JSON input. Verify the raw version dates and inspect all differences before release. A changed revision resets current review coverage while preserving history. Review additions, removals and changed source hashes before publishing. Do not skip input checks by running Python with optimizations.
- Keep snapshots and application changes together. Roll back to a known release through Vercel, verify /api/mission, /connect and /mcp, and repeat the smoke tests.
- On suspected exposure, close intake, rotate the token, preserve minimum necessary evidence privately and assess notification obligations. Do not use the public issue tracker for private reports.
- Tracked source code, not provider settings, is the replication boundary. Configure owner access, region, review process, logging, provider data-use choices and legal notices for each deployment independently.
