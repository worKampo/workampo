// `pnpm work review <pr> --reviewer-clean <sha>`: records, as the App, that the reviewer subagent's
// pass was clean at <sha>, the head it saw, only while that is still the PR's head;
// `--reviewer-clean security <sha>`, that its security pass was. `pnpm work merge` reads them back; a
// new push invalidates them.
import { assertIdentity } from '../../github/identity.mjs'
import { ghList, isAuthor } from '../review.reviewers.mjs'

export const CLEAN_USAGE =
  '--reviewer-clean [security] <sha> needs the full SHA of the head the reviewer saw.'

// The plain pass, or a named one (`security`, for a level 2 diff).
export const passText = (sha, kind) =>
  kind ? `Reviewer pass (${kind}): clean at ${sha}` : `Reviewer pass: clean at ${sha}`

// `kind`: true for the plain pass, or the name of a named one; `seen`: the head the reviewer saw;
// `dryRun`: every check and read, and the text it would post, posting nothing.
export function reviewerClean({ io, repository, number, config, kind, seen, dryRun }) {
  if (!seen) throw new Error(CLEAN_USAGE)
  // The pass is recorded as the agents' App, like a thread's answer.
  assertIdentity(config, io)

  const sha = io
    .run('gh', ['api', `repos/${repository}/pulls/${number}`, '--jq', '.head.sha'])
    .trim()
  if (seen.toLowerCase() !== sha.toLowerCase())
    throw new Error(
      `PR #${number}'s head is ${sha.slice(0, 7)}, not ${seen.slice(0, 7)}, the one the reviewer saw: the head moved: review it again. Nothing was posted.`,
    )
  const text = passText(sha, kind === true ? null : kind)
  const app = { login: `${config.github.agentsApp.name}[bot]`, type: 'Bot' }
  const path = `repos/${repository}/issues/${number}/comments`
  const posted = ghList(io, { path }).filter((c) => isAuthor(c, app))
  // Note 618: in T#594 the security pass was of the head, the plain one of an older one. Also when
  // the named pass is already there, so a rerun still warns.
  const plain = passText(sha, null)
  if (kind !== true && !posted.some((c) => c.body === plain))
    io.warn(`PR #${number} has no plain reviewer pass at ${sha.slice(0, 7)}: merge needs both.`)
  if (posted.some((c) => c.body === text))
    return io.log(`The reviewer pass at ${sha.slice(0, 7)} is already on PR #${number}.`)
  if (dryRun) return io.log(`Would post on PR #${number}: ${text}`)
  io.run('gh', ['api', '--method', 'POST', path, '-f', `body=${text}`])
  io.log(`Recorded on PR #${number}: ${text}`)
}
