---
status: accepted
date: 2026-12-22
related: [17, 92, 97, 98, 102]
---

# ADR-0106: One folder per piece, checked by `pnpm check`, and mechanical moves

## Context

Debate of the person with the product session, 2026-12-22, in [note 616](https://github.com/worKampo/workampo/issues/616). Looking at `packages/ui/src/forms/editing/` (6 code files, 14 loose tests and three folders `auto-field-parts/`, `auto-pick-parts/`, `test-support/`), the person: «muchos archivos sueltos, se ve que necesita carpetas pero seguro que nuestras reglas no lo describen así». The rule then in force («more than 8 code files, tests not counted, is split into subfolders», [ADR-0098](0098-code-conventions-and-api.md)) did not fire, because tests did not count, and the folder still did not read well.

The person, after seeing real folders before and after:

- «sobre organizacion de codigo si debemos revisar las reglas, la practica ya lo pide / lo que veo en las carpetas cumple las reglas actuales pero no me gusta»
- «no quiero que en algunos lugares este por carpetas y en otros no»
- «que en una carpeta no quede la implementacion de muchos componentes diferentes y los subcomponentes quizas me gustaria que igual tenga una carpeta propia dentro si solo se usa en el principal, pero tampoco una carpeta para un archivo»
- On the entry file of each family and the names: «en la raiz y con prefijo»
- In the refinement: «apruebo», «a scripts veo le ayudaria crear algunas subcarpetas para scripts con parte del nombre comun», «5 prs? 5 esperas de coderabbit seria fatal», «ok / si algo falla lo sabremos por los test o algun mecanismo fallara despues / como no hay clientes podemos correr el riesgo».

The measure (2026-12-22): about 870 code files in the app code and 300 in `scripts/`; under the new rules some 750 files change place or name.

## Decision

### 1. The six rules

1. A **piece** is a component, hook or use case with its own tests. Each piece has its folder, with its name; never several pieces in one folder. A **group** folder (`forms/`, `editing/`, `overlays/`) holds only piece folders and `_shared/`, plus the family's entry file at its root (`forms.ts`, with its icons `forms-icons.tsx`), the only exception in the decision; §3 adds a second one for `scripts/` and the e2e, approved by the person.
2. A subcomponent only its piece uses lives inside that piece's folder: as a loose file when it is one file; in its own subfolder when it has two or more (its test, its parts). The same rule further down.
3. Never a folder for a single file. A file with no test of its own is not a piece but a part of who uses it: in that one's folder when one uses it; in the `_shared/` of their common parent when several do.
4. Inside a piece's folder every file starts with the piece's name: `drawer.tsx`, `drawer.head.tsx`, `drawer.closing.test.tsx`. The `-parts` folders and the tests loose outside their piece go away.
5. A piece's folder with more than 12 code files, tests included («más de 12 archivos»), does too much: it is split into two pieces, not into subfolders.
6. `pnpm check` checks them. They replace the rule of «more than 8 code files».

The example the person approved, `packages/ui/src/forms/editing/`:

```
editing/
  _shared/      self-saving.tsx, planned.test-support.ts
  auto-field/   auto-field.tsx, auto-field.guard.ts, auto-field.slot.tsx, auto-field.types.ts + 5 tests
  auto-pick/    auto-pick.tsx, auto-pick.types.ts, auto-pick.saved-mark.tsx, auto-pick.use-auto-save.ts,
                auto-pick.use-pick-mode.ts, auto-pick.date.tsx, auto-pick.select.tsx + 2 tests
    auto-checks/  auto-checks.tsx + its test
  data-field/   data-field.tsx + test
  edit-group/   edit-group.tsx + 2 tests
  edit-surface/ edit-surface.tsx + test
  save-bar/     save-bar.tsx + 2 tests
```

### 2. Scope

All the code of the repo: `packages/*/src`, `modules/*/src`, `apps/*/src`, `scripts/` and the acceptance e2e (`apps/*/e2e/acceptance`, `modules/*/e2e/acceptance/{api,web}`). In `scripts/` a piece is a command or a check with its tests (`scripts/lib/critical-paths/critical-paths*` goes to its folder). In the e2e a piece is a feature with its scenarios (`acceptance/web/units/units.*.e2e.ts`). The seven loose e2e of `apps/*/e2e` stay as they are.

### 3. Where the rules meet the checks that were already there

The decision names the rules, not how they meet the checks that already fix where some files go. Where an older check fixes a place, it keeps it: the first four points are the check named beside each. The last three are readings of rule 3 and the person's words; the lone command or scenario is a second exception to rule 1, which the person approved (2026-12-22: «si»).

- **Roots.** `src/` of an app or a package, and each layer of a module (`domain/`, `i18n/`, `server/use-cases/`, `server/db/`, `app/use-cases/`, `app/web/`), hold only `_shared/`, the domains and the files that gather every domain (`srcLayoutErrors` in `scripts/conventions/structure-rules/structure-rules.mjs`), except the roots with a written layout of their own, `src/` of `packages/ui`, `packages/i18n`, `packages/protocol` and `packages/server` (ADR-0098 point 3), whose loose files are no breach either. The rules start in the folders below.
- **A domain's root.** Another domain may import only the files at a domain's root (`no-domain-internals` and `no-domain-internals-in-a-module` in `.dependency-cruiser.cjs`, ADR-0098), so what the whole domain shares (its errors, its router, a hook every page uses) sits there loose, with its tests. Its feature and use-case folders follow the six rules.
- **Layer folders.** `_repo/` and `_api/` right below a domain or its `_shared/` keep the layer-folder rule (`structure-rules.mjs`, ADR-0098), and `server/db/schema/` the names dependency-cruiser gives it (`schema/<name>.d1.ts`). A folder of those names anywhere else follows the six rules.
- **A use case in `app/use-cases/`** mirrors its folder in `server/use-cases/` even when it holds only its hook (the hook mirror rule, ADR-0098): rule 3 does not apply to it.
- **In `_shared/`** a part sits loose with its own name (rule 3); a piece in `_shared/` (with its tests) still has its folder.
- **In `scripts/` and the e2e**, a lone command or scenario (one file, nothing else of its own) sits loose in its group folder, the second exception to rule 1 (the person: «si»): rule 3 forbids a folder for it, and it is no part of anyone, since nobody imports it. Two files of one name (`units.e2e.ts`, `units.move.e2e.ts`) are a piece and get its folder.
- **The family's entry** is named after its group, `forms.ts`, `forms-icons.tsx` (the person: «en la raiz y con prefijo»).

### 4. What `pnpm check` checks

`scripts/conventions/piece-folders/` reads rules 1, 3, 4 and 5 from the paths: every file of a piece's folder starts with its name, a group folder holds beside its piece folders only its entry (`D.ts`, `D-icons.tsx`), a loose file of two or more of one name gets its folder, no folder of a single file, no `-parts` folder, at most 12 code files in a folder, tests included (rule 5, for every folder below a root). Rule 2 is left to review: a kind suffix (`verify-code.hook.ts`) and a part (`drawer.head.tsx`) are named alike, so the paths cannot tell a part with its own test from a piece's test.

Until the reorganization lands, the zones that do not pass yet are listed in `piece-folders.pending.json`: their errors are not shown, and a zone that passes must leave the list, so it only shrinks. The second PR of note 616 empties it.

### 5. Mechanical moves

`pnpm check:mechanical` (`scripts/checks/mechanical-move/`) confirms that a branch only renames files and changes the paths written in them. Every path a changed file writes (a relative import, a `#` import, a package export, a markdown link, a path from the root in a configuration) is replaced on both sides by a name of the file it means after the move and of how it is written (its prefix, a trailing slash, the extension or `/index` written or not), so only the file it names may change; a path that ends in `/` names only a folder. Code (JavaScript, TypeScript, JSON, CSS) is formatted by Biome with the verifier's own configuration before its paths are named, so a division (`a / b`) is never read as a path, and again after, imports organized, and compared byte for byte, so the formatter drops only the layout a longer path changes and keeps every meaning (ASI, operators, JSX text); code Biome cannot parse fails, and code it is told not to format (`biome-ignore format`) moves only with its text unchanged. A shell script, whose syntax is not parsed, moves only with its text unchanged too. Other text is compared line by line as it is, except the padding of a markdown table's rows. Every renamed file is checked, also one whose text did not change (its relative paths may name another file now).

A rename may not: touch a protected folder (`.github/`, `.claude/`, `.husky/`, `.vscode/`, the migrations), a file at the repo root, a configuration file or a dotfile; change a file's kind (`.test.ts`, `.e2e.ts`, `.test-support.ts`, its extension); take a test out of the zone its runner looks in (a module's layer, an e2e suite, a package's `src/`, `scripts/`); leave its workspace; enter or leave a critical path; take another file's place; or change a file's mode. A file of another format than code or text is binary and moves only unchanged, and a change git sees that the decoded text does not show fails. An added or deleted file, or any other changed line, makes it fail; the pending list may only lose entries.

The verifier runs as the merge base has it, never as the branch under review has it (`mechanical-move.base.mjs` takes its files from the base). It guards against mistakes in a large move made by the agents, not against a hostile branch: `pnpm work pr` and CI run the branch's own scripts, and the person merges. The verifier, the code that decides the skip, the wait's rule and CI's check are level-2 critical paths ([critical paths](../procedures/critical-paths.md)).

**A PR the verifier passes does not count for the 100-file limit and does not wait for CodeRabbit**: the verifier and green CI are enough. The exception lives with the [no-customers mode](0102-no-customers-mode-and-fewer-stops.md), the period in which the person accepted the risk: out of it `pnpm work pr` counts every file and the review is asked as for any PR. In the mode, `pnpm work pr` runs the verifier, does not refuse such a PR over 100 files, does not ask CodeRabbit and labels it `mechanical`, on a rerun only a PR that has the label or no review yet (one already reviewed stays a normal PR), and only when its own commit changes no text (a living spec it tags makes the PR a normal one). With that label CI runs the verifier again on every push (`scripts/checks/pull-request/mechanical/mechanical.mjs`), and `pnpm work review --wait` waits for its CI jobs (`check`, `e2e`, `check-pr`, pending until GitHub registers them, a failed one named, a `check-pr` that started before the label was added, or any when GitHub does not say when it was added, not counted; a check-pr run from before the label re-run by hand would count, a risk accepted under the threat model) instead of CodeRabbit, which it never asks and whose notices it ignores; a CodeRabbit review the PR already has is still reported. The person merges it: `pnpm work merge` keeps requiring a CodeRabbit review. If the verifier fails, the PR follows the normal path: remove the label and ask CodeRabbit.

### 6. How it lands

Two PRs, both by the [direct path](../process/cycle.md#direct-path) and merged by the person: the first, reviewed by CodeRabbit, with this ADR, the rules in [code-conventions](../process/code-conventions.md), the check and the verifier; the second, mechanical, with the whole reorganization at once, when no ticket is building, because renames clash with open PRs. If CI or conflicts make it too heavy it is split in two, also mechanical. The acceptance e2e are protected: the second PR needs the person's `/reopen-acceptance` once.

## Consequences

- One shape everywhere: a folder is a piece or a group, and a file's name says which piece it belongs to.
- Imports get one level longer, and the second PR touches most files of the repo once.
- Risk accepted by the person: with no customers, what the verifier and the tests do not catch shows up later and is fixed then.

## Updates

- 2026-12-22 (the person, note #616, PR #633: «si»): **in `packages/`, whose domains are families of pieces, a piece's own file (`button/button.tsx`) and the files of the domain's `_shared/` count as the domain's root** for `no-domain-internals`. What was a family's root file before the reorganization now sits in its piece's folder; importing through each family's entry instead would not be a mechanical move.
- 2026-12-26: replaced in part by [ADR-0108](0108-tickets-from-the-console.md): the mechanical move and its check are gone; one folder per piece stays.
