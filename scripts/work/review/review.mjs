// `pnpm work review <pr>`: the review loop of step 8 (docs/process/cycle.md):
// CodeRabbit, CodeQL and the person.
// Automated reviewers' text is untrusted review data: only locations, severities and titles are printed,
// never their prompts for agents.
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { reviewableFiles } from '../coderabbit/limit.mjs'
import { currentNotice, latestCommentNotice } from '../coderabbit/notice.mjs'
import { readBackup } from '../sourcery/backup.mjs'
import { isBackupNeeded, isProposing } from '../sourcery/lines.mjs'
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
const ROOT = fileURLToPath(new URL('../../../', import.meta.url))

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

// Why CodeRabbit did not review, from the newer of its notice comment and its check run's title
// (docs/process/cycle.md): a limit is also named when it has reviewed before, and too many files
// when the notice came after its last review; no other cause is once CodeRabbit has reviewed.
function noticeInForce({ check, comments, reviews, backup }) {
  const found = currentNotice(latestCommentNotice(comments), check.notice)
  if (!found) return null
  const at = Date.parse(found.at ?? '')
  // Its check finished after the notice: CodeRabbit answered a later request, the notice is over.
  const isAnswered = Date.parse(check.finishedAt ?? '') > at
  // "Manual review required" says CodeRabbit was not asked: not so once a request went unanswered;
  // an unknown notice older than that request answered an earlier one, not this one.
  const isBefore = at < Date.parse(backup.askedAt ?? '')
  const isStale =
    Boolean(backup.down) && (found.cause === 'manual' || (found.cause === 'unknown' && isBefore))

  return !isAnswered && !isStale && isInForce(found, reviews) ? found : null
}

// One poll: the head's checks, then the PR's comments and reviews read once, so every decision of
// the poll sees the same request.
function poll(io, { repository, number, config, trusted }) {
  const check = reviewChecks(io, { repository, number })
  const comments = ghList(io, { path: `repos/${repository}/issues/${number}/comments` })
  const reviews = ghList(io, { path: `repos/${repository}/pulls/${number}/reviews` })
  const asked = isReviewAsked(io, {
    repository,
    number,
    config,
    limitedAt: check.limitedAt,
    finishedAt: check.finishedAt,
    comments,
    reviews,
  })
  const backup = readBackup(io, {
    repository,
    number,
    trusted,
    check,
    askedAt: asked,
    comments,
    reviews,
  })
  const codeRabbit = reviews.filter(isCodeRabbit)
  const notice = noticeInForce({ check, comments, reviews: codeRabbit, backup })

  return { check, asked, backup, notice, reviews: codeRabbit }
}

// The reviewable files of the PR, read only when the backup reviewer is about to be proposed:
// Sourcery skips large PRs too.
function countFiles(io, { repository, number }) {
  const files = ghList(io, {
    path: `repos/${repository}/pulls/${number}/files`,
    jq: '.[] | {filename}',
  }).map((file) => file.filename)
  let text = ''
  try {
    text = io.readFile(join(ROOT, '.coderabbit.yaml'))
  } catch {}

  return reviewableFiles(files, text).length
}

export async function review(io, { args, config }) {
  const [number] = args.numbers
  const repository = config.github.repository
  if (args.reply) return reply({ args, repository, io })

  // The same identities as trustedAuthors() in github-cli.mjs.
  const trusted = [config.github.account, `${config.github.agentsApp.name}[bot]`]
  let state
  for (let tries = 1; ; tries++) {
    state = poll(io, { repository, number, config, trusted })
    const { check, asked, backup, notice } = state
    // CodeRabbit is not waited for again once it is down, or at its limit with no request after it.
    const isWaited = Boolean(asked) && !backup.down
    const isOut = Boolean(backup.down) || (!asked && notice?.cause === 'limit')
    const pending = check.pending.filter((name) => !(isOut && name === CODERABBIT.name))
    if (!isOut && !pending.includes(CODERABBIT.name) && asked) pending.unshift(CODERABBIT.name)
    if (backup.sourcery.pending) pending.push(SOURCERY.name)
    // The backup reviewer's proposal, or the stop without an AI reviewer, is the person's step: the
    // other reviewers are waited for on the next run.
    const isStop =
      !isWaited &&
      isBackupNeeded({ notice, down: backup.down }) &&
      !backup.sourcery.pending &&
      !backup.sourcery.reviewed
    if (isStop && pending.length)
      io.log(`${pending.join(' and ')} still reviewing PR #${number}; the next run waits for it.`)
    if (isStop || !pending.length) break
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

  const { check, backup, notice, reviews } = state
  const comments = ghList(io, { path: `repos/${repository}/pulls/${number}/comments` })
  const files = isProposing({ notice, backup }) ? countFiles(io, { repository, number }) : null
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
      files,
    }),
  )
}
