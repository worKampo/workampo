import { toProblem } from '@workampo/server/http/problem-json'
import { Hono } from 'hono'
import type { AppEnv } from '../env'
import { sessionRouter } from './session/session.router'
import { signInRouter } from './sign-in/_shared/sign-in.router'

export const accessRouter = new Hono<AppEnv>()
  .route('/', signInRouter)
  .route('/', sessionRouter)
  // Domain errors become problem+json; anything else goes on to the app's handler and Sentry.
  .onError((error) => {
    const problem = toProblem(error)
    if (!problem) throw error

    return problem
  })
