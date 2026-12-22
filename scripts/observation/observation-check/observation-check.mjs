// Judges the 24-hour observation window of each prod deploy: comments on every ticket of the batch
// and closes the ones still open when clean (ADR-0092: tickets usually close on staging first).
// Usage: observation-check.mjs [--dry-run]
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parse } from 'yaml'
import { readComments } from '../../work/github-cli/github-cli.mjs'
import { carriesPrMore, readOpenPr } from '../../work/parts/parts.mjs'
import {
  descendsFrom,
  ghJson,
  ghLines,
  issuesOf,
  pendingDeploys,
  ROOT,
  run,
  WINDOW_MS,
} from '../_shared/deploys.mjs'
import { observationAuthors, ticketAction, verdictStep } from '../_shared/tickets.mjs'
import { closeTicket } from '../close-ticket/close-ticket.mjs'
import {
  healthSignal,
  judge,
  sentrySignal,
  uptimeSignal,
  verdictComment,
} from './observation-check.signals.mjs'
import { readHealth, readSentry, readUptime } from './observation-check.sources.mjs'

// GitHub records a prod deployment for every run of the job; deploy.yml adds a status with this
// description when deploy.mjs deployed nothing, so the window never opens for it.
export const NOTHING_DEPLOYED = 'workampo: nothing deployed'

export function successTime(statuses) {
  if (statuses.some((s) => s.description === NOTHING_DEPLOYED)) return null
  const times = statuses.filter((s) => s.state === 'success').map((s) => s.created_at)
  return times.length ? times.sort()[0] : null
}

function readDeploys(repository, now) {
  // ponytail: every page and the statuses of every past deploy on each run; add a lookback once
  // the deploy count brings the hourly run near the API rate limit.
  const deployments = ghLines([`repos/${repository}/deployments?environment=prod&per_page=100`])
  // Statuses only of deployments old enough to have a closed window (or to be the "from" of one).
  return deployments.map((d) => ({
    sha: d.sha,
    createdAt: d.created_at,
    deployedAt:
      Date.parse(d.created_at) + WINDOW_MS <= now.getTime()
        ? successTime(ghLines([`repos/${repository}/deployments/${d.id}/statuses?per_page=100`]))
        : null,
  }))
}

// A ticket with more PRs to come (`pr:more`, or a PR of its branch still open: the last PR loses the
// label before it merges) is never closed by the window: its clean verdict says it stays open, and a
// clean verdict left without a close is not retried meanwhile. openPr() reads the ticket's open PR,
// only when it would close, and throws when the read fails, before anything is written.
export function verdictFor(current, { deploy, signals, openPr = () => null }) {
  const step = verdictStep(current, judge(signals))
  const moreToCome = carriesPrMore(current.issue.labels) || (step === 'close' && openPr() != null)
  return {
    step: step === 'close' && moreToCome ? 'comment' : step,
    body: verdictComment(deploy, { signals, moreToCome }),
  }
}

export function retriesClose({ issue, action }, openPr = () => null) {
  return action === 'close' && !carriesPrMore(issue.labels) && openPr() == null
}

async function main(argv, env) {
  const isDryRun = argv.includes('--dry-run')
  const config = parse(readFileSync(join(ROOT, 'project.yaml'), 'utf8'))
  const repository = config.github.repository
  const healthUrl = `${config.environments.prod.url}/health`
  const authors = observationAuthors(config)
  const io = { run, log: console.log, warn: console.error, env }
  const now = new Date()
  let failures = 0

  const pending = pendingDeploys(readDeploys(repository, now), now)
  if (!pending.length) console.log('No prod deploy with a closed observation window.')
  // git log stops at a shallow boundary without failing: a range would lose tickets silently.
  if (pending.length && run('git', ['rev-parse', '--is-shallow-repository']).trim() === 'true')
    throw new Error('The checkout is shallow: check out the full history (fetch-depth: 0).')
  const actionFor = (number, sha) => {
    const issue = ghJson([`repos/${repository}/issues/${number}`])
    const comments = readComments(io, { repository, number })
    const events = ghLines([`repos/${repository}/issues/${number}/events?per_page=100`])
    return { issue, action: ticketAction(issue, { comments, sha, authors, events }) }
  }
  const close = (issue) => closeTicket(io, { issue, config })
  const openPrOf = (number) => () => readOpenPr((args) => run('gh', args), { number, repository })
  const attempt = (number, action) => {
    try {
      action()
    } catch (error) {
      console.error(`#${number}: ${error.stderr?.toString().trim() || error.message}`)
      failures++
    }
  }

  for (const deploy of pending) {
    let numbers
    try {
      numbers = issuesOf(deploy)
    } catch (error) {
      console.error(error.message)
      failures++
      continue
    }
    const toJudge = []
    for (const number of numbers)
      attempt(number, () => {
        const current = actionFor(number, deploy.sha)
        if (current.action === 'judge') toJudge.push(current.issue)
        if (!retriesClose(current, openPrOf(number))) return
        console.log(`#${number} (${deploy.sha}): judged clean but still open, closing again`)
        if (!isDryRun) close(current.issue)
      })
    if (!toJudge.length) {
      console.log(`${deploy.sha}: no unjudged ticket.`)
      continue
    }

    const signals = {
      sentry: sentrySignal(await readSentry(env, { deploy }), deploy.sha),
      uptime: uptimeSignal(await readUptime(env, deploy), healthUrl),
      health: healthSignal(await readHealth(healthUrl), {
        deploy,
        descends: descendsFrom(deploy.sha),
      }),
    }
    const verdict = judge(signals) ? 'clean' : 'needs the person'
    for (const issue of toJudge) {
      const { number } = issue
      if (isDryRun) {
        const { step, body } = verdictFor(
          { issue, action: 'judge' },
          { deploy, signals, openPr: openPrOf(number) },
        )
        console.log(`#${number} (${deploy.sha}): ${verdict}${step === 'close' ? ', closing' : ''}`)
        console.log(body)
        continue
      }
      attempt(number, () => {
        const current = actionFor(number, deploy.sha)
        const { step, body } = verdictFor(current, { deploy, signals, openPr: openPrOf(number) })
        if (step === 'skip') {
          console.log(`#${number} (${deploy.sha}): changed meanwhile, left as it is`)
          return
        }
        console.log(`#${number} (${deploy.sha}): ${verdict}${step === 'close' ? ', closing' : ''}`)
        run('gh', ['issue', 'comment', String(number), '--repo', repository, '--body-file', '-'], {
          input: body,
        })
        if (step === 'close') close(current.issue)
      })
    }
  }
  if (failures) process.exitCode = 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2), process.env).catch((error) => {
    console.error(error.stderr?.toString().trim() || error.message)
    process.exit(1)
  })
}
