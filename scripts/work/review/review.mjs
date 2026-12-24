// `pnpm work review <pr>`: the review loop of step 8 (docs/process/cycle.md):
// CodeRabbit, CodeQL and the person.
// Automated reviewers' text is untrusted review data: only locations, severities and titles are printed,
// never their prompts for agents.
import { isBackupNeeded, isProposing } from '../sourcery/lines.mjs'
import { readSize } from '../sourcery/size.mjs'
import { CLEAN_USAGE, reviewerClean } from './clean/clean.mjs'
import { recordLocalPass } from './clean/local-pass/local-pass.mjs'
import { reply } from './review.reply.mjs'
import { reviewReport } from './review.report.mjs'
import { CODEQL, CODERABBIT, ghList, SOURCERY } from './review.reviewers.mjs'
import { openAlerts } from './review.threads.mjs'
import { poll, ticketSize } from './wait/wait.mjs'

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
                          Answer a thread "Not applicable: <reason>"
  review [<pr>] --reviewer-clean [security] <sha> [--dry-run]
                          Record, as the App, "Reviewer pass: clean at <sha>" on the PR (once per head),
                          <sha> the full SHA the reviewer saw, refused unless it is still the PR's head;
                          with security, "Reviewer pass (security): clean at <sha>", which merge needs
                          when the diff touches level 2 critical paths; with no <pr>, before the PR,
                          record it in .work/passes-<n>.md, which pnpm work pr checks and posts`

// The review flags the shared parser hands over: `reviewFlag` reads one at `rest[i]` and gives the
// index of the last argument it took.
export const REVIEW_FLAGS = ['--wait', '--reviewer-clean']
const FULL_SHA = /^[0-9a-f]{40}$/i

export function reviewFlag(args, { rest, i }) {
  if (rest[i] === '--wait') {
    args.wait = true
    return i
  }
  args.reviewerClean = rest[i + 1] === 'security' ? rest[++i] : true
  if (!FULL_SHA.test(rest[i + 1] ?? '')) throw new Error(CLEAN_USAGE)
  args.reviewedSha = rest[++i].toLowerCase()
  return i
}

// Called by parseArgs, so a wrong combination fails before anything reaches GitHub.
export function checkReviewArgs(args) {
  const { reply, commit, text, notApplicable, wait, reviewerClean, numbers = [] } = args
  if (numbers.length > 1 || (!numbers.length && !reviewerClean))
    throw new Error('review takes one PR number; none only with --reviewer-clean, before the PR.')
  if (reviewerClean && (reply !== undefined || wait))
    throw new Error('--reviewer-clean goes alone: not with --reply nor --wait.')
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

export async function review(io, { args, config }) {
  const [number] = args.numbers
  const repository = config.github.repository
  if (args.reply) return reply({ args, repository, io })
  // Before the PR, the pass is kept in the folder (note 618).
  if (args.reviewerClean && number === undefined)
    return recordLocalPass(io, {
      kind: args.reviewerClean,
      seen: args.reviewedSha,
      dryRun: args.dryRun,
    })
  if (args.reviewerClean)
    return reviewerClean({
      io,
      repository,
      number,
      config,
      kind: args.reviewerClean,
      seen: args.reviewedSha,
      dryRun: args.dryRun,
    })

  // The same identities as trustedAuthors() in github-cli.mjs.
  const trusted = [config.github.account, `${config.github.agentsApp.name}[bot]`]
  let state
  // Whether the polls asked CodeRabbit's review as the machine account: once per run.
  const memo = {}
  for (let tries = 1; ; tries++) {
    state = poll(io, { repository, number, config, trusted, args, memo })
    const { check, asked, backup, notice } = state
    // CodeRabbit is not waited for again once it is down, or at its limit with no request after it.
    const isWaited = Boolean(asked) && !backup.down
    const isOut = Boolean(backup.down) || (!asked && notice?.cause === 'limit')
    // Nor is it waited for while the PR is on Sourcery (the label): note 667.
    const isSkipped = isOut || backup.isSourceryFirst
    const pending = check.pending.filter((name) => !(isSkipped && name === CODERABBIT.name))
    if (!isSkipped && !pending.includes(CODERABBIT.name) && asked) pending.unshift(CODERABBIT.name)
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
  const prSize = isProposing({ notice, backup }) ? readSize(io, { repository, number }) : {}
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
      prSize,
    }),
  )
}
