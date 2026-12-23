# Review policy

Applied by the [reviewer](../agents/reviewer.md) subagent, one pass per launch, and the AI review in CI (CodeRabbit reads this file through [`.coderabbit.yaml`](../../.coderabbit.yaml)). Why: [ADR-0015](../adr/0015-agent-context-multi-tool.md).

When CodeRabbit does not review a PR (it has not answered 30 minutes after the request, its check failed, or its plan's limit is in force), the backup AI reviewer is Sourcery, one round per PR, asked by the person with the label `sourcery-review` that `pnpm work review` proposes ([ADR-0093](../adr/0093-agents-and-harness.md), [work](../procedures/work.md#review)). Sourcery does not read this file: each of its threads is checked against this policy and the code like any other comment, and answered with a pushed commit or a reason. Too many files never goes to Sourcery: the PR is split, or the person reviews it with an extra pass of the reviewer subagent.

Findings neither approve nor block: the person approves. One exception: a finding from the "No entra" list is a failure that must be resolved before the PR moves on.

## Passes

Review the diff against the issue it refers to (`Ticket #N` in the PR body).

| Pass                 | Look for                                                                                                                                                                                                                                                                                                                                              |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bugs                 | Logic errors, unhandled errors, missing edge cases, races (a write that must be atomic and is not in one `batch()`), wrong tenant scoping, N+1 queries, `SELECT *`, unbounded lists                                                                                                                                                                   |
| Security             | The checklist below                                                                                                                                                                                                                                                                                                                                   |
| Compliance           | The diff does what the issue's intent and its approved examples say, nothing more. Every approved example has a test that cites its `@id`. Behavior without an approved example is a finding                                                                                                                                                          |
| Living spec and plan | When the diff touches `modules/_core/docs/*.md` (and `.work/plan.md`, if the ticket has one): rules and examples match the code, the plan's "Seams and sharing" names every provider, shared rule, text and `app/use-cases` piece the diff adds, tags follow the [traceability](../procedures/traceability.md) formats, no rule is duplicated across domains, terms match [`docs/glossary.md`](../glossary.md)                                                                          |
| UI/UX                | Only if the diff touches the interface. Against [ADR-0093](../adr/0093-agents-and-harness.md) and [`docs/design/`](../design/README.md): tokens and scale classes only, states (empty, loading, error), accessibility, copy, i18n keys instead of literals. Flag a new component similar to an existing one in `packages/ui` or `_shared/components/` |

### Security checklist

From [ADR-0093](../adr/0093-agents-and-harness.md). Mandatory in critical zones and for company-written content that gets rendered; elsewhere, apply what the diff touches.

- Authorization and isolation: IDOR; every company query carries `tenant_id`; the isolation suite stays green.
- XSS in landings: JSX escaping, rich text sanitized, no `dangerouslySetInnerHTML` without a sanitizer, strict CSP.
- CSRF: `SameSite=Lax` plus `Origin` check.
- Open redirect: `return_to` validated.
- Injection: only parameterized Drizzle queries.
- Session: expiry, revocation, rotation on sign-in.
- Webhooks: signature verified before anything else.
- Secrets out of code, logs and errors.
- Headers: CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy`.
- No personal data in logs, Sentry, telemetry or analytics.
- A diff to the migration guard itself (the "Updates" of ADR-0033, `scripts/db/lint-migrations/lint-migrations.mjs`, `scripts/db/backward-compat/backward-compat.mjs`, `scripts/checks/migrations/migrations.mjs`, the `check*` scripts of `package.json`) is reviewed as a change to a security control: the PR runs its own version of these checks. The same for a diff to the critical paths (`docs/procedures/critical-paths.md`, `scripts/lib/critical-paths/critical-paths*.mjs`).
- In the no-customers mode, a diff to `apps/api/src/index.ts` beyond mounting routes under `/api/t/:slug` (the Worker's `fetch` or `scheduled`, the environment parsing, the debug gate, a router mounted elsewhere) is a level 1 finding: the isolation suite does not see it. So is a route added with `app.all` or `app.mount`, even under `/api/t/:slug` (the suite tests no `ALL` route), and a module router passed in whose own paths or methods leave `/api/t/:slug`: the reviewer reads the router's paths and methods, not only the line of `index.ts`. The suite does not see any of them, and the person merges ([critical-paths](../procedures/critical-paths.md)).

### API checklist

What the check over `app.routes` cannot see ([ADR-0098](../adr/0098-code-conventions-and-api.md)):

- The noun matches the [glossary](../glossary.md); nested or flat; an action or a PATCH.
- 404 or 403 in the logic's branches; the status chosen inside the logic.
- The response mapped field by field, every field present, `null` against `[]`.
- A new list pages with `page` and `pageSize` (only the repo knows the offset); query parameters in camelCase; a cursor only through an ADR Update.
- PATCH with merge semantics and `version`; bulk limits; long work sent to a Workflow.
- Changes only add: no field, code or endpoint removed without `Deprecation`.
- Every new write of a company's data counts its area with `countChange` and leaves its entry in the company history ([conventions](code-conventions.md#data-access)).

## Important and Nit

| Level     | What                                                                                                                                                                                                                                                                                                                                                          |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Important | A "No entra" item; a security checklist miss; a bug that loses or leaks data or breaks a rule of the living spec; behavior contradicting the issue's intent or an approved example; a missing test for an approved example; a boundary broken (domain internals, `modules/_core/src/domain` impurity) that `pnpm check` did not catch; a traceability check that fails |
| Nit       | Naming, wording, formatting, minor simplifications, style preferences, anything `pnpm check` already enforces                                                                                                                                                                                                                                                 |

Label each finding `Important` or `Nit`. Report Nits in one short list at the end; never repeat what Biome, dependency-cruiser or CI already report.

## Ignore

- Files generated by tools (`apps/*/worker-configuration.d.ts`, `pnpm-lock.yaml`) and exported artifacts.
- Pre-existing issues the diff does not touch.

## Rules from review

An observation of the person on generated code becomes a firm rule: fix the code, write the rule in [code conventions](code-conventions.md) (or [content](../design/content.md), or a dated Update of the ADR) with "(the person, date)", add its automated check to `pnpm check` or to the issue of pending checks, and review the existing code against it (the person, 2026-11-23).

## Traceability checks

CI runs them on every PR (`pnpm check:pr`); formats and checks live in [traceability](../procedures/traceability.md#ci-checks). A failed check is a failure. CI rejects a closing keyword before `#n` in commits and the PR body; only the PR title is checked by hand.

## No entra

The repo is public ([ADR-0101](../adr/0101-public-repo.md)). None of this enters code, `docs/`, issues, PRs or commit messages. Check the diff and the PR text; a hit is a failure, not a Nit.

| Does not enter                                                                                                                                  | Where it goes                                                                                              |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Secrets, tokens, keys, `.dev.vars`                                                                                                              | Cloudflare secrets and Environment secrets                                                                 |
| Personal data of customers or users, real emails, names of people                                                                               | Sentry and the database; people by role                                                                    |
| Business strategy: unpublished prices, margins, real or potential customers, business metrics, commercial agreements, unannounced product plans | Private repo `worKampo/business`                                                                           |
| Unpatched vulnerabilities and exploitable details of security incidents                                                                         | Private vulnerability reporting and private security advisories; after the fix, a public summary if useful |
| Exact anti-abuse thresholds (request limits, Turnstile)                                                                                         | Environment variables, not constants in code                                                               |
| Source maps published with the web                                                                                                              | Uploaded only to Sentry; a `.map` file in the deployment is a failure                                      |

May be present: identifiers that give no access (Cloudflare Account ID, names of Workers and bindings). Emails allowed, the one list the rest of the docs link to: the project's noreply and the test domains `*.test`, `*.example`, `example.com` and `example.org` (what `scripts/lib/no-entra/no-entra.mjs` accepts). Any other email is a failure.

Trigger to go private: the first paying customer. The code of the business modules (Ganado the first) stays in this public repo and does not enter this list nor activate the trigger ([ADR-0101](../adr/0101-public-repo.md)); the person decides by ADR between all-private with GitHub Team and a public base plus a private repo for what is then worth keeping private.
