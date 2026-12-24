// `pnpm work next`: the next ticket of the PRD chain (ADR-0094), read only.
import { LANES, laneOfPrd } from '../lanes/lanes.mjs'
import {
  isDeliveryOpen,
  PRODUCT_LABEL,
  readSubIssues,
  waitsOnlyForProduct,
} from '../order/order.sub-issues.mjs'
import { readOpenBlockers, readOpenPrds } from '../order/readers/readers.mjs'

const QUERY =
  'query($owner: String!, $name: String!, $number: Int!) { repository(owner: $owner, name: $name) { issue(number: $number) { title projectItems(first: 20) { nodes { project { number } fieldValueByName(name: "Status") { ... on ProjectV2ItemFieldSingleSelectValue { name } } } } } } }'

// The milestone of every lane's chain, a global rule (ADR-0094): Post-MVP only when no ordered MVP
// PRD of either lane is open.
function milestoneOf({ config, all }) {
  const unordered = config.work.unorderedPrds
  return all.some((p) => !unordered.includes(p.number) && p.milestone?.title === 'MVP')
    ? 'MVP'
    : 'Post-MVP'
}

// The ordered open PRDs of a lane in `milestone`, each with its open blockers by number. A blocker
// that is an open PRD of the other lane is ignored (ADR-0094).
function chainPrds({ config, lane, all, milestone, blockers }) {
  const unordered = config.work.unorderedPrds
  const laneOf = new Map(all.map((p) => [p.number, laneOfPrd(p)]))
  const pool = all.filter(
    (p) =>
      laneOfPrd(p) === lane && !unordered.includes(p.number) && p.milestone?.title === milestone,
  )
  return pool
    .map((p) => ({
      prd: p.number,
      by: blockers(p.number).filter((n) => (laneOf.get(n) ?? lane) === lane),
    }))
    .sort((a, b) => a.prd - b.prd)
}

// The chain without the PRDs that wait only for the product session (note 631), and its heads, each with
// its sub-issues. Only a head is read: a PRD behind an open one waits for it anyway.
function withoutProductOnly(io, { config, chain }) {
  const passed = []
  let rest = chain
  for (;;) {
    const heads = rest
      .filter((p) => !p.by.length)
      .map((p) => ({ prd: p.prd, subs: readSubIssues(io, { config, prd: p.prd }) }))
    const done = heads.filter((h) => waitsOnlyForProduct(h.subs)).map((h) => h.prd)
    if (!done.length) return { rest, heads, passed }
    passed.push(...done)
    rest = rest
      .filter((p) => !done.includes(p.prd))
      .map((p) => ({ ...p, by: p.by.filter((n) => !done.includes(n)) }))
  }
}

// The board column of an issue: { title, column } (column '' with no card), or throws when unreadable.
function readCard(io, { config, number }) {
  const [, owner, name] = config.github.repository.match(/^([^/]+)\/(.+)$/)
  const project = Number(config.github.board.match(/\/projects\/(\d+)/)[1])
  const out = io.run('gh', [
    'api',
    'graphql',
    '-f',
    `query=${QUERY}`,
    '-F',
    `owner=${owner}`,
    '-F',
    `name=${name}`,
    '-F',
    `number=${number}`,
  ])
  const issue = JSON.parse(out).data.repository.issue
  const item = issue.projectItems.nodes.find((n) => n.project.number === project)
  return { title: issue.title, column: item?.fieldValueByName?.name ?? '' }
}

function readTitle(io, { config, number }) {
  const path = `repos/${config.github.repository}/issues/${number}`
  return io.run('gh', ['api', path, '--jq', '.title']).trim()
}

const LANE_NAMES = { technical: 'Technical lane', product: 'Product lane' }

// One lane's answer: { found, said }, with its warnings sent to io.
function answerLane(io, { config, lane, all, milestone, blockers }) {
  const whole = chainPrds({ config, lane, all, milestone, blockers })
  const { rest: chain, heads, passed } = withoutProductOnly(io, { config, chain: whole })
  if (!heads.length) {
    if (!chain.length && passed.length)
      return {
        found: { prd: null, number: null },
        said: `only ${PRODUCT_LABEL} tickets are open (PRD ${passed.map((n) => `#${n}`).join(', ')}): the product session does them`,
      }
    if (!chain.length)
      return { found: { prd: null, number: null }, said: 'No ordered PRD is open.' }
    // Only the PRDs held by something outside the chain: the others wait for those.
    const inChain = new Set(chain.map((p) => p.prd))
    const roots = chain.filter((p) => p.by.some((n) => !inChain.has(n)))
    const blocked = roots.length ? roots : chain
    const names = blocked.map((p) => `#${p.prd} by ${p.by.map((n) => `#${n}`).join(', ')}`)
    return {
      found: { prd: null, number: null, blocked },
      said: `every open ordered PRD is blocked: ${names.join('; ')}`,
    }
  }
  if (heads.length > 1)
    io.warn(
      `${lane} lane: the PRD chain has several heads: ${heads.map((h) => `#${h.prd}`).join(', ')}; fix it with pnpm work block`,
    )
  const { prd, subs } = heads[0]
  const first = subs.find(isDeliveryOpen)
  if (!first)
    return {
      found: { prd, number: null },
      said: `PRD #${prd} has no open sub-issue: close it (docs/process/cycle.md#prd-lifecycle)`,
    }
  const number = first.number
  let card
  try {
    card = readCard(io, { config, number })
  } catch (error) {
    io.warn(`the board cannot be read: ${error.message}`)
    const title = readTitle(io, { config, number })
    return {
      found: { prd, number, title, column: null, ready: false },
      said: `Next: #${number} ${title} (PRD #${prd}), column unknown`,
    }
  }
  const { title, column } = card
  const ready = column === 'Ready'
  let said = `Next: #${number} ${title} (PRD #${prd})`
  if (!ready && (column === 'Backlog' || column === ''))
    said = `#${number} is not refined yet (Backlog): refine it first (PRD #${prd})`
  else if (!ready) said = `#${number} is in ${column} (PRD #${prd}): the next ticket waits for it`
  return { found: { prd, number, title, column: column || 'Backlog', ready }, said }
}

export async function next(io, { args, config }) {
  const all = readOpenPrds(io, { config })
  const unordered = config.work.unorderedPrds
  const milestone = milestoneOf({ config, all })
  // Only the chains' PRDs: a PRD of the other milestone never stops the answer.
  const by = new Map(
    all
      .filter((p) => !unordered.includes(p.number) && p.milestone?.title === milestone)
      .map((p) => [p.number, readOpenBlockers(io, { config, number: p.number })]),
  )
  const blockers = (number) => by.get(number) ?? []
  const answers = LANES.map((lane) => ({
    lane,
    ...answerLane(io, { config, lane, all, milestone, blockers }),
  }))
  if (args.json)
    io.log(JSON.stringify({ lanes: answers.map(({ lane, found }) => ({ lane, ...found })) }))
  else for (const { lane, said } of answers) io.log(`${LANE_NAMES[lane]}: ${said}`)
}
