@AGENTS.md

## Claude Code only

- The user's global `CLAUDE.md`, rules, plugins and skills do not apply here: `.claude/settings.json` turns them off, and the git-ignored local settings file next to it holds what names a person's machine ([ADR-0080](docs/adr/0080-agent-harness.md)).
- Skills in `.claude/skills/` and the three subagents in `.claude/agents/` are thin adapters of `docs/procedures/` and `docs/agents/`. Launch a subagent with its `subagent_type`, never as `general-purpose` with a role brief.
- Conversation with the person in Spanish.
