---
name: ticket
description: Use as /ticket <n>, the whole brief of a ticket's session: do ticket n from start to end, or resume it, and stop where docs/process/cycle.md says.
---
Run `pnpm work start <n>`, or `pnpm work resume <n>` if the ticket's branch exists. In the review session of an M or L ticket, run `pnpm work pr` before `pnpm work resume <n>`. Read AGENTS.md section 1 and the "Quién abre cada sesión" bullet of "Sessions and folders" in `docs/process/cycle.md`, and follow them; they are the source of truth. The issue of the ticket is the brief: anything not in it is not asked.

Stop before the PR when the coordinator must review it. Speak Spanish with the person and copy verbatim every command they must run, and the text they must comment on the PR (`@coderabbitai review`) alone in its own code block, to copy it with one click. When `pnpm work close <n>` is done, only say the ticket is finished: never name or propose the next ticket.
