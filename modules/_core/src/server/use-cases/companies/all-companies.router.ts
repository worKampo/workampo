import { toProblem } from '@workampo/server/http/problem-json'
import { Hono } from 'hono'
import type { BoEnv } from '../env'
import { companyRecordRoute } from './backoffice/company-record/company-record.route'
import { listAllCompaniesRoute } from './backoffice/list-all-companies/list-all-companies.route'

// The companies as worKampo's team sees them, in the backoffice: each route asks for its session.
export const allCompaniesRouter = new Hono<BoEnv>()
  .route('/', listAllCompaniesRoute)
  .route('/', companyRecordRoute)
  .onError((error) => {
    const problem = toProblem(error)
    if (!problem) throw error

    return problem
  })
