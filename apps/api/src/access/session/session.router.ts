import { Hono } from 'hono'
import type { AppEnv } from '../../_shared/http/app-env'
import { meRoute } from './me/me.route'
import { signOutRoute } from './sign-out/sign-out.route'
import { updateMeRoute } from './update-me/update-me.route'

export const sessionRouter = new Hono<AppEnv>()
  .route('/', meRoute)
  .route('/', updateMeRoute)
  .route('/', signOutRoute)
