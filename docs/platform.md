# Platform

Where worKampo runs and how it is watched. Profile with accounts and secrets: [project.yaml](../project.yaml).

## Environments

|                    | local                          | stg                                    | prod                               |
| ------------------ | ------------------------------ | -------------------------------------- | ---------------------------------- |
| Worker             | `app-local` (top-level config) | `app-stg`                              | `app`                              |
| URL                | `http://localhost:8787`        | `https://app-stg.workampo.workers.dev` | `https://app.workampo.workers.dev` |
| Backoffice Worker  | `bo-local` (top-level config)  | `bo-stg`                               | none yet (#497)                    |
| Backoffice URL     | `http://localhost:8797`        | `https://bo-stg.workampo.workers.dev`  | none yet (#497)                    |
| D1 `DB_GLOBAL`     | `global-local`, local only     | `global-stg`                           | `global-prod`                      |
| D1 `DB_SHARD_1`    | `shard-1-local`, local only    | `shard-1-stg`                          | `shard-1-prod`                     |
| KV `LANDINGS`      | local only                     | `landings-stg`                         | `landings-prod`                    |
| GitHub Environment | none                           | `stg` (automatic)                      | `prod` (the person approves)       |

- The stg and prod databases, namespaces and queues are created with `--jurisdiction eu` by `scripts/cloudflare/provision/provision.mjs`. The IDs of the databases and namespaces go in `apps/api/wrangler.jsonc` (not secrets); a queue goes there by name. Databases and namespaces provisioned on 2026-11-17; the queues `copies-<env>` and `copies-dlq-<env>` exist in stg and prod, in the EU, since 2026-12-19.
- Both environments share one Cloudflare account. The top-level config is local only, so a deploy without `--env` cannot reach a real Worker ([ADR-0092](adr/0092-ticket-cycle-branches-and-flow-by-size.md)).
- The backoffice (`apps/bo`) is a Worker of its own on the same databases, with its own cookie and stricter headers ([ADR-0048](adr/0048-separate-backoffice-worker-and-account-limits.md), [ADR-0060](adr/0060-deploy-affected-workers-only.md)). Its secrets in stg are those of `app-stg` with the same values: `WORKOS_API_KEY`, `RATE_LIMIT_WINDOW_SECONDS`, `RATE_LIMIT_CODE_REQUESTS_PER_EMAIL`, `RATE_LIMIT_CODE_REQUESTS_PER_IP` and `RATE_LIMIT_CODE_ATTEMPTS_PER_EMAIL`. Its Owner: [seeds](procedures/seeds.md#the-owner-of-the-backoffice).
- `GET /__debug/error` throws, to prove Sentry. It exists only when `ENABLE_DEBUG_ERROR` is `"true"` (stg); in prod it is 404.

## Pipelines

| Pipeline                                                | Trigger                   | What                                                                                                                                                                  |
| ------------------------------------------------------- | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`deploy.yml`](../.github/workflows/deploy.yml)         | Push to `master`          | Job `stg`: `deploy.mjs stg`, smoke, "Staging verification" comment. Job `prod`: the person's approval, then the same for prod with a "Release verification" comment |
| [`deploy-all.yml`](../.github/workflows/deploy-all.yml) | Manual, environment input | `deploy.mjs <env> --all`                                                                                                                                              |

`deploy.mjs` computes the SPA version once (`scripts/build/spa-version/spa-version.mjs`): a hash of the SPA inputs and the date of the last commit that touches them. It passes both to the web build (`VITE_APP_VERSION`, `VITE_APP_BUILD_DATE`) and to the Worker (`--var APP_VERSION`, `--var APP_BUILD_DATE`), and fails before `wrangler deploy` if either is missing or invalid, or if `MIN_CLIENT_VERSION` is later than the build date ([ADR-0059](adr/0059-web-client-version.md)).

Step by step: [deploy runbook](runbooks/deploy.md).

## Observability

- **Sentry**: organisation in the EU region (`https://de.sentry.io`), Free plan ([ADR-0100](adr/0100-identity-and-data-residency.md)). `release` is the commit SHA, `environment` is `stg` or `prod`. PII is off in the SDK and on the server. Deduplication is off (`enableDedupe: false`): the client lives as long as the isolate, and a repeated failure must still have its event, so its error reference can be found (ticket 93). The DSN is the GitHub Environment variable `SENTRY_DSN` (not a secret: it only lets a client send events), passed with `--var` on every deploy. Source maps go only to Sentry ([ADR-0101](adr/0101-public-repo.md)).
- **Alerts**: one Sentry alert, `all envs: new, regressed or escalating issue`, on project `node-cloudflare-workers`, All Environments: email to the person (owner of the Sentry account) when an issue is created, a resolved issue regresses or an issue escalates, at most once every 5 minutes per issue. The email names the environment. One rule because Sentry only offers environments that have sent events, and prod had none when it was created (2026-11-21); split it per environment if stg gets noisy. Created by the person in Sentry's UI on 2026-11-21. The regression email was proved on stg: mark the `/__debug/error` issue plain "Resolved" (not "Resolved in next release", which waits for a new release), then hit `/__debug/error`. No volume alert yet: without real traffic there is no meaningful threshold. Sentry's default alert "Send a notification for high priority issues" is still active and duplicates part of this rule until the person disables it.
- **Client version**: every API answer carries `X-App-Version` (`APP_VERSION`) and, when `MIN_CLIENT_VERSION` is set and not later than `APP_BUILD_DATE`, `X-Min-Client-Version`. A valid `X-Client-Version` becomes the Sentry tag `clientVersion`; an invalid one is dropped, never sent raw ([ADR-0059](adr/0059-web-client-version.md)).
- **Logs**: Workers logs. The only request data added is `X-Client-Version`. A 5xx logs one JSON line `{ reference, cfRay, code, companyId }`, with no URL, query or personal data ([ADR-0098](adr/0098-code-conventions-and-api.md) point 11).
- **Error reference**: every unexpected error the API's error handler answers with a 500 gets a random `XXXX-XXXX` reference, in the `problem+json`, the log line and the Sentry tag `reference`. Finding the event: [error reference runbook](runbooks/error-reference.md).
- **Uptime**: UptimeRobot Free, one HTTP monitor per environment on `/health`, every 5 minutes, email alert ([ADR-0039](adr/0039-operations-and-incidents.md)). Created on 2026-11-17; a deliberate DOWN on a missing path proved the email alert.
- **Deployed version**: `/health` returns `sha`, `version` and `environment` (`local`, `stg` or `prod`).

## SLOs

From [ADR-0039](adr/0039-operations-and-incidents.md); reviewed with real data.

| SLO              | Target         |
| ---------------- | -------------- |
| API availability | 99.5 % monthly |
| API latency      | p95 < 500 ms   |

## Free plan limits that apply now

From [ADR-0048](adr/0048-separate-backoffice-worker-and-account-limits.md).

| Limit                      | Free              | Scope                | Use today                                                                                                                          |
| -------------------------- | ----------------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Workers                    | 100               | Account              | 3 (`app`, `app-stg`, `bo-stg`)                                                                                                     |
| Requests                   | 100,000 a day     | Account, all Workers | Shared by environments, smoke and monitor (about 600 a day). Static Assets requests do not count; `run_worker_first` matches do    |
| D1 databases               | 10                | Account              | 4                                                                                                                                  |
| D1 database size           | 500 MB            | Each database        | empty                                                                                                                              |
| D1 rows written            | 100,000 a day     | Account, all D1      | not reached. Every written row counts, indexes included; `db.batch()` saves no rows (Cloudflare docs, checked 2026-12-13)         |
| D1 rows read               | 5 million a day   | Account, all D1      | not reached. A scan counts every row it reads, not only those it returns (Cloudflare docs, checked 2026-12-13)                       |
| D1 Time Travel             | Last 7 days       | Each database        | Always on, no cost: restore to any minute of the window (30 days on Workers Paid; Cloudflare docs, checked 2026-12-01). Older needs an export |
| KV writes                  | 1,000 a day       | Account              | none yet                                                                                                                           |
| Cron triggers              | 5                 | Account              | 0                                                                                                                                  |
| Subrequests and D1 queries | 50 per invocation | Request              | not reached                                                                                                                        |

## Runbooks

- [Deploy](runbooks/deploy.md)
- [Rollback](runbooks/rollback.md)
- [Error reference](runbooks/error-reference.md)
