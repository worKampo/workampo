import { describe, expect, it } from 'vitest'
import { loadListState, loadListUrl } from '../test-support/planned.test-support'
import { sampleConfig } from '../test-support/sample-list.test-support'

// Ticket #395, «URL»: q=, sort=, pageSize=, cols=, f.<group>=, defaults left out. `state/list-url.ts` does not
// exist yet, so each test is `it.fails` until T3 builds it.
const config = sampleConfig()
const rest = { q: '', sort: 'name', page: 1, pageSize: 50, f: {}, hidden: ['joined'] }

describe('listStateToSearch', () => {
  it.fails('writes nothing for the list at rest', async () => {
    const { listStateToSearch } = await loadListUrl()
    const { defaultListState } = await loadListState()

    expect(listStateToSearch(config, defaultListState(config))).toEqual({})
  })

  it.fails('never writes the default sort, writes any other one, descending with its minus', async () => {
    const { listStateToSearch } = await loadListUrl()

    expect(listStateToSearch(config, { ...rest, sort: 'name' })).not.toHaveProperty('sort')
    expect(listStateToSearch(config, { ...rest, sort: '-name' })).toEqual({ sort: '-name' })
    expect(listStateToSearch(config, { ...rest, sort: 'role' })).toEqual({ sort: 'role' })
  })

  it.fails('a default sort that is descending is the one left out', async () => {
    const { listStateToSearch } = await loadListUrl()
    const other = sampleConfig({ spec: { ...config.spec, defaultSort: '-joined' } })

    expect(listStateToSearch(other, { ...rest, sort: '-joined' })).toEqual({})
    expect(listStateToSearch(other, { ...rest, sort: 'joined' })).toEqual({ sort: 'joined' })
  })

  it.fails('writes the search, the page and the page size when they are not the default', async () => {
    const { listStateToSearch } = await loadListUrl()

    expect(listStateToSearch(config, { ...rest, q: 'núria 山田', page: 2, pageSize: 25 })).toEqual({
      q: 'núria 山田',
      page: '2',
      pageSize: '25',
    })
  })

  it.fails('writes `cols` as the shown columns, comma separated, only when they differ from the default', async () => {
    const { listStateToSearch } = await loadListUrl()

    expect(listStateToSearch(config, { ...rest, hidden: ['joined', 'role'] })).toEqual({
      cols: 'name,status,notes',
    })
    expect(listStateToSearch(config, { ...rest, hidden: [] })).toEqual({
      cols: 'name,role,status,joined,notes',
    })
  })

  it.fails('writes each filter group as f.<group>, values comma separated, none for an empty group', async () => {
    const { listStateToSearch } = await loadListUrl()

    expect(
      listStateToSearch(config, { ...rest, f: { status: ['active', 'off'], role: ['admin'] } }),
    ).toEqual({
      'f.role': 'admin',
      'f.status': 'active,off',
    })
    expect(listStateToSearch(config, { ...rest, f: { role: [] } })).toEqual({})
  })

  it.fails('leaves out the default of a single group and writes another value', async () => {
    const { listStateToSearch } = await loadListUrl()

    expect(listStateToSearch(config, { ...rest, f: { period: ['30d'] } })).toEqual({})
    expect(listStateToSearch(config, { ...rest, f: { period: ['7d'] } })).toEqual({
      'f.period': '7d',
    })
  })

  it.fails('leaves out the filters of `start` and writes an empty value when the person cleared them', async () => {
    const { listStateToSearch } = await loadListUrl()
    const started = sampleConfig({ start: { role: ['owner'] } })

    expect(listStateToSearch(started, { ...rest, f: { role: ['owner'] } })).toEqual({})
    expect(listStateToSearch(started, { ...rest, f: {} })).toEqual({ 'f.role': '' })
  })

  it.fails("keeps the keys in order: q, sort, page, pageSize, cols, then the groups in the config's order", async () => {
    const { listStateToSearch } = await loadListUrl()
    const search = listStateToSearch(config, {
      q: 'a',
      sort: '-role',
      page: 3,
      pageSize: 100,
      f: { period: ['90d'], status: ['off'], role: ['admin'] },
      hidden: [],
    })

    expect(Object.keys(search)).toEqual([
      'q',
      'sort',
      'page',
      'pageSize',
      'cols',
      'f.role',
      'f.status',
      'f.period',
    ])
  })

  it.fails('writes only strings', async () => {
    const { listStateToSearch } = await loadListUrl()
    const search = listStateToSearch(config, { ...rest, page: 4, pageSize: 25 })

    expect(Object.values(search).every((value) => typeof value === 'string')).toBe(true)
  })
})

