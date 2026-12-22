import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { moveCard } from '../board/_shared/move-card.mjs'
import { triggerReview } from '../coderabbit/trigger/trigger.mjs'
import { assertIdentity } from '../github/identity.mjs'
import { mergeMaster } from '../github/merge-master.mjs'
import { push } from '../github/push.mjs'
import {
  actor,
  ghJson,
  isHeadedBy,
  latestProgress,
  parentOf,
  readComments,
  requesters,
  ticketFromBranch,
  trustedAuthors,
  viewIssue,
} from '../github-cli/github-cli.mjs'
import { headPasses, postPasses } from '../review/clean/local-pass/local-pass.mjs'
import { findWorkLog } from '../verify/verify.verification-list.mjs'
import { machineAccount, openAsMachine } from './machine-account/machine-account.mjs'
import { markParts, opensItself, partOf, triesMachineAccount } from './pr.parts.mjs'
import { countReviewable, reviewWarnings } from './pr-coderabbit/pr-coderabbit.mjs'
import {
  dropFolderProgress,
  givenText,
  readTemporaries,
  removalMessage,
  specsToTag,
  tagSpecs,
} from './pr-temporaries/pr-temporaries.mjs'
import {
  assertPreflight,
  numberOf,
  PLACEHOLDER,
  personLines,
  prBody,
  preflightErrors,
  prLabels,
  progressComment,
  prTitle,
  summaryText,
  trailers,
} from './pr-text/pr-text.mjs'

const PLAN_HEADING = /^\s*#{1,6}\s*Plan\s*$/

