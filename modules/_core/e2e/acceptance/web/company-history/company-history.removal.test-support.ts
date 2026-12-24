import type { Company } from '../structure.test-support'
import { type Consequence, EVENT_COLUMNS, eventValues, sql } from './company-history.test-support'

// Jonas removing someone, which no endpoint does yet (#414): the units are those of their roles, and those above.
// With another `action` and its consequences, any other change to a person (giving access, #413).
export async function insertRemoval(
  company: Company,
  {
    actorId,
    userId,
    direct,
    above,
    action = 'core.members.removed',
    consequences,
  }: {
    action?: string
    consequences?: readonly Consequence[] | undefined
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
      `INSERT INTO core_audit_events (${EVENT_COLUMNS}) VALUES (${eventValues(company, { id, actorId, action, target, consequences })})`,
      `INSERT INTO core_audit_event_units (event_id, tenant_id, unit_id, unit_name, is_direct, created_at) VALUES ${units.join(', ')}`,
    ].join('; '),
  )
}
