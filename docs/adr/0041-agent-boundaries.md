---
status: accepted
date: 2026-11-12
---

# ADR-0041: Agent boundaries

## Context

Agents work on the repository and need limits on identity, privilege, credentials and irreversible actions. GitHub does not allow approving one's own PR: if the agent used the human account, the approval would be worth nothing.

## Decision

- **Own identity**: agents work on GitHub as their own **GitHub App**, never with the person's account. GitHub does not allow approving one's own PR: if the agent used the human account, the approval would be worth nothing. The app has minimal permissions (contents, pull requests, issues; no administration) and is on no bypass list. The person creates and installs it (🧑, "Working foundation" PRD, ticket 2).
- **Least privilege**: agents cannot merge to `master`, approve Environments or deploy to production; the rulesets require human approval. A ruleset on all branches blocks force push, so that the history of a PR cannot be rewritten (acceptance scenarios, [ADR-0030](0030-test-designer.md)). The implementer's permissions prevent it from editing `**/e2e/acceptance/**`.
- **No credentials**: they never create, read or rotate secrets; they have no production tokens. Steps with credentials are manual 🧑 steps ([ADR-0035](0035-technical-work-and-bootstrap-prd.md)). They only use 1-hour installation tokens of the GitHub App; the App's key is out of their reach ([ADR-0064](0064-local-secrets.md)).
- **AI review in CI**: every PR gets an automatic AI review that applies `REVIEW.md` ([ADR-0015](0015-agent-context-multi-tool.md)), in addition to the human one and the Verify step reviewers. **Decided (2026-11-12): CodeRabbit on its free plan**, which covers public repos ([ADR-0043](0043-public-repo.md)); it is installed as a GitHub app after the repo is created ("Working foundation" ticket 2), without touching CI. It comments and proposes; it does not approve or block, except for a finding from the "No entra" list ([ADR-0043](0043-public-repo.md)). Alternative or complement: Claude Code Action with the token of a personal Claude subscription (`claude setup-token`), never with a work subscription.
- **Irreversible actions** (deleting data, purges, production configuration changes): always with explicit confirmation from the person.

## Updates

- 2026-12-01 (the person, ticket 130): CodeRabbit's free plan does not review PRs opened by a bot, and Gemini Code Assist for an organization goes through Google Cloud. The person opens each PR with the `gh pr create` command that `pnpm work pr` prints; agents still act only as the App and never use the person's `gh`. How: [cycle](../process/cycle.md#pr-review).
- 2026-12-01 (the person, ticket 230): the person cannot approve the PRs they open, so they merge them with a ruleset bypass that skips only the approval: `.github/rulesets/master.json` keeps the approval with a pull-request-only bypass for the repository and organization admin, and `.github/rulesets/master-checks.json` holds the required checks (`check`, and `check-pr` since ticket 138), linear history, no deletion and no force push, with no bypass for anyone. No App bypasses either. Since the App no longer opens the PRs it could approve one, so the approval must come from a code owner: `.github/CODEOWNERS` gives every file to the project account, which no App can be. The agents still cannot merge to `master`; `scripts/github/rulesets.test.mjs` checks it.
- 2026-12-04 (the person, ticket 268): `pnpm work` always acts as the App, also when the person launches it: with no `GH_TOKEN` it gets the token from `scripts/github/app-token.mjs` and stops if it cannot, never falling back to `origin` (SSH with the person's key) nor to the person's `gh` login ([work](../procedures/work.md#identity)). Sessions never ask the person to run a `pnpm work` command: the person's only steps on a PR are opening it and commenting `@coderabbitai review`, and the session runs the rest.

## Consequences

Copilot review is ruled out (it is not in the free plan).
