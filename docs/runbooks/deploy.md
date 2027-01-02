# Runbook: deploy

How `apps/api` reaches staging and production, and the backoffice (`apps/bo`) staging. Decisions: [ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md), [ADR-0033](../adr/0033-expand-contract-migrations.md). Environments and URLs: [platform.md](../platform.md). Undo a bad deploy: [rollback.md](rollback.md).

The first deploy ran on 2026-11-17 (PR #29, SHA 78bfcff): staging served the new SHA 1 minute after the merge, and production 40 seconds after the approval.

## How a deploy happens

`scripts/deploy/deploy.mjs <stg|prod> [--all] [--allow-stale]` is the only way to deploy. CI and people run the same script.

### Staging, automatic

Pre-launch mode ([ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md)): a merge deploys to staging only. On every push to `master`, [`.github/workflows/deploy.yml`](../../.github/workflows/deploy.yml) runs the job `stg` (GitHub Environment `stg`, no approval): `node scripts/deploy/deploy.mjs stg`, then the smoke against `app-stg`, then a "Staging verification" comment on the ticket issue, and then it closes the merge's tickets ([below](#tickets-without-a-release)).

### Production, by hand (batches)

The person launches production when a batch is worth it: at least when each PRD closes, and always before launch. The longer production lags, the more changes one deploy carries and the harder a failure is to bisect.

1. Actions → `deploy` → «Run workflow», branch `master`. The job `prod` runs only on `master` and on this trigger.
2. The job first waits for the person's approval on the `prod` Environment, which accepts deployments only from `master` (its deployment branch policy, set by `scripts/github/setup-repo.sh`: a dispatch from another branch would run that branch's `deploy.yml`). GitHub asks for it before any step runs, so the approval can come for a SHA whose staging is not green: that run then fails at the next step and deploys nothing.
3. Its first step checks that the push run of `deploy.yml` for that SHA concluded `success` (staging deployed and its smoke green); otherwise it fails and deploys nothing. Staging and its smoke stay the gate: launch it on the `master` tip once its staging run is green. Then it runs `node scripts/deploy/deploy.mjs prod` (only the Workers changed since what prod serves), the read-only smoke and the "Release verification" comment.
4. Then the observation window judges that batch ([below](#release-observation-window)).

`deploy-all.yml` stays the recovery path: every Worker, no diff. The normal batch is `deploy.yml` by hand.

At the mode's exit ADR-0092 gets an Update and the production job goes back to running after every staging deploy, with the approval.

### Manual, all Workers

[`.github/workflows/deploy-all.yml`](../../.github/workflows/deploy-all.yml) is run by hand with an environment input and runs `node scripts/deploy/deploy.mjs <env> --all`: no diff, every Worker is deployed. Run it on `master`: the script refuses a stale SHA (see below).

### By hand

Needs `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` in the environment, plus `SENTRY_AUTH_TOKEN`, `SENTRY_ORG` and `SENTRY_PROJECT` if the source maps must reach Sentry, and `SENTRY_DSN` so the Worker reports errors (without it Sentry stays off). Never write them to a file; never paste them in chat, issues or commits.

```sh
node scripts/deploy/deploy.mjs stg          # only the Workers affected since the deployed SHA
node scripts/deploy/deploy.mjs prod --all   # every Worker, no diff
```

Run it from the SHA you want to deploy, on `origin/master`. A SHA is stale, and the script deploys nothing, when it is not on `origin/master` or when a later commit on master affects a Worker; later commits that affect no Worker (docs only) do not block it. For a rare manual recovery, add `--allow-stale`:

```sh
node scripts/deploy/deploy.mjs stg --all --allow-stale   # deploys HEAD even if master has moved on
```

`--allow-stale` exists only in commits from this change on: an older SHA does not know it. To go back to an older version, follow [rollback.md](rollback.md) (Cloudflare dashboard or `wrangler rollback`) instead of redeploying an old SHA.

Without an environment the script refuses; the top-level `wrangler.jsonc` config is `app-local` and never reaches a real Worker.

Without `SENTRY_AUTH_TOKEN` the deploy still works and logs that the source maps were not uploaded. With it, `SENTRY_ORG` and `SENTRY_PROJECT` are required.

## What the script does

1. Parses the arguments: an explicit `stg` or `prod`, optionally `--all` and `--allow-stale`.
2. Reads the HEAD SHA, fetches master into a ref of its own (`refs/deploy/master-tip`) and takes the tip from that ref, so the tip it checks is the one it fetched. If they differ, it fails when the clone is shallow (the check needs the full history), and asks Turborepo which Workers the commits between HEAD and the tip affect. If HEAD is not on master or any Worker is affected, the run is stale: the newer commit's own run deploys it, so the script prints that, deploys nothing and ends with success and `deployed=false`; an older run that starts late never overwrites a newer deploy. If only commits that affect no Worker follow HEAD, it deploys as usual, so a docs-only merge does not strand a deploy waiting for approval. `--allow-stale` skips this check. Unless `--all`, it picks the Workers to deploy: it reads the SHA served by the environment's `/health` and asks Turborepo which Workers changed between that SHA and HEAD. Docs-only changes deploy nothing; a change in a shared package deploys every Worker that depends on it. `apps/api` declares `@workampo/db` as a dependency because wrangler reads its migrations, so a migrations-only change deploys the API (and migrates). If `/health` is unreachable, does not answer 200, or its SHA is not a known commit, every Worker is deployed.
3. Builds the deploy message: `#<PR> <short sha>` (the PR number comes from the `(#N)` at the end of the commit subject), or just the short SHA.
4. For each Worker:
   1. Builds the workspace packages it depends on (`turbo run build --filter <worker>^...`), such as `apps/web`, which the `app` Worker serves as Static Assets. A failed build stops the deploy before any migration.
   1. Applies D1 migrations to every database of `env.<env>.d1_databases` (`wrangler d1 migrations apply <db> --env <env> --remote`), before the new code ([ADR-0033](../adr/0033-expand-contract-migrations.md)). With no migrations it is a no-op. When the migration history started again, it rebuilds them instead, or stops ([below](#rebuilding-the-databases)).
   2. `wrangler deploy --dry-run --outdir dist --upload-source-maps` builds the bundle and writes the `.map` files.
   3. With `SENTRY_AUTH_TOKEN`: `sentry-cli sourcemaps inject` and `sourcemaps upload --release <sha>` to `https://de.sentry.io` (EU region). The release is the full SHA.
   4. Deletes every `.map` from `dist`.
   5. `wrangler deploy dist/index.js --no-bundle --env <env> --tag <sha> --var GIT_SHA:<sha> --var APP_VERSION:<hash> --var APP_BUILD_DATE:<date> --message "<message>"`: it deploys the bundle Sentry knows, not a rebuild. The SPA hash and date are computed once before the builds and also reach the web build; an invalid one, or a `MIN_CLIENT_VERSION` later than the date, stops the deploy before any migration.

The SHA in `/health` comes from the deploy tag (`CF_VERSION_METADATA.tag`); if the tag is empty, `/health` and the Sentry release use the `GIT_SHA` var that every deploy also sets, so the contract holds either way.

### The backoffice

After the app, the same run publishes the backoffice where `project.yaml` gives it an address (`environments.<env>.backoffice`): today only staging; production is #497. It goes on its own ([ADR-0060](../adr/0060-deploy-affected-workers-only.md)):

- It compares with the SHA its own `/health` serves, so a change of only one of the two publishes only that one. A commit that changes either makes an older run stale.
- It applies no migrations: the app's deploy, which goes first, does.
- The script itself waits for the new SHA in its `/health`, because the workflow's smoke only looks at the app. If it does not come, the step ends in red: nothing else of the run goes on, and the app stays published. Running the job again retries it.
- `/health` answers without the Worker's secrets, so a green deploy does not prove that the team can sign in: after the first one, the person adds them ([platform](../platform.md#environments)).

### What is repeated alone

Every Wrangler command that talks to Cloudflare (migrations, reads, publishing) and the upload of the source maps to Sentry run up to 3 times, with 10 and 30 seconds between them, in staging and in production. Only a failure of the network or of the service is repeated: a cut connection, a timeout or a 5xx. An SQL, configuration or permission error fails at once. Repeating is safe: an applied migration is not applied again, and publishing the same version changes nothing.

Each repetition leaves a line in the log, with the failure and the attempt:

```
wrangler d1 migrations apply global-stg: network or service failure (fetch failed). Attempt 2 of 3 in 10 s.
```

When the deploy fails anyway, look at the end of its log:

| The log says | Do |
| --- | --- |
| `attempt 3 of 3: no more attempts` | Look at [Cloudflare's status](https://www.cloudflarestatus.com) or [Sentry's](https://status.sentry.io), and when they are well, run the job again (Actions → the run → «Re-run failed jobs») |
| An error and no line of attempts | It is a real error, and running it again gives the same: fix it with a PR |
| An error with no line of attempts that does look like the network | Run the job again, and add its text to `FAILURES` in `scripts/deploy/retry/retry.mjs` |

Nothing else of the job is repeated alone: installing, `git fetch`, the builds and the sign-in smoke.

### Rebuilding the databases

While there are no customers, a ticket ADR-0033 names may write the migrations again from scratch ([ADR-0033](../adr/0033-expand-contract-migrations.md), Update of 2026-12-31). The deploy notices it alone:

1. Before touching any database, it reads which migrations each one of the environment has applied. If all of them are in the repo, it only applies the new ones, as always.
2. If one has a migration that is not in the repo, it needs `customers: false` in `project.yaml`. With `true`, or without the value, it stops there: nothing deleted, nothing published.
3. It rebuilds **every** database of the environment, since the global one and the shards name each other. The log says which migration was missing and how many rows each table had. Then it drops the tables, applies the migrations and, in staging only, the seeds.
4. While it lasts, the first database holds an empty table, `rebuild_pending`. If the deploy is cut halfway, that table makes the next one rebuild everything again: run the deploy again and it finishes.

From the drop until the new code is published, that environment does not work. What the rows were cannot be brought back from the log, only with D1's Time Travel. KV, the queues and the WorkOS accounts are not touched.

## Read what is deployed

```sh
curl -s https://app-stg.workampo.workers.dev/health
curl -s https://app.workampo.workers.dev/health
# {"status":"ok","sha":"<git sha>","version":"<worker version id>"}

cd apps/api
npx wrangler deployments status --name app-stg
npx wrangler deployments status --name app
```

`sha` is the commit; `version` is the Worker version id that `wrangler rollback` takes.

## Raise the minimum client version

`MIN_CLIENT_VERSION` blocks every open web client built before that date with the dialog "Reload to continue" ([ADR-0059](../adr/0059-web-client-version.md)). Only for a security flaw or a change that cannot be purely additive.

1. Edit `MIN_CLIENT_VERSION` in `env.stg.vars` and `env.prod.vars` of `apps/api/wrangler.jsonc`, in a PR. The value is the UTC ISO date of the oldest build still allowed (`2026-11-27T10:15:00Z`), never later than the date of the build being deployed: the deploy refuses it, and the API would not send it.
2. The commit and the PR only say that they raise the minimum client version. Details of an unpatched security flaw go to the private advisory, never to the commit, the PR or the issue ([AGENTS.md](../../AGENTS.md#never)).
3. The merge deploys it to staging like any change; prod gets it with the next batch the person launches ([by hand](#production-by-hand-batches)), and a security fix is worth launching at once.

Without `MIN_CLIENT_VERSION` the deploy goes on and the API sends no `X-Min-Client-Version`.

Never set `APP_VERSION`, `APP_BUILD_DATE` or `MIN_CLIENT_VERSION` by hand (`wrangler deploy --var` or the dashboard): an invalid value makes every `/api` request answer 500. Only `deploy.mjs` sets them, and it validates them first.

## Tokens and permissions

Tokens never enter the repo ([AGENTS.md](../../AGENTS.md#never)).

| Token | Where it lives | Permissions |
| --- | --- | --- |
| Cloudflare deploy token, one per environment | GitHub Environment secret `CLOUDFLARE_API_TOKEN` in `stg` and in `prod` | Account: `Workers Scripts: Edit`, `D1: Edit`, `Queues: Edit`, `Account Settings: Read` |
| Sentry organization token (`deploy-workampo`), the same in both environments | GitHub Environment secret `SENTRY_AUTH_TOKEN` | Organization token (scope `org:ci`: releases and source maps). It embeds the address `sentry.io`, so `sentry-cli` uses it instead of `de.sentry.io` and prints a warning; the upload still reaches the EU organization |
| Cloudflare provisioning token | Nowhere: created, used in one terminal and revoked within a day ([ADR-0064](../adr/0064-local-secrets.md)) | `D1: Edit`, `Workers KV Storage: Edit`, `Queues: Edit` |

A deploy registers the Worker as producer and consumer of the queues in `apps/api/wrangler.jsonc` and fails if one does not exist ([ADR-0096](../adr/0096-queues.md)). A new queue is first added to `RESOURCES` in `scripts/cloudflare/provision/provision.mjs`, which does not read `wrangler.jsonc`. Before the first deploy that names it, the person runs `scripts/cloudflare/provision/provision.mjs` with a provisioning token (it creates only what is missing) and adds `Queues: Edit` to the deploy token of `stg` and of `prod`.

GitHub Environment variables (not secrets): `CLOUDFLARE_ACCOUNT_ID`, `SENTRY_ORG`, `SENTRY_PROJECT`.

Environment variable `SENTRY_DSN` (not a secret: it only lets a client send events). The deploy script passes it with `--var` on every deploy; `wrangler secret put` is not used because it creates an untagged version and `/health` would lose the SHA.

Cloudflare cannot scope a token to one Worker or database, and both environments share one account. The separation between stg and prod is who holds the secret and the person's approval on `prod`, not a Cloudflare boundary. The first deploy worked with exactly these permissions; whether `Account Settings: Read` can be dropped is untested.

The agents' App cannot approve deployments or edit workflows ([ADR-0093](../adr/0093-agents-and-harness.md)).

## When the smoke fails

`node scripts/smoke/smoke.mjs <url> <sha>` calls `GET <url>/health` every 10 seconds for up to 3 minutes and passes on 200, `status: "ok"` and the expected SHA. Each attempt prints its reason.

| Reason printed | Likely cause | Do |
| --- | --- | --- |
| `request failed` or `status 5xx` | The Worker does not serve, or fails at start | Check Sentry and `wrangler deployments status`; roll back if it is prod |
| `status 404` | Wrong URL, or the Worker was not deployed | Check the URL in `project.yaml` and the deploy log |
| `sha is ..., expected ...` | No Worker was affected so nothing deployed, the deploy failed after migrating, or the tag is not exposed | Read the deploy job log; if the tag is empty, use the `--var GIT_SHA` fallback |

Then:

1. In stg: do not promote. Fix forward with a new PR, or roll back ([rollback.md](rollback.md)) if stg must serve the previous version.
2. In prod: roll back first, investigate after. A migration that already ran is not reverted: the previous code must work with it ([ADR-0033](../adr/0033-expand-contract-migrations.md)).
3. Severity and incident process: [ADR-0039](../adr/0039-operations-and-incidents.md).

## Release observation window

After the prod deploy a scheduled check reviews new Sentry errors, Worker metrics and the SLOs; a clean window lets the ticket close ([ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md)). In pre-launch mode ([ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md)) the tickets of a batch are already closed by staging: the window comments on each of them once and never closes or reopens a closed one; a real failure is a new bug ticket. ADR-0092 sends the length of the window to this runbook: **24 hours** from the prod deploy (decided by the person on 2026-11-17; revisit in the monthly review once there is real traffic). Contract migrations also wait one window ([ADR-0033](../adr/0033-expand-contract-migrations.md)).

### How it is checked

[`.github/workflows/observation-window.yml`](../../.github/workflows/observation-window.yml) runs every hour (minute 17) and by hand, with `node scripts/observation/observation-check/observation-check.mjs`. It is a deterministic script, not an AI agent. The scheduled run judges and writes; the manual run is a dry run by default (input `dry_run`, true): it prints the decisions and comments or closes nothing until you untick it. Requests to Sentry and UptimeRobot do not follow redirects, so the API key never goes to another origin; the `/health` read carries no credentials and follows them.

1. Reads every page of the GitHub deployments of the `prod` Environment and of their statuses. A deploy is due when its success status is at least 24 hours old.
2. Its tickets are the `Refs: #N` trailers of the commits between the previous prod deploy and this one; it needs the full history: on a shallow checkout it fails before judging anything, and if that range is missing it fails for that deploy instead of judging part of it. A ticket that cannot be read is reported and the others go on; the run then ends with an error. It judges every ticket, open or closed, that has no comment with `<!-- observation-window:<sha> -->` by the workflow, the agents' App or the project account yet, and skips a closed ticket that has one; if that comment is clean and the ticket is still open (the close failed), it closes it again, unless the ticket was reopened after that comment or a later window left a "needs the person" comment on it. Before commenting it reads the ticket again, and leaves it alone if another run or the person acted while the signals were read.
3. Three signals:
   - Sentry: issues of the organization whose first release is that SHA, in the `prod` environment, within the window (from the deploy to 24 hours later, whenever the check runs). None is clean.
   - UptimeRobot: the monitor of the prod `/health`. Clean if it is up when the check runs and its uptime over the window is at least 99.9%; a monitor down at that moment leaves the window for the person even if the window itself was clean.
   - `/health` serves that SHA. If prod already serves a newer release (a later deploy whose commit contains that SHA), the window is judged on Sentry and UptimeRobot only. A later deploy of an older SHA, such as a rollback, is not a newer release: the window needs the person.
4. Clean: comment "Observation window clean" and close the ticket as completed if it is still open. Otherwise: comment "Observation window: needs the person" with the findings; an open ticket stays open, a closed one is not reopened (a real failure is a new bug ticket, ADR-0092). The person reviews them: a false alarm (a signal not read, an issue unrelated to the release) she judges clean and closes on GitHub; a real failure is not closed as completed: the ticket stays open and follows ADR-0092 (revert before fixing on top of a broken `master`, or fix) and [ADR-0039](../adr/0039-operations-and-incidents.md).

A missing secret leaves its signal "not checked", and the window is not clean. Sentry issues are listed by id and link only: their titles can carry user data and the issue is public.

To see the decisions without writing: `GH_TOKEN=$(node scripts/github/app-token.mjs) node scripts/observation/observation-check/observation-check.mjs --dry-run`.

GitHub disables a scheduled workflow after 60 days without activity in the repo. Any merge to `master` counts; re-enable it in the Actions tab if it was disabled.

### Tickets without a release

In pre-launch mode every ticket closes on staging, Worker or not ([ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md), points 5 and 7). When the staleness check of a staging run passes, `deploy.mjs` prints the output `current=true`; after the deploy and its smoke are green (a red smoke stops the job before), the `stg` job runs `node scripts/deploy/close-unobserved/close-unobserved.mjs`, which closes the tickets in the merge's `Refs:` trailers as completed with the comment "Staging y su smoke en verde: se cierra (ADR-0092, modo prelanzamiento)".

- A stale run (a later commit on master changes a Worker) closes nothing: its commits travel with the later deploy, whose run closes them.
- A run started again after it published the version (its smoke failed, for example) finds its own SHA in `/health`. `deploy.mjs` then asks Cloudflare which SHA staging served before (the tags of its last ten versions) and leaves it in `DEPLOY_PREVIOUS_SHA` for the closing step, which closes the tickets of the first range and skips the closed ones. If that SHA is not known, it says so and closes only the merge's own tickets.
- Tickets merged before this existed (#45) are closed by hand.

### Secrets

Repository secrets (the scheduled job has no Environment), both read-only:

| Secret | What |
| --- | --- |
| `SENTRY_READ_TOKEN` | Token of a Sentry Internal Integration with Issue & Event: Read only. The `deploy-workampo` organization token cannot read issues |
| `UPTIMEROBOT_READ_KEY` | UptimeRobot's read-only API key |

`SENTRY_ORG` is a repository variable, not a secret.

## Board App

Workflows that close a ticket move its card to Done with `BOARD_TOKEN`, an installation token of the board-only App `workampo-board` minted in the job ([ADR-0069](../adr/0069-board-app-in-ci.md)). Without it the ticket still closes and the job warns that the card is left by hand.

| Name | Kind | What |
| --- | --- | --- |
| `BOARD_APP_CLIENT_ID` | Repository variable | Client ID of `workampo-board` (General page of the App) |
| `BOARD_APP_PRIVATE_KEY` | Repository secret | Its private key (.pem). Read only by `deploy.yml` and `observation-window.yml` |

Set up once:

1. Organization settings → Developer settings → GitHub Apps → New GitHub App: name `workampo-board`, no webhook, Organization permissions → Projects: Read and write, nothing else; only on this account.
2. Install it on the organization (no repository access needed).
3. Generate a private key and keep a copy in the password manager ([ADR-0064](../adr/0064-local-secrets.md)).
4. `gh variable set BOARD_APP_CLIENT_ID` with its client ID, and `gh secret set BOARD_APP_PRIVATE_KEY < key.pem` from the folder of the downloaded key; then delete that file.

Rotate the key once a year or at any doubt: generate a new one, set the secret again, delete the old key in the App settings.
