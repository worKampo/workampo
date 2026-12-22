import { writeProblems } from '../issue/write-rules/write-rules.mjs'
import { laneOfPrd, readPrdLane } from '../lanes/lanes.mjs'
import { readSubIssues } from '../order/order.sub-issues.mjs'
import { readMilestone, readOpenBlockers, readOpenPrds } from '../order/readers/readers.mjs'
import { openPrOf, openPrsArgs } from '../parts/parts.mjs'

const list = (numbers) => numbers.map((n) => `#${n}`).join(', ')

// One ticket building at a time (the person, 2026-12-18): a ticket whose PR is open waits for its
// review, so the next one may start meanwhile. Read once, only when some ticket could block.
function waitingReader(io, config) {
  let output = null
  return (number) => {
    output ??= io.run('gh', openPrsArgs(config.github.repository))
    return openPrOf(output, { number, repository: config.github.repository }) !== null
  }
}

/**
 * Refuses a ticket not yet in any folder while another open ticket of its lane holds a ticket
 * folder and is still building (ADR-0093): one ticket building at a time; one whose PR is open
 * waits for its review and does not refuse it. --out-of-order never skips it. `folders` as readFolders;
 * `parent` is the PRD number, or a function that reads it, called only when another folder is held.
 */
export function checkLane(io, { number, parent, folders, config }) {
  const others = folders.filter((folder) => folder.ticket !== null && folder.ticket !== number)
  if (!others.length) return
  let held
  try {
    const open = readOpenPrds(io, { config })
    const prd = typeof parent === 'function' ? parent() : parent
    const lane = readPrdLane(io, { config, prd, openPrds: open })
    const isWaiting = waitingReader(io, config)
    held = others
      .filter((folder) => readPrdLane(io, { config, prd: folder.prd, openPrds: open }) === lane)
      .filter((folder) => !isWaiting(folder.ticket))
      .map(
        (folder) =>
          `#${folder.ticket} of the ${lane} lane is in progress in the folder ${folder.name}`,
      )
  } catch (error) {
    throw new Error(`Refused: the lane of #${number} cannot be checked: ${error.message}`)
  }
  if (held.length)
    throw new Error(
      `Refused: ${held.join('; ')}: one ticket building per lane, until its PR is open (docs/process/cycle.md). --out-of-order does not skip it.`,
    )
}

// The problems of starting `number` now (ADR-0094); a PRD in work.unorderedPrds is outside the chain.
// The chain is the lane's: a blocker that is an open PRD of the other lane does not count.
function orderProblems(io, { number, parent, config }) {
  const problems = readOpenBlockers(io, { config, number }).map(
    (m) => `#${number} is blocked by #${m} (open)`,
  )
  if (!parent) return problems
  const unordered = config.work.unorderedPrds
  let open = null
  const openPrds = () => {
    open ??= readOpenPrds(io, { config })
    return open
  }
  if (!unordered.includes(parent)) {
    const blockers = readOpenBlockers(io, { config, number: parent })
    const lane = blockers.length
      ? readPrdLane(io, { config, prd: parent, openPrds: openPrds() })
      : null
    for (const m of blockers) {
      const blocker = openPrds().find((p) => p.number === m)
      if (blocker && laneOfPrd(blocker) !== lane) continue
      problems.push(`PRD #${parent} is blocked by #${m} (open)`)
    }
    const subs = readSubIssues(io, { config, prd: parent })
    const at = subs.findIndex((s) => s.number === number)
    if (at === -1)
      io.warn(
        `#${number} is not a sub-issue of PRD #${parent}: its place is not checked; place it with pnpm work sub-issue ${parent} ${number} --after <m> (ADR-0094)`,
      )
    const isWaiting = waitingReader(io, config)
    const earlier = subs
      .slice(0, Math.max(at, 0))
      .filter((s) => s.state === 'open')
      .filter((s) => !isWaiting(s.number))
    if (earlier.length)
      problems.push(
        `earlier sub-issues of PRD #${parent} are open: ${list(earlier.map((s) => s.number))}`,
      )
  }
  const milestone = readMilestone(io, { config, prd: parent })
  // Global, not per lane: the milestone rule is not part of the chain.
  const all = openPrds()
  if (milestone === 'Post-MVP') {
    const mvp = all
      .filter((p) => p.milestone?.title === 'MVP' && !unordered.includes(p.number))
      .map((p) => p.number)
    if (mvp.length)
      problems.push(`PRD #${parent} is Post-MVP while MVP PRDs are open: ${list(mvp)}`)
  }
  return problems
}

/**
 * Refuses a ticket that is out of order unless --out-of-order gives a reason. Returns a function
 * that writes the issue comment of that reason (a no-op when nothing was skipped); call it once
 * the other checks passed.
 */
export function checkOrder(io, { number, parent, args, config, act }) {
  if (!parent)
    io.warn(
      `#${number} has no parent PRD: its order is not checked; place it with pnpm work sub-issue <prd> ${number} (ADR-0094)`,
    )
  let problems
  try {
    problems = orderProblems(io, { number, parent, config })
  } catch (error) {
    throw new Error(`Refused: the order of #${number} cannot be checked: ${error.message}`)
  }
  const reason = args.outOfOrder
  if (!problems.length) {
    if (reason) io.log(`#${number} is in order: --out-of-order is not needed.`)
    return () => {}
  }
  if (!reason)
    throw new Error(
      `Refused: #${number} is out of order:\n${problems.map((p) => `- ${p}`).join('\n')}\n` +
        `To start it on purpose: pnpm work start ${number} --out-of-order "<reason>"`,
    )
  const hits = writeProblems(reason)
  if (hits.length) throw new Error(`Refused: the --out-of-order reason: ${hits.join('; ')}`)
  const date = io.now().toISOString().slice(0, 10)
  const body = `## Out of order (${date})\n\nStarted out of order: ${reason}\n\nSkipped:\n${problems.map((p) => `- ${p}`).join('\n')}\n`
  return () =>
    act(
      'gh',
      ['issue', 'comment', String(number), '--repo', config.github.repository, '--body-file', '-'],
      {
        input: body,
      },
    )
}
