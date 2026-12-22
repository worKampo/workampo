import { describe, expect, it } from 'vitest'
import type { UnitRow } from '#app/use-cases/companies/units/units.types'
import { unitStatus } from './unit-status'

const row = (patch: Partial<UnitRow>): UnitRow =>
  ({
    id: 'u',
    parentId: 'r',
    name: 'Sede',
    kind: 'Sede',
    isActive: true,
    isRoot: false,
    manage: true,
    manageInside: true,
    ...patch,
  }) as UnitRow

describe('unitStatus', () => {
  it('is off for a deactivated unit, even with no administrator', () => {
    expect(unitStatus(row({ isActive: false, hasAdmin: false }))).toBe('off')
  })

  it('is noAdmin for an active unit whose administrators the caller sees and are none', () => {
    expect(unitStatus(row({ hasAdmin: false }))).toBe('noAdmin')
  })

  it('has no state for the company, an administered unit or one whose accesses are hidden', () => {
    expect(unitStatus(row({ isRoot: true, hasAdmin: false }))).toBeNull()
    expect(unitStatus(row({ hasAdmin: true }))).toBeNull()
    expect(unitStatus(row({}))).toBeNull()
  })
})
