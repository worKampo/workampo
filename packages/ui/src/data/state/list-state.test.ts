import { describe, expect, it } from 'vitest'
import { loadListState } from '../test-support/planned.test-support'
import { sampleConfig } from '../test-support/sample-list.test-support'

// Ticket #395: the table's state and the operations on it (patterns.md, Lists). `state/list-state.ts` does not
// exist yet, so each test is `it.fails` until T3 builds it.
const config = sampleConfig()

describe('defaultListState', () => {
  it.fails('is the list at rest: no search, the default sort, page 1, 50 rows, no filters, the columns off by default hidden', async () => {
    const { defaultListState } = await loadListState()

    expect(defaultListState(config)).toEqual({
      q: '',
      sort: 'name',
      page: 1,
      pageSize: 50,
      f: {},
      hidden: ['joined'],
    })
  })

  it.fails('takes the filters from `start`', async () => {
    const { defaultListState } = await loadListState()
    const state = defaultListState(sampleConfig({ start: { role: ['owner', 'admin'] } }))

    expect(state.f).toEqual({ role: ['owner', 'admin'] })
  })

  it.fails('takes the sort from the spec, descending included', async () => {
    const { defaultListState } = await loadListState()
    const spec = { ...config.spec, defaultSort: '-joined' }

    expect(defaultListState(sampleConfig({ spec })).sort).toBe('-joined')
  })

  it.fails('never hides a locked column, even one that is declared hidden', async () => {
    const { defaultListState } = await loadListState()
    const columns = config.columns.map((column) =>
      column.id === 'name' ? { ...column, hidden: true } : column,
    )

    expect(defaultListState(sampleConfig({ columns })).hidden).toEqual(['joined'])
  })

  it.fails('does not share its `f` with the config: changing the state leaves `start` alone', async () => {
    const { defaultListState } = await loadListState()
    const start = { role: ['owner'] }
    const state = defaultListState(sampleConfig({ start }))
    state.f.role?.push('admin')

    expect(start).toEqual({ role: ['owner'] })
  })
})

describe('nextSort', () => {
  it.fails('flips the direction of the sorted column, both ways', async () => {
    const { defaultListState, nextSort } = await loadListState()
    const first = nextSort(defaultListState(config), 'name')
    const second = nextSort(first, 'name')

    expect(first.sort).toBe('-name')
    expect(second.sort).toBe('name')
  })

  it.fails('starts another column ascending, whichever way the sorted one went', async () => {
    const { defaultListState, nextSort } = await loadListState()
    const descending = nextSort(defaultListState(config), 'name')

    expect(nextSort(defaultListState(config), 'role').sort).toBe('role')
    expect(nextSort(descending, 'role').sort).toBe('role')
  })

  it.fails('never leaves the list unsorted, however many clicks', async () => {
    const { defaultListState, nextSort } = await loadListState()
    let state = defaultListState(config)
    for (let click = 0; click < 5; click++) {
      state = nextSort(state, 'status')
      expect(state.sort).not.toBe('')
      expect(state.sort.replace(/^-/, '')).toBe('status')
    }
  })

  it.fails('goes back to page 1 and keeps everything else', async () => {
    const { defaultListState, nextSort } = await loadListState()
    const state = {
      ...defaultListState(config),
      page: 4,
      q: 'lu',
      f: { role: ['admin'] },
      pageSize: 25,
    }
    const next = nextSort(state, 'role')

    expect(next).toEqual({ ...state, sort: 'role', page: 1 })
  })

  it.fails('does not change the state it was given', async () => {
    const { defaultListState, nextSort } = await loadListState()
    const state = { ...defaultListState(config), page: 3 }
    nextSort(state, 'role')

    expect(state.page).toBe(3)
    expect(state.sort).toBe('name')
  })
})

describe('withSearch, withFilters, withPageSize and withPage', () => {
  it.fails('a search goes back to page 1', async () => {
    const { defaultListState, withSearch } = await loadListState()
    const state = { ...defaultListState(config), page: 3 }

    expect(withSearch(state, 'núria')).toEqual({ ...state, q: 'núria', page: 1 })
  })

  it.fails('a search keeps unicode and the spaces the person typed', async () => {
    const { defaultListState, withSearch } = await loadListState()

    expect(withSearch(defaultListState(config), ' 山田 Zoë ').q).toBe(' 山田 Zoë ')
  })

  it.fails('an empty search clears the search', async () => {
    const { defaultListState, withSearch } = await loadListState()

    expect(withSearch({ ...defaultListState(config), q: 'x' }, '').q).toBe('')
  })

  it.fails('the filters go back to page 1', async () => {
    const { defaultListState, withFilters } = await loadListState()
    const state = { ...defaultListState(config), page: 2 }

    expect(withFilters(state, { role: ['admin'] })).toEqual({
      ...state,
      f: { role: ['admin'] },
      page: 1,
    })
  })

  it.fails('the page size goes back to page 1', async () => {
    const { defaultListState, withPageSize } = await loadListState()
    const state = { ...defaultListState(config), page: 5 }

    expect(withPageSize(state, 100)).toEqual({ ...state, pageSize: 100, page: 1 })
  })

  it.fails('withPage changes only the page', async () => {
    const { defaultListState, withPage } = await loadListState()
    const state = { ...defaultListState(config), q: 'a' }

    expect(withPage(state, 3)).toEqual({ ...state, page: 3 })
  })
})

