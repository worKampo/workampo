import { Hono } from 'hono'
import { giveAccessBody, idempotencyKeyHeader } from '../access-change/access-change.body'
import { type AccessEnv, callerOf } from '../access-change/access-change.caller'
import { memberToChange } from '../access-change/access-change.person.logic'
import { giveAccess } from './give-access.logic'

export const giveAccessRoute = new Hono<AccessEnv>().post(
  '/people/:personId/accesses',
  idempotencyKeyHeader,
  giveAccessBody,
  async (c) => {
    const company = callerOf(c)
    const { unitId, roleKey } = c.req.valid('json')
    const memberId = await memberToChange(c.env, { company, personId: c.req.param('personId') })
    const changes = await giveAccess(c.env, { company, memberId, unitId, roleKey })

    return c.json({ unitId, roleKey, changes }, 201)
  },
)
