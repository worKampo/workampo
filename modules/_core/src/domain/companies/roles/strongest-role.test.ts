import { describe, expect, it } from 'vitest'

// Ticket #447: the strongest role of a member on a unit, shared by the company context and the list of my
// companies so the two never disagree. The module does not exist yet: it is loaded at run time, so the file
// compiles and only these `it.fails` tests fail until it does. The implementer turns the loader into a plain
// import and keeps the type.
type Role = 'owner' | 'admin' | 'member' | 'viewer'
type StrongestRole = (roleKeys: readonly string[]) => Role | undefined

async function loadStrongestRole() {
  const path = './strongest-role'
  const module: { strongestRole: StrongestRole } = await import(/* @vite-ignore */ path)
  return module.strongestRole
}

describe('strongestRole', () => {
  it.fails('@id:companies-447-2 an owner is stronger than an admin, a member and a viewer', async () => {
    const strongestRole = await loadStrongestRole()

    expect(strongestRole(['viewer', 'member', 'owner', 'admin'])).toBe('owner')
  })

  it.fails('@id:companies-447-2 orders owner > admin > member > viewer, whatever the order of the rows', async () => {
    const strongestRole = await loadStrongestRole()

    expect(strongestRole(['member', 'admin'])).toBe('admin')
    expect(strongestRole(['admin', 'member'])).toBe('admin')
    expect(strongestRole(['viewer', 'member'])).toBe('member')
    expect(strongestRole(['viewer'])).toBe('viewer')
  })

  it.fails('@id:companies-447-2 the same role twice is that role', async () => {
    const strongestRole = await loadStrongestRole()

    expect(strongestRole(['member', 'member'])).toBe('member')
  })

  it.fails('@id:companies-447-2 no role at all gives none, never a default such as owner', async () => {
    const strongestRole = await loadStrongestRole()

    expect(strongestRole([])).toBeUndefined()
  })

  it.fails('@id:companies-447-2 keys that are not roles are ignored, and only those give none', async () => {
    const strongestRole = await loadStrongestRole()

    for (const unknown of ['Owner', 'OWNER', ' owner', 'superadmin', '', '__proto__', 'toString'])
      expect(strongestRole([unknown]), JSON.stringify(unknown)).toBeUndefined()
    expect(strongestRole(['superadmin', 'viewer'])).toBe('viewer')
  })

  it.fails('@id:companies-447-2 does not change the list it is given', async () => {
    const strongestRole = await loadStrongestRole()
    const keys = Object.freeze(['viewer', 'owner'])

    expect(strongestRole(keys)).toBe('owner')
    expect(keys).toEqual(['viewer', 'owner'])
  })
})
