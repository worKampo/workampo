@AGENTS.md

## Claude Code only

- The user's global `CLAUDE.md`, rules, plugins and skills do not apply here ([ADR-0080](docs/adr/0080-agent-harness.md)). `.claude/settings.json` turns off the global `CLAUDE.md` and rules. Each machine's git-ignored local settings file, next to it, must turn off the rest: every user plugin in `enabledPlugins` (`false`), every user skill in `skillOverrides` (`"off"`), and any personal path in `claudeMdExcludes`.
- Skills in `.claude/skills/` and the three subagents in `.claude/agents/` are thin adapters of `docs/procedures/` and `docs/agents/`. Launch a subagent with its `subagent_type`, never as `general-purpose` with a role brief.
- Sessions ([ADR-0081](docs/adr/0081-coordinator-and-ticket-folder.md)): the coordinator is a session whose folder is the repo's main folder. It opens each ticket as a child session whose folder is the `ticket` folder; the child starts with `pnpm work start <n>`, so the coordinator never creates a branch or commits. One ticket per child session. A session whose folder is outside the repo loads none of `.claude/`.
- A ticket's session, and in M and L each later phase's, opens with the "Claude Code `model`" that [routing](docs/agents/routing.md#default-level) gives the ticket's level.
- A session never turns on the desktop app's Auto-fix nor any watching of the PR that acts with the person's `gh`: GitHub does not take that account as the author. The wait for reviewers is `pnpm work review <pr> --wait` with the App's token ([ADR-0041](docs/adr/0041-agent-boundaries.md)).
- Conversation with the person in Spanish.
