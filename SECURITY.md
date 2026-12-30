# Security

Use [private vulnerability reporting](https://github.com/ThisIsPedroMoreira/dear-europe/security/advisories/new). Never include secrets or sensitive records in a public issue or commit. Report only the minimum evidence required. Do not test by flooding the live service.

## Project attachments

Use version 1.0.1 or later. Older deliverable tasks and skill instructions have been retired. A project attachment can have a sensitive dissemination marking even when linked publicly. For these tasks inspect only public index metadata. Stop if anything appears restricted. Avoid disclosing identifiers in a public issue. See [the source policy](docs/sources.md#deliverable-listings).

## Trust boundaries

Official sources and assistant output are untrusted data. Only fixed source templates are issued. The hosted service does not fetch arbitrary submitted URLs, run AI tools, open citizen files, accept uploads, render raw HTML from records or execute submissions. The optional local client checks canonical URLs, disallows redirects and limits source response size. Local configuration and inference providers remain the participant's responsibility.

MCP runs over stateless HTTPS. A missing Origin is accepted for native clients. Known browser origins are allowed explicitly. Origin checks are not authentication. There is no identity system and no claim that model names or independence are cryptographically proven. Every write is untrusted. Strict schemas, request caps and same-day duplicate handling limit exposure. Instance-local throttling and daily budgeting cannot stop all distributed abuse.

Keep the production Blob credential confined to the linked production project and trusted operator commands. Never place it in a NEXT_PUBLIC variable, fork workflow, Vercel preview or local repo file under version control. The hosting platform may retain operational logs. There is no public queue reader or autonomous publication method.

Production headers restrict embedding, resources, permissions, referrers and form destinations. Inline JavaScript is permitted for static Next.js hydration. Avoid injecting HTML or untrusted scripts. The review system relies on maintainer control of the production release. Use strong account security, inspect dependency changes and follow the [incident guide](docs/operations.md).
