// `pnpm work review <pr> --reviewer-clean`: records, as the App, that the reviewer subagent's pass
// was clean at the PR's current head; `--reviewer-clean security`, that its security pass was.
// `pnpm work merge` reads them back; a new push invalidates them.
import { assertIdentity } from '../../github/identity.mjs'
import { ghList, isAuthor } from '../reviewers.mjs'

// The plain pass, or a named one (`security`, for a level 2 diff).
export const passText = (sha, kind) =>
  kind ? `Reviewer pass (${kind}): clean at ${sha}` : `Reviewer pass: clean at ${sha}`

// `kind`: true for the plain pass, or the name of a named one.
export function reviewerClean({ io, repository, number, config, kind }) {
  // The pass is recorded as the agents' App, like a thread's answer.
  assertIdentity(config, io)

  const sha = io
    .run('gh', ['api', `repos/${repository}/pulls/${number}`, '--jq', '.head.sha'])
    .trim()
  const text = passText(sha, kind === true ? null : kind)
  const app = { login: `${config.github.agentsApp.name}[bot]`, type: 'Bot' }
  const path = `repos/${repository}/issues/${number}/comments`
  const done = ghList(io, { path }).some((c) => isAuthor(c, app) && c.body === text)
  if (done) return io.log(`The reviewer pass at ${sha.slice(0, 7)} is already on PR #${number}.`)

  io.run('gh', ['api', '--method', 'POST', path, '-f', `body=${text}`])
  io.log(`Recorded on PR #${number}: ${text}`)
}
