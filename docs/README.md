# Docs

What goes in each folder of `docs/`. Agents start at [`AGENTS.md`](../AGENTS.md), people at [`README.md`](../README.md) and the person at the [person guide](process/person-guide.md). The behaviour of each domain lives outside this folder, in the living specs of [`modules/_core/docs/`](../modules/_core/docs/README.md).

## Folders

| Folder | What goes there |
|---|---|
| [`adr/`](adr/README.md) | One decision per file and its why. A changed decision is a new ADR |
| [`product/`](product/vision.md) | Vision, MVP and roadmap |
| [`process/`](process/cycle.md) | Rules and the cycle: what happens, in what order and who decides, and the templates the cycle copies (`templates/`) |
| [`procedures/`](procedures/work.md) | How to use the repo's tools: a command, or the exact format of a file or text that a script reads or checks; and how the orchestrator does a step, each with its skill in `.claude/skills/` ([ADR-0093](adr/0093-agents-and-harness.md)) |
| [`agents/`](agents/README.md) | The orchestrator, the three subagents and the levels |
| [`design/`](design/README.md) | Visual language, components, patterns, copy and brand |
| [`runbooks/`](runbooks/deploy.md) | Operations steps: deploy, rollback, finding an error |
| `notes/` | Proposals, deferred ideas and references that are not a decision yet |

**Process or procedure**: a document that says what must happen or who decides goes in `process/`; one that says how to run a command or how to write what a script checks goes in `procedures/`. When a document does both, the rule stays in `process/` and links the procedure. [`process/bootstrap.md`](process/bootstrap.md) stays in `process/`: the person's steps before the cycle, under the exceptions of [ADR-0035](adr/0035-technical-work-and-bootstrap-prd.md). Procedures are in English; process docs may be in Spanish ([ADR-0036](adr/0036-language-and-glossary.md)).

**Notes**: under the title, every note opens with `> Status: <proposal | deferred | reference> · <YYYY-MM-DD> · <when it is picked up or expires>.` A note that gets decided becomes an ADR, or moves to the folder its content belongs to.

## Root files

Only this index and the files that every folder uses stay at the root:

| File | Why it stays here |
|---|---|
| [`glossary.md`](glossary.md) | The terms of every folder and of the code ([ADR-0036](adr/0036-language-and-glossary.md)) |
| [`learnings.md`](learnings.md) | Every agent reads it before any ticket, whatever folder it touches ([`AGENTS.md`](../AGENTS.md#1-start-here), [ADR-0092](adr/0092-ticket-cycle-branches-and-flow-by-size.md)) |
| [`platform.md`](platform.md) | The current environments, pipelines, alerts and SLOs, which the runbooks link; its path is fixed by [ADR-0035](adr/0035-technical-work-and-bootstrap-prd.md) and [ADR-0039](adr/0039-operations-and-incidents.md) |
