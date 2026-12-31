// Local data of another migration history is deleted, so what runs next makes it again (ADR-0033).
// `pnpm dev` calls it, and the browser journeys before their migrations:
//   node scripts/db/local-data/local-data.mjs --persist-to <dir>
import { existsSync, readFileSync, rmSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parse } from 'yaml'
import { API_DIR, main, migrationFiles, ROOT, runWrangler } from '../_shared/d1.mjs'
import { appliedMigrations, tablesOf, unknownMigrations } from '../_shared/history.mjs'
import { LOCAL_DATABASES, parseArgs } from '../seed/seed.mjs'

/** `isHalfway`: the caller knows it was cut. `byHand`: how to start again when it may not be deleted. */
export function deleteOldData({ persist, isHalfway = false, byHand }, io) {
  if (!io.exists(persist)) return

  const reason = isHalfway ? 'quedaron a medias' : otherHistory(persist, io)
  if (!reason) return

  if (parse(io.readProject())?.customers !== false)
    throw new Error(`Los datos locales ${reason}. Para empezar de cero: ${byHand}`)

  io.log(`Los datos locales ${reason}: se rehacen desde cero.`)
  io.remove(persist)
}

function otherHistory(persist, { wrangler, migrationFiles: filesOf }) {
  const where = ['--local', '--persist-to', persist]
  const unknown = Object.entries(LOCAL_DATABASES).flatMap(([kind, db]) => {
    const tables = tablesOf({ db, where }, wrangler)
    const applied = appliedMigrations({ db, where, tables }, wrangler)
    return unknownMigrations({ applied, known: filesOf(kind) })
  })
  if (!unknown.length) return undefined

  const others = unknown.length > 1 ? ` y ${unknown.length - 1} más` : ''
  return `son de otro código (${unknown[0]}${others})`
}

export const realIo = {
  wrangler: runWrangler,
  migrationFiles,
  readProject: () => readFileSync(join(ROOT, 'project.yaml'), 'utf8'),
  exists: existsSync,
  remove: (dir) => rmSync(dir, { recursive: true, force: true }),
  // Playwright shows only the errors output of what it starts.
  log: console.error,
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await main(() => {
    const { persistTo } = parseArgs(process.argv.slice(2))
    const inside = persistTo && relative(resolve(API_DIR, '.wrangler'), persistTo)
    if (!inside || inside.startsWith('..') || resolve(inside) === inside)
      throw new Error('--persist-to must be a folder inside apps/api/.wrangler')
    deleteOldData({ persist: persistTo, byHand: `borra ${persistTo}` }, realIo)
  })
