import { describe, expect, it } from 'vitest'
import { isAskable, PURPOSE_MAX_LENGTH, parsePurpose, standingOf } from './limit-request'

// Ticket #829.

describe('how many can be asked for', () => {
  it.each([
    [{ asked: 4, max: 3 }, true],
    [{ asked: 100, max: 3 }, true],
    [{ asked: 3, max: 3 }, false],
    [{ asked: 2, max: 3 }, false],
    [{ asked: 101, max: 3 }, false],
    [{ asked: 4.5, max: 3 }, false],
    // With no limit there is nothing to ask for.
    [{ asked: 4, max: null }, false],
  ])('%o: %s', (input, expected) => {
    expect(isAskable({ max: 100 }, input)).toBe(expected)
  })
})

describe('what for', () => {
  it('is optional, trimmed, and not endless', () => {
    expect(parsePurpose('  ')).toEqual({ ok: true, value: null })
    expect(parsePurpose(' Dos fincas ')).toEqual({ ok: true, value: 'Dos fincas' })
    expect(parsePurpose('a'.repeat(PURPOSE_MAX_LENGTH))).toMatchObject({ ok: true })
    expect(parsePurpose('a'.repeat(PURPOSE_MAX_LENGTH + 1))).toEqual({ ok: false })
  })
})

describe('what the last request says', () => {
  it('is waiting, or declined while the limit is still that one', () => {
    const declined = { status: 'declined', had: 3, answer: 'No cabe' } as const
    expect(standingOf({ status: 'waiting', had: 3, answer: null }, 3)).toBe('waiting')
    expect(standingOf({ status: 'waiting', had: 3, answer: null }, 5)).toBe('waiting')
    expect(standingOf(declined, 3)).toBe('declined')
    expect(standingOf(declined, 8)).toBeNull()
    expect(standingOf({ ...declined, answer: null }, 3)).toBeNull()
    expect(standingOf({ status: 'granted', had: 3, answer: null }, 3)).toBeNull()
  })
})
