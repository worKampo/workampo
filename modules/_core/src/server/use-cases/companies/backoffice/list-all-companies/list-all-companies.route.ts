import { zValidator } from '@hono/zod-validator'
import { listQuerySchema } from '@workampo/server/http/list-query'
import { Hono } from 'hono'
import { allCompaniesList } from '#domain/companies/all-companies-list'
import { requireStaff, type StaffVariables } from '../../../access/require-staff.middleware'
import type { BoEnv } from '../../../env'
import { CompaniesError } from '../../errors'
import { listAllCompanies } from './list-all-companies.logic'

export const listAllCompaniesRoute = new Hono<BoEnv & { Variables: StaffVariables }>().get(
  '/companies',
  requireStaff,
  zValidator('query', listQuerySchema(allCompaniesList), (result) => {
    if (!result.success) throw new CompaniesError('companies.invalid_request')
  }),
  async (c) => c.json(await listAllCompanies(c.env, c.req.valid('query'))),
)
