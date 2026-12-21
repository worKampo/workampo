import { describe, expect, it } from 'vitest'
import { defineActions } from './actions'

// Ticket #74: defineActions(moduleId, { [key]: scope }) declares a module's actions, each key with the module's id
// in front (ADR-0097 point 10, ADR-0079). The `@ts-expect-error` lines prove the type refuses a key without it.

describe('defineActions', () => {
  it('each action keeps its key and its scope, reachable by its key', () => {
    const actions = defineActions('core', {
      'core.units.manage': 'inside-only',
      'core.company.edit': 'company',
    })

    expect(actions['core.units.manage']).toEqual({ key: 'core.units.manage', scope: 'inside-only' })
    expect(actions['core.company.edit']).toEqual({ key: 'core.company.edit', scope: 'company' })
  })

  it('a key without the module prefix does not compile', () => {
    // @ts-expect-error the key lacks the `core.` prefix
    defineActions('core', { 'units.manage.x': 'inside-only' })
    // @ts-expect-error another module's prefix is not this module's
    defineActions('core', { 'ganado.animals.edit': 'unit-and-inside' })
    // @ts-expect-error the prefix alone with one part is not an action key
    defineActions('core', { 'core.units': 'inside-only' })
    // @ts-expect-error a scope that does not exist
    defineActions('core', { 'core.units.manage': 'everywhere' })
    // a map built beforehand is checked key by key too
    const mixed = {
      'core.units.manage': 'inside-only',
      'ganado.animals.edit': 'unit-and-inside',
    } as const
    // @ts-expect-error one key of the map lacks the `core.` prefix
    defineActions('core', mixed)
    expect(defineActions('core', {})).toEqual({})
  })
})
