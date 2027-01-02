// @vitest-environment-options {"jsdom":{"url":"https://bo.test/"}}

import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Language } from '@workampo/i18n'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { StaffRole } from '#domain/access/staff'
import { initI18n } from '../../web/_shared/i18n/i18n'
import { renderBackoffice } from '../_shared/testing/_shared/render-backoffice'

// Ticket #843. The first visit downloads the lazy screen and its texts; under a busy check that is slow.
configure({ asyncUtilTimeout: 5000 })

beforeEach(async () => {
  await initI18n(['es-ES'])
})

afterEach(() => {
  cleanup()
  localStorage.clear()
})

// Ana's account as the API keeps it: what is saved is what the next GET answers.
function open({
  path = '/account',
  role = 'admin',
  language = 'es',
}: {
  path?: string
  role?: StaffRole
  language?: Language
} = {}) {
  const me = { id: 'u1', email: 'ana@example.com', name: 'Ana Ruiz', language, role }
  const sent: unknown[] = []
  const { router } = renderBackoffice({
    path,
    answer: async (request) => {
      if (new URL(request.url).pathname === '/api/requests')
        return new Response(null, { status: 404 })
      if (request.method === 'PATCH') {
        const body = await request.json<object>()
        sent.push(body)
        Object.assign(me, body)
      }

      return Response.json(me)
    },
  })

  return { router, sent, user: userEvent.setup() }
}

const title = (name: string) => screen.findByRole('heading', { level: 1, name })

describe('Mi cuenta in the backoffice', () => {
  it('opens from the menu of the person, with no page of the side menu marked', async () => {
    const { router, user } = open({ path: '/home' })

    await user.click(await screen.findByRole('button', { name: /Ana Ruiz/ }))
    await user.click(await screen.findByRole('menuitem', { name: 'Mi cuenta' }))

    expect(await title('Mi cuenta')).toBeTruthy()
    expect(router.state.location.pathname).toBe('/account')
    expect(screen.queryByRole('menu')).toBeNull()
    expect(screen.getByRole('complementary').querySelector('[aria-current]')).toBeNull()
    expect(document.title).toBe('Mi cuenta · Backoffice · worKampo')
  })

  it('leaves no «Recientes» in the menu: neither it nor Inicio is a page to go back to', async () => {
    const { router } = open()
    await title('Mi cuenta')

    await router.navigate({ to: '/home' })

    expect(await title('Hola, Ana')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Recientes' })).toBeNull()
  })

  it('@id:access-843-1 a new name is saved by itself, and Inicio greets with it', async () => {
    const { router, sent, user } = open()
    const field = await screen.findByRole('textbox', { name: 'Tu nombre' })

    await user.clear(field)
    await user.type(field, 'Eva Ruiz{Enter}')

    expect(await screen.findByText('Nombre guardado')).toBeTruthy()
    expect(sent).toEqual([{ name: 'Eva Ruiz' }])
    expect(screen.getByRole('button', { name: /Eva Ruiz/ })).toBeTruthy()
    await router.navigate({ to: '/home' })
    expect(await title('Hola, Eva')).toBeTruthy()
    expect(screen.getByText(/^Administrador del equipo de/)).toBeTruthy()
  })

  it.each([
    { role: 'owner', name: 'Propietario', why: 'Solo hay uno y no se cambia desde aquí' },
    { role: 'admin', name: 'Administrador', why: 'No se cambia desde aquí' },
    { role: 'support', name: 'Soporte', why: 'No se cambia desde aquí' },
  ] as const)(
    '@id:access-843-2 the $role reads their email and role, and can only write their name',
    async ({ role, name, why }) => {
      open({ role })

      const profile = within(await screen.findByRole('region', { name: 'Perfil' }))

      expect(profile.getByText('ana@example.com')).toBeTruthy()
      expect(profile.getByText(name)).toBeTruthy()
      expect(profile.getByText(why)).toBeTruthy()
      expect(profile.getAllByRole('textbox')).toEqual([
        profile.getByRole('textbox', { name: 'Tu nombre' }),
      ])
      expect(profile.queryByRole('combobox')).toBeNull()
      expect(screen.queryByRole('region', { name: 'Empresas' })).toBeNull()
    },
  )

  it('@id:access-843-3 «Català» turns the backoffice Catalan and stays in the account', async () => {
    const { sent, user } = open()

    await user.click(await screen.findByRole('radio', { name: 'Català' }))

    expect(await title('El meu compte')).toBeTruthy()
    expect(sent).toEqual([{ language: 'ca' }])
    await waitFor(() => expect(document.documentElement.lang).toBe('ca'))
    expect(screen.getByText("No es canvia des d'aquí")).toBeTruthy()
  })

  it('@id:access-843-3 the next visit opens in the Catalan of the account, in a Spanish browser', async () => {
    expect(document.documentElement.lang).toBe('es')

    open({ language: 'ca' })

    expect(await title('El meu compte')).toBeTruthy()
    expect(document.documentElement.lang).toBe('ca')
  })
})
