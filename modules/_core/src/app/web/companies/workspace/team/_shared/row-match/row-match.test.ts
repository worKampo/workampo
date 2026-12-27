import { describe, expect, it } from 'vitest'
import type { MemberRow } from '#app/use-cases/companies/members/list-members/list-members.hook'
import type { UnitRow } from '#app/use-cases/companies/units/units.types'
import { matchesRow } from './row-match'

const units = [
  { id: 'root', parentId: null },
  { id: 'norte', parentId: 'root' },
  { id: 'almacen', parentId: 'norte' },
  { id: 'sur', parentId: 'root' },
] as UnitRow[]

const eva = {
  name: null,
  email: 'eva@example.com',
  status: 'invited',
  access: { roleKey: 'member', unit: { id: 'almacen', name: 'Almacén Norte', isRoot: false } },
} as MemberRow

const matches = (q: string, f: Record<string, string[]> = {}) => matchesRow(eva, { units, q, f })

describe('a row and what the list asks for', () => {
  it('answers to a list with nothing asked, and to a part of its email', () => {
    expect(matches('')).toBe(true)
    expect(matches(' EVA@ ')).toBe(true)
    expect(matches('éva@')).toBe(true)
    expect(matches('ana')).toBe(false)
  })

  it('answers to its role and its state, all the filters at once', () => {
    expect(matches('', { role: ['admin', 'member'], state: ['invited'] })).toBe(true)
    expect(matches('', { role: ['member'], state: ['active'] })).toBe(false)
    expect(matches('', { role: ['admin'], state: ['invited'] })).toBe(false)
  })

  it('is in its unit and in the ones above it, not in the one beside it', () => {
    for (const unit of ['almacen', 'norte', 'root'])
      expect(matches('', { unit: [unit] })).toBe(true)
    expect(matches('', { unit: ['sur'] })).toBe(false)
  })

  it('is in the unit of any of the accesses, when all are known', () => {
    const accesses = [
      eva.access,
      { roleKey: 'viewer', unit: { id: 'sur', name: 'Sede Sur', isRoot: false } },
    ]

    expect(matchesRow(eva, { units, q: '', f: { unit: ['sur'] }, accesses })).toBe(true)
    expect(matchesRow(eva, { units, q: '', f: { unit: ['sur'] }, accesses: [eva.access] })).toBe(
      false,
    )
  })

  it('without an access, answers only to «Sin acceso»', () => {
    const pau = { ...eva, status: 'active', access: null } as MemberRow

    expect(matchesRow(pau, { units, q: '', f: { role: ['none'] } })).toBe(true)
    expect(matchesRow(pau, { units, q: '', f: { unit: ['root'] } })).toBe(false)
  })
})
