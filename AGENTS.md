# AGENTS.md

The rules for any agent in this repo, whatever its brand or app. One page: a new rule enters only after a real failure, and another leaves.

worKampo is a multi-tenant SaaS base on Cloudflare (Workers, D1, KV). Accounts, environments and services: [project.yaml](project.yaml). Where it goes: [vision](docs/product/vision.md). What each folder of `docs/` holds: [docs](docs/README.md).

## How work flows

A ticket is a GitHub issue of `worKampo/workampo`. The person says in a console which ones they want; they come back merged and running in staging, with no session.

| Command                                              | What                                                                                                     |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `pnpm go 412` · `pnpm go 412 685` · `pnpm go prd 11` | Does a ticket, a list or a whole PRD, each with a new agent                                              |
| `pnpm go`                                            | Goes on with what was cut                                                                                |
| `pnpm go --new 326`                                  | Drops the queue halfway and starts another                                                               |
| `pnpm dev` (`--fresh`, `--live`)                     | The landing, the help and the app: `localhost:8787` in the main folder, `wip.localhost:8786` in `ticket` |
| `pnpm issue`                                         | Creates, edits, comments, orders and blocks tickets, as the App                                          |
| `pnpm prototype`                                     | The approved screens, on port 8770                                                                       |

`pnpm go` gives the ticket, runs the agent, opens the PR, asks for the reviews, merges with the CI green, checks staging, closes the ticket and tells the person on GitHub, also when it stops, without waiting. The agent only builds. Publishing to production is the person's.

Two folders: the main one, always a clean `master`, and `ticket`, the only one where anything is built.

In a conversation with the person, what is agreed is written in the ticket or the prototype, and a ticket under way is not touched: a new idea is another ticket. A ticket is ready when it says what changes, has examples of its rules, links its approved screen and has no open doubt.

Design the whole before splitting it. The first ticket is the smallest thing someone can already use, and each next one adds one capability; never split by layers. A ticket is one PR and one deploy: as a guide, 3 to 5 steps and up to about 60 files. Two small pieces of the same screen go together if they fit in that.

## A ticket

For the agent `pnpm go` starts. The branch is ready and everything temporary goes only in `.work/<number>/`.

