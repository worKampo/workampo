import { Hono } from 'hono'
import type { AppEnv } from '../../env'
import { createUnitRoute } from './create-unit/create-unit.route'
import { deactivateUnitRoute } from './deactivate-unit/deactivate-unit.route'
import { listUnitsRoute } from './list-units/list-units.route'
import { moveUnitPreviewRoute } from './move-unit/move-unit.preview.route'
import { moveUnitRoute } from './move-unit/move-unit.route'
import { readUnitLimitRoute } from './read-unit-limit/read-unit-limit.route'
import { unitAccessRoute } from './unit-access/unit-access.route'
import { updateUnitRoute } from './update-unit/update-unit.route'

// Behind requireSession and requireMember, mounted by the workspace router.
export const unitsRouter = new Hono<AppEnv>()
  .route('/', listUnitsRoute)
  .route('/', readUnitLimitRoute)
  .route('/', createUnitRoute)
  .route('/', updateUnitRoute)
  .route('/', moveUnitRoute)
  .route('/', moveUnitPreviewRoute)
  .route('/', deactivateUnitRoute)
  .route('/', unitAccessRoute)
