// @vitest-environment-options {"jsdom":{"url":"https://bo.test/"}}

import { cleanup, configure, screen, within } from '@testing-library/react'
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
}
const pablo = {
  id: 'u2',
  altKey: null,
  name: 'Pablo Ruiz',
  email: 'pablo@example.com',
  company: null,
  companies: 0,
}
const account = { language: 'ca', createdAt: '2026-10-28T10:00:00.000Z' }
const createdAt = '2026-12-09T10:00:00.000Z'
const chrome = { browser: 'Chrome', os: 'Windows', city: 'Girona', createdAt }
const unknown = { browser: null, os: null, city: null, createdAt }
const records: Record<string, object> = {
  LU1: {
    ...lucia,
    ...account,
    attempts: [
      { ...chrome, id: 'a1', method: 'code', result: 'pending' },
      { ...chrome, id: 'a2', method: 'google', result: 'entered', os: null },
      { ...chrome, id: 'a3', method: 'code', result: 'failed' },
      { ...chrome, id: 'a4', method: 'code', result: 'expired' },
      { ...unknown, id: 'a5', method: 'code', result: 'expired' },
      { ...chrome, id: 'a6', method: 'code', result: 'expired', city: 'Lleida' },
      { ...chrome, id: 'a7', method: 'code', result: 'expired', city: 'Reus' },
    ],
    sessions: [
      { ...chrome, id: 's1' },
      { ...unknown, id: 's2' },
    ],
    companies: [
      { id: 'c2', altKey: null, name: 'Bosque Verde', roleKey: 'admin', isSuspended: true },
      { id: 'c1', altKey: 'NW1', name: 'Northwind', roleKey: 'owner', isSuspended: false },
    ],
  },
  u2: { ...pablo, ...account, companies: [], attempts: [], sessions: [] },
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
            counts: {},
            companies: [{ id: 'c1', name: 'Northwind' }],
          })
    }
    const record = records[pathname.replace('/api/users/', '')]
    if (record) return Response.json(record)

    return Response.json({ status: 404, code: 'api.not_found' }, { status: 404 })
  }

  return { asked, answer }
}

const listsOfRecord = (lists: HTMLElement[]) =>
  lists.filter((list) => list.closest('[role="tabpanel"]'))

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
  })

  it('the record of who is in no company says so', async () => {
    const { answer } = usersApi()
    renderBackoffice({ path: '/users?user=u2', answer })

    expect(await screen.findByText('No está en ninguna empresa.')).toBeTruthy()
  })

  it('@id:access-849-1 «Acceso» shows how each attempt ended and from where, five first', async () => {
    const { answer } = usersApi()
    const { router } = renderBackoffice({ path: '/users?user=LU1', answer })

    await userEvent.click(await screen.findByRole('tab', { name: 'Acceso' }))

    expect(router.state.location.search).toEqual({ user: 'LU1', pane: 'access' })
    await screen.findByText('Últimos intentos de entrada')
    const [attempts] = listsOfRecord(screen.getAllByRole('list'))
    if (!attempts) throw new Error('No attempts')
    const lines = () => within(attempts).getAllByRole('listitem')
    expect(lines()).toHaveLength(5)
    expect(lines()[0]?.textContent).toMatch(
      /^Código por emailChrome en Windows · Girona · .+Pendiente$/,
    )
    expect(lines()[1]?.textContent).toMatch(/^GoogleChrome · Girona · .+Entró$/)
    expect(lines()[2]?.textContent).toMatch(/Fallido$/)
    expect(lines()[3]?.textContent).toMatch(/Caducado$/)
    // Nothing known of it: only when.
    expect(lines()[4]?.textContent).toMatch(/^Código por email[^·]+Caducado$/)

    await userEvent.click(screen.getByRole('button', { name: 'Ver 2 más' }))

    expect(lines()).toHaveLength(7)
    expect(document.activeElement?.textContent).toContain('Lleida')
  })

  it('@id:access-849-5 «Acceso» shows the sessions still open, also without knowing from where', async () => {
    const { answer } = usersApi()
    renderBackoffice({ path: '/users?user=LU1&pane=access', answer })

    await screen.findByText('Sesiones activas')
    const sessions = listsOfRecord(screen.getAllByRole('list'))[1]
    if (!sessions) throw new Error('No sessions')
    const lines = within(sessions).getAllByRole('listitem')

    expect(lines).toHaveLength(2)
    expect(lines[0]?.textContent).toMatch(/^Chrome en WindowsGirona · /)
    expect(lines[1]?.textContent).toMatch(/^Sesión[^·]+$/)
  })

  it('«Acceso» says when there is no attempt and no session', async () => {
    const { answer } = usersApi()
    renderBackoffice({ path: '/users?user=u2&pane=access', answer })

    expect(await screen.findByText('Ningún intento en los últimos 30 días.')).toBeTruthy()
    expect(screen.getByText('Ninguna sesión activa.')).toBeTruthy()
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
