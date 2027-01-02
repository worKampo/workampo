// @vitest-environment-options {"jsdom":{"url":"https://bo.test/"}}

import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { stubClipboard } from '../../../web/_shared/copy/copy.test-support'
import { initI18n } from '../../../web/_shared/i18n/i18n'
import { renderBackoffice } from '../../_shared/testing/_shared/render-backoffice'

// The first visit downloads the lazy screen and its texts; under a busy check that is slow.
configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

afterEach(cleanup)

const lucia = {
  id: 'u1',
  altKey: 'LU1',
  name: 'Lucía Ortega',
  email: 'lucia@example.com',
  company: { name: 'Bosque Verde', roleKey: 'admin' },
  companies: 2,
  asksMore: true,
}
const pablo = {
  id: 'u2',
  altKey: null,
  name: 'Pablo Ruiz',
  email: 'pablo@example.com',
  company: null,
  companies: 0,
  asksMore: false,
}
const account = { language: 'ca', createdAt: '2026-10-28T10:00:00.000Z' }
const records: Record<string, object> = {
  LU1: {
    ...lucia,
    ...account,
    companies: [
      { id: 'c2', altKey: null, name: 'Bosque Verde', roleKey: 'admin', isSuspended: true },
      { id: 'c1', altKey: 'NW1', name: 'Northwind', roleKey: 'owner', isSuspended: false },
    ],
  },
  u2: { ...pablo, ...account, companies: [] },
}

// The backoffice's API with two accounts; `asked` is every search the list made.
function usersApi({ fails = false }: { fails?: boolean } = {}) {
  const asked: URLSearchParams[] = []
  const answer = (request: Request) => {
    const { pathname, searchParams } = new URL(request.url)
    if (pathname === '/api/me')
      return Response.json({ id: 's1', email: 'ana@example.com', name: 'Ana', role: 'support' })
    if (pathname === '/api/users') {
      asked.push(searchParams)
      return fails
        ? Response.json({ status: 400, code: 'access.invalid_request' }, { status: 400 })
        : Response.json({
            items: [lucia, pablo],
            total: 2,
            counts: { companies: { some: 1, none: 1 }, asks: { more: 1 } },
            companies: [{ id: 'c1', name: 'Northwind' }],
          })
    }
    const record = records[pathname.replace('/api/users/', '')]
    if (record) return Response.json(record)

    return Response.json({ status: 404, code: 'api.not_found' }, { status: 404 })
  }

  return { asked, answer }
}

describe('Clientes › Usuarios', () => {
  it('@id:access-342-1 shows each account with its first company, its role there and how many more', async () => {
    const { answer } = usersApi()
    renderBackoffice({ path: '/users', answer })

    const row = (await screen.findByRole('link', { name: 'Lucía Ortega' })).closest('tr')
    if (!row) throw new Error('No row')

    expect(within(row).getByText('lucia@example.com')).toBeTruthy()
    expect(within(row).getByText('Bosque Verde')).toBeTruthy()
    expect(within(row).getByText('+1')).toBeTruthy()
    expect(within(row).getByText('Administrador')).toBeTruthy()
    expect(within(row).getByText('Activa')).toBeTruthy()
    expect(screen.getByText('Ninguna')).toBeTruthy()
  })

  it('@id:access-342-3 the address of a company is what the list asks for, and its name is the filter', async () => {
    const { asked, answer } = usersApi()
    renderBackoffice({ path: '/users?f.company=c1', answer })

    await screen.findByRole('link', { name: 'Lucía Ortega' })

    expect(asked[0]?.get('f.company')).toBe('c1')
    expect(screen.getByRole('button', { name: /Northwind/ })).toBeTruthy()
  })

  it('@id:companies-829-5 who asks for more says so in their row, and has their own view', async () => {
    const { asked, answer } = usersApi()
    renderBackoffice({ path: '/users?view=asking', answer })

    const row = (await screen.findByRole('link', { name: 'Lucía Ortega' })).closest('tr')
    const other = screen.getByRole('link', { name: 'Pablo Ruiz' }).closest('tr')
    if (!row || !other) throw new Error('No row')

    expect(asked[0]?.get('f.asks')).toBe('more')
    expect(within(row).getByText('Pide más')).toBeTruthy()
    expect(within(other).queryByText('Pide más')).toBeNull()
    expect(screen.getByRole('button', { name: 'Piden más 1 · Todas 2' })).toBeTruthy()
  })

  it('choosing an account does not open its record, and offers to print it', async () => {
    const { answer } = usersApi()
    const { router } = renderBackoffice({ path: '/users', answer })

    await userEvent.click(await screen.findByRole('checkbox', { name: 'Seleccionar Lucía Ortega' }))

    expect(screen.getByRole('button', { name: 'Imprimir las marcadas' })).toBeTruthy()
    expect(router.state.location.search).toEqual({})
  })

  it('@id:access-342-2 the record copies the email and opens each of its companies', async () => {
    const writeText = stubClipboard()
    const { answer } = usersApi()
    const { router } = renderBackoffice({ path: '/users', answer })

    await userEvent.click(await screen.findByRole('link', { name: 'Lucía Ortega' }))
    const record = await screen.findByRole('dialog', { name: /Lucía Ortega/ })
    expect(await within(record).findByText('Català')).toBeTruthy()
    expect(within(record).getByText('Propietario')).toBeTruthy()
    expect(within(record).getByText('Desactivado')).toBeTruthy()
    expect(within(record).queryByRole('textbox')).toBeNull()

    await userEvent.click(within(record).getByRole('button', { name: 'Copiar email' }))

    expect(await screen.findByText('Email copiado')).toBeTruthy()
    expect(writeText.mock.calls).toEqual([['lucia@example.com']])

    await userEvent.click(within(record).getByRole('link', { name: 'Northwind' }))

    expect(router.state.location.pathname).toBe('/companies')
    expect(router.state.location.search).toEqual({ company: 'NW1' })
    // Left loading, the router's timer fires once jsdom is gone.
    await waitFor(() => expect(router.state.status).toBe('idle'))
  })

  it('the record of who is in no company says so', async () => {
    const { answer } = usersApi()
    renderBackoffice({ path: '/users?user=u2', answer })

    expect(await screen.findByText('No está en ninguna empresa.')).toBeTruthy()
  })

  it('the address of an account that does not exist says so, over the list', async () => {
    const { answer } = usersApi()
    renderBackoffice({ path: '/users?user=NONE', answer })

    const record = await screen.findByRole('dialog')

    expect(await within(record).findByText(/404/)).toBeTruthy()
  })

  it('the record of the address opens also when the list does not load', async () => {
    const { answer } = usersApi({ fails: true })
    renderBackoffice({ path: '/users?user=LU1', answer })

    const record = await screen.findByRole('dialog', { name: /Lucía Ortega/ })

    expect(await within(record).findByText('Northwind')).toBeTruthy()
    expect(screen.getByText('No se ha podido cargar la lista de cuentas.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeTruthy()
  })
})