export function pr(io, { args, config }) {
  assertIdentity(config, io)
  const repo = config.github.repository
  const act = actor(args, io)
  const branch = io.run('git', ['branch', '--show-current']).trim()
  const number = ticketFromBranch(branch)
  if (!number) throw new Error(`"${branch}" is not a ticket branch: pnpm work resume <n> first.`)
  const isDirty = Boolean(io.run('git', ['status', '--porcelain']).trim())
  const issue = viewIssue(io, { number, fields: 'number,title,url,labels,body', config })
  const parent = parentOf(io, { issue, config })
  const saved = readTemporaries(number, io)
  const { summary, title: given } = givenText(io, { args, number, saved })

  // --head matches a fork's branch of the same name too, and anyone can open one on a public repo.
  let open = ghJson(io, [
    'pr',
    'list',
    '--repo',
    repo,
    '--head',
    branch,
    '--state',
    'open',
    '--json',
    'url,number,isCrossRepository',
  ]).find((p) => !p.isCrossRepository)
  // CodeRabbit skips a PR opened by a bot (ticket 130): the machine account opens it in the
  // no-customers mode (ticket 500), otherwise the person with their own gh.
  // Each part of a ticket has its own body file: the earlier PR's must not be reused.
  const part = open ? 1 : partOf(io, { number, config })
  const path = join(tmpdir(), `workampo-pr-${number}${part > 1 ? `-${part}` : ''}.md`)
  // A run without --body-file keeps the body an earlier run wrote, summary included.
  const isKept = !summary && io.exists(path)
  // Ticket 268: refuse before any commit or push, or the branch loses .work/ and has no PR.
  const text = isKept ? io.readFile(path) : summaryText(summary)
  const isSummaryEmpty = !text?.trim() || text.includes(PLACEHOLDER)
  const facts = { isDirty, isOpen: Boolean(open), isSummaryEmpty, title: given, part, issue }
  assertPreflight(preflightErrors(facts))
  const title = open ? null : prTitle(given, part)
  // The living specs keep @wip(#n) until the last PR of the ticket; a rerun keeps the part decision.
  const specs = args.part || open ? [] : specsToTag(io, number).map(({ spec }) => spec)
  // Ticket 354: a PR over CodeRabbit's file limit is refused here too, before check, commit or push.
  // In the mode a rerun counts them too: the review is asked only with a reviewable file.
  const counts = !open || triesMachineAccount(args, config)
  const reviewable = counts ? countReviewable(io, { act, config, specs, open }) : null
  // Ticket 521: check what will merge; install on every run, as master may bring a dependency.
  mergeMaster(io, { act, config, isFetched: reviewable !== null })
  const passes = headPasses(io, { number, dryRun: args.dryRun, strict: !open }) // note 618
  act('pnpm', ['install', '--config.confirm-modules-purge=false'], { isVisible: true })
  act('pnpm', ['check'], { isVisible: true })

  const tagged = args.part || open ? [] : tagSpecs(io, { number, args, reviewable })
  if (saved.isInHead || tagged.length) {
    if (saved.isInHead) act('git', ['rm', '-r', '-q', '--', '.work'])
    if (tagged.length) act('git', ['add', '--', ...tagged])
    act('git', ['commit', '-m', `${removalMessage(number)}\n\n${trailers(number, parent)}`])
  }
  push(io, { branch, args, config })
  if (!open) markParts(act, { issue, args, config })

  let account = null // the machine account that opened the PR in this run, then asks the review
  // The App labels a PR the machine account opened (a POST only adds), on a rerun too, so a failed
  // run is completed by running again (`mechanical` on a rerun: countReviewable, ADR-0106).
  const label = (opened) =>
    act(
      'gh',
      ['api', '--method', 'POST', `repos/${repo}/issues/${opened}/labels`, '--input', '-'],
      {
        input: JSON.stringify({ labels: prLabels(issue, reviewable) }),
      },
    )
  if (open) io.log(`PR already open: ${open.url}`)
  if (open && triesMachineAccount(args, config)) label(open.number)
  if (!open) {
    if (isKept) io.log(`Keeping the PR body in ${path}.`)
    else if (args.dryRun) io.log(`Would write the PR body to ${path}`)
    else {
      const issueComments = readComments(io, { repository: config.github.repository, number })
      const workLog = findWorkLog(issueComments, trustedAuthors(config))?.html_url
      io.writeFile(path, prBody({ number, parent, summary, part, workLog }))
    }
    const warnings = reviewWarnings(io, { files: reviewable, config })
    const create = ['pr', 'create', '--repo', repo, '--base', 'master', '--head', branch]
    const rest = ['--title', title, '--body-file', path]
    account = triesMachineAccount(args, config) ? machineAccount(io, config) : null
    if (account?.warning) io.warn(account.warning)
    if (account?.login && args.dryRun) {
      for (const warning of warnings) io.log(warning)
      return io.log(
        `Would open the PR as the machine account ${account.login} (gh ${[...create, ...rest].join(' ')}), then ask CodeRabbit's review on it as that account, and label and comment on it as the App.`,
      )
    }
    if (account?.login) account = openAsMachine(io, { account, args: [...create, ...rest] })
    if (account?.reason && opensItself(args, config)) io.log(account.reason)
    if (account?.url) {
      for (const warning of warnings) io.log(warning)
      // The account opens the PR and asks the review (below): the App labels it once it exists.
      const { url } = account
      const opened = numberOf(url)
      open = { url, number: opened }
      io.log(`PR opened by the machine account ${account.login}: ${url}`)
      label(opened)
    } else if (opensItself(args, config)) {
      for (const warning of warnings) io.log(warning)
      const labels = prLabels(issue, reviewable).flatMap((label) => ['--label', label])
      // No PR, no number: nothing to comment on.
      if (args.dryRun)
        return io.log(
          `Would open the PR as the App (gh ${[...create, ...rest, ...labels].join(' ')}), then comment on it by its number.`,
        )
      const url = io.run('gh', [...create, ...rest, ...labels]).trim()
      const opened = numberOf(url)
      open = { url, number: opened }
      io.log(`PR opened: ${url}`)
    } else {
      const labels = prLabels(issue, reviewable)
      const reason = account?.reason
      const lines = { reason, repo, branch, title, path, labels, warnings, reviewable }
      io.log(personLines({ ...lines, part: args.part }))
      return
    }
  }

  postPasses(io, { passes, repository: repo, number: open.number, config, ...args })
  // Also right after opening: the person's tick of CodeRabbit's box may be there on a rerun.
  const comments = readComments(io, { repository: repo, number: open.number })
  const authors = trustedAuthors(config)
  const comment = (body) =>
    act('gh', ['pr', 'comment', String(open.number), '--repo', repo, '--body-file', '-'], {
      input: body,
    })
  // Also on a rerun: a run that failed between opening and asking is completed by running again.
  if (triesMachineAccount(args, config) && reviewable?.length) {
    const trusted = requesters(config)
    const opener = account
    triggerReview(io, {
      repository: repo,
      number: open.number,
      config,
      comments,
      trusted,
      account: opener,
      args,
    })
  }
  if (saved.plan && !comments.some((c) => isHeadedBy(c, { heading: PLAN_HEADING, authors })))
    comment(`# Plan\n\n${saved.plan.trim()}\n`)
  const hasProgress = Boolean(latestProgress(comments, authors))
  if (saved.progress && !hasProgress) comment(progressComment(saved.progress, saved.tasks))
  if (saved.progress || hasProgress) dropFolderProgress(io, args)
  moveCard(io, { issueUrl: issue.url, column: 'Review', args, config })
}
