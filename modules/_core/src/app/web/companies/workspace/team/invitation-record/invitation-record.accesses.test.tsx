// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../../_shared/i18n/i18n'
import { problem, renderApp } from '../../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../../_shared/testing/_shared/warm-app'
import { access } from '../record/record.test-support'
import { INVITED, inDays, invitationOf, LUCIA, notMember, teamApi } from '../team.page.test-support'

// Ticket #692: the accesses of a pending invitation, changed in its record.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

type Given = ReturnType<typeof access>
type Sent = { method: string; path: string; body: unknown; key: string | null }

const NORTE = access('member', 'norte')
const SUR = access('viewer', 'sur')
const GONE = 'Esta invitación ya no está pendiente: la han aceptado o cancelado.'

// The invitation of eva behind an API that keeps what it is sent. `refuse` answers a change instead of it, and from then
// on the invitation is no longer there when `leaves`.
async function openInvitation({
  accesses = [NORTE],
  over = {},
  refuse,
  refuseUndo,
  leaves = false,
  search = '',
  ...options
}: {
  accesses?: Given[]
  over?: Record<string, unknown>
  refuse?: () => Response
  refuseUndo?: () => Response
  leaves?: boolean
  search?: string
} & NonNullable<Parameters<typeof teamApi>[0]> = {}) {
  const sent: Sent[] = []
  let now = accesses
  let before = accesses
  let isGone = false
  const team = teamApi({
    items: [INVITED],
    ...options,
    invitations: async (path, request) => {
      if (request.method === 'GET')
        return isGone ? notMember() : Response.json(invitationOf('eva', { accesses: now, ...over }))
      const change = path.replace('/i-eva', '')
      const isRemoval = change.endsWith('/remove')
      const body = isRemoval ? null : ((await request.json()) as Record<string, string>)
      sent.push({
        method: request.method,
        path: change,
        body,
        key: request.headers.get('idempotency-key'),
      })
      if (refuse) {
        isGone = leaves
        return refuse()
      }
      const unitId = body?.unitId ?? change.split('/')[2] ?? ''
      before = now
      now = now.filter(({ unit }) => unit.id !== unitId)
      const wrote = now.length === before.length ? 'given' : 'changed'
      const kind = isRemoval ? 'removed' : wrote
      if (body) now = [...now, access(String(body.roleKey), unitId)]

      return Response.json({ changes: [{ id: 'c1', action: `core.members.access_${kind}` }] })
    },
  })
  const { router } = renderApp({
    path: `/c/northwind/team?invitation=code-eva${search}`,
    answer: (request) => {
      if (!new URL(request.url).pathname.endsWith('/undo')) return team(request)
      if (refuseUndo) return refuseUndo()
      now = before

      return Response.json({ id: 'c2' })
    },
  })
  const record = within(await screen.findByRole('dialog', { name: 'eva@example.com' }))
  const given = within(await record.findByRole('region', { name: 'Entrará con' }))
  await given.findAllByText(/^(En toda|Solo en|También en|Ya lo cubre)/)

  return { router, record, given, sent }
}

const roleIn = (given: Awaited<ReturnType<typeof openInvitation>>['given'], unit: string) =>
  given.getByRole('combobox', { name: `Rol en ${unit}` })

