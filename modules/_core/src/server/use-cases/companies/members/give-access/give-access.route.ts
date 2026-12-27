import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { CompaniesError } from '../../errors'
import { type AccessEnv, callerOf } from '../access-change/access-change.caller'
import { memberToChange } from '../access-change/access-change.person.logic'
import { giveAccess } from './give-access.logic'

const giveAccessSchema = z.object({ unitId: z.string().min(1), roleKey: z.string().min(1) })

// One access per person and unit, so the same request again gives nothing twice: the key is asked for as in every
// creation, and nothing is kept by it.
export const giveAccessRoute = new Hono<AccessEnv>().post(
  '/people/:personId/accesses',
  zValidator('header', z.object({ 'idempotency-key': z.uuid() }), (result) => {
    if (!result.success) throw new CompaniesError('companies.invalid_request')
  }),
  zValidator('json', giveAccessSchema, (result) => {
    if (!result.success) throw new CompaniesError('companies.invalid_request')
  }),
  async (c) => {
    const company = callerOf(c)
    const { unitId, roleKey } = c.req.valid('json')
    const memberId = await memberToChange(c.env, { company, personId: c.req.param('personId') })
    const changes = await giveAccess(c.env, { company, memberId, unitId, roleKey })

    return c.json({ unitId, roleKey, changes }, 201)
  },
)
