// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../../_shared/i18n/i18n'
import { problem, renderApp } from '../../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../../_shared/testing/_shared/warm-app'
import { ANA, LUCIA, notMember, offline, PAU, recordOf, teamApi } from '../team.page.test-support'

// Ticket #414: removing a person from the company, from their record.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

const done = () => new Response(null, { status: 204 })

// The record of Ana, among others, over an API that takes her out once removed. `after`: what her record says since.
// `isReaderOut`: whether the company no longer exists for who reads it. `held`: what the answer to removing her waits for.
async function openRecord({
  remove = done,
  over = {},
  after = notMember,
  others = [LUCIA, PAU],
  isReaderOut = () => false,
  held,
}: {
  remove?: () => Response
  over?: Record<string, unknown>
  after?: () => Response
  others?: Record<string, unknown>[]
  isReaderOut?: () => boolean
  held?: Promise<void>
} = {}) {
  const sent: string[] = []
  let isThere = true
  const [first, ...rest] = others
  const company = teamApi({
    list: () => {
      const items = [...(first ? [first] : []), ...(isThere ? [ANA] : []), ...rest]
      return Response.json({ items, total: items.length, counts: {} })
    },
    people: {
      'u-Ana': () =>
        isThere ? Response.json(recordOf('Ana', { name: 'Ana Ruiz', ...over })) : after(),
      'u-Pau': () => Response.json(recordOf('Pau')),
      'u-Ana/remove': () => {
        sent.push('u-Ana')
        const response = remove()
        if (response.ok || response.status === 404) isThere = false
        return response
      },
    },
  })
  const rendered = renderApp({
    path: '/c/northwind/team',
    answer: async (request) => {
      const { pathname } = new URL(request.url)
      if (pathname.endsWith('/remove')) await held
      return isReaderOut() && pathname.startsWith('/api/t/northwind/')
        ? notMember()
        : company(request)
    },
  })
  await userEvent.click(await screen.findByRole('link', { name: 'Ana' }))
  const record = within(await screen.findByRole('dialog', { name: 'Ana Ruiz' }))
  await record.findByText('Se unió')

  return { ...rendered, record, sent }
}

async function ask(options?: Parameters<typeof openRecord>[0]) {
  const opened = await openRecord(options)
  await userEvent.click(opened.record.getByRole('button', { name: 'Quitar a Ana…' }))
  const dialog = within(await screen.findByRole('alertdialog', { name: '¿Quitar a Ana Ruiz?' }))

  return { ...opened, dialog }
}

type Dialog = Awaited<ReturnType<typeof ask>>['dialog']
const field = (dialog: Dialog) => dialog.getByLabelText('Escribe ELIMINAR para confirmar')
const button = (dialog: Dialog) => dialog.getByRole('button', { name: 'Quitar de la empresa' })
async function confirm(dialog: Dialog) {
  await userEvent.type(field(dialog), 'ELIMINAR')
  await userEvent.click(button(dialog))
}

