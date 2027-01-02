import { toProblem } from '@workampo/server/http/problem-json'
import { Hono } from 'hono'
import type { BoEnv } from '../../../../env'
import { listAllUsersRoute } from '../../list-all-users/list-all-users.route'
import { userRecordRoute } from '../../user-record/user-record.route'

// The accounts as worKampo's team sees them, in the backoffice: each route asks for its session.
export const allUsersRouter = new Hono<BoEnv>()
  .route('/', listAllUsersRoute)
  .route('/', userRecordRoute)
  .onError((error) => {
    const problem = toProblem(error)
    if (!problem) throw error

    return problem
  })
