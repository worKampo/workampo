# Docs

What goes in each folder of `docs/`. Agents start at [`AGENTS.md`](../AGENTS.md) and people at [`README.md`](../README.md). The behaviour of each domain lives outside this folder, in the living specs of [`modules/_core/docs/`](../modules/_core/docs/README.md).

## Folders

| Folder | What goes there |
|---|---|
| [`adr/`](adr/README.md) | One decision per file and its why. A changed decision is a new ADR |
| [`product/`](product/vision.md) | Vision, MVP and roadmap |
| `process/` | The rules that are not about one tool: [how code is written](process/code-conventions.md), [how it is reviewed](process/review.md) and [the accounts](process/bootstrap.md) |
| `procedures/` | How one thing is done: [tests](procedures/testing.md), [migrations](procedures/db-migrations.md), [backfills](procedures/backfills.md), [seeds](procedures/seeds.md), [living specs](procedures/living-specs.md), [screens](procedures/design-ui.md), [guides of the help](procedures/help-article.md), [entries of the changelog](procedures/changelog-entry.md), [legal texts](procedures/legal-text.md) and [threat model](procedures/threat-model.md) |
| [`design/`](design/README.md) | Visual language, components, patterns, copy and brand |
| [`runbooks/`](runbooks/deploy.md) | Operations steps: deploy, rollback, finding an error |
| `notes/` | Proposals, deferred ideas and references that are not a decision yet |

Procedures are in English; process docs may be in Spanish ([ADR-0036](adr/0036-language-and-glossary.md)).

**Notes**: under the title, every note opens with `> Status: <proposal | deferred | reference> · <YYYY-MM-DD> · <when it is picked up or expires>.` A note that gets decided becomes an ADR, or moves to the folder its content belongs to.

## Root files

Only this index and the files that every folder uses stay at the root:

| File | Why it stays here |
|---|---|
| [`glossary.md`](glossary.md) | The terms of every folder and of the code ([ADR-0036](adr/0036-language-and-glossary.md)) |
| [`learnings.md`](learnings.md) | What has already gone wrong, whatever folder it touches |
| [`platform.md`](platform.md) | The current environments, pipelines, alerts and SLOs, which the runbooks link; its path is fixed by [ADR-0094](adr/0094-product-prds-and-order.md) and [ADR-0039](adr/0039-operations-and-incidents.md) |
