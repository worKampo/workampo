import { describe, expect, it } from 'vitest'
import {
  defineList,
  LIST_PAGE,
  LIST_SEARCH_MAX_LENGTH,
  type ListSpec,
  listCounts,
  listQueryParams,
  parseListQuery,
  resolveListQuery,
} from './list-query'

const members = defineList({
  sortable: ['name', 'role'],
  defaultSort: 'name',
  search: true,
  filters: {
    role: { options: ['owner', 'admin', 'member'] },
    status: { options: ['active', 'invited'], single: { default: 'active' } },
    tag: {},
  },
})

const plain = defineList({ sortable: ['name'], defaultSort: '-name', search: false, filters: {} })

const parsed = (raw: Record<string, string | string[] | undefined>, spec: ListSpec = members) => {
  const result = parseListQuery(spec, raw)
  if (!result.ok) throw new Error(`refused ${result.field}`)
  return result.query
}

const refusedField = (
  raw: Record<string, string | string[] | undefined>,
  spec: ListSpec = members,
) => {
  const result = parseListQuery(spec, raw)
  return result.ok ? undefined : result.field
}

describe('LIST_PAGE', () => {
  it('holds the generic defaults', () => {
    expect(LIST_PAGE).toEqual({ page: 1, pageSize: 50, maxPageSize: 100 })
    expect(LIST_SEARCH_MAX_LENGTH).toBe(100)
  })
})

describe('defineList', () => {
  it('returns the spec as given', () => {
    const spec = { sortable: ['name'], defaultSort: '-name', search: true, filters: {} } as const
    expect(defineList(spec)).toBe(spec)
  })

  it('throws when the default sort column is not sortable', () => {
    expect(() =>
      defineList({ sortable: ['name'], defaultSort: '-age', search: false, filters: {} }),
    ).toThrow()
  })

  it('throws when sortable is empty', () => {
    expect(() =>
      defineList({ sortable: [], defaultSort: 'name', search: false, filters: {} }),
    ).toThrow()
  })

  it('throws when a single default is not in the options', () => {
    expect(() =>
      defineList({
        sortable: ['name'],
        defaultSort: 'name',
        search: false,
        filters: { status: { options: ['a', 'b'], single: { default: 'c' } } },
      }),
    ).toThrow()
  })

  it('accepts a single group without options', () => {
    expect(() =>
      defineList({
        sortable: ['name'],
        defaultSort: 'name',
        search: false,
        filters: { status: { single: { default: 'c' } } },
      }),
    ).not.toThrow()
  })
})

describe('parseListQuery defaults', () => {
  it('gives the defaults for an empty query', () => {
    expect(parsed({})).toEqual({
      page: 1,
      pageSize: 50,
      q: '',
      sort: 'name',
      filters: { status: ['active'] },
    })
  })

  it('ignores keys outside the contract', () => {
    expect(parsed({ userId: 'x', foo: ['a', 'b'] })).toEqual(parsed({}))
  })
})

describe('parseListQuery page and pageSize', () => {
  it('takes digits from 1', () => {
    const query = parsed({ page: '3', pageSize: '20' })
    expect([query.page, query.pageSize]).toEqual([3, 20])
  })

  it('refuses anything but digits from 1', () => {
    for (const value of ['', ' 1', '1e3', '0x10', '0', '-1', '1.5', '01', 'a'])
      expect(refusedField({ page: value }), value).toBe('page')
    for (const value of ['', '0', '1e3', '-5'])
      expect(refusedField({ pageSize: value }), value).toBe('pageSize')
  })

  it('refuses a page that is not a safe integer', () => {
    expect(refusedField({ page: '9007199254740993' })).toBe('page')
  })

  it('caps pageSize at the maximum', () => {
    expect(parsed({ pageSize: '101' }).pageSize).toBe(100)
    expect(parsed({ pageSize: '99999999999999999999999' }).pageSize).toBe(100)
  })
})

describe('parseListQuery q', () => {
  it('trims and treats empty as no search', () => {
    expect(parsed({ q: '  acme ' }).q).toBe('acme')
    expect(parsed({ q: '   ' }).q).toBe('')
  })

  it('refuses over 100 characters, after trimming', () => {
    expect(parsed({ q: ` ${'a'.repeat(100)} ` }).q).toBe('a'.repeat(100))
    expect(refusedField({ q: 'a'.repeat(101) })).toBe('q')
  })

  it('refuses a search on a list without search, but not an empty one', () => {
    expect(refusedField({ q: 'x' }, plain)).toBe('q')
    expect(parsed({ q: ' ' }, plain).q).toBe('')
  })
})

