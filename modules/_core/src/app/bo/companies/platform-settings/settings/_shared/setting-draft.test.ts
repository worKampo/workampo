import { describe, expect, it } from 'vitest'
import { changeIn, draftOf, EMPTY_DRAFT, valueIn } from './setting-draft'

const KEY = 'core.max-people'

describe('the draft of a limit', () => {
  it('starts with what the limit is now', () => {
    expect(draftOf(50)).toEqual({ mode: 'figure', figure: '50', reason: '' })
    expect(draftOf(null)).toEqual({ mode: 'none', figure: '', reason: '' })
  })

  it.each(['', '0', '10001', '2,5', '-3', 'many'])('«%s» is no limit', (figure) => {
    expect(valueIn(KEY, { ...EMPTY_DRAFT, figure })).toBeUndefined()
  })

  it('takes a figure in its range, or no limit whatever was written before', () => {
    expect(valueIn(KEY, { ...EMPTY_DRAFT, figure: ' 80 ' })).toBe(80)
    expect(valueIn(KEY, { ...EMPTY_DRAFT, mode: 'none', figure: 'many' })).toBeNull()
  })

  it('is not sent without its reason', () => {
    expect(changeIn(KEY, { mode: 'figure', figure: '80', reason: '  ' })).toBeUndefined()
    expect(changeIn(KEY, { mode: 'figure', figure: '80', reason: ' A new site ' })).toEqual({
      value: 80,
      reason: 'A new site',
    })
  })
})
