import { Hono } from 'hono'
import type { AppEnv } from '../../env'
import { createViewRoute } from './create-view/create-view.route'
import { deleteViewRoute } from './delete-view/delete-view.route'
import { listViewsRoute } from './list-views/list-views.route'
import { updateViewRoute } from './update-view/update-view.route'
import { useViewRoute } from './use-view/use-view.route'

// Behind requireSession and requireMember, mounted by the workspace router. A person's views are theirs alone: every
// route reads and writes only the caller's, and no role is asked for.
export const viewsRouter = new Hono<AppEnv>()
  .route('/', listViewsRoute)
  .route('/', createViewRoute)
  // Before `/views/:id`, which would take `last` as an id.
  .route('/', useViewRoute)
  .route('/', updateViewRoute)
  .route('/', deleteViewRoute)
