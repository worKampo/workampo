// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../../_shared/i18n/i18n'
import { problem } from '../../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../../_shared/testing/_shared/warm-app'
import { openSettings } from '../settings.page.test-support'

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

const LUIS = { userId: 'u2', name: 'Luis Pérez', email: 'luis@example.com', isFull: false }
const MARTA = { userId: 'u3', name: null, email: 'marta@example.com', isFull: false }
type Answer = () => Response | Promise<Response>

// Configuración of whoever has `role`, with `people` as those who may receive the company: a test may change them as someone
// else would. `transfer` answers instead of giving it; `list`, instead of the people.
function openOwnership({
  role = 'owner',
  people = [LUIS, MARTA],
  transfer,
  list,
  path = '/c/northwind/settings',
}: Partial<{
  role: string
  people: (typeof LUIS | typeof MARTA)[]
  transfer: Answer
  list: Answer
  path: string
}> = {}) {
  const asked: unknown[] = []
  const candidates = { items: people }
  const page = openSettings({
    role,
    path,
    other: async (request) => {
      const { pathname } = new URL(request.url)
      if (pathname === '/api/t/northwind/owner-candidates')
        return list ? list() : Response.json(candidates)
      if (pathname !== '/api/t/northwind/transfer') return undefined
      asked.push(await request.json())
      if (transfer) return transfer()
      page.company.role = 'admin'

      return new Response(null, { status: 204 })
    },
  })

  return { ...page, asked, candidates }
}

const button = () => screen.findByRole('button', { name: 'Transferir la propiedad…' })
const inDialog = () => within(screen.getByRole('dialog'))

async function openDialog() {
  await userEvent.click(await button())

  return screen.findByRole('dialog', { name: 'Transferir la propiedad' })
}

async function chooseLuis() {
  await openDialog()
  await userEvent.click(await inDialog().findByRole('radio', { name: 'Luis Pérez' }))

  return inDialog().getByRole<HTMLButtonElement>('button', { name: 'Transferir a Luis' })
}

async function expectNotOwner() {
  expect(await screen.findByText('Ya no eres el propietario de Northwind Logistics.')).toBeTruthy()
  expect(screen.queryByRole('dialog')).toBeNull()
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: 'Transferir la propiedad…' })).toBeNull(),
  )
}

const refusal = (status: number, code: string) => () => problem({ status, code })

describe('Empresa › Configuración: giving the company to someone else', () => {
  it('@id:companies-360-1 the owner chooses an administrator, is told, and has the button no more', async () => {
    const { asked } = openOwnership()

    await openDialog()
    const submit = await inDialog().findByRole<HTMLButtonElement>('button', {
      name: 'Transferir la propiedad',
    })
    expect(submit.disabled).toBe(true)
    expect(await inDialog().findByText('luis@example.com · Administrador')).toBeTruthy()
    expect(inDialog().getByRole('radio', { name: 'marta@example.com' })).toBeTruthy()
    expect(inDialog().getByRole('note').textContent).toBe(
      'Pasas a ser administrador de Northwind Logistics. El nuevo propietario puede cambiar tu rol.',
    )
    await userEvent.click(inDialog().getByRole('radio', { name: 'Luis Pérez' }))
    await userEvent.click(inDialog().getByRole('button', { name: 'Transferir a Luis' }))

    expect(
      await screen.findByText('Luis Pérez es ahora el propietario. Tú eres administrador.'),
    ).toBeTruthy()
    expect(asked).toEqual([{ userId: 'u2' }])
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Transferir la propiedad…' })).toBeNull()
    expect(screen.getByRole('textbox', { name: 'Nombre de la empresa' })).toBeTruthy()
    // What held the focus left the page.
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('heading', { level: 1, name: 'Configuración de Empresa' }),
      ),
    )
  })

  it('@id:companies-360-3 with no administrator of the whole company it says so and leads to Equipo', async () => {
    openOwnership({ people: [] })

    await openDialog()

    expect(
      await inDialog().findByText(/^Solo un administrador de toda la empresa puede recibir/),
    ).toBeTruthy()
    expect(inDialog().getByRole('link', { name: 'Ir a Equipo' }).getAttribute('href')).toBe(
      '/c/northwind/team',
    )
    expect(inDialog().queryByRole('button', { name: 'Transferir la propiedad' })).toBeNull()
  })

  it('@id:companies-360-4 an administrator does not see the button', async () => {
    openOwnership({ role: 'admin' })

    await screen.findByRole('textbox', { name: 'Nombre de la empresa' })

    expect(screen.queryByRole('group', { name: 'Acciones de riesgo' })).toBeNull()
  })

  it('@id:companies-360-5 whoever stopped being an administrator leaves the list, and the dialog says it', async () => {
    const { candidates } = openOwnership({
      transfer: refusal(409, 'companies.receiver_unavailable'),
    })
    const submit = await chooseLuis()

    candidates.items = [MARTA]
    await userEvent.click(submit)

    expect(await inDialog().findByText('Luis Pérez ya no puede recibir la propiedad.')).toBeTruthy()
    expect(inDialog().queryByRole('radio', { name: 'Luis Pérez' })).toBeNull()
    expect(
      inDialog().getByRole<HTMLButtonElement>('button', { name: 'Transferir la propiedad' })
        .disabled,
    ).toBe(true)
  })
})

