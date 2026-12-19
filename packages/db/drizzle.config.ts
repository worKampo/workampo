import { defineConfig } from 'drizzle-kit'

// `pnpm db:migration:new` sets it: global and shard are separate databases with their own history.
const kind = process.env.DB_KIND ?? 'global'
if (kind !== 'global' && kind !== 'shard') throw new Error('DB_KIND must be global or shard')

export default defineConfig({
  dialect: 'sqlite',
  // The core's tables: `<kind>.d1.ts` and the parts split from it (`<kind>-<part>.d1.ts`); a module's
  // schema joins this list when it arrives (ADR-0097).
  schema: `../../modules/_core/src/server/db/schema/${kind}{,-*}.d1.ts`,
  out: `./migrations/${kind}.d1`,
  casing: 'snake_case',
})
