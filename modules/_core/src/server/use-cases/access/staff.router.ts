import { toProblem } from '@workampo/server/http/problem-json'
import { Hono } from 'hono'
import type { BoEnv } from '../env'
import { staffSessionRoute } from './staff/staff-session/staff-session.route'
import { staffSignInRoute } from './staff/staff-sign-in/staff-sign-in.route'

// How worKampo's team enters the backoffice, and its session there.
export const staffRouter = new Hono<BoEnv>()
  .route('/', staffSignInRoute)
  .route('/', staffSessionRoute)
  .onError((error) => {
    const problem = toProblem(error)
    if (!problem) throw error

    return problem
  })
