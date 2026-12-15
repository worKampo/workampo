// `pnpm work review <pr> --reviewer-clean`: records, as the App, that the reviewer subagent's pass
// was clean at the PR's current head. `pnpm work merge` reads it back; a new push invalidates it.
import { ghList } from '../reviewers.mjs'

export const passText = (sha) => `Reviewer pass: clean at ${sha}`

export function reviewerClean({ io, repository, number, config }) {
  if (!io.env?.GH_TOKEN)
    throw new Error(
      "The pass is recorded as the agents' App: GH_TOKEN=$(node scripts/github/app-token.mjs). Nothing was posted.",
    )

  const sha = io
    .run('gh', ['api', `repos/${repository}/pulls/${number}`, '--jq', '.head.sha'])
    .trim()
  const text = passText(sha)
  const app = `${config.github.agentsApp.name}[bot]`
  const path = `repos/${repository}/issues/${number}/comments`
  const done = ghList(io, { path }).some((c) => c.user?.login === app && c.body === text)
  if (done) return io.log(`The reviewer pass at ${sha.slice(0, 7)} is already on PR #${number}.`)

  io.run('gh', ['api', '--method', 'POST', path, '-f', `body=${text}`])
  io.log(`Recorded on PR #${number}: ${text}`)
}
