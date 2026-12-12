import { writeProblems } from '../issue/write-rules.mjs'
import { readMilestone, readOpenBlockers, readOpenPrds } from '../order/readers.mjs'
import { readSubIssues } from '../order/sub-issues.mjs'

const list = (numbers) => numbers.map((n) => `#${n}`).join(', ')

// The problems of starting `number` now (ADR-0094); a PRD in work.unorderedPrds is outside the chain.
function orderProblems(io, { number, parent, config }) {
  const problems = readOpenBlockers(io, { config, number }).map(
    (m) => `#${number} is blocked by #${m} (open)`,
  )
  if (!parent) return problems
  const unordered = config.work.unorderedPrds
  if (!unordered.includes(parent)) {
    for (const m of readOpenBlockers(io, { config, number: parent }))
      problems.push(`PRD #${parent} is blocked by #${m} (open)`)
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
  const open = readOpenPrds(io, { config })
  if (milestone === 'Post-MVP') {
    const mvp = open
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
