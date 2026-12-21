import { describe, expect, it } from 'vitest'
import type { ActionScope } from './permissions.test-support'

// Ticket #74: defineActions(moduleId, { [key]: scope }) declares a module's actions, each key with the module's id
// in front (ADR-0097 point 10, ADR-0079). The module does not exist yet: it is loaded at run time and typed here as
// the plan states it, so the file compiles. The implementer turns the loader into a plain import of
// `./actions` and drops the local type: the `@ts-expect-error` lines then prove the real type refuses a key
// without the prefix.
type DefineActions = <const M extends string, const K extends `${M}.${string}.${string}`>(
  moduleId: M,
  actions: Record<K, ActionScope>,
) => { [Key in K]: { key: Key; scope: ActionScope } }

async function load() {
  const path = './actions'
  const module: { defineActions: DefineActions } = await import(/* @vite-ignore */ path)
  return module
}

describe('defineActions', () => {
  it.fails('@id:companies-74-1 each action keeps its key and its scope, reachable by its key', async () => {
    const { defineActions } = await load()

    const actions = defineActions('core', {
      'core.units.manage': 'inside-only',
      'core.company.edit': 'company',
    })

    expect(actions['core.units.manage']).toEqual({ key: 'core.units.manage', scope: 'inside-only' })
    expect(actions['core.company.edit']).toEqual({ key: 'core.company.edit', scope: 'company' })
  })

  it.fails('@id:companies-74-1 a key without the module prefix does not compile', async () => {
    const { defineActions } = await load()

    // @ts-expect-error the key lacks the `core.` prefix
    defineActions('core', { 'units.manage.x': 'inside-only' })
    // @ts-expect-error another module's prefix is not this module's
    defineActions('core', { 'ganado.animals.edit': 'unit-and-inside' })
    // @ts-expect-error the prefix alone with one part is not an action key
    defineActions('core', { 'core.units': 'inside-only' })
    // @ts-expect-error a scope that does not exist
    defineActions('core', { 'core.units.manage': 'everywhere' })
    expect(defineActions('core', {})).toEqual({})
  })
})
