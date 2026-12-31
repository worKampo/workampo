// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { initI18n } from '../../../../_shared/i18n/i18n'
import { problem, renderApp } from '../../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../../_shared/testing/_shared/warm-app'
import {
  ANA,
  INVITED,
  inDays,
  invitationOf,
  notMember,
  offline,
  teamApi,
} from '../team.page.test-support'

// Ticket #411: a new link for one invitation or for the chosen rows.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function clipboard(writeText = vi.fn(async (_: string) => {})) {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
  return writeText
}

const recent = () => problem({ status: 409, code: 'companies.invitation_renewed_recently' })
const EXPIRED = {
  ...INVITED,
  invitation: { altKey: 'code-eva', expiresAt: inDays(-1), invitedBy: null },
}
const TOM = {
  ...INVITED,
  id: 'i-tom',
  email: 'tom@example.com',
  invitation: { altKey: 'code-tom', expiresAt: inDays(3), invitedBy: null },
}

type Answers = Record<string, () => Response>

async function openTeam(before: Record<string, unknown>[], answers: Answers = {}) {
  let items = before
  const asked: string[] = []
  const rendered = renderApp({
    path: '/c/northwind/team',
    answer: teamApi({
      list: () => Response.json({ items, total: items.length, counts: { role: {}, state: {} } }),
      invitations: (path) => {
        asked.push(path)
        const [, name = ''] = /^\/i-(.+)\/renew$/.exec(path) ?? []
        const response = answers[name]?.() ?? Response.json(invitationOf(name))
        const { invitation } = INVITED
        if (response.ok)
          items = items.map((row) => (row.id === `i-${name}` ? { ...row, invitation } : row))

        return response
      },
    }),
  })
  await screen.findByRole('link', { name: 'eva@example.com' })

  return { ...rendered, asked }
}

async function renewRow() {
  await userEvent.click(screen.getByRole('button', { name: 'Acciones de eva@example.com' }))
  await userEvent.click(await screen.findByRole('menuitem', { name: 'Renovar enlace' }))
}

async function renewChosen(...names: string[]) {
  for (const name of names)
    await userEvent.click(screen.getByRole('checkbox', { name: `Seleccionar ${name}` }))
  await userEvent.click(await screen.findByRole('button', { name: 'Renovar enlace' }))
}
const isChosen = (name: string) =>
  (screen.getByRole('checkbox', { name: `Seleccionar ${name}` }) as HTMLInputElement).checked

describe('renewing the link of one invitation', () => {
  it('@id:companies-411-8 from its row: the new link is copied and it has its days again', async () => {
    const writeText = clipboard()
    const { asked } = await openTeam([ANA, EXPIRED])
    expect(screen.getByText('Caducada')).toBeTruthy()

    await renewRow()

    expect(
      await screen.findByText('Enlace nuevo copiado para eva@example.com. El anterior ya no vale.'),
    ).toBeTruthy()
    expect(writeText).toHaveBeenCalledWith('https://app.test/invite/link-of-eva')
    expect(asked).toEqual(['/i-eva/renew'])
    expect(await screen.findByText('Caduca en 7 días')).toBeTruthy()
    expect(screen.queryByText('Caducada')).toBeNull()
  })

  it('a browser that does not let it copy is no failure', async () => {
    clipboard(vi.fn(async () => Promise.reject(new Error('denied'))))
    await openTeam([INVITED])

    await renewRow()

    expect(await screen.findByText('Enlace renovado: el anterior ya no vale')).toBeTruthy()
  })

  it.each([
    { when: 'too soon', eva: recent, text: 'No se ha podido renovar: ya se renovó hace poco.' },
    { when: 'without connection', eva: offline, text: 'Sin conexión: no se ha renovado nada.' },
    {
      when: 'when it is no longer there',
      eva: notMember,
      text: 'Esta invitación ya no está pendiente: la han aceptado o cancelado.',
    },
  ])('@id:companies-411-10 $when, it says why and copies nothing', async ({ eva, text }) => {
    const writeText = clipboard()
    await openTeam([INVITED], { eva })

    await renewRow()

    expect(await screen.findByText(text)).toBeTruthy()
    expect(writeText).not.toHaveBeenCalled()
  })
})

describe('renewing the chosen rows', () => {
  it('@id:companies-411-9 renews only the invitations, and the bar has no way to cancel', async () => {
    const { asked } = await openTeam([ANA, INVITED])

    await renewChosen('Ana', 'eva@example.com')

    expect(await screen.findByText('Enlace renovado: el anterior ya no vale')).toBeTruthy()
    expect(asked).toEqual(['/i-eva/renew'])
    expect(screen.queryByRole('button', { name: /Cancelar invitaci/ })).toBeNull()
    expect(screen.queryByText(/No se ha podido renovar|Ninguna de las seleccionadas/)).toBeNull()
    expect(screen.getByRole('link', { name: 'Ana' })).toBeTruthy()
    await waitFor(() => expect(isChosen('eva@example.com')).toBe(false))
  })

  it('with no invitation among them, says so and leaves them chosen', async () => {
    const { asked } = await openTeam([ANA, INVITED])

    await renewChosen('Ana')

    expect(
      await screen.findByText('Ninguna de las seleccionadas es una invitación pendiente.'),
    ).toBeTruthy()
    expect(asked).toEqual([])
    expect(isChosen('Ana')).toBe(true)
  })

  it('the refused ones stay chosen, with a notice of how many and why', async () => {
    await openTeam([INVITED, TOM], { tom: recent })

    await renewChosen('eva@example.com', 'tom@example.com')

    const notice = await screen.findByText(/^Se ha renovado 1 de los 2 enlaces\./)
    expect(notice.textContent).toContain('El de tom@example.com se renovó hace poco')
    expect(notice.textContent).toContain('Sigue seleccionada.')
    await waitFor(() => expect(isChosen('eva@example.com')).toBe(false))
    expect(isChosen('tom@example.com')).toBe(true)

    await userEvent.click(screen.getByRole('button', { name: 'Cerrar aviso' }))
    expect(screen.queryByText(/^Se ha renovado 1/)).toBeNull()
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 })),
    )
  })

  it('without connection nothing is renewed and all stay chosen', async () => {
    await openTeam([INVITED, TOM], { eva: offline, tom: offline })

    await renewChosen('eva@example.com', 'tom@example.com')

    expect(await screen.findByText('Sin conexión: no se ha renovado nada.')).toBeTruthy()
    expect(isChosen('eva@example.com')).toBe(true)
    expect(isChosen('tom@example.com')).toBe(true)
  })

  it('one just created that someone else cancelled leaves the list', async () => {
    renderApp({
      path: '/c/northwind/team?panel=invite',
      answer: teamApi({
        items: [ANA],
        invitations: (path) =>
          path === ''
            ? Response.json({ items: [invitationOf('eva')] }, { status: 201 })
            : notMember(),
      }),
    })
    await userEvent.type(
      await screen.findByRole('textbox', { name: 'Direcciones de email' }),
      'eva@example.com,',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Crear 1 invitación' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Hecho' }))
    await screen.findByRole('link', { name: 'eva@example.com' })

    await renewChosen('eva@example.com')

    expect(await screen.findByText(/^Esta invitación ya no está pendiente/)).toBeTruthy()
    await waitFor(() => expect(screen.queryByRole('link', { name: 'eva@example.com' })).toBeNull())
  })
})