describe('what an invitation gives', () => {
  it('@id:companies-692-1 another access is given with «+», with no «Guardar» in the record', async () => {
    const { record, given, sent } = await openInvitation()
    expect(record.queryByRole('button', { name: 'Guardar' })).toBeNull()

    await userEvent.click(given.getByRole('button', { name: 'Dar acceso' }))
    const block = within(given.getByRole('group', { name: 'Dar acceso' }))
    await userEvent.selectOptions(block.getByLabelText('Rol'), 'Lector')
    await userEvent.click(block.getByLabelText('Dónde'))
    await userEvent.click(await screen.findByRole('menuitemradio', { name: /^Sede Sur/ }))
    await userEvent.click(block.getByRole('button', { name: 'Guardar' }))

    expect(
      await screen.findByText('eva@example.com tiene acceso a Sede Sur como Lector'),
    ).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Deshacer', hidden: true })).toBeTruthy()
    await waitFor(() => expect(given.getAllByRole('listitem')).toHaveLength(2))
    expect(sent).toMatchObject([
      { method: 'POST', path: '/accesses', body: { unitId: 'sur', roleKey: 'viewer' } },
    ])
    expect(sent[0]?.key).toBeTruthy()
  })

  it('@id:companies-692-2 one is removed with ✕, and «Deshacer» brings it back', async () => {
    const { given, sent } = await openInvitation({ accesses: [NORTE, SUR] })

    await userEvent.click(given.getByRole('button', { name: 'Quitar Lector en Sede Sur' }))

    await screen.findByText('Acceso a Sede Sur quitado')
    await waitFor(() => expect(given.getAllByRole('listitem')).toHaveLength(1))
    expect(sent).toMatchObject([{ method: 'POST', path: '/accesses/sur/remove' }])

    await userEvent.click(screen.getByRole('button', { name: 'Deshacer', hidden: true }))

    await screen.findByText('Cambio deshecho')
    await waitFor(() => expect(given.getAllByRole('listitem')).toHaveLength(2))
  })

  it('@id:companies-692-3 the only one stays, and says to cancel the invitation instead', async () => {
    const { given, sent } = await openInvitation()
    const remove = given.getByRole('button', { name: 'Quitar Miembro en Sede Norte' })
    expect(remove.getAttribute('aria-disabled')).toBe('true')

    await userEvent.click(remove)

    expect(
      (
        await screen.findAllByText(
          'Necesita al menos un acceso. Para no invitarle, cancela la invitación.',
        )
      ).length,
    ).toBeGreaterThan(0)
    expect(sent).toEqual([])
  })

  it('@id:companies-692-3 a «Deshacer» that would take the last one says to cancel the invitation', async () => {
    const { given } = await openInvitation({
      accesses: [NORTE, SUR],
      refuseUndo: () => problem({ status: 409, code: 'companies.invitation_last_access' }),
    })
    await userEvent.selectOptions(roleIn(given, 'Sede Sur'), 'Administrador')

    await userEvent.click(await screen.findByRole('button', { name: 'Deshacer', hidden: true }))

    expect(
      await screen.findByText(
        'Necesita al menos un acceso. Para no invitarle, cancela la invitación.',
      ),
    ).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Reintentar', hidden: true })).toBeNull()
  })

  it('the only one the reader sees is removed when it has others', async () => {
    const { given } = await openInvitation({ over: { hasOneAccess: false } })

    expect(
      given
        .getByRole('button', { name: 'Quitar Miembro en Sede Norte' })
        .hasAttribute('aria-disabled'),
    ).toBe(false)
  })

  it('@id:companies-692-4 whoever manages a branch chooses only in it', async () => {
    const { given } = await openInvitation({ role: null, manages: ['norte', 'almacen'] })
    await userEvent.click(given.getByRole('button', { name: 'Dar acceso' }))

    await userEvent.click(given.getByLabelText('Dónde'))

    const places = (await screen.findAllByRole('menuitemradio')).map((place) => place.textContent)
    expect(places.some((place) => place?.includes('Sede Norte'))).toBe(true)
    expect(places.some((place) => /Sede Sur|Northwind/.test(place ?? ''))).toBe(false)
  })

  it('what is chosen in the block and not saved is asked about before closing', async () => {
    const { given } = await openInvitation()
    await userEvent.click(given.getByRole('button', { name: 'Dar acceso' }))
    await userEvent.selectOptions(given.getByLabelText('Rol'), 'Lector')

    await userEvent.click(screen.getByRole('button', { name: 'Cerrar' }))

    expect(await screen.findByRole('alertdialog', { name: '¿Descartar los cambios?' })).toBeTruthy()
  })
})

describe('an invitation that can no longer change', () => {
  it('@id:companies-692-6 accepted or cancelled meanwhile, nothing is saved, it says so, the record closes and the list loses it', async () => {
    let items = [LUCIA, INVITED]
    const { router, given } = await openInvitation({
      list: () => Response.json({ items, total: items.length, counts: {} }),
      refuse: () => {
        items = [LUCIA]
        return problem({ status: 409, code: 'companies.invitation_invalid' })
      },
      leaves: true,
    })

    await userEvent.selectOptions(roleIn(given, 'Sede Norte'), 'Lector')

    const notice = await screen.findByText(GONE)
    expect(notice.closest('[role="alert"]')).toBeTruthy()
    await waitFor(() => expect(router.state.location.search).not.toHaveProperty('invitation'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(screen.queryByRole('link', { name: 'eva@example.com' })).toBeNull())
    expect(screen.getByRole('link', { name: 'Lucía' })).toBeTruthy()
  })

  it('@id:companies-692-9 expired, it is only read and says to renew its link first', async () => {
    const { given } = await openInvitation({ over: { expiresAt: inDays(-1) } })

    expect(given.getByText('Ha caducado: renueva el enlace para cambiar sus accesos.')).toBeTruthy()
    expect(given.queryByRole('combobox')).toBeNull()
    expect(given.queryByRole('button', { name: /^(Dar|Quitar)/ })).toBeNull()
  })
})

describe('its row in the list', () => {
  it('that no longer matches the filters stays up to date, and the toast says so', async () => {
    let asked = 0
    const { given } = await openInvitation({
      search: '&f.role=member',
      list: () => {
        asked += 1
        const items = asked === 1 ? [LUCIA, INVITED] : [LUCIA]

        return Response.json({ items, total: items.length, counts: {} })
      },
    })

    await userEvent.selectOptions(roleIn(given, 'Sede Norte'), 'Administrador')

    expect(
      await screen.findByText(
        'eva@example.com es ahora Administrador en Sede Norte. eva@example.com ya no coincide con los filtros: sigue en la lista hasta que cambies la vista.',
      ),
    ).toBeTruthy()
    const row = screen
      .getAllByRole('row', { hidden: true })
      .find((one) => one.textContent?.includes('eva@example.com'))
    expect(row?.textContent).toContain('Administrador')
  })
})
