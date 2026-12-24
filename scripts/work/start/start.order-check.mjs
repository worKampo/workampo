import { writeProblems } from '../issue/write-rules/write-rules.mjs'
import { laneOfPrd, readPrdLane } from '../lanes/lanes.mjs'
import {
  isDeliveryOpen,
  PRODUCT_LABEL,
  readSubIssues,
  waitsOnlyForProduct,
} from '../order/order.sub-issues.mjs'
import { readMilestone, readOpenBlockers, readOpenPrds } from '../order/readers/readers.mjs'
import { openPrOf, openPrsArgs } from '../parts/parts.mjs'

// A `parallel` ticket fills a wait of the main one: it may leave the order of the chain.
const PARALLEL_LABEL = 'parallel'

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

/** Refuses a ticket of the product session: it has no coder session, branch nor PR. */
export function checkOwner({ number, labels }) {
  if (labels.some((label) => label.name === PRODUCT_LABEL))
    throw new Error(
      `Refused: #${number} is a ticket of the product session (${PRODUCT_LABEL}): it has no coder session, branch nor PR, and product closes it with pnpm work close ${number} (docs/procedures/work.md#who-does-a-ticket).`,
    )
}

// The open blockers of a PRD that hold it. One of its chain that waits only for the product session does
// not, but what blocks that one still does; a cycle of blockers never clears, as in `next`.
function holdingBlockers(
  io,
  { config, prd, isIgnored, isInChain, path = [prd], done = new Set() },
) {
  return readOpenBlockers(io, { config, number: prd }).flatMap((m) => {
    if (path.includes(m)) return [prd]
    if (done.has(m) || isIgnored(m)) return []
    done.add(m)
    return isInChain(m) && waitsOnlyForProduct(readSubIssues(io, { config, prd: m }))
      ? holdingBlockers(io, { config, prd: m, isIgnored, isInChain, path: [...path, m], done })
      : [m]
  })
}

// The problems of starting `number` now (ADR-0094); a PRD in work.unorderedPrds is outside the chain.
// The chain is the lane's: a blocker that is an open PRD of the other lane does not count.
// { own, chain, milestone }: a `parallel` ticket skips only those of the chain.
function orderProblems(io, { number, parent, config }) {
  const own = readOpenBlockers(io, { config, number }).map(
    (m) => `#${number} is blocked by #${m} (open)`,
  )
  const chain = []
  if (!parent) return { own, chain, milestone: [] }
  const unordered = config.work.unorderedPrds
  let open = null
  const openPrds = () => {
    open ??= readOpenPrds(io, { config })
    return open
  }
  if (!unordered.includes(parent)) {
    let lane = null
    const openPrd = (m) => openPrds().find((p) => p.number === m)
    const isIgnored = (m) => {
      lane ??= readPrdLane(io, { config, prd: parent, openPrds: openPrds() })
      return openPrd(m) !== undefined && laneOfPrd(openPrd(m)) !== lane
    }
    // The chain of `next`: the ordered open PRDs of the same milestone.
    const isInChain = (m) =>
      openPrd(m) !== undefined &&
      !unordered.includes(m) &&
      openPrd(m).milestone?.title === openPrd(parent)?.milestone?.title
    for (const m of holdingBlockers(io, { config, prd: parent, isIgnored, isInChain }))
      chain.push(`PRD #${parent} is blocked by #${m} (open)`)
    const subs = readSubIssues(io, { config, prd: parent })
    const at = subs.findIndex((s) => s.number === number)
    if (at === -1)
      io.warn(
        `#${number} is not a sub-issue of PRD #${parent}: its place is not checked; place it with pnpm work sub-issue ${parent} ${number} --after <m> (ADR-0094)`,
      )
    const isWaiting = waitingReader(io, config)
    const earlier = subs
      .slice(0, Math.max(at, 0))
      .filter(isDeliveryOpen)
      .filter((s) => !isWaiting(s.number))
    if (earlier.length)
      chain.push(
        `earlier sub-issues of PRD #${parent} are open: ${list(earlier.map((s) => s.number))}`,
      )
  }
  const milestone = []
  // Global, not per lane: the milestone rule is not part of the chain.
  const all = openPrds()
  if (readMilestone(io, { config, prd: parent }) === 'Post-MVP') {
    const mvp = all
      .filter((p) => p.milestone?.title === 'MVP' && !unordered.includes(p.number))
      .map((p) => p.number)
    if (mvp.length)
      milestone.push(`PRD #${parent} is Post-MVP while MVP PRDs are open: ${list(mvp)}`)
  }
  return { own, chain, milestone }
}

/**
 * Refuses a ticket that is out of order unless --out-of-order gives a reason; a `parallel` one skips
 * the order of the chain without it, never its own blockers nor the milestone rule. Returns a function
 * that says what was skipped, or writes the issue comment of that reason (a no-op when nothing was
 * skipped); call it once the other checks passed.
 */
export function checkOrder(io, { number, parent, labels, args, config, act }) {
  if (!parent)
    io.warn(
      `#${number} has no parent PRD: its order is not checked; place it with pnpm work sub-issue <prd> ${number} (ADR-0094)`,
    )
  let found
  try {
    found = orderProblems(io, { number, parent, config })
  } catch (error) {
    throw new Error(`Refused: the order of #${number} cannot be checked: ${error.message}`)
  }
  const isParallel = labels.some((label) => label.name === PARALLEL_LABEL)
  const skipped = isParallel ? found.chain : []
  const problems = [...found.own, ...(isParallel ? [] : found.chain), ...found.milestone]
  const sayParallel = () => {
    if (skipped.length)
      io.log(
        `#${number} is ${PARALLEL_LABEL}: it starts out of order:\n${skipped.map((p) => `- ${p}`).join('\n')}`,
      )
  }
  const reason = args.outOfOrder
  if (!problems.length) {
    if (reason)
      io.log(
        `#${number} is ${skipped.length ? PARALLEL_LABEL : 'in order'}: --out-of-order is not needed.`,
      )
    return sayParallel
  }
  if (!reason)
    throw new Error(
      `Refused: #${number} is out of order:\n${problems.map((p) => `- ${p}`).join('\n')}\n` +
        `To start it on purpose: pnpm work start ${number} --out-of-order "<reason>"`,
    )
  const hits = writeProblems(reason)
  if (hits.length) throw new Error(`Refused: the --out-of-order reason: ${hits.join('; ')}`)
  const date = io.now().toISOString().slice(0, 10)
  const body = `## Out of order (${date})\n\nStarted out of order: ${reason}\n\nSkipped:\n${[...skipped, ...problems].map((p) => `- ${p}`).join('\n')}\n`
  return () => {
    sayParallel()
    act(
      'gh',
      ['issue', 'comment', String(number), '--repo', config.github.repository, '--body-file', '-'],
      {
        input: body,
      },
    )
  }
}