describe('Empresa › Configuración: who owns as many companies as they may', () => {
  const FULL = 'No puede recibirla: ya tiene todas las empresas en propiedad que puede tener.'

  it('@id:companies-827-6 is listed with why, and cannot be chosen', async () => {
    openOwnership({
      people: [
        { ...LUIS, isFull: true },
        { ...MARTA, isFull: true },
      ],
    })
    await openDialog()

    const luis = await inDialog().findByRole<HTMLInputElement>('radio', { name: 'Luis Pérez' })
    expect(inDialog().getByText(`luis@example.com · ${FULL}`)).toBeTruthy()
    expect(inDialog().getByText(FULL)).toBeTruthy()
    await userEvent.click(luis)

    expect(luis.disabled).toBe(true)
    expect(luis.checked).toBe(false)
    expect(inDialog().queryByRole('button', { name: 'Transferir a Luis' })).toBeNull()
  })

  it('@id:companies-827-6 who reaches it meanwhile is no longer chosen, and the list says why', async () => {
    const { candidates } = openOwnership({
      transfer: refusal(409, 'companies.receiver_at_limit'),
    })
    const submit = await chooseLuis()

    candidates.items = [{ ...LUIS, isFull: true }, MARTA]
    await userEvent.click(submit)

    expect(await inDialog().findByText('Luis Pérez ya no puede recibir la propiedad.')).toBeTruthy()
    expect(inDialog().getByText(`luis@example.com · ${FULL}`)).toBeTruthy()
    expect(inDialog().getByRole<HTMLInputElement>('radio', { name: 'Luis Pérez' }).checked).toBe(
      false,
    )
  })
})

describe('Empresa › Configuración: coming from «Transferir la propiedad» of Mi cuenta', () => {
  const FROM_ACCOUNT = '/c/northwind/settings?transfer=1'

  it('@id:access-768-2 opens the dialog once: neither closing it nor a reload asks again', async () => {
    const { router } = openOwnership({ path: FROM_ACCOUNT })

    expect(await screen.findByRole('dialog', { name: 'Transferir la propiedad' })).toBeTruthy()
    await waitFor(() => expect(router.state.location.href).toBe('/c/northwind/settings'))
    await userEvent.click(inDialog().getByRole('button', { name: 'Cancelar' }))

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(await button()).toBeTruthy()
  })

  it('says it when the company is someone else’s by then', async () => {
    openOwnership({ path: FROM_ACCOUNT, role: 'admin' })

    await expectNotOwner()
  })
})

describe('Empresa › Configuración: the dialog while something goes otherwise', () => {
  it('stays busy and open until the answer, and is asked once', async () => {
    let answer = (_: Response) => {}
    const { asked } = openOwnership({
      transfer: () =>
        new Promise((resolve) => {
          answer = resolve
        }),
    })
    const submit = await chooseLuis()

    await userEvent.click(submit)
    await waitFor(() => expect(asked).toHaveLength(1))
    await userEvent.click(submit)
    await userEvent.click(inDialog().getByRole('button', { name: 'Cancelar' }))

    expect(screen.getByRole('dialog').contains(submit)).toBe(true)
    expect(submit.getAttribute('aria-busy')).toBe('true')
    expect(asked).toHaveLength(1)
    answer(new Response(null, { status: 204 }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it.each([
    { when: 'it is loading', list: () => new Promise<Response>(() => {}) },
    { when: 'there is nobody', list: () => Response.json({ items: [] }) },
    { when: 'there is someone to choose', list: () => Response.json({ items: [LUIS] }) },
  ])('a click outside does not close it while $when', async ({ list }) => {
    openOwnership({ list })
    const dialog = await openDialog()

    fireEvent.mouseDown(dialog)
    fireEvent.click(dialog)

    expect(screen.queryByRole('dialog')).toBe(dialog)
    await userEvent.click(inDialog().getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('without connection it says so and keeps who was chosen', async () => {
    openOwnership({
      transfer: () => {
        throw new TypeError('Failed to fetch')
      },
    })

    await userEvent.click(await chooseLuis())

    expect(await screen.findByText(/^Sin conexión: no se ha podido confirmar/)).toBeTruthy()
    expect(inDialog().getByRole<HTMLInputElement>('radio', { name: 'Luis Pérez' }).checked).toBe(
      true,
    )
  })

  it('says it when the company was already someone else’s, and the button goes', async () => {
    const { company } = openOwnership({ transfer: refusal(403, 'companies.forbidden') })
    const submit = await chooseLuis()

    company.role = 'admin'
    await userEvent.click(submit)

    await expectNotOwner()
  })

  it('when the company passed but the answer was lost, the dialog and the button go and it says why', async () => {
    const { company } = openOwnership({
      transfer: () => {
        company.role = 'admin'
        throw new TypeError('Failed to fetch')
      },
    })

    await userEvent.click(await chooseLuis())

    await expectNotOwner()
  })

  it('says it when the company was already someone else’s as the dialog opens', async () => {
    const { company } = openOwnership({ list: refusal(403, 'companies.forbidden') })
    const ask = await button()

    company.role = 'admin'
    await userEvent.click(ask)

    await expectNotOwner()
  })

  it('offers to try again when the people do not load', async () => {
    let isFailing = true
    openOwnership({
      list: () =>
        isFailing
          ? problem({ status: 400, code: 'api.invalid_request' })
          : Response.json({ items: [LUIS] }),
    })
    await openDialog()

    await inDialog().findByText('No se han podido cargar los administradores.')
    isFailing = false
    await userEvent.click(inDialog().getByRole('button', { name: 'Reintentar' }))

    expect(await inDialog().findByRole('radio', { name: 'Luis Pérez' })).toBeTruthy()
  })
})
