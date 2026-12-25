import { describe, expect, it } from 'vitest'
import type { ListConfig } from '../../config/_shared/list-config'
import { type SampleRow, sampleConfig } from '../../test-support/_shared/sample-list.test-support'
import {
  MINE,
  type Snapshot,
  savedConfig,
  savedView,
} from '../../test-support/_shared/saved-views.test-support'
import { currentView, defaultListState, isListEdited, viewNamed, viewState } from './list-state'

// Ticket #356: a saved view is the table as the person left it, without what the table no longer has.
const mineOf = (config: ListConfig<SampleRow>) =>
  viewState(
    config,
    config.views?.find((view) => view.id === 'mine'),
  )

const opened = (over: Partial<Snapshot> = {}, config: Partial<ListConfig<SampleRow>> = {}) =>
  mineOf(savedConfig(over, config))

describe('viewState of a saved view', () => {
  it('@id:companies-356-1 is its snapshot, on page 1, and names the view', async () => {
    expect(opened()).toEqual({ view: 'mine', page: 1, ...MINE })
  })

  it('@id:companies-356-1 an empty snapshot is not the table’s defaults: a column hidden by default is shown', async () => {
    expect(opened({ hidden: [], f: {}, q: '' })).toMatchObject({ hidden: [], f: {}, q: '' })
  })

  it('@id:companies-356-1 does not share its lists with the view: changing the state leaves the view alone', async () => {
    const config = savedConfig()
    const before = structuredClone({ view: 'mine', page: 1, ...MINE })
    const state = mineOf(config)
    state.f.role?.push('member')
    state.hidden.push('role')

    expect(mineOf(config)).toEqual(before)
  })

  it('@id:companies-356-7 drops the values that are no option, and applies the rest', async () => {
    const state = opened({ f: { role: ['ghost', 'admin'], status: ['gone'] } })

    expect(state.f.role).toEqual(['admin'])
    expect(state.f.status ?? []).toEqual([])
    expect(state).toMatchObject({ q: MINE.q, sort: MINE.sort, hidden: MINE.hidden, pageSize: 25 })
  })

  it('@id:companies-356-7 keeps a value that is no option when its group names it', async () => {
    const filters = (sampleConfig().filters ?? []).map((group) => ({
      ...group,
      nameOf: (value: string) => (value === 'ghost' ? 'Otro' : undefined),
    }))

    expect(opened({ f: { role: ['ghost', 'admin', 'gone'] } }, { filters }).f).toEqual({
      role: ['ghost', 'admin'],
    })
  })

  it('@id:companies-356-7 drops the search of a table that no longer has one, which nobody could clear', async () => {
    const { search: _, ...config } = savedConfig()

    expect(mineOf(config)).toMatchObject({ q: '', sort: MINE.sort })
  })

  it('@id:companies-356-7 drops a group the table no longer has', async () => {
    expect(opened({ f: { team: ['a'], role: ['admin'] } }).f).toEqual({ role: ['admin'] })
  })

  it('@id:companies-356-7 drops a hidden column the table no longer has, and never hides a locked one', async () => {
    expect(opened({ hidden: ['ghost', 'notes', 'name'] }).hidden).toEqual(['notes'])
  })

  for (const sort of ['ghost', '-ghost', 'notes', ''])
    it(`@id:companies-356-7 the order «${sort}», which the table does not have, is the table’s own`, async () => {
      expect(opened({ sort })).toMatchObject({ view: 'mine', sort: 'name', q: MINE.q })
    })

  for (const pageSize of [30, 0, -25, 1000])
    it(`@id:companies-356-7 a page size of ${pageSize} is 50`, async () => {
      expect(opened({ pageSize })).toMatchObject({ view: 'mine', pageSize: 50, q: MINE.q })
    })
})

describe('the home view with saved ones', () => {
  it('@id:companies-356-4 a saved view is offered but is never the home one, not even when it is named or alone', async () => {
    const alone = savedView({ id: 'mine', label: 'Mía', saved: MINE })

    for (const config of [
      savedConfig(),
      savedConfig({}, { startView: 'mine' }),
      sampleConfig({ views: [alone] }),
    ]) {
      const home = defaultListState(config)
      expect(home).toMatchObject({ q: '', sort: 'name', pageSize: 50, f: {}, hidden: ['joined'] })
      expect(home.view).toBeUndefined()
      expect(currentView(config, home)?.label).toBe('Todos los miembros')
      expect(currentView(config, { ...home, view: 'mine' })?.id).toBe('mine')
    }
  })
})

describe('isListEdited on a saved view', () => {
  it('@id:companies-356-3 is false as it was saved and on another page, and true as soon as anything differs', async () => {
    const config = savedConfig()
    const rest = mineOf(config)

    expect(isListEdited(config, rest)).toBe(false)
    expect(isListEdited(config, { ...rest, page: 3 })).toBe(false)
    for (const change of [
      { q: '' },
      { sort: 'name' },
      { pageSize: 50 },
      { hidden: ['joined'] },
      { f: {} },
      { f: { ...MINE.f, role: ['admin'] } },
    ])
      expect(isListEdited(config, { ...rest, ...change })).toBe(true)
  })

  it('@id:companies-356-3 the order of its values and columns does not make it edited', async () => {
    const config = savedConfig({ hidden: ['notes', 'joined'] })
    const rest = mineOf(config)
    const f = { status: ['active'], role: ['owner', 'admin'] }

    expect(isListEdited(config, { ...rest, f, hidden: ['joined', 'notes'] })).toBe(false)
  })

  it('@id:companies-356-7 a view with parts that no longer exist opens with no changes', async () => {
    const config = savedConfig({
      f: { role: ['ghost', 'admin'], team: ['a'] },
      hidden: ['ghost'],
      sort: 'ghost',
      pageSize: 30,
    })
    const rest = mineOf(config)

    expect(rest).toMatchObject({ view: 'mine', q: MINE.q })
    expect(isListEdited(config, rest)).toBe(false)
  })
})

describe('viewNamed with saved views', () => {
  it('@id:companies-356-1 the button shows the name at home too, as soon as there is a saved view', async () => {
    const [first, second] = savedConfig().views ?? []
    const none = sampleConfig({ views: [first, second].filter((view) => view !== undefined) })
    const config = savedConfig()

    expect(viewNamed(none, defaultListState(none))).toBe(false)
    expect(viewNamed(config, defaultListState(config))).toBe(true)
    expect(viewNamed(config, mineOf(config))).toBe(true)
  })
})
