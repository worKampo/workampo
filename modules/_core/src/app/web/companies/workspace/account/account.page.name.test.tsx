import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../_shared/i18n/i18n'
import { problem, renderApp } from '../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../_shared/testing/_shared/warm-app'
import { companiesAnswer, NORTHWIND, openAccountMenu } from '../workspace.route.test-support'

// Ticket #770. The first visit downloads the lazy screen and its translations; under a busy check that is slow.
configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

// My account as the API keeps it: a name saved is what the next GET answers.
async function openAccount({
  path = '/c/northwind/account',
  name = 'Ana Ruiz',
  fails = () => false,
}: {
  path?: string
  name?: string | null
  fails?: () => boolean
} = {}) {
  const me = { id: 'u1', email: 'luz@example.com', name, language: 'es' }
  const sent: unknown[] = []
  const { router } = renderApp({
    path,
    answer: async (request) => {
      const { pathname } = new URL(request.url)
      if (pathname === '/api/me' && request.method === 'PATCH') {
        const body = await request.json<{ name: string }>()
        sent.push(body)
        if (fails()) return new Response('down', { status: 503 })
        Object.assign(me, body)
      }
      if (pathname === '/api/me') return Response.json(me)
      if (pathname === '/api/companies') return companiesAnswer([NORTHWIND])
      if (pathname === '/api/t/northwind/')
        return Response.json({ ...NORTHWIND, defaultLanguage: 'es' })

      return problem({ status: 404, code: 'companies.not_found' })
    },
  })
  const field = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Tu nombre' })
  const profile = screen.getByRole('region', { name: 'Perfil' })

  return { field, profile, sent, router, user: userEvent.setup() }
}

const toasts = (text: string) => screen.findByText(text)

describe('my name in Mi cuenta', () => {
  it('@id:access-770-1 goes with my avatar over my email', async () => {
    const { field, profile } = await openAccount()

    expect(field.value).toBe('Ana Ruiz')
    expect(within(profile).getByText('Lo ven las empresas a las que perteneces.')).toBeTruthy()
    expect(profile.textContent).toMatch(/^Perfil.*A.*Tu nombre.*luz@example\.com/)
  })

  it('@id:access-770-2 with no name the field is empty and the avatar is that of my email', async () => {
    const { field, profile } = await openAccount({ name: null })

    expect(field.value).toBe('')
    expect(field.placeholder).toBe('Nombre y apellidos')
    expect(profile.textContent).toMatch(/^PerfilL/)
  })

  it.each(['/c/northwind/account', '/account'])(
    '@id:access-770-3 Enter saves it, with no reload of the user menu (%s)',
    async (path) => {
      const { field, sent, user } = await openAccount({ path })

      await user.clear(field)
      await user.type(field, '  Ana Ruiz Vidal {Enter}')

      expect(await toasts('Nombre guardado')).toBeTruthy()
      expect(sent).toEqual([{ name: 'Ana Ruiz Vidal' }])
      expect(field.value).toBe('Ana Ruiz Vidal')
      expect(screen.queryByRole('button', { name: 'Deshacer' })).toBeNull()
      const { menu } = await openAccountMenu(/Ana Ruiz Vidal|cuenta/i)
      expect(within(menu).getByText('Ana Ruiz Vidal')).toBeTruthy()
    },
  )

  it('@id:access-770-3 the home greets me by the new one', async () => {
    const { field, router, user } = await openAccount()

    await user.clear(field)
    await user.type(field, 'Eva Ruiz{Enter}')
    await toasts('Nombre guardado')
    await router.navigate({ to: '/c/$slug', params: { slug: 'northwind' } })

    expect(await screen.findByRole('heading', { level: 1, name: 'Hola, Eva' })).toBeTruthy()
  })

  it('@id:access-770-4 empty is not saved and says why', async () => {
    const { field, sent, user } = await openAccount()

    await user.clear(field)
    await user.keyboard('{Enter}')

    expect(await screen.findByText('Escribe tu nombre.')).toBeTruthy()
    expect(sent).toEqual([])
  })

  it('a name too long or with hidden characters is not saved and says why', async () => {
    const { field, sent, user } = await openAccount()

    await user.clear(field)
    await user.click(field)
    await user.paste('a'.repeat(81))
    await user.keyboard('{Enter}')
    expect(await screen.findByText('El nombre tiene más de 80 caracteres.')).toBeTruthy()
    await user.clear(field)
    await user.paste('Ana\u202eRuiz')
    await user.keyboard('{Enter}')

    expect(
      await screen.findByText('El nombre tiene caracteres que no se pueden usar.'),
    ).toBeTruthy()
    expect(sent).toEqual([])
  })

  it('@id:access-770-5 Esc puts back what was there and saves nothing', async () => {
    const { field, sent, user } = await openAccount()

    await user.type(field, ' Vidal{Escape}')

    expect(field.value).toBe('Ana Ruiz')
    expect(sent).toEqual([])
  })

  it('one that could not be saved goes back and says so, and can be tried again', async () => {
    let down = true
    const { field, user } = await openAccount({ fails: () => down })

    await user.type(field, ' Vidal{Enter}')
    expect(await screen.findByRole('alert', { hidden: true })).toBeTruthy()
    await waitFor(() => expect(field.value).toBe('Ana Ruiz'))
    down = false
    await user.clear(field)
    await user.type(field, 'Ana Vidal{Enter}')

    expect(await toasts('Nombre guardado')).toBeTruthy()
  })
})
