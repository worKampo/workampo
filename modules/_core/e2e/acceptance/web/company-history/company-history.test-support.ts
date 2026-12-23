import { type APIRequestContext, expect, request } from '@playwright/test'
import { FAKE_VALID_CODE, newEmail } from '../../../../../../e2e/support/acceptance-support'
import { baseUrl, type Company } from '../structure.test-support'

// Ticket #462, Empresa › Historial. Changes dated in the past, written into the web suite's local shard: no
// request writes an entry with a chosen date.

// As in structure.test-support.ts: the web suite's own local state, from apps/api.
const API_DIR = '../api'
const PERSIST = '.wrangler/e2e-web'
const WRANGLER = 'node_modules/wrangler/bin/wrangler.js'
const CHILD_PROCESS: string = 'node:child_process'
const PROCESS: string = 'node:process'
type ChildProcess = {
  execFileSync: (file: string, args: string[], options: { encoding: 'utf8'; cwd: string }) => string
}
// A command line has a length limit on Windows.
const BATCH = 20

async function sql(command: string, database: 'global-local' | 'shard-1-local' = 'shard-1-local') {
  const { execFileSync }: ChildProcess = await import(CHILD_PROCESS)
  const { execPath }: { execPath: string } = await import(PROCESS)
  execFileSync(
    execPath,
    [WRANGLER, 'd1', 'execute', database, '--local', '--persist-to', PERSIST, '--command', command],
    { encoding: 'utf8', cwd: API_DIR },
  )
}

// One «renamed a unit» by `actorId` for each name, a minute apart and the first one the newest. Each name is what
// its row says under «Dónde».
export async function insertRenames(
  company: Company,
  { actorId, names }: { actorId: string; names: readonly string[] },
) {
  const entries = names.map((name, index) => ({
    name,
    id: crypto.randomUUID(),
    unitId: crypto.randomUUID(),
    at: new Date(Date.now() - (index + 1) * 60_000).toISOString(),
  }))
  for (let start = 0; start < entries.length; start += BATCH) {
    const batch = entries.slice(start, start + BATCH)
    const events = batch.map(
      ({ id, unitId, at }) =>
        `('${id}', '${company.id}', '${actorId}', 'core.units.renamed', 'unit', '${unitId}', '[]', '[]', 'request-${id}', '${at}')`,
    )
    const units = batch.flatMap(({ id, unitId, name, at }) => [
      `('${id}', '${company.id}', '${unitId}', '${name}', 1, '${at}')`,
      `('${id}', '${company.id}', '${company.id}', NULL, 0, '${at}')`,
    ])
    await sql(
      [
        `INSERT INTO core_audit_events (id, tenant_id, actor_id, action, target_type, target_id, changes, consequences, request_id, created_at) VALUES ${events.join(', ')}`,
        `INSERT INTO core_audit_event_units (event_id, tenant_id, unit_id, unit_name, is_direct, created_at) VALUES ${units.join(', ')}`,
      ].join('; '),
    )
  }
}

// Ticket #596: the record of each entry and the person's summary.

// An API context signed in with this email, and the account behind it.
export async function signedInAs(email: string) {
  const api = await request.newContext({ ...baseUrl(), ignoreHTTPSErrors: true })
  const response = await api.post('/api/sessions', { data: { email, code: FAKE_VALID_CODE } })
  expect(response.status()).toBe(201)
  const { id: userId } = (await (await api.get('/api/me')).json()) as { id: string }

  return { api, userId }
}

// Another account with a company of its own, and one real entry of its history.
export async function otherCompanyEntry() {
  const { api } = await signedInAs(newEmail())
  const slug = `e2e-otra-${crypto.randomUUID().slice(0, 8)}`
  const created = await api.post('/api/companies', {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    data: { name: 'Contoso', slug, defaultLanguage: 'es', userName: 'Marta' },
  })
  expect(created.status()).toBe(201)
  const history = await api.get(`/api/t/${slug}/history`)
  expect(history.status()).toBe(200)
  const [entry] = ((await history.json()) as { items: { id: string }[] }).items
  await api.dispose()
  if (!entry) throw new Error('the other company has no entry')

  return entry.id
}

