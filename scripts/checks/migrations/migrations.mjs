// Applied migrations are never edited, and a contraction waits for its Migrate step in production
// (ADR-0033). The headers themselves are checked by `pnpm db:lint-migrations`.
import { readFileSync } from 'node:fs'
import { parse } from 'yaml'
import {
  EXCEPTION,
  exceptionGranted,
  headersOf,
  RESTART,
  restartGranted,
} from '../../db/lint-migrations/lint-migrations.mjs'

export const name = 'Migrations'

const MIGRATION = /^packages\/db\/migrations\/[^/]+\.d1\/[^/]+\.sql$/
const ADR_0033 = 'docs/adr/0033-expand-contract-migrations.md'

export const isMigration = (path) => MIGRATION.test(path)

/** Whether a branch takes a migration away: its name is what makes the deploy rebuild the databases. */
export const removesMigration = (entries) =>
  entries.some(({ status, paths }) => 'DR'.includes(status) && isMigration(paths[0]))

function contractOf(file, text) {
  const headers = headersOf(text)
  const contract = headers
    .find((line) => line.startsWith('-- contract:'))
    ?.slice(13)
    .trim()
  const ticket = /^-- ticket: #(\d+)/.exec(headers[0] ?? '')?.[1]
  return contract && { file, contract, ticket: ticket && Number(ticket) }
}

// Read from the base: a PR cannot grant itself an exception or a restart by editing these files.
const baseFile = (ctx, path) => ctx.git(['show', `${ctx.env.BASE_SHA}:${path}`])
const baseAdr = (ctx) => baseFile(ctx, ADR_0033)

function exceptionErrors({ file, ticket }, ctx) {
  if (ticket !== ctx.ticket)
    return [`${file}: the ${EXCEPTION} belongs to its own ticket's branch, not #${ctx.ticket}`]
  return exceptionGranted(baseAdr(ctx), ticket)
    ? []
    : [`${file}: master's ADR-0033 grants no "${EXCEPTION}: ticket ${ticket}"`]
}

const isRestart = (entries, ctx) =>
  removesMigration(entries) &&
  restartGranted({ adr0033: baseAdr(ctx), project: baseFile(ctx, 'project.yaml') }, ctx.ticket)

// Not even a restart edits one under its name: a database that applied it would not notice.
function editErrors(entries, ctx) {
  const allowed = isRestart(entries, ctx) ? 'ADR' : 'A'
  return entries
    .filter(({ status }) => !allowed.includes(status))
    .map(
      ({ paths }) =>
        `${paths[0]}: a migration on master is never edited, deleted or renamed. Only a restart may delete or rename it, never edit it under its name: master needs "${RESTART}: ticket ${ctx.ticket}" in ADR-0033 and "customers: false" in project.yaml`,
    )
}

// The staging job closes with the workflow token, `pnpm go` with the agents' App,
// and the person by hand; on a public repo anyone else may open and close an issue.
const project = parse(readFileSync(new URL('../../../project.yaml', import.meta.url), 'utf8'))
export const RELEASERS = [
  'github-actions[bot]',
  `${project.github.agentsApp.name}[bot]`,
  project.github.account,
]

function releaseErrors({ file, contract }, ctx) {
  const issue = contract.slice(1)
  const { state, state_reason, closed_by } = JSON.parse(
    ctx.gh(['api', `repos/${ctx.repo}/issues/${issue}`]),
  )
  const released =
    state === 'closed' && state_reason === 'completed' && RELEASERS.includes(closed_by?.login)
  return released
    ? []
    : [
        `${file}: its Migrate step #${issue} is not closed as completed by the project, so not released (ADR-0033)`,
      ]
}

export function check(ctx) {
  const entries = ctx.nameStatus().filter(({ paths }) => paths.some(isMigration))
  const contracts = entries
    .filter(({ status }) => status === 'A')
    .flatMap(({ paths: [file] }) => contractOf(file, ctx.showFile(file) ?? '') || [])
    .flatMap((contract) => {
      if (contract.contract === EXCEPTION) return exceptionErrors(contract, ctx)
      if (/^#\d+$/.test(contract.contract)) return releaseErrors(contract, ctx)
      return []
    })

  return [...editErrors(entries, ctx), ...contracts]
}
