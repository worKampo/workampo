import { zValidator } from '@hono/zod-validator'
import { listCounts } from '@workampo/protocol/list-query'
import { listQuerySchema } from '@workampo/server/http/list-query'
import { Hono } from 'hono'
import { membersList } from '#domain/companies/members-list'
import type { SessionVariables } from '../../../access/require-session.middleware'
import type { AppEnv } from '../../../env'
import { CompaniesError } from '../../errors'
import type { CompanyVariables } from '../../require-member.middleware'
import { listMembers } from './list-members.logic'

export const listMembersRoute = new Hono<
  AppEnv & { Variables: AppEnv['Variables'] & SessionVariables & CompanyVariables }
>().get(
  '/members',
  zValidator('query', listQuerySchema(membersList), (result) => {
    if (!result.success) throw new CompaniesError('companies.invalid_request')
  }),
  async (c) => {
    const { members, total, byRole, byState } = await listMembers(c.env, {
      company: c.var.company,
      permissions: c.var.permissions,
      query: c.req.valid('query'),
    })

    return c.json({
      items: members,
      total,
      counts: listCounts(membersList, { role: byRole, state: byState }),
    })
  },
)
