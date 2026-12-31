# How to review a change

For whoever reviews a ticket without having seen it being made: the agent `pnpm go` starts after the build, and CodeRabbit, which reads this page through [`.coderabbit.yaml`](../../.coderabbit.yaml).

## The review of a ticket

1. Read the ticket, its plan and the whole diff. The plan says what was risky: check that what was built solves it.
2. Look for what would really fail: open the code around the change, and run its tests or a small one of your own when in doubt. In a browser, only the journeys of what changed (`pnpm e2e -- --grep "<name>"`), never the whole suite: the CI runs them all.
3. If the change touches access, permissions, sessions, data between companies, migrations, payments or content that a company writes and others see, go through the [security list](#security) too.
4. If it changes a screen, compare it with the prototype: `pnpm dev --agent` and `pnpm screens` ([AGENTS.md](../../AGENTS.md#a-ticket)).
5. Write the result in `.work/<number>/review.md`, one line per problem, in Spanish, with the file, what happens and when. Change no code.

```
- [fallo] apps/x.ts:20 · se puede aceptar dos veces la misma invitación si se pulsa rápido
- [seguridad] modules/y.ts:8 · la lista no filtra por empresa: se ven los miembros de otra
```

With nothing to fix, the file says `Sin fallos`. Only `[seguridad]` makes the change be reviewed again.

**It is a problem**: something the ticket asks and does not happen, a rule or an example of the ticket without its test, a bug that loses or shows data, a broken state of the screen (empty, loading, error, phone), a living spec that says something else, a new browser journey that repeats what a faster test already checks ([which deserve one](../procedures/testing.md#what-deserves-a-journey)), or anything of [No entra](#no-entra).

**It is not**: style, names, what the format, the types or the CI already check, generated files, what was wrong before this change, or a decision marked ◆ that you would have taken differently.

## Security

- Authorization and isolation: an id of another company gives nothing; every company query carries `tenant_id`; the isolation suite stays green. That suite does not see a router mounted outside `/api/t/:slug`, nor `app.all` or `app.mount`: read those by hand.
- XSS in landings: JSX escaping, rich text sanitized, no `dangerouslySetInnerHTML` without a sanitizer, strict CSP.
- CSRF: `SameSite=Lax` plus the `Origin` check. Open redirect: `return_to` validated.
- Injection: only parameterized Drizzle queries.
- Session: expiry, revocation, rotation on sign-in.
- Webhooks: the signature is verified before anything else.
- Headers: CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy`.
- No secret in code, logs or errors, and no personal data in logs, Sentry or analytics.
- Races: a write that must be atomic goes in one `batch()`; an attempt counter counts every attempt.
- The checks that protect the rest (`scripts/checks/`, `scripts/db/`, `scripts/go/`, the `check*` scripts of `package.json`) are reviewed as a change to a control.

## API

What the checks over `app.routes` cannot see ([ADR-0098](../adr/0098-code-conventions-and-api.md)):

- The noun matches the [glossary](../glossary.md); nested or flat; an action or a PATCH.
- 404 or 403 in the logic's branches; the status chosen inside the logic.
- The response mapped field by field, every field present, `null` against `[]`.
- A new list pages with `page` and `pageSize` (only the repo knows the offset); query parameters in camelCase.
- PATCH with merge semantics and `version`; bulk limits; long work sent to a Workflow.
- Changes only add: no field, code or endpoint removed without `Deprecation`.
- Every new write of a company's data counts its area with `countChange` and leaves its entry in the company history ([conventions](code-conventions.md#data-access)).

## No entra

The repo is public ([ADR-0101](../adr/0101-public-repo.md)). None of this enters code, `docs/`, issues, PRs or commit messages.

| Does not enter | Where it goes |
|---|---|
| Secrets, tokens, keys, `.dev.vars` | Cloudflare secrets and Environment secrets |
| Personal data of customers or users, real emails, names of people | Sentry and the database; people by role |
| Business strategy: unpublished prices, margins, real or potential customers, business metrics, commercial agreements, unannounced product plans | Private repo `worKampo/business` |
| Unpatched vulnerabilities and exploitable details of security incidents | Private security advisories; after the fix, a public summary if useful |
| Exact anti-abuse thresholds (request limits, Turnstile) | Environment variables, not constants in code |
| Source maps published with the web | Uploaded only to Sentry |

May be present: identifiers that give no access (Cloudflare Account ID, names of Workers and bindings). Emails allowed, the one list the rest of the docs link to: the project's noreply and the test domains `*.test`, `*.example`, `example.com` and `example.org` (what `scripts/lib/no-entra/no-entra.mjs` accepts).

Trigger to go private: the first paying customer. The code of the business modules (Ganado the first) stays in this public repo ([ADR-0101](../adr/0101-public-repo.md)).
