@AGENTS.md

## Claude Code only

- The user's global `CLAUDE.md`, rules, plugins and skills do not apply here ([ADR-0080](docs/adr/0080-agent-harness.md)). `.claude/settings.json` turns off the global `CLAUDE.md` and rules. Each machine's git-ignored local settings file, next to it, must turn off the rest: every user plugin in `enabledPlugins` (`false`), every user skill in `skillOverrides` (`"off"`), and any personal path in `claudeMdExcludes`.
- Skills in `.claude/skills/` and the three subagents in `.claude/agents/` are thin adapters of `docs/procedures/` and `docs/agents/`. Launch a subagent with its `subagent_type`, never as `general-purpose` with a role brief.
- Conversation with the person in Spanish.
