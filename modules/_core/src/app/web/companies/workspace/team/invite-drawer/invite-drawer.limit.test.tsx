// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../../_shared/i18n/i18n'
import { problem, renderApp } from '../../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../../_shared/testing/_shared/warm-app'
import { invitationOf, teamApi } from '../team.page.test-support'
import { openForm } from './invite-drawer.test-support'

// Tickets #827 and #829: «Invitar miembros» when the company reaches its limit of people.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

describe('Invitar miembros, at the limit of people', () => {
  it('@id:companies-827-3 more people than fit are said before sending, with how many do', async () => {
    const { drawer, field } = await openForm({ limit: { people: { used: 24, max: 25 } } })

    await userEvent.type(field, 'eva@example.com,tom@example.com,')

    expect(await drawer.findByText('Solo cabe 1 persona más en tu empresa: sobra 1.')).toBeTruthy()
    const create = drawer.getByRole('button', { name: 'Crear 2 invitaciones' })
    expect((create as HTMLButtonElement).disabled).toBe(true)
  })

  it('@id:companies-827-3 filled by others meanwhile, it says so and keeps the addresses', async () => {
    const limit = { people: { used: 24, max: 25 } }
    const { drawer, field } = await openForm({
      limit,
      answer: () => {
        limit.people.used = 25
        return problem({ status: 409, code: 'companies.people_limit' })
      },
    })
    await userEvent.type(field, 'eva@example.com,')
    await userEvent.click(drawer.getByRole('button', { name: 'Crear 1 invitación' }))

    expect(await drawer.findByText('Ya no cabe nadie más en tu empresa: sobra 1.')).toBeTruthy()
    expect(drawer.getByRole('button', { name: 'Quitar eva@example.com' })).toBeTruthy()
  })

  it('@id:companies-827-1 at the limit, the notice goes instead of the form', async () => {
    renderApp({
      path: '/c/northwind/team?panel=invite',
      answer: teamApi({ limit: { people: { used: 3, max: 3 } } }),
    })
    const drawer = within(await screen.findByRole('dialog', { name: 'Invitar miembros' }))

    expect(
      await drawer.findByText('Has llegado al límite: tu empresa tiene 3 personas.'),
    ).toBeTruthy()
    expect(drawer.getByText(/quita a una persona o cancela una invitación/)).toBeTruthy()
    expect(drawer.queryByRole('textbox')).toBeNull()
    expect(drawer.queryByRole('button', { name: /^Crear/ })).toBeNull()
  })

  it('@id:companies-829-1 more people are asked for in the same notice', async () => {
    const people = { used: 3, max: 3, request: null as unknown }
    const sent: unknown[] = []
    const api = teamApi({ limit: { people } })
    renderApp({
      path: '/c/northwind/team?panel=invite',
      answer: async (request) => {
        if (!request.url.endsWith('/api/t/northwind/requests')) return api(request)
        sent.push(await request.json())
        const at = new Date().toISOString()
        people.request = { status: 'waiting', at, by: { name: 'Ana', isMe: true } }

        return Response.json({ request: people.request }, { status: 201 })
      },
    })
    const drawer = within(await screen.findByRole('dialog', { name: 'Invitar miembros' }))
    await userEvent.click(await drawer.findByRole('button', { name: 'Pedir más' }))
    await userEvent.type(drawer.getByLabelText('¿Cuántas personas necesitas en total?'), '40')
    await userEvent.click(drawer.getByRole('button', { name: 'Enviar petición' }))

    expect(await drawer.findByText('Ya pediste más hoy.')).toBeTruthy()
    expect(sent).toEqual([{ key: 'core.max-people', asked: 40, purpose: '' }])
  })

  it('inviting the last one who fits shows its result, not the notice', async () => {
    const limit = { people: { used: 24, max: 25 } }
    const { drawer, field } = await openForm({
      limit,
      answer: () => {
        limit.people.used = 25
        return Response.json({ items: [invitationOf('eva')] }, { status: 201 })
      },
    })
    await userEvent.type(field, 'eva@example.com')
    await userEvent.click(drawer.getByRole('button', { name: 'Crear 1 invitación' }))

    expect(await drawer.findByText('1 invitación creada.')).toBeTruthy()
    expect(drawer.queryByText(/Has llegado al límite/)).toBeNull()
  })
})
