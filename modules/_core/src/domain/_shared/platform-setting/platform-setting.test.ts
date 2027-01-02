import { describe, expect, it } from 'vitest'
import {
  defineLimits,
  fits,
  levelOf,
  limitFrom,
  roomIn,
  type SettingChange,
} from './platform-setting'

const limits = defineLimits('ganado', {
  'ganado.max-lots': { start: 20, min: 1, max: 100, exceptions: ['company', 'member'] },
})
const setting = limits['ganado.max-lots']
const general = (value: string | null): SettingChange => ({ tenantId: null, userId: null, value })
const ofCompany = (value: string | null): SettingChange => ({ ...general(value), tenantId: 'nw' })
const ofMember = (value: string | null): SettingChange => ({ ...ofCompany(value), userId: 'sara' })
const ofPerson = (value: string | null): SettingChange => ({ ...general(value), userId: 'sara' })

describe('limitFrom', () => {
  it('a module declares its own, each with its key', () => {
    expect(setting.key).toBe('ganado.max-lots')
  })

  it('without changes it is the figure in the code', () => {
    expect(limitFrom(setting, [])).toBe(20)
  })

  it.each([
    { changes: [general('3')], limit: 3 },
    { changes: [general('3'), ofCompany('5')], limit: 5 },
    { changes: [general('3'), ofPerson('5')], limit: 5 },
    { changes: [ofMember('50'), general('3'), ofCompany('5')], limit: 50 },
    { changes: [general('3'), ofCompany(null)], limit: null },
    { changes: [general(null), ofCompany('5')], limit: 5 },
  ])('@id:companies-827-5 the closest wins: $limit', ({ changes, limit }) => {
    expect(limitFrom(setting, changes)).toBe(limit)
  })

  it('a value that is no figure is an error, never another limit', () => {
    expect(() => limitFrom(setting, [general('many')])).toThrow('ganado.max-lots')
  })
})

describe('levelOf', () => {
  it.each([
    { used: 7, max: 10, level: 'ok' },
    { used: 8, max: 10, level: 'near' },
    { used: 2, max: 3, level: 'ok' },
    { used: 10, max: 10, level: 'full' },
    { used: 1, max: 1, level: 'full' },
    // Lowered under what there already was.
    { used: 9, max: 3, level: 'full' },
    { used: 900, max: null, level: 'ok' },
  ])('@id:companies-851-2 $used of $max is $level', ({ used, max, level }) => {
    expect(levelOf({ used, max })).toBe(level)
  })
})

describe('the room left', () => {
  it.each([
    { used: 2, max: 3, room: 1, one: true, two: false },
    { used: 3, max: 3, room: 0, one: false, two: false },
    // Lowered under what there already was.
    { used: 9, max: 3, room: 0, one: false, two: false },
    { used: 9, max: null, room: null, one: true, two: true },
  ])('with $used of $max', ({ used, max, room, one, two }) => {
    expect(roomIn({ used, max })).toBe(room)
    expect(fits({ used, max })).toBe(one)
    expect(fits({ used, max }, 2)).toBe(two)
  })
})
