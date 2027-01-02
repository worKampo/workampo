// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../../../_shared/i18n/i18n'
import { problem, renderApp } from '../../../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../../../_shared/testing/_shared/warm-app'
import { structureApi } from '../../structure.page.test-support'

// Ticket #829: asking for more places where one was going to be added.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

const FULL = 'Has llegado al límite: tu empresa tiene 200 lugares.'
const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()
const waiting = (by: { name: string | null; isMe: boolean }, days = 0) => ({
  status: 'waiting',
  at: daysAgo(days),
  by,
})

// «Nueva unidad» at the limit; `limit` is what the next reading answers, and `answer` what sending does to it.
async function openAt({
  request = null,
  answer,
}: {
  request?: unknown
  answer?: (limit: { max: number; request: unknown }) => Response
} = {}) {
  const limit = { used: 200, max: 200, request }
  const sent: { body: unknown; key: string | null }[] = []
  const api = structureApi({ limit: () => Response.json(limit) })
  renderApp({
    path: '/c/northwind/structure',
    answer: async (asked) => {
      if (!asked.url.endsWith('/api/t/northwind/requests')) return api(asked)
      sent.push({ body: await asked.json(), key: asked.headers.get('Idempotency-Key') })
      if (answer) return answer(limit)
      limit.request = waiting({ name: 'Nora Puig', isMe: true })

      return Response.json({ request: limit.request }, { status: 201 })
    },
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Nueva unidad' }))
  const drawer = within(await screen.findByRole('dialog', { name: 'Nueva unidad' }))

  return { drawer, sent }
}
type Drawer = Awaited<ReturnType<typeof openAt>>['drawer']

const total = (drawer: Drawer) =>
  drawer.getByRole<HTMLInputElement>('textbox', { name: '¿Cuántos lugares necesitas en total?' })
const send = (drawer: Drawer) =>
  drawer.getByRole<HTMLButtonElement>('button', { name: 'Enviar petición' })
const openForm = async (drawer: Drawer) =>
  userEvent.click(await drawer.findByRole('button', { name: 'Pedir más' }))

describe('asking for more places', () => {
  it('@id:companies-829-1 how many in total and what for, and the notice says it is sent', async () => {
    const { drawer, sent } = await openAt()
    await openForm(drawer)
    expect(document.activeElement).toBe(total(drawer))
    await userEvent.type(total(drawer), '300')
    await userEvent.type(
      drawer.getByRole('textbox', { name: '¿Para qué? (opcional)' }),
      'Abrimos dos fincas',
    )
    await userEvent.click(send(drawer))

    expect(await drawer.findByText('Ya pediste más hoy.')).toBeTruthy()
    expect(await screen.findByText('Petición enviada')).toBeTruthy()
    expect(drawer.queryByRole('button', { name: 'Pedir más' })).toBeNull()
    expect(sent).toEqual([
      {
        body: { key: 'core.max-places', asked: 300, purpose: 'Abrimos dos fincas' },
        key: expect.stringMatching(/^[0-9a-f-]{36}$/),
      },
    ])
  })

  it('it has to be more than the limit, and a figure', async () => {
    const { drawer } = await openAt()
    await openForm(drawer)
    expect(send(drawer).disabled).toBe(true)
    await userEvent.type(total(drawer), '200')
    expect(send(drawer).disabled).toBe(true)
    expect(drawer.getByText('Más de 200.')).toBeTruthy()

    await userEvent.type(total(drawer), 'x')
    expect(drawer.getByText(/^Un número, como mucho/)).toBeTruthy()
  })

  it('«Cancelar» goes back to the notice', async () => {
    const { drawer } = await openAt()
    await openForm(drawer)
    await userEvent.click(drawer.getByRole('button', { name: 'Cancelar' }))

    expect(drawer.getByText(FULL)).toBeTruthy()
    expect(drawer.getByRole('button', { name: 'Pedir más' })).toBeTruthy()
    expect(drawer.queryByRole('textbox')).toBeNull()
  })

  it('a lost answer is asked again with the same key, and what was written stays', async () => {
    const { drawer, sent } = await openAt({ answer: () => problem({ status: 500, code: 'x' }) })
    await openForm(drawer)
    await userEvent.type(total(drawer), '300')
    await userEvent.click(send(drawer))
    expect(await screen.findByText('Algo ha fallado. Vuelve a intentarlo.')).toBeTruthy()
    expect(total(drawer).value).toBe('300')
    await userEvent.click(send(drawer))

    expect(sent).toHaveLength(2)
    expect(sent[0]?.key).toBe(sent[1]?.key)
  })
})

describe('what the notice says of a request', () => {
  it('@id:companies-829-2 who asked and when, and no other can be sent', async () => {
    const { drawer } = await openAt({
      request: waiting({ name: 'Nora Puig', isMe: false }, 1),
    })

    expect(await drawer.findByText('Nora Puig ya pidió más ayer.')).toBeTruthy()
    expect(drawer.queryByRole('button', { name: 'Pedir más' })).toBeNull()
    expect(drawer.queryByRole('textbox')).toBeNull()
  })

  it('@id:companies-829-2 somebody asked first while it was being written', async () => {
    const { drawer } = await openAt({
      answer: (limit) => {
        limit.request = waiting({ name: null, isMe: false })

        return problem({ status: 409, code: 'companies.already_requested' })
      },
    })
    await openForm(drawer)
    await userEvent.type(total(drawer), '300')
    await userEvent.click(send(drawer))

    expect(await drawer.findByText('Alguien ya pidió más hoy.')).toBeTruthy()
    expect(await screen.findByText('Ya hay una petición esperando respuesta.')).toBeTruthy()
  })

  it('@id:companies-829-4 left as it is, it says why and may be asked again', async () => {
    const { drawer } = await openAt({
      request: { status: 'declined', answer: 'Podemos ampliarlo en enero.' },
    })

    expect(await drawer.findByText('Por ahora el límite sigue en 200 lugares.')).toBeTruthy()
    expect(drawer.getByText('Respuesta a tu petición: «Podemos ampliarlo en enero.»')).toBeTruthy()
    await openForm(drawer)

    expect(drawer.getByText(FULL)).toBeTruthy()
    expect(total(drawer)).toBeTruthy()
  })

  it('@id:companies-829-3 raised while it was being written, the form to add is back', async () => {
    const { drawer } = await openAt({
      answer: (limit) => {
        limit.max = 300

        return problem({ status: 400, code: 'companies.invalid_request' })
      },
    })
    await openForm(drawer)
    await userEvent.type(total(drawer), '250')
    await userEvent.click(send(drawer))

    expect(await drawer.findByRole('textbox', { name: 'Nombre' })).toBeTruthy()
  })
})
