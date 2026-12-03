// Applied migrations are never edited, and a contraction waits for its Migrate step in production
// (ADR-0033). The headers themselves are checked by `pnpm db:lint-migrations`.
import { EXCEPTION, exceptionGranted, headersOf } from '../db/lint-migrations.mjs'

export const name = 'Migrations'

const MIGRATION = /^packages\/db\/migrations\/[^/]+\.d1\/[^/]+\.sql$/
const ADR_0033 = 'docs/adr/0033-expand-contract-migrations.md'

export const isMigration = (path) => MIGRATION.test(path)

function contractOf(file, text) {
  const headers = headersOf(text)
  const contract = headers
    .find((line) => line.startsWith('-- contract:'))
    ?.slice(13)
    .trim()
  const ticket = /^-- ticket: #(\d+)/.exec(headers[0] ?? '')?.[1]
  return contract && { file, contract, ticket: ticket && Number(ticket) }
}

// Read from the base: a PR cannot grant itself an exception by editing ADR-0033.
function exceptionErrors({ file, ticket }, ctx) {
  if (ticket !== ctx.ticket)
    return [`${file}: the ${EXCEPTION} belongs to its own ticket's branch, not #${ctx.ticket}`]
  const adr = ctx.git(['show', `${ctx.env.BASE_SHA}:${ADR_0033}`])
  return exceptionGranted(adr, ticket)
    ? []
    : [`${file}: master's ADR-0033 grants no "${EXCEPTION}: ticket ${ticket}"`]
}

function releaseErrors({ file, contract }, ctx) {
  const issue = contract.slice(1)
  // Closed as completed: the observation window (or `pnpm work close`) released it.
  const { state, state_reason } = JSON.parse(ctx.gh(['api', `repos/${ctx.repo}/issues/${issue}`]))
  return state === 'closed' && state_reason === 'completed'
    ? []
    : [`${file}: its Migrate step #${issue} is not closed as completed, so not released (ADR-0033)`]
}

export function check(ctx) {
  const entries = ctx.nameStatus().filter(({ paths }) => paths.some(isMigration))
  const edits = entries
    .filter(({ status }) => status !== 'A')
    .map(({ paths }) => `${paths[0]}: a migration on master is never edited, deleted or renamed`)

  const contracts = entries
    .filter(({ status }) => status === 'A')
    .flatMap(({ paths: [file] }) => contractOf(file, ctx.showFile(file) ?? '') || [])
    .flatMap((contract) =>
      contract.contract === EXCEPTION
        ? exceptionErrors(contract, ctx)
        : /^#\d+$/.test(contract.contract)
          ? releaseErrors(contract, ctx)
          : [],
    )

  return { errors: [...edits, ...contracts] }
}
