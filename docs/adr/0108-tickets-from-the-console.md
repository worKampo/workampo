---
status: accepted
date: 2026-12-26
related: [15, 16, 17, 29, 92, 93, 94, 102, 106]
---

# ADR-0108: Tickets from the console: `pnpm go`, one page of rules and no sessions

## Context

The cycle had grown to 25,500 lines of `pnpm work`, some 45,000 of scripts and 400 KB of process pages, with three kinds of session, two ticket folders, six mandatory stops and several reviews of the same change. The person, 2026-12-26: «yo solo se que es demasiada burocracia», «dejar fuera el harness y volver a comenzar de cero, quizas sea mas rapido que seguir poniendo parches», «que por defecto funcione en consola sin claude desktop, que se le mande a implementar un ticket, una lista de tickets o un prd entero y no dependa de ninguna sesion en claude desktop». The whole proposal is in [note 690](https://github.com/worKampo/workampo/issues/690).

## Decision

Approved by the person on 2026-12-26 with the whole proposal in front: «Sí, apruébala».

1. **`pnpm go` does the tickets**, one after another, each with a new agent. What it was asked is kept in `queue.md`; how each ticket stands is read from GitHub, so they cannot contradict each other.
2. **The program does the sure work and the agent builds.** Branch, push, PR, CI, merge, staging, times and the ticket's comment are the program's. The agent gets no credentials: what it writes on GitHub goes through `pnpm issue`, as the App.
3. **The deal with the agent is files**, so any agent can take part: the task by standard input, and its plan, diary and PR text in `.work/<number>/`. What is Claude Code's own is in one file (`scripts/go/agent/agent.claude.mjs`). Which agent is used is one line of `project.yaml`. Nothing is prepared for another agent until it is tried: «prefiero ahora lo comun para claude pero con las bases para que sea facil extender a los demas».
4. **A doubt does not wait.** The agent decides, marks it with ◆ and goes on; the person asks for a new ticket if it does not convince them («prefiero que avance y despues meter un nuevo ticket para ajustar a que se quede esperando por mi»). A ticket is skipped only when it needs something that only the person has, or the CI stays red.
5. **Every ticket has its plan and one comment**, with its state, its plan and its diary. It replaces the progress files, the work log and the verification package.
6. **One review by an agent that did not build it**, with the security list when it touches access, permissions or data between companies; only a security problem makes it be repeated. CodeRabbit, or Sourcery when CodeRabbit is at its limit, cannot review the PR or does not begin, is an extra that is waited for 15 minutes at most since it is asked for, and never stops a merge: without it, the ticket says so (the person, 2026-12-27: «15 minutos»; it used to be waited for only as long as the CI, which since then takes some 5 minutes and ended before the review).
7. **The agents' App merges every size** with `check`, `check-pr`, `e2e` and CodeQL green («merge como propones todo via agente para S, M y L por ahora»). Production is still published by the person. It is looked at again with the first customers.
8. **A ticket ends in staging**: it closes when its merge works there. A broken staging stops the queue.
9. **The whole check is the CI's.** A commit checks secrets, the author, format and types. The acceptance order, the identifiers in tests, the mechanical-move check, the 100-file limit and the critical paths are gone.
10. **Two folders**, the main one and `ticket`, and one ticket building at a time.
11. **Who writes a commit or a PR leaves it right**, and no later phase refuses a text that could be put right by itself («supongo igual con los commits / que se creen bien, no que despues lo detecte otra fase»). The hook of the commit and `pnpm go` add the ticket, take away a capital, a full stop or a word that closes the ticket, and shorten a long title. `check-pr` runs before the PR is opened, with the CI's own code.
12. **A closed ticket leaves nothing temporary.** What it needs lives in `.work/<number>/`, and `pnpm go` deletes it when the ticket closes; a ticket that is halfway keeps its own.
13. **The rules fit in one page**, [AGENTS.md](../../AGENTS.md), of about 100 lines. A new one enters only after a real failure, and another leaves.

It replaces [ADR-0092](0092-ticket-cycle-branches-and-flow-by-size.md), [ADR-0093](0093-agents-and-harness.md), [ADR-0102](0102-no-customers-mode-and-fewer-stops.md), [ADR-0016](0016-procedure-harness.md) and [ADR-0017](0017-verifiable-harness.md) in everything they say of the cycle, the sessions, the subagents, the sizes, the stops, the reviews and the local checks, the order and protection of the acceptance tests of [ADR-0029](0029-testing-strategy.md), and the mechanical move of [ADR-0106](0106-one-folder-per-piece.md). What they say of GitHub's rulesets, the App, `master`, the deploy, staging and production stays.

## Updates

- 2026-12-28 (the person, 2026-12-27, [ticket 731](https://github.com/worKampo/workampo/issues/731): «si, lo logico es en raiz de .work»): **the queue lives in the root of `.work/`**, in the ticket folder. `queue.md` and `queue.lock` leave the main folder, and a queue left halfway there is moved and goes on.
- 2026-12-28 (the person, 2026-12-27, the same ticket: «me gustaria recibir un aviso cuado cada uno llegue a staging para entrar y revisar como funciona todo», «si, apunta el caso que me mencione en ticket cuando llega a staging y tambien las 3 reglas»): **a ticket tells the person when it works in staging or stops**, in a new comment that mentions them, besides the one of point 5. Nothing waits for them. This changes points 9 and 11 too: `pnpm check:repo` runs before the PR is opened and before a fix is uploaded, and no agent runs the whole browser suite on the computer.

## Consequences

- Some decision will not be the person's and something will be redone: the price of not waiting. A ticket that arrives without doubts reduces it most.
- The agent also merges changes to access and migrations. Three nets stay: the review with the security list, the tests that check that a company does not see another, and production by the person's hand.
- Some failure will show in the CI or in staging and not before, and is fixed in another PR.
- Older ADRs keep their text as history, also their links to pages that no longer exist; Git keeps those pages.
- It is measured by the hours from the order to the merge and by how many times the person had to step in, both in the diary. The aim of the second is zero.