describe('parseListQuery sort', () => {
  it('empty or absent is the default, which may be descending', () => {
    expect(parsed({ sort: '' }).sort).toBe('name')
    expect(parsed({}, plain).sort).toBe('-name')
  })

  it('takes a sortable column, ascending or descending', () => {
    expect(parsed({ sort: 'role' }).sort).toBe('role')
    expect(parsed({ sort: '-role' }).sort).toBe('-role')
  })

  it('refuses a column that is not sortable, and odd forms', () => {
    for (const value of ['age', '-age', '--name', '+name', ' name', 'name,role', '-'])
      expect(refusedField({ sort: value }), value).toBe('sort')
  })
})

describe('parseListQuery filters', () => {
  it('splits, trims, drops empty items and removes duplicates', () => {
    expect(parsed({ 'f.role': ' admin, ,owner,admin,' }).filters.role).toEqual(['admin', 'owner'])
  })

  it('holds only the groups with a value', () => {
    expect(parsed({ 'f.role': ' , ' }).filters).toEqual({ status: ['active'] })
    expect(parsed({ 'f.tag': 'x' }).filters.tag).toEqual(['x'])
  })

  it('refuses an undeclared group, naming the key', () => {
    expect(refusedField({ 'f.nope': 'x' })).toBe('f.nope')
    expect(refusedField({ 'f.x': 'x' }, plain)).toBe('f.x')
    expect(refusedField({ 'f.toString': 'x' })).toBe('f.toString')
  })

  it('refuses a value outside the options', () => {
    expect(refusedField({ 'f.role': 'admin,root' })).toBe('f.role')
  })

  it('a single group takes at most one value and defaults when empty', () => {
    expect(parsed({ 'f.status': 'invited' }).filters.status).toEqual(['invited'])
    expect(parsed({ 'f.status': '' }).filters.status).toEqual(['active'])
    expect(parsed({ 'f.status': 'invited,invited' }).filters.status).toEqual(['invited'])
    expect(refusedField({ 'f.status': 'active,invited' })).toBe('f.status')
  })
})

describe('parseListQuery contract keys given twice', () => {
  it('refuses each one given as an array', () => {
    for (const key of ['page', 'pageSize', 'q', 'sort', 'f.role'])
      expect(refusedField({ [key]: ['a', 'b'] }), key).toBe(key)
  })
})

describe('resolveListQuery', () => {
  it('fills every default', () => {
    expect(resolveListQuery(members)).toEqual(parsed({}))
  })

  it('keeps what is given, capping pageSize and applying single defaults', () => {
    const query = resolveListQuery(members, {
      page: 2,
      pageSize: 500,
      q: 'a',
      sort: '-role',
      filters: { role: ['admin'], status: [] },
    })
    expect(query).toEqual({
      page: 2,
      pageSize: 100,
      q: 'a',
      sort: '-role',
      filters: { role: ['admin'], status: ['active'] },
    })
  })

  it('uses the default sort when it is empty', () => {
    expect(resolveListQuery(members, { sort: '' }).sort).toBe('name')
  })
})

describe('listQueryParams', () => {
  it('always sends page, pageSize and sort; q and filters only when set', () => {
    expect(listQueryParams(resolveListQuery(plain))).toEqual({
      page: '1',
      pageSize: '50',
      sort: '-name',
    })
    expect(
      listQueryParams(
        resolveListQuery(members, { q: 'a', filters: { role: ['admin', 'owner'], tag: [] } }),
      ),
    ).toEqual({
      page: '1',
      pageSize: '50',
      sort: 'name',
      q: 'a',
      'f.role': 'admin,owner',
      'f.status': 'active',
    })
  })

  it('round trips through parseListQuery', () => {
    const query = resolveListQuery(members, {
      page: 4,
      q: 'a, b',
      sort: '-role',
      filters: { role: ['member', 'admin'], status: ['invited'], tag: ['x'] },
    })
    expect(parsed(listQueryParams(query))).toEqual(query)
  })
})

describe('listCounts', () => {
  it('gives every declared option, 0 when absent, and keeps values of a group without options', () => {
    expect(
      listCounts(members, {
        role: [{ value: 'admin', count: 3 }],
        tag: [
          { value: 'x', count: 2 },
          { value: 'y', count: 1 },
        ],
      }),
    ).toEqual({
      role: { owner: 0, admin: 3, member: 0 },
      status: { active: 0, invited: 0 },
      tag: { x: 2, y: 1 },
    })
  })

  it('ignores values outside the options and gives {} for a list with no groups', () => {
    expect(listCounts(members, { role: [{ value: 'root', count: 9 }] }).role).toEqual({
      owner: 0,
      admin: 0,
      member: 0,
    })
    expect(listCounts(plain, {})).toEqual({})
  })
})
