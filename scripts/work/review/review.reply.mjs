// `pnpm work review --reply`: answers a reviewer's thread.
import { ghList } from './review.reviewers.mjs'

// A reply may only cite a commit GitHub already has on the PR: one that failed or was not
// pushed would leave a thread pointing at nothing.
export function reply({ args, repository, io }) {
  const [number] = args.numbers
  const pull = `repos/${repository}/pulls/${number}`
  if (!args.dryRun && !io.env?.GH_TOKEN)
    throw new Error(
      "Replies go as the agents' App, so the command can tell them from the person's: GH_TOKEN=$(node scripts/github/app-token.mjs). Nothing was posted.",
    )

  const isFix = args.notApplicable === undefined
  if (isFix && !isOnPull(io, { pull, commit: args.commit }))
    throw new Error(
      `Commit ${args.commit} is not on PR #${number} on GitHub: push it first (or check the sha). Nothing was posted.`,
    )

  const text = isFix
    ? `Fixed in ${args.commit}: ${args.text}`
    : `Not applicable: ${args.notApplicable}`
  const path = `${pull}/comments/${args.reply}/replies`
  if (args.dryRun) return io.log(`Would reply in thread ${args.reply} of PR #${number}:\n${text}`)

  io.run('gh', ['api', '--method', 'POST', path, '-f', `body=${text}`])
  io.log(`Replied in thread ${args.reply} of PR #${number}.`)
}

function isOnPull(io, { pull, commit }) {
  const shas = ghList(io, { path: `${pull}/commits`, jq: '.[].sha | tojson' })

  return shas.some((sha) => sha.startsWith(commit.toLowerCase()))
}
