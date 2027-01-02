import { sql } from 'drizzle-orm'

// Every access an invitation has, with the path its unit was read at.
export type ReadAccesses = readonly { roleKey: string; unitId: string; unitPath: string }[]

// The invitation still has only the accesses read, each unit where it was: what the caller may change was decided on
// those, so a unit moved meanwhile leaves the invitation as it is.
export const accessesStill = ({
  tenantId,
  id,
  accesses,
}: {
  tenantId: string
  id: string
  accesses: ReadAccesses
}) =>
  sql`not exists (select 1 from core_invitation_access a where a.tenant_id = ${tenantId} and a.invitation_id = ${id}
    and not exists (select 1 from json_each(${JSON.stringify(accesses)}) seen
      join core_unit u on u.tenant_id = ${tenantId} and u.id = json_extract(seen.value, '$.unitId')
        and u.path = json_extract(seen.value, '$.unitPath')
      where u.id = a.unit_id and json_extract(seen.value, '$.roleKey') = a.role_key))`