1. **Read** `.work/<number>/issue.md`, its screen in the prototype and the code it touches. The living spec of its domain is in [modules/_core/docs](modules/_core/docs/README.md). Then say in `.work/<number>/about.md`, in two or three sentences with no technical words, what people will be able to do and what stays out: the console shows it.
2. **Stop and plan**, before any code, in `.work/<number>/plan.md`: two or three lines on how and what to watch, then 3 to 8 steps, `- [ ] text`. Each step is something finished that works, with its commit. Only building goes in it: review, PR and merge are the program's. Over 8 steps, the ticket is too big: do the first piece that can already be used and create the rest with `pnpm issue create --rest-of <number> --title "…" --body-file <file>`.
3. **Build** each step, write its line in the diary and commit it, with a last line `Step: 2`, or `Step: 2, 3` if they were done together: `pnpm go` marks it in the plan, never you, and without that line, or nothing new in the diary, the commit is refused. Test business rules, permissions and bugs fixed, not every detail. A journey in a browser is only for what someone does from start to end, or what only a browser can show; the rest goes in a [faster test](docs/procedures/testing.md#what-deserves-a-journey). A change of behaviour updates its living spec in the same branch.
4. **Check** the tests of what you touched. In a browser, only the journeys of what changed, never the whole suite: the computer cannot take it, and the CI runs it. If there is a screen, look at it once beside the prototype: `pnpm dev --agent` starts your own server (`agent.localhost:8790`), and `pnpm screens` takes the pictures.
5. **Write** `.work/<number>/pr.md`, always like this; the ticket's number is added for you:

```
feat(companies): accept an invitation with several accesses

What changes, in a few lines.
```

And `.work/<number>/try.md`, in Spanish: `pnpm go` sends it to the person, with a notice, when the ticket works in staging, and shows it in the console, there without the decisions and, with no screen, only why. The first line is only the path of the screen, or «Sin pantalla que probar» and why; for a screen of a company (`/c/…`) it is `/companies`, and below, how to get there from it. Then what can be done now, two or three things to look at, from the ticket's examples, and the decisions (`◆`) that are noticed when using it. Staging does not have the data of the examples: say how to get there, never name them as if they were there.

```
/companies

Ya se puede aceptar una invitación con varios accesos.
- Invita a otra cuenta tuya con dos accesos y acéptala: entra con los dos
◆ La invitación vale aunque quien la envió ya no esté
```

**Titles**, the same in commit and PR: `type(area): what changes`, in English, 72 characters at most, in lower case after the colon (`API` and names keep their capitals), with no full stop.

**A doubt never waits: decide and go on.** Take the most logical option; between two alike, the easiest to undo. Note it if it would be noticed using the app or is costly to undo.

**The diary**, `.work/<number>/diary.md`, is read live by a person: write each line when something is finished, one or two per step, and each `◆` when decided. In Spanish, with no names of files or commits. It is public.

```
✓ API: aceptar y rechazar, con sus reglas
◆ DECISIÓN  ¿vale la invitación si quien la envió ya no está?
  Elijo: sí. Porque: es de la empresa, no de la persona
✓ Corregido: se podía aceptar dos veces, en lo que acababa de escribir
■ Falta la clave de Brevo: solo la tienes tú
```

What was wrong and is fixed says where it was: «en lo que acababa de escribir» or «ya estaba así». `✗` is only for what fails now. `■` is for what only the person can give: a key, an account, a payment, or a file you cannot edit (`lefthook.yml`, `.claude/`, `.github/workflows/`). If the plan already needs it, write it with the plan, before building, with what to put and where; then do the rest, commit it and finish.

**Cut halfway**: the plan, the commits and the uncommitted changes are there: go on from them and lose none.

Write plain commands, one at a time: you are already in the folder, so no `cd`, and one that hides another inside (`X=$(…) && …`) may be denied. Something denied is not done another way: do the rest and say so. The console shows each command's description: write it in Spanish, short, in plain words, saying what for («Prueba que un commit de otra persona no se pierde»).

## Code

- How it is written, layer by layer: [code conventions](docs/process/code-conventions.md). Read only the sections of what you touch.
- Screens: [design system](docs/design/README.md) and [designing a screen](docs/procedures/design-ui.md). Texts, always in every language: [content](docs/design/content.md). Terms: [glossary](docs/glossary.md).
- Database: [migrations](docs/procedures/db-migrations.md), [seeds](docs/procedures/seeds.md), [backfills](docs/procedures/backfills.md). An applied migration is never edited.
- Every query of a company's data carries its company. A company never sees another's.
- What has gone wrong: [learnings](docs/learnings.md).
- Why things are as they are: [decisions](docs/adr/README.md). Before planning, look at that index and read only those of your topic: they are in force. If the ticket clashes with one, keep to it and note it with `◆`. A new one, or changing one, needs the person's yes.

| Command                                                | What                                                   |
| ------------------------------------------------------ | ------------------------------------------------------ |
| `pnpm --filter @workampo/core exec vitest run <path>`  | Some tests of the core; the same with another package  |
| `pnpm exec turbo run test --filter=...[origin/master]` | The tests of what the branch touches                   |
| `pnpm e2e -- --grep "<name>"`                          | Journeys in a real browser, always with their name     |
| `pnpm check:repo`                                      | The rules of the repo; `pnpm go` runs it before the PR |

Each commit checks secrets, author, format and types itself: never skip it with `--no-verify`. It also adds `Refs: #<ticket>` and never closes the ticket: `pnpm go` does, once it works in staging, and then deletes its temporary files.

## Languages

Code, comments, commits, PR titles, tests and decisions in English. Talking with the person, `about.md`, `try.md`, the plan, the diary and the living specs, in Spanish, plain and short.

## Never

- Use the person's `gh` or their keys, or read `~/.workampo/`. Agents act on GitHub only as the App `workampo-agents`: writes with `pnpm issue`, reads with `GH_TOKEN=$(node scripts/github/app-token.mjs) gh …`.
- Commit as anyone but the project's own Git user, or change that setting: never the computer's user. `pnpm go` checks it before starting, and each commit again.
- Push to `master`, force a push, touch `.github/workflows/`, or publish to production.
- Delete or overwrite something you did not create without looking at what it holds; what the person has not named is asked first.
- Spend money, or use an API paid by use.
- Write in the repo, a ticket or a PR any of this, because **all of it is public**:

| Does not enter                                                | Where it goes                                                  |
| ------------------------------------------------------------- | -------------------------------------------------------------- |
| Secrets, tokens, keys, `.dev.vars`                            | Cloudflare and GitHub Environment secrets                      |
| Personal data, real emails, names of people                   | Sentry and the database; people by role                        |
| Prices not published, margins, customers, plans not announced | The private repo `worKampo/business`, which agents do not read |
| Unpatched vulnerabilities                                     | A private advisory                                             |
| Exact limits against abuse                                    | Environment variables                                          |

The detail, and the allowed emails: [review](docs/process/review.md#no-entra).
