import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../i18n/i18n'
import { RoleBadge } from './role-badge'

// Ticket #73: the role badge of docs/design/components.md, grey with a decorative icon before the read name.
describe('RoleBadge', () => {
  beforeAll(async () => {
    await initI18n(['es-ES'])
  })
  afterEach(cleanup)

  it.each([
    ['owner', 'Propietario'],
    ['admin', 'Administrador'],
    ['member', 'Miembro'],
    ['viewer', 'Lector'],
  ])('%s reads its name, with an icon the screen reader skips', async (role, name) => {
    const { container } = render(<RoleBadge value={role} />)

    expect(await screen.findByText(name)).toBeTruthy()
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
  })

  it('a role it does not know shows its key, with no icon', async () => {
    const { container } = render(<RoleBadge value="auditor" />)

    expect(await screen.findByText('auditor')).toBeTruthy()
    expect(container.querySelector('svg')).toBeNull()
  })
})