describe('listStateFromSearch', () => {
  it.fails('an empty search is the list at rest', async () => {
    const { listStateFromSearch } = await loadListUrl()
    const { defaultListState } = await loadListState()

    expect(listStateFromSearch(config, {})).toEqual(defaultListState(config))
  })

  it.fails('reads q, sort, page and pageSize', async () => {
    const { listStateFromSearch } = await loadListUrl()
    const state = listStateFromSearch(config, {
      q: 'Zoë',
      sort: '-role',
      page: '3',
      pageSize: '100',
    })

    expect(state).toMatchObject({ q: 'Zoë', sort: '-role', page: 3, pageSize: 100 })
  })

  it.fails('reads cols as the shown columns: the rest are hidden, a locked one never is', async () => {
    const { listStateFromSearch } = await loadListUrl()

    expect(listStateFromSearch(config, { cols: 'name,joined' }).hidden.sort()).toEqual([
      'notes',
      'role',
      'status',
    ])
    expect(listStateFromSearch(config, { cols: 'role' }).hidden).not.toContain('name')
  })

  it.fails('reads f.<group> with its values, only the ones the group offers', async () => {
    const { listStateFromSearch } = await loadListUrl()
    const state = listStateFromSearch(config, { 'f.role': 'admin,owner,ghost', 'f.status': 'off' })

    expect(state.f).toEqual({ role: ['admin', 'owner'], status: ['off'] })
  })

  it.fails('a single group keeps one value', async () => {
    const { listStateFromSearch } = await loadListUrl()

    expect(listStateFromSearch(config, { 'f.period': '7d,90d' }).f.period).toHaveLength(1)
  })

  it.fails('ignores what is unknown instead of failing: sort, columns, values, sizes, pages, groups and other params', async () => {
    const { listStateFromSearch } = await loadListUrl()
    const { defaultListState } = await loadListState()
    const state = listStateFromSearch(config, {
      sort: 'ghost',
      cols: 'ghost',
      'f.role': 'ghost',
      'f.ghost': 'x',
      pageSize: '30',
      page: '0',
      view: 'all',
      utm: 'x',
    })

    expect(state).toEqual(defaultListState(config))
  })

  it.fails('ignores a page that is not a positive whole number', async () => {
    const { listStateFromSearch } = await loadListUrl()

    for (const page of ['-2', '1.5', 'abc', '', '1e3', '0x10']) {
      expect(listStateFromSearch(config, { page }).page).toBe(1)
    }
  })

  it.fails('ignores values that are not strings (an array, a number, undefined, null)', async () => {
    const { listStateFromSearch } = await loadListUrl()
    const { defaultListState } = await loadListState()
    const state = listStateFromSearch(config, {
      q: ['a', 'b'],
      sort: 5,
      pageSize: undefined,
      'f.role': null,
      cols: {},
    })

    expect(state).toEqual(defaultListState(config))
  })

  it.fails('reads an empty f.<group> as the person clearing the filters of `start`', async () => {
    const { listStateFromSearch } = await loadListUrl()
    const started = sampleConfig({ start: { role: ['owner'] } })

    expect(listStateFromSearch(started, {}).f).toEqual({ role: ['owner'] })
    expect(listStateFromSearch(started, { 'f.role': '' }).f).toEqual({})
  })

  it.fails('reads the search as it came, unicode and spaces included', async () => {
    const { listStateFromSearch } = await loadListUrl()

    expect(listStateFromSearch(config, { q: ' 山田 Ångström ñ ' }).q).toBe(' 山田 Ångström ñ ')
  })
})

describe('the URL round trip', () => {
  it.fails('a state written and read back is the same state', async () => {
    const { listStateFromSearch, listStateToSearch } = await loadListUrl()
    const state = {
      q: 'núria 山田',
      sort: '-status',
      page: 4,
      pageSize: 25,
      f: { role: ['admin', 'owner'], status: ['invited'], period: ['7d'] },
      hidden: ['role', 'notes'],
    }

    expect(listStateFromSearch(config, listStateToSearch(config, state))).toEqual(state)
  })

  it.fails('the list at rest, and a state that only clears the start filters, come back the same', async () => {
    const { listStateFromSearch, listStateToSearch } = await loadListUrl()
    const { defaultListState } = await loadListState()
    const started = sampleConfig({ start: { role: ['owner'] } })
    const cleared = { ...defaultListState(started), f: {} }

    expect(
      listStateFromSearch(config, listStateToSearch(config, defaultListState(config))),
    ).toEqual(defaultListState(config))
    expect(listStateFromSearch(started, listStateToSearch(started, cleared))).toEqual(cleared)
  })
})
