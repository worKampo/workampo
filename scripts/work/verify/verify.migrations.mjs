// The kept database against the branch's migrations: unknown ones refused, new ones applied.
import { join } from 'node:path'
import { LOCAL_DATABASES } from '../../db/seed/seed.mjs'

const MIGRATIONS = join('packages', 'db', 'migrations')

// A kept database ahead of the branch (another ticket's migrations) would run this branch's code on a
// schema it does not know; starting fresh is the person's call, never taken here.
export function refuseUnknownMigrations({ again, dir, io, appliedIn }) {
  const unknown = Object.entries(LOCAL_DATABASES).flatMap(([kind, db]) => {
    const branchMigrations = new Set(io.list(join(dir, MIGRATIONS, `${kind}.d1`)))
    const [{ results }] = JSON.parse(appliedIn(db))
    return results.map((row) => row.name).filter((name) => !branchMigrations.has(name))
  })
  if (unknown.length)
    throw new Error(
      `The kept database has migrations this branch does not have: ${unknown.join(', ')}. Run ${again} --fresh-data to start from a fresh database.`,
    )
}

export function applyMigrations({ act, keepsData, again, args, options }) {
  try {
    act('node', args, options)
  } catch (error) {
    if (!keepsData) throw error
    throw new Error(
      `A new migration does not apply to the kept data (${error.message}). Run ${again} --fresh-data to start from a fresh database.`,
    )
  }
}
