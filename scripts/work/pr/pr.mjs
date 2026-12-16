import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { moveCard } from '../board/move-card.mjs'
import { triggerReview } from '../coderabbit/trigger.mjs'
import { assertIdentity } from '../github/identity.mjs'
import { push } from '../github/push.mjs'
import {
  actor,
  ghJson,
  isHeadedBy,
  latestProgress,
  parentOf,
  readComments,
  ticketFromBranch,
  trustedAuthors,
  viewIssue,
} from '../github-cli.mjs'
import { machineAccount, openAsMachine } from './machine-account.mjs'
import { countReviewable, reviewWarnings } from './pr-coderabbit.mjs'
import { markParts, opensItself, partOf, triesMachineAccount } from './pr-parts.mjs'
import { readSummary, readTemporaries, removalMessage, tagSpecs } from './pr-temporaries.mjs'
import {
  PLACEHOLDER,
  prBody,
  prLabels,
  progressComment,
  prTitle,
  summaryText,
  titleOfPart,
  trailers,
} from './pr-text.mjs'

const ROOT = fileURLToPath(new URL('../../../', import.meta.url))
const PLAN_HEADING = /^\s*#{1,6}\s*Plan\s*$/

export function pr(io, { args, config }) {
  assertIdentity(config, io)
  const repo = config.github.repository
  const act = actor(args, io)
  const branch = io.run('git', ['branch', '--show-current']).trim()
  const number = ticketFromBranch(branch)
  if (!number) throw new Error(`"${branch}" is not a ticket branch: pnpm work resume <n> first.`)
  if (io.run('git', ['status', '--porcelain']).trim())
    throw new Error('There are uncommitted changes: commit or stash them before the PR.')
  const issue = viewIssue(io, { number, fields: 'number,title,url,labels,body', config })
  const parent = parentOf(io, { issue, config })
  const saved = readTemporaries(number, io)
  // Before .work/ goes: the summary may live there, or only in history on a retry after the removal.
  const summary = args.bodyFile ? readSummary(io, { path: args.bodyFile, saved }) : null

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
  const path = join(
    tmpdir(),
    part > 1 ? `workampo-pr-${number}-${part}.md` : `workampo-pr-${number}.md`,
  )
  // A run without --body-file keeps the body an earlier run wrote, summary included.
  const isKept = !summary && io.exists(path)
  // Ticket 268: refuse before any commit or push, or the branch loses .work/ and has no PR.
  const text = summaryText(summary)
  const isEmpty = !text?.trim() || text.includes(PLACEHOLDER)
  if (!open && (isKept ? io.readFile(path).includes(PLACEHOLDER) : isEmpty))
    throw new Error('The PR summary is empty: pass --body-file <summary.md>.')
  // Ticket 354: a PR over CodeRabbit's file limit is refused here too, before check, commit or push.
  // In the mode a rerun counts them too: the review is asked only with a reviewable file.
  const reviewable =
    open && !triesMachineAccount(args, config) ? null : countReviewable(io, { act, config })
  act('pnpm', ['check'], { isVisible: true })

  // The living specs keep @wip(#n) until the last PR of the ticket.
  // With the PR already open the part decision was made when it was prepared: a rerun keeps it.
  const specs = args.part || open ? [] : tagSpecs(io, { number, args })
  if (saved.isInHead || specs.length) {
    if (saved.isInHead) act('git', ['rm', '-r', '-q', '--', '.work'])
    if (specs.length) act('git', ['add', '--', ...specs])
    act('git', ['commit', '-m', `${removalMessage(number)}\n\n${trailers(number, parent)}`])
  }
  push(io, { branch, args, config })
  if (!open) markParts(act, { issue, args, config })

  if (open) io.log(`PR already open: ${open.url}`)
  else {
    if (isKept) io.log(`Keeping the PR body in ${path}.`)
    else if (args.dryRun) io.log(`Would write the PR body to ${path}`)
    else io.writeFile(path, prBody({ number, parent, summary, part }))
    // PowerShell ends a single-quoted string at any of these quotes; doubling one keeps it.
    const quoted = (text) => `'${text.replace(/['‘-‛]/g, '$&$&')}'`
    const warnings = reviewWarnings(io, { files: reviewable, config })
    const title = titleOfPart(prTitle(issue, args.title), part)
    const create = ['pr', 'create', '--repo', repo, '--base', 'master', '--head', branch]
    const rest = ['--title', title, '--body-file', path]
    let account = triesMachineAccount(args, config) ? machineAccount(io) : null
    if (account?.warning) io.warn(account.warning)
    if (account?.login && args.dryRun) {
      for (const warning of warnings) io.log(warning)
      return io.log(
        `Would open the PR as the machine account ${account.login} (gh api --method POST repos/${repo}/pulls, head ${branch}, base master, title ${quoted(title)}, body ${path}), then label and comment on it as the App.`,
      )
    }
    if (account?.login)
      account = openAsMachine(io, { account, repo, branch, title, bodyFile: path })
    if (account?.reason && opensItself(args, config)) io.log(account.reason)
    if (account?.url) {
      for (const warning of warnings) io.log(warning)
      // The account opens the PR and nothing else: the App labels it once it exists.
      const { url } = account
      const opened = numberOf(url)
      open = { url, number: opened }
      io.log(`PR opened by the machine account ${account.login}: ${url}`)
      act(
        'gh',
        ['api', '--method', 'POST', `repos/${repo}/issues/${opened}/labels`, '--input', '-'],
        {
          input: JSON.stringify({ labels: prLabels(issue) }),
        },
      )
    } else if (opensItself(args, config)) {
      for (const warning of warnings) io.log(warning)
      const labels = prLabels(issue).flatMap((label) => ['--label', label])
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
      const labels = prLabels(issue).map((label) => `--label ${quoted(label)}`)
      io.log(
        [
          ...(account?.reason ? [account.reason] : []),
          'Open the PR with your account (PowerShell):',
          // -LiteralPath: brackets in a path are wildcards to PowerShell. ROOT keeps its trailing
          // separator, so a drive root stays the drive root and not the current folder of that drive.
          `  cd -LiteralPath ${quoted(ROOT)}`,
          `  gh pr create --repo ${repo} --base master --head ${quoted(branch)} --title ${quoted(title)} --body-file ${quoted(path)} ${labels.join(' ')}`,
          ...warnings,
          ...(reviewable.length
            ? [
                'Then tick the "Trigger review" box in CodeRabbit\'s comment on the PR (it appears a moment after the PR opens), once: the review is asked once here because an automatic review would review every push.',
              ]
            : []),
          `Then tell the session the PR is open: the session, never you, runs pnpm work pr${args.part ? ' --part' : ''} again (Plan and Progress comments as the App, card to Review).`,
        ].join('\n'),
      )
      return
    }
  }

  // Also right after opening: CodeRabbit's box may be there already.
  const comments = readComments(io, { repository: repo, number: open.number })
  const authors = trustedAuthors(config)
  const comment = (body) =>
    act('gh', ['pr', 'comment', String(open.number), '--repo', repo, '--body-file', '-'], {
      input: body,
    })
  // Also on a rerun: a run that failed between opening and commenting is completed by running again.
  if (triesMachineAccount(args, config) && reviewable?.length) {
    const trusted = authors.map((a) => a.login)
    const ask = () => comment('@coderabbitai review\n')
    triggerReview(io, { repository: repo, number: open.number, comments, trusted, ask, args })
  }
  if (saved.plan && !comments.some((c) => isHeadedBy(c, { heading: PLAN_HEADING, authors })))
    comment(`# Plan\n\n${saved.plan.trim()}\n`)
  if (saved.progress && !latestProgress(comments, authors))
    comment(progressComment(saved.progress, saved.tasks))
  moveCard(io, { issueUrl: issue.url, column: 'Review', args, config })
}

function numberOf(url) {
  const number = Number(url.match(/\/pull\/(\d+)$/)?.[1])
  if (!number) throw new Error(`GitHub gave no PR URL: "${url}".`)

  return number
}
