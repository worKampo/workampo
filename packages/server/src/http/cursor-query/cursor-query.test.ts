import { defineList } from '@workampo/protocol/list-query'
import { describe, expect, it } from 'vitest'
import { cursorQuerySchema, encodeCursor } from './cursor-query'

const schema = cursorQuerySchema(
  defineList({
    sortable: ['createdAt'],
    defaultSort: '-createdAt',
    search: false,
    filters: { area: {} },
  }),
)
const at = '2026-12-23T10:00:00.000Z'
const since = '2026-11-23T10:00:00.000Z'

function refusedField(input: unknown) {
  const result = schema.safeParse(input)
  return result.success ? undefined : result.error.issues[0]?.path
}

describe('cursorQuerySchema', () => {
  it('gives the first page when there is no cursor', () => {
    expect(schema.parse({})).toEqual({
      pageSize: 50,
      sort: '-createdAt',
      filters: {},
      cursor: null,
    })
  })

  it('reads back the position a page ended on', () => {
    const cursor = encodeCursor({ at, id: '0b9f?>~', since })

    expect(cursor).toMatch(/^[\w-]+$/)
    expect(schema.parse({ cursor }).cursor).toEqual({ at, id: '0b9f?>~', since })
  })

  it.each([
    ['text that is no base64', '%%%'],
    ['no JSON', btoa('hello')],
    ['another shape', btoa(JSON.stringify({ at, id: 'a' }))],
    ['no start of its period', btoa(JSON.stringify([at, 'a']))],
    ['a start that is no instant', encodeCursor({ at, id: 'a', since: 'b' })],
    ['a fourth value', btoa(JSON.stringify([at, 'a', since, 'b']))],
    ['no id', encodeCursor({ at, id: '', since })],
    ['an instant written another way', encodeCursor({ at: '2026-12-23', id: 'a', since })],
    [
      'a date that does not exist',
      encodeCursor({ at: '2026-02-30T10:00:00.000Z', id: 'a', since }),
    ],
  ])('refuses a cursor with %s', (_, cursor) => {
    expect(refusedField({ cursor })).toEqual(['cursor'])
  })

  it('names the parameter it refuses', () => {
    expect(refusedField({ page: '2' })).toEqual(['page'])
    expect(refusedField({ 'f.other': 'x' })).toEqual(['f.other'])
  })
})
