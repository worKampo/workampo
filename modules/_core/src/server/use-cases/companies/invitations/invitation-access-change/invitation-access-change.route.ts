import { Hono } from 'hono'
import {
  changeAccessBody,
  giveAccessBody,
  idempotencyKeyHeader,
} from '../../members/access-change/access-change.body'
import { type AccessEnv, callerOf } from '../../members/access-change/access-change.caller'
import { changeInvitationAccess } from './invitation-access-change.logic'

// The accesses of an open invitation. One is named by its unit: an invitation has one in each.
export const invitationAccessRoutes = new Hono<AccessEnv>()
  // On a unit where the invitation already gives one, its role changes.
  .post('/invitations/:invitationId/accesses', idempotencyKeyHeader, giveAccessBody, async (c) => {
    const { unitId, roleKey } = c.req.valid('json')
    const changes = await changeInvitationAccess(c.env, {
      company: callerOf(c),
      invitationId: c.req.param('invitationId'),
      unitId,
      change: { kind: 'give', roleKey },
    })

    return c.json({ unitId, roleKey, changes }, 201)
  })
  .patch('/invitations/:invitationId/accesses/:id', changeAccessBody, async (c) => {
    const unitId = c.req.param('id')
    const { roleKey } = c.req.valid('json')
    const changes = await changeInvitationAccess(c.env, {
      company: callerOf(c),
      invitationId: c.req.param('invitationId'),
      unitId,
      change: { kind: 'change', roleKey },
    })

    return c.json({ unitId, roleKey, changes })
  })
  // An action and not a DELETE, which answers nothing: its toast needs the entry to undo it.
  .post('/invitations/:invitationId/accesses/:id/remove', async (c) => {
    const changes = await changeInvitationAccess(c.env, {
      company: callerOf(c),
      invitationId: c.req.param('invitationId'),
      unitId: c.req.param('id'),
      change: { kind: 'remove' },
    })

    return c.json({ changes })
  })
