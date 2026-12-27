import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { CompaniesError } from '../../errors'
import { type AccessEnv, callerOf } from '../access-change/access-change.caller'
import { memberToChange } from '../access-change/access-change.person.logic'
import { changeAccess } from './change-access.logic'

// An access is named by its unit: a person has one in each.
export const changeAccessRoute = new Hono<AccessEnv>().patch(
  '/people/:personId/accesses/:id',
  zValidator('json', z.object({ roleKey: z.string().min(1) }), (result) => {
    if (!result.success) throw new CompaniesError('companies.invalid_request')
  }),
  async (c) => {
    const company = callerOf(c)
    const unitId = c.req.param('id')
    const { roleKey } = c.req.valid('json')
    const memberId = await memberToChange(c.env, { company, personId: c.req.param('personId') })
    const changes = await changeAccess(c.env, { company, memberId, unitId, roleKey })

    return c.json({ unitId, roleKey, changes })
  },
)
