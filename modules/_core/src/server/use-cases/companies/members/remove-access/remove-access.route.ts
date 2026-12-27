import { Hono } from 'hono'
import { type AccessEnv, callerOf } from '../access-change/access-change.caller'
import { memberToChange } from '../access-change/access-change.person.logic'
import { removeAccess } from './remove-access.logic'

// An action and not a DELETE, which answers nothing: its toast needs the entry to undo it.
export const removeAccessRoute = new Hono<AccessEnv>().post(
  '/people/:personId/accesses/:id/remove',
  async (c) => {
    const company = callerOf(c)
    const memberId = await memberToChange(c.env, { company, personId: c.req.param('personId') })
    const changes = await removeAccess(c.env, { company, memberId, unitId: c.req.param('id') })

    return c.json({ changes })
  },
)
