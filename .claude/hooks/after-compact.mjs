// SessionStart after a compaction (project settings, matcher `compact`; ticket 502, ADR-0093): put the
// ticket's state back into the context. Claude Code adds a SessionStart hook's plain stdout to the context
// (code.claude.com/docs/en/hooks). It never fails: a hook error must not stop the session.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd()

const progress = (() => {
  try {
    return readFileSync(join(root, '.work', 'PROGRESS.md'), 'utf8').trim()
  } catch {
    return ''
  }
})()

const branch = () => {
  try {
    return execFileSync('git', ['branch', '--show-current'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
  } catch {
    return ''
  }
}

if (progress) {
  console.log(
    `The context was just compacted. Resume from the "Next" line of .work/PROGRESS.md:\n\n${progress}`,
  )
} else {
  // `pnpm work pr` removes .work/ from the branch and posts the progress as the PR's "Progress" comment.
  const ticket = branch().match(/^(?:feature|bugfix|hotfix)\/(\d+)-/)?.[1]
  if (ticket)
    console.log(
      `The context was just compacted and .work/PROGRESS.md is gone, so the state is in the PR's "Progress" comment: run \`pnpm work resume ${ticket}\` and resume from its "Next" line.`,
    )
}
