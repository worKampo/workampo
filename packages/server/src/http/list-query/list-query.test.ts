import { defineList } from '@workampo/protocol/list-query'
import { describe, expect, it } from 'vitest'
import { listQuerySchema } from './list-query'

const list = defineList({
  sortable: ['name', 'status'],
  defaultSort: 'name',
  search: true,
  filters: { status: { options: ['active', 'archived'] }, view: { single: { default: 'all' } } },
})
const schema = listQuerySchema(list)

function refusedField(input: unknown) {
  const result = schema.safeParse(input)
  return result.success ? undefined : result.error.issues[0]?.path
}

describe('listQuerySchema', () => {
  it('@id:companies-91-2 gives the list defaults when the query is empty', () => {
    expect(schema.safeParse({})).toEqual({
      success: true,
      data: { page: 1, pageSize: 50, q: '', sort: 'name', filters: { view: ['all'] } },
    })
  })

  it('@id:companies-91-2 reads page, pageSize, q, sort and filters', () => {
    expect(
      schema.safeParse({
        page: '2',
        pageSize: '500',
        q: ' ac ',
        sort: '-status',
        'f.status': 'active,archived',
      }),
    ).toEqual({
      success: true,
      data: {
        page: 2,
        pageSize: 100,
        q: 'ac',
        sort: '-status',
        filters: { status: ['active', 'archived'], view: ['all'] },
      },
    })
  })

  it('@id:companies-91-2 refuses a sort column the list does not declare', () => {
    expect(refusedField({ sort: 'secret' })).toEqual(['sort'])
  })

  it('@id:companies-91-2 refuses an unknown group and a value outside its options', () => {
    expect(refusedField({ 'f.nope': 'x' })).toEqual(['f.nope'])
    expect(refusedField({ 'f.status': 'deleted' })).toEqual(['f.status'])
  })

  it('@id:companies-91-2 refuses a key of the contract given twice', () => {
    expect(refusedField({ page: ['1', '2'] })).toEqual(['page'])
    expect(refusedField({ 'f.status': ['active', 'archived'] })).toEqual(['f.status'])
  })

  it('@id:companies-91-2 ignores fields that are not its own, such as userId', () => {
    expect(schema.safeParse({ userId: 'someone-else' })).toMatchObject({
      success: true,
      data: { page: 1, pageSize: 50 },
    })
  })
})
