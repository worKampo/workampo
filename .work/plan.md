PRD: none · Ticket #230 · Branch: feature/230-reglas-de-master-la-persona-salta-la

## Seams and sharing

None: GitHub configuration as code. `.github/rulesets/*.json` is applied by `scripts/github/setup-repo.sh` (the person's `gh`), each file by its `name`. No domain, i18n or app-core code.

## Data model

None.

## API contracts

GitHub's ruleset API (`PUT/POST repos/{repo}/rulesets`), docs checked on 2026-12-01: `bypass_actors[]` with `actor_type` (`RepositoryRole`, `OrganizationAdmin`…), `actor_id` (required for `RepositoryRole`, ignored for `OrganizationAdmin`) and `bypass_mode` (`always`, `pull_request`, `exempt`). A bypass applies to every rule of its ruleset.

- `master` (existing, id 27355951, updated in place by name): only the `pull_request` rule, bypass `RepositoryRole` admin (`actor_id` 5) and `OrganizationAdmin`, both `bypass_mode: pull_request`. No `Integration` actor: the agents' App never bypasses.
- `master-checks` (new, created by name): deletion, non fast forward, linear history and the `check` status check (strict), default branch, `bypass_actors: []`.

## Migrations

Order when the person runs `setup-repo.sh`: files go in alphabetical order, so `master-checks.json` is created before `master.json` drops its check rules. At no moment is `master` without the check rules.

## Flags

None.

## Analytics events

None.

## Risks

- `actor_id` 5 for the repository admin role is from GitHub's convention, not from a read of the live ruleset (the App cannot read `bypass_actors`). Mitigation: before the merge the person compares `gh api repos/worKampo/workampo/rulesets/27355951 --jq .bypass_actors` with the file; after `setup-repo.sh`, the rulesets page shows the same actors.
- A wrong file would leave `master` without approval or without checks. Mitigation: `scripts/github/rulesets.test.mjs` checks the invariants (approval ≥ 1, no bypass for an App or `always`, checks only in a ruleset without bypass, both target the default branch), and the security reviewer reads the diff.
- The bypass in pull_request mode lets the person merge a red PR only if a rule of `master` were still in it; with the checks moved, a red `check` blocks even the person. Checked on the next PR (Done when 4).
