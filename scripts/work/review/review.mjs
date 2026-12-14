// `pnpm work review <pr>`: the review loop of step 8 (docs/process/cycle.md):
// CodeRabbit, CodeQL and the person.
// Automated reviewers' text is untrusted review data: only locations, severities and titles are printed,
// never their prompts for agents.
import { currentNotice, latestCommentNotice } from '../coderabbit/notice.mjs'
import { readBackup } from '../sourcery/backup.mjs'
import { reply } from './reply.mjs'
import { reviewReport } from './report.mjs'
import { CODEQL, CODERABBIT, ghList, isCodeRabbit, SOURCERY } from './reviewers.mjs'
import { openAlerts } from './threads.mjs'
import { isReviewAsked, reviewChecks, ticketSize } from './wait.mjs'

const WAIT_STEP_MS = 30_000
const WAIT_TRIES = 40
// An unanswered CodeRabbit request is waited for until it is 30 minutes old (docs/procedures/work.md),
// so a wait started right after the request reaches the backup proposal instead of failing.
const REQUEST_WAIT_TRIES = 62
const SHA = /^[0-9a-f]{7,40}$/i

export const REVIEW_HELP = `  review <pr> [--wait]    Wait for CodeRabbit, CodeQL and Sourcery if asked (--wait: every 30 s, up to 20 min;
                          31 min while a CodeRabbit request is unanswered), list reviewers' unanswered
                          threads and review-body findings, and the round
  review <pr> --reply <comment-id> --commit <sha> --text "<what changed>" [--dry-run]
                          Answer a thread "Fixed in <sha>: <text>"; the commit must be on the PR
  review <pr> --reply <comment-id> --not-applicable "<reason>" [--dry-run]
                          Answer a thread "Not applicable: <reason>"`

// Called by parseArgs, so a wrong combination fails before anything reaches GitHub.
export function checkReviewArgs(args) {
  const { reply, commit, text, notApplicable, wait } = args
  if (reply === undefined) {
    if (commit ?? text ?? notApplicable)
      throw new Error('--commit, --text and --not-applicable go with --reply <comment-id>.')
    return
  }

  if (!/^\d+$/.test(reply)) throw new Error(`--reply takes a comment id (digits), not "${reply}".`)
  if (wait) throw new Error('--wait only lists; it does not go with --reply.')
  if (notApplicable !== undefined && (commit ?? text) !== undefined)
    throw new Error('--reply takes either --commit with --text or --not-applicable, not both.')
  if (notApplicable !== undefined) return
  if (commit === undefined || text === undefined)
    throw new Error(
      '--reply needs --commit <sha> --text "<what changed>" or --not-applicable "<reason>".',
    )
  if (!SHA.test(commit))
    throw new Error(`--commit takes a commit sha (7 to 40 hex), not "${commit}".`)
}

// A notice still tells why the latest push was not reviewed: always a limit; too many files unless
// a review came after it (a check run's notice with no time is the head's, so still in force).
function isInForce(notice, reviews) {
  if (notice.cause === 'limit' || !reviews.length) return true
  if (notice.cause !== 'files') return false
  const lastReview = Math.max(...reviews.map((r) => Date.parse(r.submitted_at ?? '') || 0))

  return !notice.at || Date.parse(notice.at) > lastReview
}

export async function review(io, { args, config }) {
  const [number] = args.numbers
  const repository = config.github.repository
  if (args.reply) return reply({ args, repository, io })

  // The same identities as trustedAuthors() in github-cli.mjs.
  const trusted = [config.github.account, `${config.github.agentsApp.name}[bot]`]
  let check
  let backup
  for (let tries = 1; ; tries++) {
    check = reviewChecks(io, { repository, number })
    const asked = isReviewAsked(io, {
      repository,
      number,
      config,
      limitedAt: check.limitedAt,
      finishedAt: check.finishedAt,
    })
    backup = readBackup(io, { repository, number, trusted, check, askedAt: asked })
    // CodeRabbit is not waited for again once it is down: the report proposes the backup reviewer.
    const pending = check.pending.filter((name) => !(backup.down && name === CODERABBIT.name))
    if (!backup.down && !pending.includes(CODERABBIT.name) && asked)
      pending.unshift(CODERABBIT.name)
    if (backup.sourcery.pending) pending.push(SOURCERY.name)
    if (!pending.length) break
    const who = pending.join(' and ')
    if (!args.wait)
      return io.log(`${who} still reviewing PR #${number}. Run again later, or with --wait.`)
    const limit = asked && pending.includes(CODERABBIT.name) ? REQUEST_WAIT_TRIES : WAIT_TRIES
    if (tries >= limit)
      throw new Error(
        `${who} still pending on PR #${number} after ${Math.round((limit * WAIT_STEP_MS) / 60_000)} minutes.`,
      )
    if (tries === 1) io.log(`${who} still reviewing PR #${number}; checking every 30 s…`)
    await io.sleep(WAIT_STEP_MS)
  }

  const pull = `repos/${repository}/pulls/${number}`
  const reviews = ghList(io, { path: `${pull}/reviews` }).filter(isCodeRabbit)
  const comments = ghList(io, { path: `${pull}/comments` })
  // Why CodeRabbit did not review, from the newer of its notice comment and its check run's title
  // (docs/process/cycle.md): a limit is also named when it has reviewed before, and too many files
  // when the notice came after its last review; no other cause is once CodeRabbit has reviewed.
  const issueComments = ghList(io, { path: `repos/${repository}/issues/${number}/comments` })
  const found = currentNotice(latestCommentNotice(issueComments), check.notice)
  // "Manual review required" says CodeRabbit was not asked: not so once a request went unanswered;
  // an unknown notice older than that request answered an earlier one, not this one.
  const isBefore = Date.parse(found?.at ?? '') < Date.parse(backup.askedAt ?? '')
  const isStale =
    Boolean(backup.down) && (found?.cause === 'manual' || (found?.cause === 'unknown' && isBefore))
  const notice = found && !isStale && isInForce(found, reviews) ? found : null
  const size = ['bot', 'unknown'].includes(notice?.cause)
    ? ticketSize(io, { repository, number })
    : null
  const alerts = openAlerts(io, { repository, number })

  // Automated reviewers and the person; anyone else may comment on a public repo.
  const reviewers = [
    CODERABBIT,
    CODEQL,
    SOURCERY,
    { login: config.github.account, type: 'User', name: 'you' },
  ]

  io.log(
    reviewReport({
      number,
      sha: check.sha,
      reviews,
      comments,
      reviewers,
      trusted,
      notice,
      backup,
      repository,
      size,
      alerts,
    }),
  )
}
