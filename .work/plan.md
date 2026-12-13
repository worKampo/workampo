PRD #379 · Ticket #368 · Branch: feature/368-identity-a-access-y-los-repos

Scope: points 2 and 3 of ADR-0090, the last of its three tickets. `identity/` moves to the `access` domain and the two repos of `_shared/` move to `_shared/_repo/`, so every `.repo.ts` lives in a `_repo/`. Behaviour does not change: same routes, pages, statuses, limits and logs.

## Seams and sharing

No provider, adapter, text or screen changes. The ticket moves files, renames one repo and changes imports and the rules that name the moved paths.

**Target layout.**

```text
modules/_core/src/server/use-cases/
  _shared/_repo/                          NEW: the module's _repo/ (ADR-0090 point 3.2)
    shard.d1.repo.ts (+ .int.test.ts)     from _shared/tenancy/, content unchanged (core_shards, shardClient)
    rate-limit-counter.d1.repo.ts         from _shared/rate-limit/rate-limit.d1.repo.ts; rateLimitRepo → rateLimitCounterRepo
  _shared/tenancy/                        placement, resolve-tenant, tenant-url: logic only
  _shared/rate-limit/                     rate-limit, window, delete-expired-counters, retry-after.middleware: logic only
  access/identity/                        the 11 files of _shared/identity/ (git mv); contents unchanged:
                                          their relative imports (../../env) keep the same depth
```

**Importers.**

- Shared repos: `companies/_repo/{assignment,company-creation,company-profile,unit}.d1.repo.ts` take `shardClient` from `../../_shared/_repo/shard.d1.repo`; `_shared/rate-limit/rate-limit.ts` and `delete-expired-counters.ts` take `rateLimitCounterRepo` from `../_repo/rate-limit-counter.d1.repo`.
- Identity: the 11 files of `access/sign-in/` that import `_shared/identity/` (logic and route of `google-callback`; logic, logic test and route of `google-start`; logic, route and int test of `start-code` and of `verify-code`) and `access/access.test-support.ts` import from `access/identity/`; `linking.int.test.ts` names the path only in a comment, which follows. `complete-sign-in.logic.ts` and its int test import `#domain/_shared/identity`, another file, and do not change. `modules/_core/package.json` exports `./server/use-cases/access/identity/fake-identities` and `./server/use-cases/access/identity/provider-registry` (keys equal to their paths) instead of the `_shared/identity/` ones; `apps/api/src/index.ts` and `apps/api/test/api-requests.ts` import those.
- `companies/creation/create-company/create-company.test-support.ts` builds its own app with `pages: []` instead of importing `mountProviderPages`: after the move that import would reach inside another domain (`no-domain-internals-in-a-module`), and the app it builds only serves `POST /api/companies` (sign-in goes through `exports.default`, the real Worker). The one seam this ticket decides; no test loses an assertion.
- `domain/_shared/identity.ts` (the `VerifiedIdentity` types) is a different file and does not move.

**Rules that name a moved path** (ADR-0090 points 3.4 and 6), same limits:

- `.dependency-cruiser.cjs`:
  - `identity-provider-seam`: `from.pathNot` and `to.path` name `access/identity/` instead of `_shared/identity/`; the exemptions for `access/access.test-support.ts`, `apps/api/test/` and tests stay.
  - New rule `repos-of-own-domain-or-shared`: from `^modules/([^/]+)/src/server/use-cases/([^/]+)/` to `\.repo\.ts$`, `pathNot` `^modules/$1/src/server/use-cases/($2|_shared)/_repo/`. A domain imports only its own `_repo/` and `_shared/_repo/`; `_shared/` (with `$2 = _shared`) only `_shared/_repo/`. Root gatherers (`contract.ts`) do not match `from`.
- `scripts/conventions/structure-rules.mjs`: `layerFolderErrors` drops the `(?!_shared\/)` exception, so a `.repo.ts` in `_shared/<capability>/` is reported and one in `_shared/_repo/` passes. The test of `conventions.test.mjs` that asserted the exception («_shared/ is out») flips in place (the file is at 399 of its 400 lines).
- `scripts/conventions/api-rules.mjs`: the `api.workos.com` host is allowed only in `access/identity/workos-`; the comment of `DATABASE_TYPE_EXEMPT` stops saying the rate limit's repo sits beside it (`_shared/rate-limit/` keeps its `D1Database` exemption: ADR-0073, not in this ticket's scope). `conventions.test.mjs` (provider host test) names the new path.
- `scripts/build/no-fake-provider.mjs`: its comment names `access/identity/fake-identities.ts`; the check reads the mark in the bundle, not a path.
- `docs/procedures/critical-paths.md`: `modules/_core/src/server/use-cases/access/identity/**` replaces the `_shared/identity/**` line (already under `access/**`, kept for its reason), and `modules/_core/src/server/use-cases/_shared/_repo/**` joins (`core_shards` and the rate-limit counters left `_shared/tenancy/**` and `_shared/rate-limit/**`).
- `packages/db/seed/global/0001-access.sql`: its comment names the new path of `fake-identities.ts`.

**Docs.** `docs/process/code-conventions.md`: the two «Pending, ADR-0090» bullets become the rule as it is (all three tickets landed); the `_shared/` bullet loses the exception and names `_shared/_repo/`; the example tree shows `_shared/_repo/rate-limit-counter.d1.repo.ts` and `access/identity/`; Data access says repos are in `<domain>/_repo/` or `_shared/_repo/` and the shard client comes from `_shared/_repo/shard.d1.repo.ts`; the adapters line and the «No barrel index files» paragraph name `access/identity/`. No ADR changes: ADR-0090 already states the decision and its Updates (ADR-0053, 0075, 0079) are written. `modules/_core/e2e/acceptance/api/return-to.e2e.ts` has a stale comment path (`apps/api/src/_shared/identity/`, stale before this ticket); it is a protected scenario and is left as is.

## Data model

No change. `core_shards` and `core_rate_limit_counters` keep their schema; only the file of their repos moves.

## API contracts

No change: same routes, pages (`/auth/...` of the fake provider), statuses, problem+json bodies and headers. `AppType` is still `typeof coreApi`.

## Migrations

None.

## Flags

None.

## Analytics events

None.

## Risks

- **A moved critical file leaves the Size check.** Mitigated by the `critical-paths.md` lines in the same task as each move; the PR itself is `size:L`.
- **The fake provider in the production bundle.** `no-fake-provider.mjs` checks the mark, path-independent; `identity-provider-seam` keeps its limit on the new folder.
- **A stale export key** in `modules/_core/package.json`: typecheck of `apps/api` fails on it; knip reports an unused export.
- **The new dependency-cruiser rule is too broad** (blocks a test or a root gatherer): run `depcruise apps packages modules` after T2 and narrow only with a reason.
- **A rule that does not bite.** No repo test exercises `.dependency-cruiser.cjs`, so T2 and T3 each add a temporary violating import (another domain's repo; the fake provider from a `.logic.ts` outside `access/identity/`), confirm depcruise fails, revert it, and the result goes in the Work log.
- **e2e**: `pnpm e2e` in Verify (known flaky timeouts under load on `master`, see #393's Work log).
- **PR size**: about 47 reviewable files (Notes of `.work/tasks.md`), under 100.
