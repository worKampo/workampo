import { describe, expect, it } from 'vitest'
import { strongestRole } from './strongest-role'

describe('strongestRole', () => {
  it('@id:companies-447-2 an owner is stronger than an admin, a member and a viewer', () => {
    expect(strongestRole(['viewer', 'member', 'owner', 'admin'])).toBe('owner')
  })

  it('@id:companies-447-2 orders owner > admin > member > viewer, whatever the order of the rows', () => {
    expect(strongestRole(['member', 'admin'])).toBe('admin')
    expect(strongestRole(['admin', 'member'])).toBe('admin')
    expect(strongestRole(['viewer', 'member'])).toBe('member')
    expect(strongestRole(['viewer'])).toBe('viewer')
  })

  it('@id:companies-447-2 the same role twice is that role', () => {
    expect(strongestRole(['member', 'member'])).toBe('member')
  })

  it('@id:companies-447-2 no role at all gives none, never a default such as owner', () => {
    expect(strongestRole([])).toBeUndefined()
  })

  it('@id:companies-447-2 keys that are not roles are ignored, and only those give none', () => {
    for (const unknown of ['Owner', 'OWNER', ' owner', 'superadmin', '', '__proto__', 'toString'])
      expect(strongestRole([unknown]), JSON.stringify(unknown)).toBeUndefined()
    expect(strongestRole(['superadmin', 'viewer'])).toBe('viewer')
  })

  it('@id:companies-447-2 does not change the list it is given', () => {
    const keys = Object.freeze(['viewer', 'owner'])

    expect(strongestRole(keys)).toBe('owner')
    expect(keys).toEqual(['viewer', 'owner'])
  })
})