describe('removing a person', () => {
  it('@id:companies-414-1 asks for the word, and once removed they leave Equipo', async () => {
    const { dialog, sent, router } = await ask()
    expect(
      dialog.getByText(
        'Ana pierde el acceso a Northwind Logistics al instante. Su cuenta y sus otras empresas siguen igual. No se puede deshacer: tendrías que volver a invitar a Ana.',
      ),
    ).toBeTruthy()
    expect(document.activeElement).toBe(field(dialog))
    expect(button(dialog).hasAttribute('disabled')).toBe(true)
    await userEvent.type(field(dialog), 'eliminar{Enter}')
    expect(button(dialog).hasAttribute('disabled')).toBe(true)
    expect(sent).toEqual([])

    await userEvent.clear(field(dialog))
    await confirm(dialog)

    expect(await screen.findByText('Has quitado a Ana Ruiz de Northwind Logistics')).toBeTruthy()
    expect(sent).toEqual(['u-Ana'])
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(router.state.location.search).not.toHaveProperty('member')
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Ana' })).toBeNull())
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Pau' }))
    // Nothing offers to undo it.
    expect(screen.queryByRole('button', { name: 'Deshacer' })).toBeNull()
  })

  it('an answer that comes late leaves open the record of someone else opened meanwhile', async () => {
    let answer = () => {}
    const held = new Promise<void>((resolve) => {
      answer = resolve
    })
    const { dialog, router } = await ask({ held })
    await confirm(dialog)
    router.history.back()
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await userEvent.click(await screen.findByRole('link', { name: 'Pau' }))
    const other = await screen.findByRole('dialog', { name: 'Pau' })

    answer()

    expect(await screen.findByText('Has quitado a Ana Ruiz de Northwind Logistics')).toBeTruthy()
    // Time for a late close to show.
    await new Promise((resolve) => setTimeout(resolve, 500))
    expect(screen.getByRole('dialog', { name: 'Pau' })).toBeTruthy()
    expect(router.state.location.search).toMatchObject({ member: 'u-Pau' })
    expect(other.contains(document.activeElement)).toBe(true)
  })

  it('with no row left the focus goes to the title', async () => {
    const { dialog } = await ask({ others: [] })

    await confirm(dialog)

    await screen.findByText('Has quitado a Ana Ruiz de Northwind Logistics')
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }))
  })

  it('«Cancelar» changes nothing and leaves the record open', async () => {
    const { dialog, sent, record } = await ask()

    await userEvent.click(dialog.getByRole('button', { name: 'Cancelar' }))

    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(sent).toEqual([])
    expect(document.activeElement).toBe(record.getByRole('button', { name: 'Quitar a Ana…' }))
  })

  it('@id:companies-414-10 says how many invitations they sent are still open', async () => {
    const { dialog } = await ask({ over: { pendingInvitations: 1 } })

    expect(
      dialog.getByText(
        'Ana envió 1 invitación que sigue pendiente. Sigue valiendo: revísala en Equipo.',
      ),
    ).toBeTruthy()
  })

  it('@id:companies-414-10 several, in plural', async () => {
    const { dialog } = await ask({ over: { pendingInvitations: 2 } })

    expect(
      dialog.getByText(
        'Ana envió 2 invitaciones que siguen pendientes. Siguen valiendo: revísalas en Equipo.',
      ),
    ).toBeTruthy()
  })

  it('@id:companies-414-11 says nothing of invitations without any', async () => {
    const { dialog } = await ask()

    expect(dialog.queryByText(/invitaci/)).toBeNull()
  })

  it('without connection it says so and stays open to try again', async () => {
    const { dialog } = await ask({ remove: offline })

    await confirm(dialog)

    expect(
      await screen.findByText('Sin conexión: no se ha quitado a nadie. Vuelve a intentarlo.'),
    ).toBeTruthy()
    expect(screen.getByRole('alertdialog')).toBeTruthy()
  })

  it('any other refusal is said with the question still open', async () => {
    const { dialog } = await ask({
      remove: () => problem({ status: 429, code: 'api.too_many_changes' }),
    })

    await confirm(dialog)

    expect(await screen.findByText(/demasiados cambios/i)).toBeTruthy()
    expect(screen.getByRole('alertdialog')).toBeTruthy()
  })

  const GONE =
    'No se ha podido quitar a Ana: ya no está en la empresa o tiene accesos fuera de tu rama.'

  it('one removed meanwhile by someone else closes the question and the record, and says it', async () => {
    const { dialog } = await ask({ remove: notMember })

    await confirm(dialog)

    expect(await screen.findByText(GONE)).toBeTruthy()
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })

  it('@id:companies-414-2 whoever is removed with the question open is told of that, not of the other person', async () => {
    let isOut = false
    const { dialog } = await ask({ isReaderOut: () => isOut })

    isOut = true
    await confirm(dialog)

    expect(
      await screen.findByRole('heading', { name: 'Ya no estás en Northwind Logistics' }),
    ).toBeTruthy()
    // Time for a late notice to show.
    await new Promise((resolve) => setTimeout(resolve, 500))
    expect(screen.queryByText(GONE)).toBeNull()
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })

  it('one given an access outside the branch meanwhile keeps the record, which says why', async () => {
    const { dialog, record } = await ask({
      remove: notMember,
      after: () => Response.json(recordOf('Ana', { name: 'Ana Ruiz', hasAccessOutside: true })),
    })

    await confirm(dialog)

    expect(await screen.findByText(GONE)).toBeTruthy()
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(record.getByText(/^Tiene accesos fuera de tu rama/)).toBeTruthy()
  })
})

describe('«Quitar de la empresa…» of a row', () => {
  async function openMenu(over: Record<string, unknown> = {}) {
    renderApp({
      path: '/c/northwind/team',
      answer: teamApi({
        items: [LUCIA, { ...ANA, ...over }],
        people: { 'u-Ana': () => Response.json(recordOf('Ana')) },
      }),
    })
    await userEvent.click(await screen.findByRole('button', { name: 'Acciones de Ana' }))
    await screen.findByRole('menuitem', { name: 'Dar acceso…' })
  }

  it('@id:companies-414-1 opens the record with the question over it; opening it again does not', async () => {
    await openMenu()

    await userEvent.click(screen.getByRole('menuitem', { name: 'Quitar de la empresa…' }))

    const dialog = within(await screen.findByRole('alertdialog', { name: '¿Quitar a Ana?' }))
    expect(document.activeElement).toBe(field(dialog))
    await userEvent.click(dialog.getByRole('button', { name: 'Cancelar' }))
    const record = within(screen.getByRole('dialog', { name: 'Ana' }))
    expect(record.getByRole('button', { name: 'Quitar a Ana…' })).toBeTruthy()

    await userEvent.click(record.getByRole('button', { name: 'Cerrar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await userEvent.click(await screen.findByRole('link', { name: 'Ana' }))
    await screen.findByRole('button', { name: 'Quitar a Ana…' })
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })

  it('@id:companies-414-7 is not there for someone with accesses outside the branch', async () => {
    await openMenu({ hasAccessOutside: true })

    expect(screen.queryByRole('menuitem', { name: 'Quitar de la empresa…' })).toBeNull()
  })
})

describe('who cannot be removed', () => {
  it('@id:companies-414-7 the record of someone with accesses outside the branch says so instead', async () => {
    const { record } = await openRecord({ over: { hasAccessOutside: true } })

    expect(
      record.getByText('Tiene accesos fuera de tu rama: quítale los de tu rama desde Accesos.'),
    ).toBeTruthy()
    expect(record.queryByRole('button', { name: /^Quitar a/ })).toBeNull()
  })

  it('@id:companies-414-3 the record of the owner does not offer it', async () => {
    const roles = [
      { roleKey: 'owner', unit: { id: 'root', name: 'Northwind Logistics', isRoot: true } },
    ]
    const { record } = await openRecord({ over: { roles } })

    expect(record.queryByRole('button', { name: /^Quitar a/ })).toBeNull()
  })

  it('@id:companies-414-5 nor does one’s own', async () => {
    const { record } = await openRecord({ over: { userId: 'u1' } })

    expect(record.queryByRole('button', { name: /^Quitar a/ })).toBeNull()
  })
})
