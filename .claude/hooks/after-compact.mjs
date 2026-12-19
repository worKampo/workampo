// SessionStart after a compaction (project settings, matcher `compact`; ticket 502, ADR-0093): put the
// ticket's state back into the context. Claude Code adds a SessionStart hook's plain stdout to the context
// (code.claude.com/docs/en/hooks). It never fails: a hook error must not stop the session.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd()
const PROGRESS = '.work/PROGRESS.md'

const git = (...args) => {
  try {
    return execFileSync('git', args, {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
  } catch {
    return ''
  }
}

const progress = (() => {
  try {
    return readFileSync(join(root, PROGRESS), 'utf8').trim()
  } catch {
    return ''
  }
})()

if (progress) {
  console.log(
    `The context was just compacted. Resume from the "Next" line of ${PROGRESS}:\n\n${progress}`,
  )
} else {
  const ticket = git('branch', '--show-current').match(/^(?:feature|bugfix|hotfix)\/(\d+)-/)?.[1]
  if (ticket) {
    // `pnpm work pr` removes the folder's PROGRESS.md once the PR's "Progress" comment exists, which
    // is then the state. An older branch had .work/ in git and lost it in one commit before the PR:
    // before that PR opened, the last state is the file in that commit's parent.
    const removal = git('log', '-1', '--format=%H', '--diff-filter=D', '--', PROGRESS)
    const last = removal ? git('show', `${removal}^:${PROGRESS}`) : ''
    const resume = `run \`pnpm work resume ${ticket}\`: once the PR is open, its "Progress" comment is the current state; resume from its "Next" line.`
    console.log(
      last
        ? `The context was just compacted and ${PROGRESS} is gone (\`pnpm work pr\` removed it). Its last state, before the PR:\n\n${last}\n\nIf the PR is open, ${resume}`
        : `The context was just compacted and ${PROGRESS} is gone: ${resume}`,
    )
  }
}
