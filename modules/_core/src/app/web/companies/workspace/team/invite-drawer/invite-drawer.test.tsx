// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { initI18n } from '../../../../_shared/i18n/i18n'
import { problem, renderApp } from '../../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../../_shared/testing/_shared/warm-app'
import { ANA, invitationOf, offline, teamApi } from '../team.page.test-support'

// Ticket #411: the form «Invitar miembros» and what it gives.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

type Options = NonNullable<Parameters<typeof teamApi>[0]>
type Sent = { key: string | null; items: { email: string; roleKey: string; unitId: string }[] }

async function openForm({
  answer,
  search = '',
  ...options
}: Options & {
  answer?: (sent: Sent) => Response
  search?: string
} = {}) {
  const sent: Sent[] = []
  const rendered = renderApp({
    path: `/c/northwind/team?panel=invite${search}`,
    answer: teamApi({
      items: [ANA],
      invitations: async (_, request) => {
        const { items } = (await request.json()) as Pick<Sent, 'items'>
        const last = { key: request.headers.get('idempotency-key'), items }
        sent.push(last)
        const created = items.map(({ email }) => invitationOf(email.split('@')[0] ?? ''))
        return answer?.(last) ?? Response.json({ items: created }, { status: 201 })
      },
      ...options,
    }),
  })
  const drawer = within(await screen.findByRole('dialog', { name: 'Invitar miembros' }))
  const field = await drawer.findByRole('textbox', { name: 'Direcciones de email' })

  return { ...rendered, drawer, field, sent }
}

const refusal = (errors: { pointer: string; code: string }[]) =>
  Response.json(
    { type: 'about:blank', status: 409, code: errors[0]?.code, errors },
    { status: 409 },
  )

