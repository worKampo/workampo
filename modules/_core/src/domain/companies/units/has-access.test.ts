import { describe, expect, it } from 'vitest'

// Ticket #73, E20: a member of the company has access while one of their assignments is on an active unit. The
// module does not exist yet: it is loaded at run time, so the file compiles and only these `it.fails` tests fail
// until it does. The implementer turns the loader into a plain import and keeps the types.
type HasAccessModule = {
  hasAccess: (assignments: readonly { unitIsActive: boolean }[]) => boolean
}

async function load() {
  const path = './has-access'
  const module: HasAccessModule = await import(/* @vite-ignore */ path)
  return module
}

describe('hasAccess', () => {
  it.fails('@id:companies-73-20 one assignment on an active unit is access', async () => {
    const { hasAccess } = await load()

    expect(hasAccess([{ unitIsActive: true }])).toBe(true)
    expect(hasAccess([{ unitIsActive: false }, { unitIsActive: true }])).toBe(true)
  })

  it.fails('@id:companies-73-20 only assignments on units that are off is no access', async () => {
    const { hasAccess } = await load()

    expect(hasAccess([{ unitIsActive: false }])).toBe(false)
    expect(hasAccess([{ unitIsActive: false }, { unitIsActive: false }])).toBe(false)
  })

  it.fails('@id:companies-73-20 no assignments at all is no access', async () => {
    const { hasAccess } = await load()

    expect(hasAccess([])).toBe(false)
  })
})
