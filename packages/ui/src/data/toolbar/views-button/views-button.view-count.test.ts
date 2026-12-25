import { expect, it } from 'vitest'
import { resolveListConfig } from '../../config/list-config-defaults/list-config-defaults'
import { baseState, COUNTS } from '../../test-support/ui/_shared/sample.test-support'
import { viewsConfig } from '../../test-support/ui/_shared/sample-views.test-support'
import { viewCount } from './views-button.view-count'

const all = { id: 'all', label: 'Todos', set: {} }
const off = { id: 'off', label: 'De baja', set: { active: ['no'] } }
const figure = { ...all, fig: 'Todos' }
const known = { counts: COUNTS, total: 6 }
const config = resolveListConfig(viewsConfig())

it('#396 a view counts what the server counts of its one group, and the whole the total', async () => {
  const state = baseState()

  expect(viewCount(config, { view: off, state, ...known })).toBe(2)
  expect(viewCount(config, { view: all, state, ...known })).toBe(6)
})

it('#396 its own `value` wins, even before the answer arrives', async () => {
  const view = { ...off, value: 9 }

  expect(viewCount(config, { view, state: baseState() })).toBe(9)
  expect(viewCount(config, { view: off, state: baseState() })).toBeUndefined()
})

it('#396 a list narrowed by a search or another group tells no count of a view', async () => {
  for (const state of [baseState({ q: 'ana' }), baseState({ f: { role: ['owner'] } })]) {
    expect(viewCount(config, { view: off, state, ...known })).toBeUndefined()
    expect(viewCount(config, { view: all, state, ...known })).toBeUndefined()
    expect(viewCount(config, { view: figure, state, ...known })).toBeUndefined()
  }
})

it('#396 the current view does not hide its own count', async () => {
  const state = baseState({ view: 'off', f: { active: ['no'] } })

  expect(viewCount(config, { view: off, state, counts: COUNTS, total: 2 })).toBe(2)
})

it('#396 two groups at once, a group with no counts and a list read by cursor tell none', async () => {
  const state = baseState()
  const both = { ...off, set: { active: ['no'], role: ['admin'] } }
  const cursor = resolveListConfig(viewsConfig({ pager: { more: true } }))

  expect(viewCount(config, { view: both, state, ...known })).toBeUndefined()
  expect(viewCount(config, { view: off, state, counts: {}, total: 6 })).toBeUndefined()
  expect(viewCount(cursor, { view: all, state, ...known })).toBeUndefined()
  expect(viewCount(cursor, { view: figure, state, ...known })).toBeUndefined()
})
