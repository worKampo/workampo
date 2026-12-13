PRD #379 · Ticket #256 · Branch: feature/256-una-puerta-de-exports-por-capa-en-cada

## Seams and sharing

No provider, pure rule, text or use case changes. The seam this ticket touches is the public surface of `@workampo/core`: five layer gates in `modules/_core/src/` (`domain.ts`, `server.ts`, `server/testing.ts`, `app/use-cases.ts`, `app/web.ts`) that only re-export a hand-written list; `exports` maps `./<gate>` to `./src/<gate>.ts`. The fake identity provider's fixtures are public only through `server/testing`, which dependency-cruiser keeps out of production code. The apps (`apps/api`, `apps/web`) import the core only through the gates; inside the module, the `#` aliases and direct paths, never a gate.

## Data model

None.

## API contracts

None: `apps/api/src/index.ts` changes only its import specifiers.

## Migrations

None.

## Flags

None.

## Analytics events

None.

## ADR consolidation (scope added 2026-12-13)

ADR-0079 has 4 Updates and ADR-0089 partly replaces it, so by "Consolidating" (ADR index, ticket 399) and the person's decision of 2026-12-12 (ticket 393), this ticket consolidates topic 5 "Módulos" before touching it:

- A new ADR (the next free number, ADR-0095 if still free) holds everything still in force of ADR-0001, ADR-0079 and ADR-0089, with their Updates applied, plus the gates decision (one gate per layer, never per domain; option C only for a layer that grows too much; the Vitest/Vite dev cost and no bundle change). `related` lists the three; Context says they are in the archive, as ADR-0094 does.
- The three become `superseded by ADR-NNNN`, move to `docs/adr/archive/` with `git mv`, their relative links gain `../`, and get their rows in `archive/README.md`; `docs/adr/README.md` drops their rows and adds the new one.
- Live links (AGENTS.md, CLAUDE.md, `.claude`, `docs/process`, `docs/procedures`, `docs/agents`, `docs/product`, living specs, code comments including `.dependency-cruiser.cjs`, script messages and the "Read:" ranges of `pnpm work start`) point to the new ADR with its number as the text; historical text (other ADRs, their Updates, archived ADRs) points to the archive and keeps its text. `pnpm check` (`scripts/docs/adr-header.mjs`, link checks) proves the result.

## Risks

- The fake provider reaching production through `server/testing`: `no-tests-in-production` forbids that gate as a target from production code (proved with a temporary violation); `no-fake-provider.mjs` still checks the API build.
- A gate pulling its whole layer into Vitest and the Vite dev server: measured before and after, no measurable change (Work log).
- Two lists of gates (`MODULE_GATES` and `gates-only-from-outside`): each comment names the other.
- The consolidation losing a rule still in force: the reviewer's spec pass compares the new ADR against the three old ones and their Updates.
- Review file count: about 42, far from 100.
