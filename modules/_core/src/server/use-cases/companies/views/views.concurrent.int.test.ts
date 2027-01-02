import { describe, expect, it } from 'vitest'
import { viewStateSchema } from '#domain/companies/views/saved-view/saved-view'
import { ampleLimit, asCaller, raceBefore } from '../units/units.shard.test-support'
import { createView } from './create-view/create-view.logic'
import { updateView } from './update-view/update-view.logic'
import {
  listed,
  newKey,
  northwindViews,
  savedView,
  stateOf,
  UNITS,
  type View,
  type ViewState,
} from './views.test-support'

// Ticket #356: two requests of the person on their views at once, each time in the same order.

const LIST = /order by "core_view"\."created_at"/i
const UPDATE = /^update "core_view" /i

// As the route hands it over: the hash of a request is of its parsed body.
const parsed = (over: Partial<ViewState> = {}) => viewStateSchema.parse(stateOf(over))

async function northwindCaller() {
  const { api, owner, company } = await northwindViews()

  const { userId } = owner

  return { api, caller: { ...(await asCaller(company, userId)), userId, limit: ampleLimit } }
}

describe('two requests on the views at once', () => {
  it('@id:companies-356-1 the twin of a request saved the view before the name is checked: the same view, no conflict', async () => {
    const { api, caller } = await northwindCaller()
    const input = {
      table: UNITS,
      name: 'Mis almacenes',
      state: parsed(),
    } as const
    const idempotencyKey = newKey()
    const twins: View[] = []
    const racing = raceBefore(LIST, async () => {
      twins.push(await (await api.create(input, idempotencyKey)).json<View>())
    })

    const view = await createView(racing, { ...caller, idempotencyKey, input })

    expect(view).toEqual(twins[0])
    expect((await listed(api)).items).toEqual([view])
  })

  it('@id:companies-356-3 a view renamed while its changes are saved answers with both, as it is stored', async () => {
    const { api, caller } = await northwindCaller()
    const { id } = await savedView(api, { name: 'Mis almacenes' })
    const state = parsed({ q: 'norte' })
    const racing = raceBefore(UPDATE, () => api.update(id, { name: 'Almacenes' }))

    const view = await updateView(racing, { ...caller, id, input: { state } })

    expect(view).toEqual({ id, name: 'Almacenes', state })
    expect((await listed(api)).items).toEqual([view])
  })
})
