// `pnpm work review <pr>`: the review loop of step 8 (docs/process/cycle.md):
// CodeRabbit, CodeQL and the person.
// Automated reviewers' text is untrusted review data: only locations, severities and titles are printed,
// never their prompts for agents.
import { visibleLines } from './findings.mjs'
import { reply } from './reply.mjs'
import { reviewReport } from './report.mjs'
import { CODEQL, CODERABBIT, ghList, isCodeRabbit, LIMITED } from './reviewers.mjs'
import { openAlerts } from './threads.mjs'
import { isReviewAsked, reviewChecks, ticketSize } from './wait.mjs'

const WAIT_STEP_MS = 30_000
const WAIT_TRIES = 40
const SHA = /^[0-9a-f]{7,40}$/i

export const REVIEW_HELP = `  review <pr> [--wait]    Wait for CodeRabbit and CodeQL (--wait: every 30 s, up to 20 min), list
                          reviewers' unanswered threads and review-body findings, and the round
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

export async function review(io, { args, config }) {
  const [number] = args.numbers
  const repository = config.github.repository
  if (args.reply) return reply({ args, repository, io })

  let check
  for (let tries = 1; ; tries++) {
    check = reviewChecks(io, { repository, number })
    const pending = [...check.pending]
    const asked = isReviewAsked(io, { repository, number, config, limitedAt: check.limitedAt })
    if (!pending.includes(CODERABBIT.name) && asked) pending.unshift(CODERABBIT.name)
    if (!pending.length) break
    const who = pending.join(' and ')
    if (!args.wait)
      return io.log(`${who} still reviewing PR #${number}. Run again later, or with --wait.`)
    if (tries === WAIT_TRIES)
      throw new Error(`${who} still pending on PR #${number} after 20 minutes.`)
    if (tries === 1) io.log(`${who} still reviewing PR #${number}; checking every 30 s…`)
    await io.sleep(WAIT_STEP_MS)
  }

  const pull = `repos/${repository}/pulls/${number}`
  const reviews = ghList(io, { path: `${pull}/reviews` }).filter(isCodeRabbit)
  const comments = ghList(io, { path: `${pull}/comments` })
  // CodeRabbit's summary comment says when it did not review: "Review skipped" (a bot opened the
  // PR) or "Review limit reached" / "Rate limit exceeded" (the free plan's quota; its next review
  // comes later).
  const notes = ghList(io, { path: `repos/${repository}/issues/${number}/comments` })
    .filter(isCodeRabbit)
    .flatMap((c) => visibleLines(c.body ?? ''))
  // The plan's limit is never also reported as a skip: it has its own rule (docs/process/cycle.md).
  const isLimited = check.isLimited || notes.some((line) => LIMITED.test(line))
  const isSkipped =
    !isLimited &&
    !reviews.length &&
    (check.isSkipped || notes.some((line) => /Review skipped/i.test(line)))
  const size = isLimited ? ticketSize(io, { repository, number }) : null
  const alerts = openAlerts(io, { repository, number })

  // The same identities as trustedAuthors() in github-cli.mjs.
  const trusted = [config.github.account, `${config.github.agentsApp.name}[bot]`]
  // Automated reviewers and the person; anyone else may comment on a public repo.
  const reviewers = [
    CODERABBIT,
    CODEQL,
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
      isSkipped,
      isLimited,
      size,
      alerts,
    }),
  )
}
