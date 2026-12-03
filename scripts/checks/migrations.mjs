// Applied migrations are never edited, and a contraction waits for its Migrate step in production
// (ADR-0033). The headers themselves are checked by `pnpm db:lint-migrations`.
export const name = 'Migrations'

const MIGRATION = /^packages\/db\/migrations\/[^/]+\.d1\/[^/]+\.sql$/
const CONTRACT = /^-- contract: #(\d+)\s*$/m

export const isMigration = (path) => MIGRATION.test(path)

export function check(ctx) {
  const entries = ctx.nameStatus().filter(({ paths }) => paths.some(isMigration))
  const edits = entries
    .filter(({ status }) => status !== 'A')
    .map(({ paths }) => `${paths[0]}: a migration on master is never edited, deleted or renamed`)

  const contracts = entries
    .filter(({ status }) => status === 'A')
    .flatMap(({ paths: [file] }) => {
      const issue = CONTRACT.exec(ctx.showFile(file) ?? '')?.[1]
      return issue ? [{ file, issue }] : []
    })
    .filter(({ issue }) => {
      // Closed as completed: the observation window (or `pnpm work close`) released it.
      const { state, state_reason } = JSON.parse(
        ctx.gh(['api', `repos/${ctx.repo}/issues/${issue}`]),
      )
      return state !== 'closed' || state_reason !== 'completed'
    })
    .map(
      ({ file, issue }) =>
        `${file}: its Migrate step #${issue} is not closed as completed, so not released (ADR-0033)`,
    )

  return { errors: [...edits, ...contracts] }
}
