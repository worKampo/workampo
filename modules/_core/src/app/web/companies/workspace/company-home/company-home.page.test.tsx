import { cleanup, configure, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { stubClipboard } from '../../../_shared/copy/copy.test-support'
import { initI18n } from '../../../_shared/i18n/i18n'
import { homeOf } from '../../../_shared/testing/_shared/home-of'
import { renderApp } from '../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../_shared/testing/_shared/warm-app'
import { NORTHWIND, shellApi } from '../workspace.route.test-support'

// Ticket #770. The first visit downloads the lazy screen and its translations; under a busy check that is slow.
configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

type Access = { role: string; unit: string | null; more: number }

async function openHome({ name = 'Ana Ruiz', access }: { name?: string | null; access: Access }) {
  const context = () => Response.json({ ...NORTHWIND, role: access.role, access })
  renderApp({ path: '/c/northwind', answer: shellApi({ name, context }) })
  return homeOf('Northwind Logistics')
}

const OWNER = { role: 'owner', unit: null, more: 0 }
const roleLink = () => document.querySelector('main a[href$="/roles"]')

describe('the greeting of a company home', () => {
  it('@id:companies-770-1 says the day, my first name and that I own the whole company', async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 14, 9, 0), toFake: ['Date'] })
    const greeting = await openHome({ access: OWNER })

    expect(greeting.textContent).toBe('Hola, Ana')
    expect(screen.getByText('Lunes, 14 de diciembre')).toBeTruthy()
    expect(roleLink()?.textContent).toBe('Propietario de toda la empresa')
  })

  it('@id:companies-770-2 says the unit of my only access, and leads to the roles', async () => {
    await openHome({ access: { role: 'admin', unit: 'Sede Norte', more: 0 } })

    expect(roleLink()?.textContent).toBe('Administrador en Sede Norte')
    expect(roleLink()?.getAttribute('href')).toBe('/c/northwind/roles')
  })

  it('@id:companies-770-2 a role that is not the owner in the whole company says so', async () => {
    await openHome({ access: { role: 'viewer', unit: null, more: 0 } })

    expect(roleLink()?.textContent).toMatch(/ en toda la empresa$/)
  })

  it('@id:companies-770-3 with no name in my account it only says hello', async () => {
    const greeting = await openHome({ name: null, access: OWNER })

    expect(greeting.textContent).toBe('Hola')
  })

  it('@id:companies-770-4 with several accesses it says the strongest and how many more', async () => {
    await openHome({ access: { role: 'member', unit: 'Almacén <b>Norte</b>', more: 1 } })

    expect(roleLink()?.textContent).toBe('Miembro en Almacén <b>Norte</b> y 1 más')
  })
})

it('@id:companies-770-5 the address of the company is copied whole from its card', async () => {
  const user = userEvent.setup()
  await openHome({ access: OWNER })
  const writeText = stubClipboard('allow')

  expect(screen.getByRole('heading', { name: 'Tu dirección' })).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Copiar dirección' }))

  expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/c/northwind`)
  expect(await screen.findByText('Enlace copiado')).toBeTruthy()
})