// Moves a unit as the page does: the preview's mark confirms it.
export async function moveUnit(
  api: APIRequestContext,
  { slug, unitId, parentId }: { slug: string; unitId: string; parentId: string },
) {
  const preview = await api.get(`/api/t/${slug}/units/${unitId}/move-preview?parentId=${parentId}`)
  expect(preview.status()).toBe(200)
  const { previewMark } = (await preview.json()) as { previewMark: string }
  const moved = await api.post(`/api/t/${slug}/units/${unitId}/move`, {
    data: { parentId, previewMark },
  })
  expect(moved.ok()).toBe(true)
}

const EVENT_COLUMNS =
  'id, tenant_id, actor_id, action, target_type, target_id, changes, consequences, request_id, created_at'
const eventValues = (
  company: Company,
  {
    id,
    actorId,
    action,
    target,
  }: { id: string; actorId: string; action: string; target: { type: string; id: string } },
) =>
  `'${id}', '${company.id}', '${actorId}', '${action}', '${target.type}', '${target.id}', '[]', '[]', 'request-${id}', '${new Date(Date.now() - 60_000).toISOString()}'`

// Jonas removing someone, which no endpoint does yet (#414): the units are those of their roles, and those above.
export async function insertRemoval(
  company: Company,
  {
    actorId,
    userId,
    direct,
    above,
  }: {
    actorId: string
    userId: string
    direct: readonly { id: string; name: string }[]
    above: readonly { id: string; name: string }[]
  },
) {
  const id = crypto.randomUUID()
  const at = new Date(Date.now() - 60_000).toISOString()
  const rows = [
    ...direct.map((unit) => ({ unitId: unit.id, name: `'${unit.name}'`, isDirect: 1 })),
    ...above.map((unit) => ({ unitId: unit.id, name: `'${unit.name}'`, isDirect: 0 })),
    { unitId: company.id, name: 'NULL', isDirect: 0 },
  ]
  const units = rows.map(
    ({ unitId, name, isDirect }) =>
      `('${id}', '${company.id}', '${unitId}', ${name}, ${isDirect}, '${at}')`,
  )
  const target = { type: 'member', id: userId }
  await sql(
    [
      `INSERT INTO core_audit_events (${EVENT_COLUMNS}) VALUES (${eventValues(company, { id, actorId, action: 'core.members.removed', target })})`,
      `INSERT INTO core_audit_event_units (event_id, tenant_id, unit_id, unit_name, is_direct, created_at) VALUES ${units.join(', ')}`,
    ].join('; '),
  )
}

// Support entering the company with a reason, in the global database (no backoffice writes it yet). Its id.
export async function insertSupportEntry(
  company: Company,
  { actorId, reason }: { actorId: string; reason: string },
) {
  const id = crypto.randomUUID()
  const target = { type: 'company', id: company.id }
  const values = eventValues(company, { id, actorId, action: 'core.support.entered', target })
  await sql(
    `INSERT INTO core_audit_events (${EVENT_COLUMNS}, reason) VALUES (${values}, '${reason}')`,
    'global-local',
  )

  return id
}

// The name the account itself carries, which stays with it after leaving a company.
export async function nameAccount(userId: string, name: string) {
  await sql(`UPDATE core_users SET name = '${name}' WHERE id = '${userId}'`, 'global-local')
}

// Out of the company, with the account kept.
export async function leaveCompany(company: Company, userId: string) {
  const ofThem = `tenant_id = '${company.id}' AND user_id = '${userId}'`
  await sql(
    [
      `DELETE FROM core_assignments WHERE member_id IN (SELECT id FROM core_members WHERE ${ofThem})`,
      `DELETE FROM core_members WHERE ${ofThem}`,
    ].join('; '),
  )
  await sql(`DELETE FROM core_memberships WHERE ${ofThem}`, 'global-local')
}

// The account deleted, after leaving.
export async function deleteAccount(userId: string) {
  await sql(
    [
      `DELETE FROM core_sessions WHERE user_id = '${userId}'`,
      `DELETE FROM core_identities WHERE user_id = '${userId}'`,
      `DELETE FROM core_users WHERE id = '${userId}'`,
    ].join('; '),
    'global-local',
  )
}