describe('toggleColumn', () => {
  it.fails('hides a shown column and shows it again', async () => {
    const { defaultListState, toggleColumn } = await loadListState()
    const hidden = toggleColumn(config, defaultListState(config), 'role')
    const shown = toggleColumn(config, hidden, 'role')

    expect([...hidden.hidden].sort()).toEqual(['joined', 'role'])
    expect(shown.hidden).toEqual(['joined'])
  })

  it.fails('shows a column that is off by default', async () => {
    const { defaultListState, toggleColumn } = await loadListState()

    expect(toggleColumn(config, defaultListState(config), 'joined').hidden).toEqual([])
  })

  it.fails('a locked column does not move: the first one by default, and one the config locks', async () => {
    const { defaultListState, toggleColumn } = await loadListState()
    const state = defaultListState(config)
    const locked = sampleConfig({
      columns: config.columns.map((column) =>
        column.id === 'status' ? { ...column, locked: true } : column,
      ),
    })

    expect(toggleColumn(config, state, 'name')).toEqual(state)
    expect(toggleColumn(locked, defaultListState(locked), 'status').hidden).toEqual(['joined'])
  })

  it.fails('an id that is not a column does not move anything', async () => {
    const { defaultListState, toggleColumn } = await loadListState()
    const state = defaultListState(config)

    expect(toggleColumn(config, state, 'nope')).toEqual(state)
  })

  it.fails('does not touch the page nor the rows asked for', async () => {
    const { defaultListState, toggleColumn } = await loadListState()
    const state = { ...defaultListState(config), page: 2 }

    expect(toggleColumn(config, state, 'role').page).toBe(2)
  })
})

describe('isListEdited', () => {
  it.fails('is false for the default state and true as soon as the search, sort, page size, filters or columns differ', async () => {
    const { defaultListState, isListEdited } = await loadListState()
    const rest = defaultListState(config)

    expect(isListEdited(config, rest)).toBe(false)
    expect(isListEdited(config, { ...rest, q: 'a' })).toBe(true)
    expect(isListEdited(config, { ...rest, sort: '-name' })).toBe(true)
    expect(isListEdited(config, { ...rest, sort: 'role' })).toBe(true)
    expect(isListEdited(config, { ...rest, pageSize: 25 })).toBe(true)
    expect(isListEdited(config, { ...rest, f: { role: ['admin'] } })).toBe(true)
    expect(isListEdited(config, { ...rest, hidden: [] })).toBe(true)
    expect(isListEdited(config, { ...rest, hidden: ['joined', 'role'] })).toBe(true)
  })

  it.fails('the order of the hidden columns and of the values does not make it edited', async () => {
    const { defaultListState, isListEdited } = await loadListState()
    const start = sampleConfig({ start: { role: ['owner', 'admin'] } })
    const rest = { ...defaultListState(start), f: { role: ['admin', 'owner'] } }

    expect(isListEdited(start, rest)).toBe(false)
  })

  it.fails('the filters of `start` are the default: clearing them is an edit', async () => {
    const { defaultListState, isListEdited } = await loadListState()
    const start = sampleConfig({ start: { role: ['owner'] } })

    expect(isListEdited(start, { ...defaultListState(start), f: {} })).toBe(true)
  })

  it.fails('a group with no values is the same as no group', async () => {
    const { defaultListState, isListEdited } = await loadListState()

    expect(isListEdited(config, { ...defaultListState(config), f: { role: [] } })).toBe(false)
  })
})

describe('activeFilterCount', () => {
  it.fails('counts every value chosen, across groups', async () => {
    const { activeFilterCount } = await loadListState()

    expect(activeFilterCount(config, {})).toBe(0)
    expect(activeFilterCount(config, { role: ['admin'] })).toBe(1)
    expect(activeFilterCount(config, { role: ['admin', 'owner'], status: ['off'] })).toBe(3)
  })

  it.fails('the default of a single group does not count, its other values do', async () => {
    const { activeFilterCount } = await loadListState()

    expect(activeFilterCount(config, { period: ['30d'] })).toBe(0)
    expect(activeFilterCount(config, { period: ['7d'] })).toBe(1)
    expect(activeFilterCount(config, { period: ['30d'], role: ['admin'] })).toBe(1)
  })

  it.fails('ignores a group the list does not filter by and empty groups', async () => {
    const { activeFilterCount } = await loadListState()

    expect(activeFilterCount(config, { nope: ['x'], role: [] })).toBe(0)
  })
})
