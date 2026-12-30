import { describe, expect, it } from 'vitest'
import { on, permissionsOf, ROOT, SEDE_NORTE, SEDE_SUR } from '../_shared/permissions.test-support'
import { holdsRole } from './holds-role'

const northAdmin = permissionsOf([on('admin', SEDE_NORTE)])

describe('holdsRole', () => {
  it('holds on its unit what it could do there itself, and nowhere else', () => {
    expect(holdsRole(northAdmin, { roleKey: 'admin', unitPath: SEDE_NORTE })).toBe(true)
    expect(holdsRole(northAdmin, { roleKey: 'admin', unitPath: SEDE_SUR })).toBe(false)
  })

  it('does not hold from a unit a role that would do more at the root', () => {
    expect(holdsRole(northAdmin, { roleKey: 'admin', unitPath: ROOT })).toBe(false)
  })

  it('never holds the owner role nor one that does not exist', () => {
    const owner = permissionsOf([on('owner', ROOT)])

    expect(holdsRole(owner, { roleKey: 'owner', unitPath: ROOT })).toBe(false)
    expect(holdsRole(owner, { roleKey: 'nobody', unitPath: ROOT })).toBe(false)
  })
})
