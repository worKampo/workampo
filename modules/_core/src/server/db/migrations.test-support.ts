import { env } from 'cloudflare:workers'

// Ticket #74: one migration's statements, as the test setup read them from packages/db/migrations, to replay
// a single migration on rows a test wrote first. The bindings exist only in tests (vitest.config.ts).

const BINDINGS = { global: 'TEST_GLOBAL_MIGRATIONS', shard: 'TEST_SHARD_MIGRATIONS' } as const

type Migration = { name: string; queries: string[] }

const isMigration = (value: unknown): value is Migration =>
  typeof value === 'object' &&
  value !== null &&
  'name' in value &&
  typeof value.name === 'string' &&
  'queries' in value &&
  Array.isArray(value.queries) &&
  value.queries.every((query: unknown) => typeof query === 'string')

// The statements of the one migration of that database whose file name matches `name`.
export function migrationQueries(database: keyof typeof BINDINGS, name: RegExp): string[] {
  const binding = BINDINGS[database]
  const all: unknown = binding in env ? Reflect.get(env, binding) : undefined
  const migrations = Array.isArray(all) ? all.filter(isMigration) : []
  const found = migrations.filter((migration) => name.test(migration.name))
  if (found.length !== 1)
    throw new Error(`expected one ${database} migration matching ${name}, found ${found.length}`)

  return found[0]?.queries ?? []
}

// Runs statements one by one, in order, on that database.
export async function replay(database: keyof typeof BINDINGS, queries: readonly string[]) {
  const db = database === 'global' ? env.DB_GLOBAL : env.DB_SHARD_1
  for (const query of queries) await db.prepare(query).run()
}
