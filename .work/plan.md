PRD #380 · Ticket #442 · Branch: feature/442-repuntar-a-adr-0094-las-referencias

## Seams and sharing

None: no provider, domain rule, text of `packages/i18n` or shared use case. Only comments, four message literals of `pnpm work` with their five test assertions, label descriptions and issue templates change. Every reference to ADR-0024, ADR-0034, ADR-0035, ADR-0037, ADR-0091 and the short `D24`, `D34`, `D35` becomes `ADR-0094`; the short citations of live ADRs (`D39`, `D43`, `D58`, `D64`) stay.

## Data model

None.

## API contracts

None. The four printed messages (`issue/issue.mjs:83` no parent PRD; `issue/issue-place.mjs:12` a PRD has no parent; `start/order-check.mjs:21` not a sub-issue and `:49` no parent PRD) change only the ADR number in parentheses; no script parses them.

## Migrations

None.

## Flags

None.

## Analytics events

None.

## Risks

- `.github/labels.yml` is applied on merge by `.github/workflows/labels.yml` with `delete-other-labels: true`: a broken YAML or a changed `name:` would delete labels in use. Only `description:` values change, each at most 100 characters; T2 checks it by parsing both versions (Security, threat 1).
- `.github/ISSUE_TEMPLATE/*.md` is excluded from Biome because its formatter breaks the front matter ([learnings](../docs/learnings.md)): only `about:` values and HTML comments change (Security, threat 2).
- A message changed without its test, or the reverse: `pnpm check` runs the tests of `scripts/work`, and both live in T1.
