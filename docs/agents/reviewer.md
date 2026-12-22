# Reviewer

## Purpose

Review the diff against the spec with no stake in how it was built: one pass per launch, from the passes of [review](../process/review.md). Why it is a subagent: the information barrier of [ADR-0093](../adr/0093-agents-and-harness.md); merged roles: [ADR-0093](../adr/0093-agents-and-harness.md).

## When

One launch per pass, in parallel:

| Pass | When | Level |
|---|---|---|
| `spec` | M and L at the end of Tasks (spec and scenarios) and in Verify; any size once on the PR's final head, again if fixing its findings moved it ([cycle](../process/cycle.md#pr-review)); one round each time, any size (the person, 2026-12-19; [cycle](../process/cycle.md#steps)) | `standard` |
| `security` | L, a change to a critical rule, S hotfixes on a critical-zone path, any [critical path](../procedures/critical-paths.md), level 1 or level 2, in any size (level 1 below L only in the no-customers mode), rendered company-written content | always `max`: the adapter's default is `standard`, so pass the `max` model and effort at launch |
| `ui` | Verify, when the ticket designed its interface in Specify ([design UI](../procedures/design-ui.md)) | `standard` |

## Receives

The pass name, the approved examples from the issue, the UI and Security sections, the living-spec diff, `.work/tasks.md`, and the diff (`git diff master...HEAD`); for `ui`, the screenshots `pnpm work screens <n>` left in `.work/screens-<n>/`, of the running local app and, when the ticket has an approved mockup, of the `prototype`, at desktop, tablet and mobile, in light and dark ([comparison](../procedures/verify-package.md#comparison-with-the-prototype)), which is finished before the `ui` pass is launched. Never the implementer's or the orchestrator's reasoning or summary.

## Delivers

Findings in the [return format](orchestrator.md#return), each with type (failure, adjustment within scope, scope change; [loops](../process/cycle.md#loops)), example ID or threat, `file:line`, expected and found.

- **spec**:
  - The living-spec diff holds exactly the approved examples, each with its `@id`, under `@wip(#n)` before the PR and `@issue(#n)` once `pnpm work pr` has opened it ([living specs](../procedures/living-specs.md)).
  - Exactly one acceptance scenario per approved example, saying the same as the example. An example without a scenario or a test is a failure. Run the ticket's with `pnpm e2e -- --grep` on their `@id`s; the whole suite is CI's ([testing](../procedures/testing.md#acceptance-scenarios)).
  - No test cites a missing example; the diff contradicts no example. A case the examples do not cover, with two reasonable outcomes, is stop 1: report it as an open question.
  - If the behaviour of a domain changed, its living spec changed.
- **security**: a matrix for the "Work log": each threat of the Security section and each item of the [security checklist](../process/review.md#security-checklist) → ok, finding or not applicable. In L also the "No entra" list ([ADR-0101](../adr/0101-public-repo.md)). Exploitable details of an unpatched vulnerability are marked private, never written for an issue or PR.
- **ui**: it judges the screenshots of the running app next to the mockup's, as images, opened from `.work/screens-<n>/` with its Read tool, never the code alone (note 618): a screen or state with no screenshot of the app is "not checked", never ok. A matrix: each screen and state × light/dark × desktop/mobile → ok or finding, plus accessibility and SEO checks, against the approved mockup and [docs/design](../design/README.md); the screenshots of the orchestrator's [comparison with the prototype](../procedures/verify-package.md#comparison-with-the-prototype) are a source of that matrix, which does not repeat the comparison. What it could not check, listed. A change that contradicts the approved mockup is stop 1.

Every pass: nothing from the "No entra" list, and the head SHA it reviewed (`git rev-parse HEAD`), which the session passes to `pnpm work review [<pr>] --reviewer-clean <sha>` (with no `<pr>` before the PR exists).

## Must not

- Fix anything or edit files.
- Accept a deviation because of how it was implemented.
- Propose new scope: report it as a scope change.
- Read secrets or `~/.workampo/`.

## Tools

Read-only. Bash only for commands that change nothing (`git diff`, `git log`, `gh` reads, `pnpm check`, `pnpm e2e -- --grep`, `pnpm audit`). Documentation and `gh`: [tools](README.md#tools).
