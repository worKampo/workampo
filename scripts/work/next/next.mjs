// `pnpm work next`: the next ticket of the PRD chain (ADR-0091), read only.
import { readOpenBlockers, readOpenPrds } from '../order/readers.mjs'
import { readSubIssues } from '../order/sub-issues.mjs'

const QUERY =
  'query($owner: String!, $name: String!, $number: Int!) { repository(owner: $owner, name: $name) { issue(number: $number) { title projectItems(first: 20) { nodes { project { number } fieldValueByName(name: "Status") { ... on ProjectV2ItemFieldSingleSelectValue { name } } } } } } }'

// The ordered open PRDs of MVP (else Post-MVP), each with its open blockers, by number.
function chainPrds(io, config) {
  const unordered = config.work.unorderedPrds
  const open = readOpenPrds(io, { config }).filter((p) => !unordered.includes(p.number))
  const of = (milestone) => open.filter((p) => p.milestone?.title === milestone)
  const pool = of('MVP').length ? of('MVP') : of('Post-MVP')
  return pool
    .map((p) => ({ prd: p.number, by: readOpenBlockers(io, { config, number: p.number }) }))
    .sort((a, b) => a.prd - b.prd)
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

function report(io, { args, found, said }) {
  if (args.json) io.log(JSON.stringify(found))
  else io.log(said)
}

export async function next(io, { args, config }) {
  const chain = chainPrds(io, config)
  const heads = chain.filter((p) => !p.by.length).map((p) => p.prd)
  if (!heads.length) {
    if (!chain.length)
      return report(io, {
        args,
        found: { prd: null, number: null },
        said: 'No ordered PRD is open.',
      })
    const names = chain.map((p) => `#${p.prd} by ${p.by.map((n) => `#${n}`).join(', ')}`)
    return report(io, {
      args,
      found: { prd: null, number: null, blocked: chain },
      said: `every open ordered PRD is blocked: ${names.join('; ')}`,
    })
  }
  if (heads.length > 1)
    io.warn(
      `the PRD chain has several heads: ${heads.map((n) => `#${n}`).join(', ')}; fix it with pnpm work block`,
    )
  const prd = heads[0]
  const first = readSubIssues(io, { config, prd }).find((s) => s.state === 'open')
  if (!first) {
    report(io, {
      args,
      found: { prd, number: null },
      said: `PRD #${prd} has no open sub-issue: close it (docs/process/cycle.md#prd-lifecycle)`,
    })
    return
  }
  const number = first.number
  let card
  try {
    card = readCard(io, { config, number })
  } catch (error) {
    io.warn(`the board cannot be read: ${error.message}`)
    const title = readTitle(io, { config, number })
    report(io, {
      args,
      found: { prd, number, title, column: null, ready: false },
      said: `Next: #${number} ${title} (PRD #${prd}), column unknown`,
    })
    return
  }
  const { title, column } = card
  const ready = column === 'Ready'
  let said = `Next: #${number} ${title} (PRD #${prd})`
  if (!ready && (column === 'Backlog' || column === ''))
    said = `#${number} is not refined yet (Backlog): refine it first (PRD #${prd})`
  else if (!ready) said = `#${number} is in ${column} (PRD #${prd}): the next ticket waits for it`
  report(io, {
    args,
    found: { prd, number, title, column: column || 'Backlog', ready },
    said,
  })
}
