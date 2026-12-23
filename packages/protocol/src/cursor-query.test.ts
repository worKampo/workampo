import { describe, expect, it } from 'vitest'
import { parseCursorQuery } from './cursor-query'
import { defineList } from './list-query'

const entries = defineList({
  sortable: ['createdAt'],
  defaultSort: '-createdAt',
  search: false,
  filters: { area: {}, action: {} },
})

const refusedField = (raw: Record<string, string | string[] | undefined>) => {
  const result = parseCursorQuery(entries, raw)
  return result.ok ? undefined : result.field
}

describe('parseCursorQuery', () => {
  it('gives the first page with the list defaults when the query is empty', () => {
    expect(parseCursorQuery(entries, {})).toEqual({
      ok: true,
      query: { pageSize: 50, sort: '-createdAt', filters: {}, cursor: null },
    })
  })

  it('reads the cursor as it came, with the page size capped, the sort and the filters', () => {
    expect(
      parseCursorQuery(entries, {
        cursor: 'abc_-9',
        pageSize: '500',
        sort: 'createdAt',
        'f.area': 'core.units,core.members',
      }),
    ).toEqual({
      ok: true,
      query: {
        pageSize: 100,
        sort: 'createdAt',
        filters: { area: ['core.units', 'core.members'] },
        cursor: 'abc_-9',
      },
    })
  })

  it('an empty cursor is the first page', () => {
    expect(parseCursorQuery(entries, { cursor: '' })).toMatchObject({ query: { cursor: null } })
  })

  it('refuses a page number, a repeated cursor and what the numbered list refuses', () => {
    expect(refusedField({ page: '2' })).toBe('page')
    expect(refusedField({ cursor: ['a', 'b'] })).toBe('cursor')
    expect(refusedField({ q: 'ana' })).toBe('q')
    expect(refusedField({ sort: 'action' })).toBe('sort')
    expect(refusedField({ 'f.other': 'x' })).toBe('f.other')
    expect(refusedField({ pageSize: '0' })).toBe('pageSize')
  })
})