describe('Invitar miembros', () => {
  it('@id:companies-411-11 writing adds nothing until Enter, and the focus stays', async () => {
    const { drawer, field, sent } = await openForm()

    await userEvent.type(field, 'yo@test.example')
    expect((field as HTMLInputElement).value).toBe('yo@test.example')
    expect(drawer.queryByRole('button', { name: /^Quitar .*@/ })).toBeNull()

    await userEvent.type(field, '{Enter}')
    expect(drawer.getByRole('button', { name: 'Quitar yo@test.example' })).toBeTruthy()
    expect((field as HTMLInputElement).value).toBe('')
    expect(document.activeElement).toBe(field)
    expect(sent).toEqual([])
  })

  it('@id:companies-411-12 of what is pasted, the complete ones are added and the last stays', async () => {
    const { drawer, field } = await openForm()
    await userEvent.click(field)

    await userEvent.paste('p1@test.example p2@test.example; p3')

    expect(drawer.getByRole('button', { name: 'Quitar p1@test.example' })).toBeTruthy()
    expect(drawer.getByRole('button', { name: 'Quitar p2@test.example' })).toBeTruthy()
    expect(drawer.getAllByRole('button', { name: /^Quitar / })).toHaveLength(2)
    expect((field as HTMLInputElement).value).toBe('p3')
    expect(document.activeElement).toBe(field)
  })

  it('counts the ones that are addresses and says how many it leaves out', async () => {
    const { drawer, field } = await openForm()

    await userEvent.type(field, 'ana.b@test.example,nada,')

    expect(drawer.getByText('1 dirección no es válida y se omitirá.')).toBeTruthy()
    expect(field.getAttribute('aria-invalid')).toBeNull()
    expect(drawer.getByRole('button', { name: 'Crear 1 invitación' })).toBeTruthy()
  })

  it('@id:companies-732-2 what a role can do is told without choosing it or losing what is written', async () => {
    const { drawer, field } = await openForm()
    await userEvent.type(field, 'eva@example.com,tom@example.com,')
    const icon = drawer.getByRole('button', { name: 'Qué puede hacer un Administrador' })

    await userEvent.click(icon)
    const dialog = within(
      await screen.findByRole('dialog', { name: 'Qué puede hacer un Administrador' }),
    )
    expect(await dialog.findByRole('region', { name: 'Estructura' })).toBeTruthy()
    await userEvent.click(dialog.getAllByRole('button', { name: 'Cerrar' })[0] as Element)

    await waitFor(() => expect(document.activeElement).toBe(icon))
    expect(drawer.getByRole<HTMLInputElement>('radio', { name: 'Miembro' }).checked).toBe(true)
    expect(drawer.getAllByRole('button', { name: /^Quitar / })).toHaveLength(2)
  })

  it('@id:companies-411-14 one person gets the message ready to send, with the link in it', async () => {
    const { drawer, field, sent } = await openForm()
    await userEvent.type(field, 'eva@example.com')
    await userEvent.click(drawer.getByRole('radio', { name: /^Lector/ }))
    await userEvent.click(drawer.getByRole('button', { name: 'Crear 1 invitación' }))

    expect(await drawer.findByText('1 invitación creada.')).toBeTruthy()
    expect(sent[0]?.items).toEqual([
      { email: 'eva@example.com', roleKey: 'viewer', unitId: 'root' },
    ])
    const box = within(drawer.getByRole('group', { name: 'Envíalo tú: no enviamos emails' }))
    const message = box.getByRole('textbox', { name: 'Mensaje' })
    expect(message.textContent).toContain('https://app.test/invite/link-of-eva')
    expect(drawer.getByRole('button', { name: 'Descargar enlaces (CSV)' })).toBeTruthy()
  })

  it('@id:companies-411-1 several get only the file, and are in the list at once', async () => {
    const { drawer, field } = await openForm()
    await userEvent.type(field, 'eva@example.com,tom@example.com,')
    await userEvent.click(drawer.getByRole('button', { name: 'Crear 2 invitaciones' }))

    expect(await drawer.findByText('2 invitaciones creadas.')).toBeTruthy()
    expect(drawer.queryByRole('group', { name: /Envíalo tú/ })).toBeNull()
    await userEvent.click(drawer.getByRole('button', { name: 'Hecho' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByRole('link', { name: 'eva@example.com' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'tom@example.com' })).toBeTruthy()
  })

  it('what the filters would hide stays in the list, and is said on closing', async () => {
    const { drawer, field } = await openForm({ search: '&f.role=admin' })
    await userEvent.type(field, 'eva@example.com')
    await userEvent.click(drawer.getByRole('button', { name: 'Crear 1 invitación' }))
    await userEvent.click(await drawer.findByRole('button', { name: 'Hecho' }))

    expect(await screen.findByText(/^eva@example.com no coincide con los filtros/)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'eva@example.com' })).toBeTruthy()
  })

  it('@id:companies-411-2 each one that cannot be invited says why, and nothing written is lost', async () => {
    const { drawer, field, sent } = await openForm({
      answer: () =>
        refusal([
          { pointer: '/items/0/email', code: 'companies.already_member' },
          { pointer: '/items/1/email', code: 'companies.already_invited' },
        ]),
    })
    await userEvent.type(field, 'eva@example.com,tom@example.com,leo@example.com,')
    await userEvent.click(drawer.getByRole('button', { name: 'Crear 3 invitaciones' }))

    expect(await drawer.findByText(/Esta persona ya está en la empresa\./)).toBeTruthy()
    expect(field.getAttribute('aria-invalid')).toBe('true')
    await waitFor(() => expect(document.activeElement).toBe(field))
    expect(drawer.getByText(/Esta persona ya tiene una invitación\./)).toBeTruthy()
    expect(drawer.getAllByRole('button', { name: /^Quitar / })).toHaveLength(3)

    await userEvent.click(drawer.getByRole('button', { name: 'Quitar eva@example.com' }))
    expect(drawer.queryByText(/Esta persona ya está en la empresa\./)).toBeNull()
    expect(sent).toHaveLength(1)
  })

  it('@id:companies-411-13 someone still leaving the company says so, and their address stays', async () => {
    const { drawer, field } = await openForm({
      answer: () => refusal([{ pointer: '/items/0/email', code: 'companies.member_leaving' }]),
    })
    await userEvent.type(field, 'eva@example.com,')
    await userEvent.click(drawer.getByRole('button', { name: 'Crear 1 invitación' }))

    expect(
      await drawer.findByText(
        /Esta persona aún está saliendo de la empresa\. Podrás invitarla de nuevo en un rato\./,
      ),
    ).toBeTruthy()
    expect(drawer.getByRole('button', { name: 'Quitar eva@example.com' })).toBeTruthy()
    expect(drawer.queryByText(/invitación creada/)).toBeNull()
  })

  it('@id:companies-411-33 a retry of the same people sends the same key, and of others a new one', async () => {
    const { drawer, field, sent } = await openForm({ answer: offline })
    const create = () => userEvent.click(drawer.getByRole('button', { name: /^Crear \d invitaci/ }))
    await userEvent.type(field, 'eva@example.com,')
    await create()
    expect(await screen.findByText(/^Sin conexión: no se han enviado/)).toBeTruthy()
    await create()
    await waitFor(() => expect(sent).toHaveLength(2))
    await userEvent.type(field, 'tom@example.com,')
    await create()
    await waitFor(() => expect(sent).toHaveLength(3))

    expect(sent[0]?.key).toBeTruthy()
    expect(sent[1]?.key).toBe(sent[0]?.key)
    expect(sent[2]?.key).not.toBe(sent[0]?.key)
  })

  it('@id:companies-411-38 the limit of the company is said only once it is passed, with what is left', async () => {
    const limit = { perRequest: 50, perCompany: 40, windowSeconds: 7200, remaining: 1 }
    const { drawer, field } = await openForm({ limit })
    await userEvent.type(field, 'eva@example.com,')
    expect(drawer.queryByText(/invitar hasta/)).toBeNull()

    await userEvent.type(field, 'tom@example.com,')

    expect(
      await drawer.findByText(
        'Tu empresa puede invitar hasta 40 personas cada 2 horas. Ahora queda 1: sobra 1.',
      ),
    ).toBeTruthy()
    const create = drawer.getByRole('button', { name: 'Crear 2 invitaciones' })
    expect((create as HTMLButtonElement).disabled).toBe(true)

    await userEvent.click(drawer.getByRole('button', { name: 'Quitar tom@example.com' }))
    expect(drawer.queryByText(/invitar hasta/)).toBeNull()
    const createOne = drawer.getByRole('button', { name: 'Crear 1 invitación' })
    expect((createOne as HTMLButtonElement).disabled).toBe(false)
  })

  it.each([
    { remaining: 9, text: 'Puedes invitar hasta 2 personas a la vez: sobra 1.' },
    // Both are passed: the one of the company is said.
    {
      remaining: 0,
      text: 'Tu empresa puede invitar hasta 40 personas cada 2 horas. Ahora quedan 0: sobran 3.',
    },
  ])(
    '@id:companies-411-38 over what fits at once, with $remaining left',
    async ({ remaining, text }) => {
      const limit = { perRequest: 2, perCompany: 40, windowSeconds: 7200, remaining }
      const { drawer, field } = await openForm({ limit })

      await userEvent.type(field, 'eva@example.com,tom@example.com,leo@example.com,')

      expect(await drawer.findByText(text)).toBeTruthy()
      const create = drawer.getByRole('button', { name: 'Crear 3 invitaciones' })
      expect((create as HTMLButtonElement).disabled).toBe(true)
    },
  )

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

  it('without an answer about the limit, the form is there all the same', async () => {
    const { field } = await openForm({ limitAnswer: () => problem({ status: 500, code: 'x' }) })

    expect(field).toBeTruthy()
  })

  it('@id:companies-411-7 refused by the limit, it says how many and how often, and keeps the addresses', async () => {
    const limit = { perRequest: 50, perCompany: 40, windowSeconds: 3600, remaining: 5 }
    const { drawer, field } = await openForm({
      answer: () => {
        limit.remaining = 0
        return problem({ status: 429, code: 'companies.too_many_invitations' })
      },
      limit,
    })
    await userEvent.type(field, 'eva@example.com,')
    await userEvent.click(drawer.getByRole('button', { name: 'Crear 1 invitación' }))

    expect(await drawer.findByText(/invitar hasta 40 personas cada hora/)).toBeTruthy()
    expect(drawer.getByRole('button', { name: 'Quitar eva@example.com' })).toBeTruthy()
    expect(drawer.queryByText(/invitación creada/)).toBeNull()
  })

  it('@id:companies-411-5 who administers a unit may choose only it and what is inside', async () => {
    const { drawer, field, sent } = await openForm({ role: null, manages: ['norte', 'almacen'] })
    await userEvent.click(drawer.getByLabelText('Dónde'))
    const places = await screen.findAllByRole('menuitemradio')

    expect(places.map((place) => place.textContent)).toEqual([
      expect.stringContaining('Sede Norte'),
      expect.stringContaining('Almacén Norte'),
    ])
    await userEvent.click(places[1] as Element)
    await userEvent.type(field, 'eva@example.com,')
    await userEvent.click(drawer.getByRole('button', { name: 'Crear 1 invitación' }))
    await waitFor(() => expect(sent[0]?.items[0]?.unitId).toBe('almacen'))
  })

  it('who may invite nowhere and comes by a link is told so', async () => {
    renderApp({
      path: '/c/northwind/team?panel=invite',
      answer: teamApi({ role: null, manages: [] }),
    })
    const drawer = within(await screen.findByRole('dialog', { name: 'Invitar miembros' }))

    expect(await drawer.findByText('Error 403')).toBeTruthy()
    expect(drawer.queryByRole('textbox')).toBeNull()
  })

  it('@id:companies-411-33 a lost answer can be asked for again though its people used up the limit', async () => {
    const limit = { perRequest: 50, perCompany: 40, windowSeconds: 3600, remaining: 1 }
    let isLost = true
    const { drawer, field, sent } = await openForm({
      limit,
      answer: ({ items }) => {
        if (!isLost) return Response.json({ items: items.map(() => invitationOf('eva')) })
        isLost = false
        limit.remaining = 0
        return offline()
      },
    })
    await userEvent.type(field, 'eva@example.com,')
    await userEvent.click(drawer.getByRole('button', { name: 'Crear 1 invitación' }))
    await screen.findByText(/^Sin conexión: no se han enviado/)
    window.dispatchEvent(new Event('visibilitychange'))

    await userEvent.click(drawer.getByRole('button', { name: 'Crear 1 invitación' }))

    expect(await screen.findByRole('button', { name: 'Hecho' })).toBeTruthy()
    expect(sent[1]?.key).toBe(sent[0]?.key)
  })

  it('stopped by the limit, it goes on by itself once there is room again', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setInterval', 'clearInterval'] })
    const limit = { perRequest: 50, perCompany: 40, windowSeconds: 3600, remaining: 0 }
    const { drawer, field } = await openForm({ limit })
    await userEvent.type(field, 'eva@example.com,')
    expect(await drawer.findByText(/invitar hasta 40 personas/)).toBeTruthy()

    limit.remaining = 40
    await vi.advanceTimersByTimeAsync(60_000)

    await waitFor(() => expect(drawer.queryByText(/invitar hasta/)).toBeNull())
  })
})
