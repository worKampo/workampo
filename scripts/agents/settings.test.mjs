import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

// Ticket 291: Claude Code's documented permission matching (code.claude.com/docs/en/permissions),
// reduced to what the deny rule needs: strip leading NAME=value assignments, split the subcommands
// on && ; |, and match a glob where `*` is any text.
const settings = JSON.parse(
  readFileSync(new URL('../../.claude/settings.json', import.meta.url), 'utf8'),
)
const ASSIGNMENT = /^\s*(?:[A-Za-z_]\w*=(?:\$\([^)]*\)|"[^"]*"|'[^']*'|\S*)\s+)+/
const escaped = (text) => text.replace(/[.+?^${}()|[\]\\]/g, '\\$&')
const glob = (pattern) => new RegExp(`^${pattern.split('*').map(escaped).join('.*')}$`, 's')
const subcommands = (command) =>
  command
    .split(/&&|;|\|/)
    .map((part) => part.replace(ASSIGNMENT, '').trim())
    .filter(Boolean)
const denied = (tool, command) => {
  const rules = (settings.permissions.deny ?? [])
    .map((rule) => rule.match(new RegExp(`^${tool}\\((.*)\\)$`))?.[1])
    .filter((pattern) => pattern !== undefined)
    .map(glob)
  return subcommands(command).some((sub) => rules.some((rule) => rule.test(sub)))
}

const DENIED = [
  'gh issue create --title x',
  'gh issue edit 5 --add-label size:M',
  'gh issue comment 5 --body-file f.md',
  'gh pr create --fill',
  'gh project item-edit --id 1',
  'gh api -X POST repos/o/r/issues/1/comments',
  'gh api repos/o/r/issues/1 --method PATCH',
  'gh api -XPOST repos/o/r/issues',
  'gh api repos/o/r/issues --method=POST',
  'GH_TOKEN=$(node scripts/github/app-token.mjs) gh issue create --title x',
  'pnpm check && gh issue comment 5 --body x',
  'echo a; gh pr create',
  'cat f.md | gh issue edit 5 --body-file -',
  "gh api graphql -f query='mutation { addBlockedBy(input: {}) { clientMutationId } }'",
  "gh api repos/o/r/issues/15/comments -f body='a comment'",
  'gh api repos/o/r/issues/15/comments -F body=@c.md',
  'gh api repos/o/r/issues/15/labels --field labels[]=size:M',
  'gh api repos/o/r/issues/15/labels --raw-field labels[]=size:M',
  'gh api repos/o/r/issues/15 --input body.json',
  "GH_TOKEN=$(node scripts/github/app-token.mjs) gh api graphql -f query='mutation { addBlockedBy(input: {}) { clientMutationId } }'",
]
const ALLOWED = [
  'gh issue view 5 --json body',
  'gh pr view 40',
  'gh api repos/o/r/issues/5',
  'pnpm work issue create --title x --body-file b.md',
  'pnpm work block 15 --by 9',
  'grep -rn "gh issue create" docs',
  'gh issue list --state open',
  "gh api graphql -f query='query { viewer { login } }'",
  "gh api repos/o/r/issues --paginate --jq '.[] | .number'",
]

for (const tool of ['Bash', 'PowerShell'])
  test(`${tool} deny rule: the gh writes are denied, the reads and pnpm work are not`, {}, () => {
    for (const command of DENIED) assert.ok(denied(tool, command), `${tool}: ${command}`)
    for (const command of ALLOWED) assert.ok(!denied(tool, command), `${tool}: ${command}`)
  })
