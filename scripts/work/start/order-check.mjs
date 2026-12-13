import { writeProblems } from '../issue/write-rules.mjs'
import { laneOfPrd } from '../lanes/lanes.mjs'
import { readMilestone, readOpenBlockers, readOpenPrds } from '../order/readers.mjs'
import { readSubIssues } from '../order/sub-issues.mjs'

const list = (numbers) => numbers.map((n) => `#${n}`).join(', ')

/**
 * The lane of a PRD number (ADR-0094): from the open PRDs already read, else from its own labels (a
 * closed PRD); no PRD is the product lane.
 */
function prdLane(io, { config, prd, open }) {
  if (!prd) return 'product'
  const known = open.find((p) => p.number === prd)
  if (known) return laneOfPrd(known)
  const labels = io.run('gh', [
    'api',
    `repos/${config.github.repository}/issues/${prd}`,
    '--jq',
    '[.labels[].name]',
  ])
  return laneOfPrd({ labels: JSON.parse(labels || '[]') })
}

/**
 * Refuses a ticket not yet in any folder while another open ticket of its lane holds a ticket
 * folder (ADR-0093): one ticket per lane. --out-of-order never skips it. `folders` as readFolders.
 */
export function checkLane(io, { number, parent, folders, config }) {
  const others = folders.filter((folder) => folder.ticket !== null && folder.ticket !== number)
  if (!others.length) return
  let held
  try {
    const open = readOpenPrds(io, { config })
    const lane = prdLane(io, { config, prd: parent, open })
    held = others
      .filter((folder) => prdLane(io, { config, prd: folder.prd, open }) === lane)
      .map(
        (folder) =>
          `#${folder.ticket} of the ${lane} lane is in progress in the folder ${folder.name}`,
      )
  } catch (error) {
    throw new Error(`Refused: the lane of #${number} cannot be checked: ${error.message}`)
  }
  if (held.length)
    throw new Error(
      `Refused: ${held.join('; ')}: one ticket per lane, until its issue closes (docs/process/cycle.md). --out-of-order does not skip it.`,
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
    const lane = blockers.length ? prdLane(io, { config, prd: parent, open: openPrds() }) : null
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
    const earlier = subs.slice(0, Math.max(at, 0)).filter((s) => s.state === 'open')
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
