import { describe, expect, it } from 'vitest'
import { sampleConfig } from '../../test-support/_shared/sample-list.test-support'
import { defaultListState } from '../list-state/list-state'
import { listStateFromSearch, listStateToSearch } from './list-url'

// Ticket #395, «URL»: q=, sort=, pageSize=, cols=, f.<group>=, defaults left out.
const config = sampleConfig()
const rest = { q: '', sort: 'name', page: 1, pageSize: 50, f: {}, hidden: ['joined'] }

describe('listStateToSearch', () => {
  it('writes nothing for the list at rest', async () => {
    expect(listStateToSearch(config, defaultListState(config))).toEqual({})
  })

  it('never writes the default sort, writes any other one, descending with its minus', async () => {
    expect(listStateToSearch(config, { ...rest, sort: 'name' })).not.toHaveProperty('sort')
    expect(listStateToSearch(config, { ...rest, sort: '-name' })).toEqual({ sort: '-name' })
    expect(listStateToSearch(config, { ...rest, sort: 'role' })).toEqual({ sort: 'role' })
  })

  it('a default sort that is descending is the one left out', async () => {
    const other = sampleConfig({ spec: { ...config.spec, defaultSort: '-joined' } })

    expect(listStateToSearch(other, { ...rest, sort: '-joined' })).toEqual({})
    expect(listStateToSearch(other, { ...rest, sort: 'joined' })).toEqual({ sort: 'joined' })
  })

  it('writes the search, the page and the page size when they are not the default', async () => {
    expect(listStateToSearch(config, { ...rest, q: 'núria 山田', page: 2, pageSize: 25 })).toEqual({
      q: 'núria 山田',
      page: '2',
      pageSize: '25',
    })
  })

  it('writes `cols` as the shown columns, comma separated, only when they differ from the default', async () => {
    expect(listStateToSearch(config, { ...rest, hidden: ['joined', 'role'] })).toEqual({
      cols: 'name,status,notes',
    })
    expect(listStateToSearch(config, { ...rest, hidden: [] })).toEqual({
      cols: 'name,role,status,joined,notes',
    })
  })

  it('writes each filter group as f.<group>, values comma separated, none for an empty group', async () => {
    expect(
      listStateToSearch(config, { ...rest, f: { status: ['active', 'off'], role: ['admin'] } }),
    ).toEqual({
      'f.role': 'admin',
      'f.status': 'active,off',
    })
    expect(listStateToSearch(config, { ...rest, f: { role: [] } })).toEqual({})
  })

  it('leaves out the default of a single group and writes another value', async () => {
    expect(listStateToSearch(config, { ...rest, f: { period: ['30d'] } })).toEqual({})
    expect(listStateToSearch(config, { ...rest, f: { period: ['7d'] } })).toEqual({
      'f.period': '7d',
    })
  })

  it('leaves out the filters of `start` and writes an empty value when the person cleared them', async () => {
    const started = sampleConfig({ start: { role: ['owner'] } })

    expect(listStateToSearch(started, { ...rest, f: { role: ['owner'] } })).toEqual({})
    expect(listStateToSearch(started, { ...rest, f: {} })).toEqual({ 'f.role': '' })
  })

  it("keeps the keys in order: q, sort, page, pageSize, cols, then the groups in the config's order", async () => {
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

  it('writes only strings', async () => {
    const search = listStateToSearch(config, { ...rest, page: 4, pageSize: 25 })

    expect(Object.values(search).every((value) => typeof value === 'string')).toBe(true)
  })
})

describe('listStateFromSearch', () => {
  it('an empty search is the list at rest', async () => {
    expect(listStateFromSearch(config, {})).toEqual(defaultListState(config))
  })

  it('reads q, sort, page and pageSize', async () => {
    const state = listStateFromSearch(config, {
      q: 'Zoë',
      sort: '-role',
      page: '3',
      pageSize: '100',
    })

    expect(state).toMatchObject({ q: 'Zoë', sort: '-role', page: 3, pageSize: 100 })
  })

  it('reads cols as the shown columns: the rest are hidden, a locked one never is', async () => {
    expect(listStateFromSearch(config, { cols: 'name,joined' }).hidden.sort()).toEqual([
      'notes',
      'role',
      'status',
    ])
    expect(listStateFromSearch(config, { cols: 'role' }).hidden).not.toContain('name')
  })

  it('reads f.<group> with its values, only the ones the group offers', async () => {
    const state = listStateFromSearch(config, { 'f.role': 'admin,owner,ghost', 'f.status': 'off' })

    expect(state.f).toEqual({ role: ['admin', 'owner'], status: ['off'] })
  })

  it('keeps a value that is no option when the group names it', async () => {
    const named = {
      ...config,
      filters: (config.filters ?? []).map((group) => ({
        ...group,
        nameOf: (value: string) => (value === 'ghost' ? 'Otro' : undefined),
      })),
    }

    expect(listStateFromSearch(named, { 'f.role': 'admin,ghost,,other' }).f.role).toEqual([
      'admin',
      'ghost',
    ])
  })

  it('a group with a maximum keeps the first ones', async () => {
    const few = {
      ...config,
      filters: (config.filters ?? []).map((group) => ({
        ...group,
        nameOf: (value: string) => value,
        max: { values: 2, text: '' },
      })),
    }

    expect(listStateFromSearch(few, { 'f.role': 'a,a,b,c' }).f.role).toEqual(['a', 'b'])
  })

  it('a single group keeps one value', async () => {
    expect(listStateFromSearch(config, { 'f.period': '7d,90d' }).f.period).toHaveLength(1)
  })

  it('ignores what is unknown instead of failing: sort, columns, values, sizes, pages, groups and other params', async () => {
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

  it('ignores a page that is not a positive whole number', async () => {
    for (const page of ['-2', '1.5', 'abc', '', '1e3', '0x10']) {
      expect(listStateFromSearch(config, { page }).page).toBe(1)
    }
  })

  it('ignores values that are not strings (an array, a number, undefined, null)', async () => {
    const state = listStateFromSearch(config, {
      q: ['a', 'b'],
      sort: 5,
      pageSize: undefined,
      'f.role': null,
      cols: {},
    })

    expect(state).toEqual(defaultListState(config))
  })

  it('reads an empty f.<group> as the person clearing the filters of `start`', async () => {
    const started = sampleConfig({ start: { role: ['owner'] } })

    expect(listStateFromSearch(started, {}).f).toEqual({ role: ['owner'] })
    expect(listStateFromSearch(started, { 'f.role': '' }).f).toEqual({})
  })

  it('reads a number the router already turned into one', async () => {
    expect(listStateFromSearch(config, { pageSize: 100, q: 42 })).toMatchObject({
      pageSize: 100,
      q: '42',
    })
  })

  it('reads the search as it came, unicode and spaces included', async () => {
    expect(listStateFromSearch(config, { q: ' 山田 Ångström ñ ' }).q).toBe(' 山田 Ångström ñ ')
  })
})

describe('the URL round trip', () => {
  it('a state written and read back is the same state', async () => {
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

  it('the list at rest, and a state that only clears the start filters, come back the same', async () => {
    const started = sampleConfig({ start: { role: ['owner'] } })
    const cleared = { ...defaultListState(started), f: {} }

    expect(
      listStateFromSearch(config, listStateToSearch(config, defaultListState(config))),
    ).toEqual(defaultListState(config))
    expect(listStateFromSearch(started, listStateToSearch(started, cleared))).toEqual(cleared)
  })
})

describe('the view in the URL (#396)', () => {
  const config = sampleConfig({
    views: [
      { id: 'all', label: 'Todos', set: {} },
      { id: 'off', label: 'De baja', set: { status: ['off'] } },
    ],
  })

  it('writes `view` only away from home, and only what differs from it', async () => {
    const home = defaultListState(config)
    const off = { ...home, view: 'off', f: { status: ['off'] } }

    expect(listStateToSearch(config, home)).toEqual({})
    expect(listStateToSearch(config, off)).toEqual({ view: 'off' })
    expect(listStateToSearch(config, { ...off, f: {} })).toEqual({ view: 'off', 'f.status': '' })
  })

  it('reads the view first, and what the rest changes of it', async () => {
    const home = defaultListState(config)

    expect(listStateFromSearch(config, { view: 'off', q: 'ana' })).toEqual({
      ...home,
      view: 'off',
      q: 'ana',
      f: { status: ['off'] },
    })
    expect(listStateFromSearch(config, { view: 'nope' })).toEqual(home)
    expect(listStateFromSearch(config, { view: 'all' })).toEqual(home)
  })

  it('keeps a value with a comma or a percent sign whole', async () => {
    const kind = { id: 'role', label: 'Tipo', options: [{ value: 'a, 5%2C', label: 'a' }] }
    const free = sampleConfig({ filters: [kind] })
    const state = { ...defaultListState(free), f: { role: ['a, 5%2C'] } }

    expect(listStateFromSearch(free, listStateToSearch(free, state)).f).toEqual(state.f)
  })
})
