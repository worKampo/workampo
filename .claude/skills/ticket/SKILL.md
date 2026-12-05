---
name: ticket
description: Use as /ticket <n>, the whole brief of a ticket's session: do ticket n from start to end, or resume it, and stop where docs/process/cycle.md says.
---
Run `pnpm work start <n>`, or `pnpm work resume <n>` if the ticket's branch exists. In the review session of an M or L ticket, run `pnpm work pr` before `pnpm work resume <n>`. Read AGENTS.md section 1 and the "Quién abre cada sesión" bullet of "Sessions and folders" in `docs/process/cycle.md`, and follow them; they are the source of truth. The issue of the ticket is the brief: anything not in it is not asked.

Stop before the PR when the coordinator must review it. Speak Spanish with the person and copy verbatim every command they must run, and the text they must comment on the PR (`@coderabbitai review`) alone in its own code block, to copy it with one click. The session does not close the ticket: the staging job does in pre-launch mode, the observation window otherwise. Run `pnpm work close <n>` (with `--learning "<text>"` if there is one) only once the issue is already closed after the merge, to leave the learning and bring `master` up to date, or when the person accepts a false alarm; it refuses while the ticket's PR is not merged. When the session is done, only say the ticket is finished: never name or propose the next ticket.
