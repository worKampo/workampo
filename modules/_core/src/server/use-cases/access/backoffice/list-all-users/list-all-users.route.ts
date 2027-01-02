import { zValidator } from '@hono/zod-validator'
import { listQuerySchema } from '@workampo/server/http/list-query'
import { Hono } from 'hono'
import { allUsersList } from '#domain/access/all-users-list'
import type { BoEnv } from '../../../env'
import { AccessError } from '../../errors'
import { requireStaff, type StaffVariables } from '../../require-staff.middleware'
import { listAllUsers } from './list-all-users.logic'

export const listAllUsersRoute = new Hono<BoEnv & { Variables: StaffVariables }>().get(
  '/users',
  requireStaff,
  zValidator('query', listQuerySchema(allUsersList), (result) => {
    if (!result.success) throw new AccessError('access.invalid_request')
  }),
  async (c) => c.json(await listAllUsers(c.env, c.req.valid('query'))),
)
