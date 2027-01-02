// Creates the Owner of the backoffice of one environment, once: whoever comes next is invited from inside. The person
// runs it, with their own Wrangler session.
//   node scripts/db/staff-owner/staff-owner.mjs <local|stg|prod> <email> [--persist-to <dir>]
import { resolve } from 'node:path'
import { newId } from '../../../packages/server/src/crypto/uuid/uuid.ts'
import {
  assertEnvVars,
  d1Config,
  databaseNames,
  main,
  parseRows,
  realIo,
  sqlLiteral,
  target,
} from '../_shared/d1.mjs'

const ENVIRONMENTS = ['local', 'stg', 'prod']
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const USAGE = 'Uso: node scripts/db/staff-owner/staff-owner.mjs <local|stg|prod> <email>'

export function parseArgs([env, email, flag, dir, ...rest]) {
  if (!ENVIRONMENTS.includes(env)) throw new Error(`Falta el entorno, o no existe. ${USAGE}`)
  // As the app keeps them (domain/access/sign-in/email).
  const address = (email ?? '').trim().toLowerCase()
  if (!EMAIL.test(address)) throw new Error(`Falta el email, o no está bien escrito. ${USAGE}`)
  if (flag === undefined) return { env, email: address }
  if (env === 'local' && flag === '--persist-to' && dir && !rest.length)
    return { env, email: address, persistTo: resolve(dir) }
  throw new Error(`Sobra ${flag}. ${USAGE}`)
}

// The team's Owner and whoever has that email in it already.
const currentSql = (email) =>
  `SELECT s.role AS role, COALESCE(s.pending_email, u.email) AS email
   FROM core_staff s LEFT JOIN core_user u ON u.id = s.user_id
   WHERE s.role = 'owner' OR s.pending_email = ${email} OR u.email = ${email}`

// With an account, its person; without one, the email waits for its first sign-in (ADR-0100). One statement, and the
// index of a single Owner settles two at once.
const insertSql = ({ email, id, now }) =>
  `INSERT INTO core_staff (id, user_id, pending_email, role, created_at, updated_at)
   SELECT ${id}, (SELECT id FROM core_user WHERE email = ${email}),
     CASE WHEN EXISTS (SELECT 1 FROM core_user WHERE email = ${email}) THEN NULL ELSE ${email} END,
     'owner', ${now}, ${now}`

export function staffOwner({ env, email, persistTo }, io) {
  assertEnvVars(io.env, env)
  const [db] = databaseNames(d1Config(io.readConfig(), env), 'global')
  if (!db) throw new Error(`${env} no tiene base de datos global en apps/api/wrangler.jsonc.`)
  const where = [...target(env), ...(persistTo ? ['--persist-to', persistTo] : [])]
  const query = (sql) =>
    parseRows(
      io.wrangler(['d1', 'execute', db, ...where, '--json', '--command', sql], { capture: true }),
    )

  const literal = sqlLiteral(email)
  const rows = query(currentSql(literal))
  const owner = rows.find((row) => row.role === 'owner')
  if (owner) {
    io.log(`El backoffice de ${env} ya tiene Propietario: ${owner.email}. No se ha cambiado nada.`)
    return false
  }
  if (rows.length)
    throw new Error(
      `${email} ya está en el equipo de ${env} con otro papel: no se ha cambiado nada.`,
    )

  const now = new Date()
  const [id, at] = [newId(now), now.toISOString()].map(sqlLiteral)
  query(insertSql({ email: literal, id, now: at }))
  io.log(`${email} es el Propietario del backoffice de ${env}: ya puede entrar con su email.`)
  return true
}

if (import.meta.main) await main(() => staffOwner(parseArgs(process.argv.slice(2)), realIo()))
