// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../../_shared/i18n/i18n'
import { warmAppBeforeAll } from '../../../../_shared/testing/_shared/warm-app'
import { offline } from '../team.page.test-support'
import { access, openAccesses, refusal } from './record.test-support'

// Ticket #413: changing the role of an access and removing it, in the record of a person.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

const HIDDEN = { hidden: true }
const undoButton = () => screen.findByRole('button', { name: 'Deshacer', ...HIDDEN })
const TWO = [access('member', 'norte'), access('viewer', 'sur')]

type Record = Awaited<ReturnType<typeof openAccesses>>['record']

const roleIn = (record: Record, place: string) =>
  record.getByRole<HTMLInputElement>('combobox', { name: `Rol en ${place}` })

describe('the role of an access', () => {
  it('@id:companies-413-9 saves as it is chosen, says who and where, and «Deshacer» puts it back', async () => {
    const { record, sent } = await openAccesses({ roles: [access('member', 'norte')] })

    await userEvent.selectOptions(roleIn(record, 'Sede Norte'), 'Lector')

    expect(await screen.findByText('Ana es ahora Lector en Sede Norte')).toBeTruthy()
    expect(sent).toMatchObject([
      { method: 'PATCH', path: '/accesses/norte', body: { roleKey: 'viewer' } },
    ])
    expect(roleIn(record, 'Sede Norte').value).toBe('viewer')

    await userEvent.click(await undoButton())

    expect(await screen.findByText('Cambio deshecho')).toBeTruthy()
    await waitFor(() => expect(roleIn(record, 'Sede Norte').value).toBe('member'))
  })

  it('names the whole company and the path of a unit', async () => {
    const roles = [access('admin', 'root'), access('member', 'almacen')]
    const { record } = await openAccesses({ roles })

    expect(roleIn(record, 'toda la empresa').value).toBe('admin')
    await userEvent.selectOptions(roleIn(record, 'Sede Norte › Almacén Norte'), 'Administrador')

    expect(
      await screen.findByText('Ana es ahora Administrador en Sede Norte › Almacén Norte'),
    ).toBeTruthy()
  })

  it('without connection nothing changes, and says so', async () => {
    const { record } = await openAccesses({
      roles: [access('member', 'norte')],
      answer: offline,
    })

    await userEvent.selectOptions(roleIn(record, 'Sede Norte'), 'Lector')

    expect(
      await screen.findByText(
        'Sin conexión: no se ha podido hacer el cambio. Vuelve a intentarlo.',
      ),
    ).toBeTruthy()
    expect(roleIn(record, 'Sede Norte').value).toBe('member')
  })

  it.each([
    {
      status: 403,
      code: 'companies.role_not_held',
      text: 'No puedes dar un rol con permisos que tú no tienes',
    },
    { status: 404, code: 'companies.not_found', text: 'ese acceso o esa unidad ya no están' },
    {
      status: 409,
      code: 'companies.member_leaving',
      text: 'Esta persona aún está saliendo de la empresa',
    },
    { status: 429, code: 'api.too_many_changes', text: 'Demasiados cambios seguidos' },
  ])('a refusal $status $code says why and puts the role back', async ({ status, code, text }) => {
    const { record } = await openAccesses({ roles: TWO, answer: refusal(status, code) })

    await userEvent.selectOptions(roleIn(record, 'Sede Norte'), 'Administrador')

    expect(await screen.findByText(new RegExp(text))).toBeTruthy()
    expect(roleIn(record, 'Sede Norte').value).toBe('member')
  })
})

describe('«Ver N más»', () => {
  const SEVEN = Array.from({ length: 7 }, (_, i) => ({
    roleKey: 'member',
    unit: { id: `sede-${i + 1}`, name: `Sede ${i + 1}`, isRoot: false },
  }))

  it('@id:companies-729-4 with Enter shows the other two and leaves the focus on the sixth', async () => {
    const { record } = await openAccesses({ roles: SEVEN })
    expect(record.getAllByRole('listitem')).toHaveLength(5)

    record.getByRole('button', { name: 'Ver 2 más' }).focus()
    await userEvent.keyboard('{Enter}')

    const items = record.getAllByRole('listitem')
    expect(items).toHaveLength(7)
    expect(document.activeElement).toBe(items[5])
    expect(items[5]?.textContent).toContain('Sede 6')
    // From there, Tab goes on through its own controls.
    await userEvent.tab()
    expect(document.activeElement).toBe(roleIn(record, 'Sede 6'))
  })
})

describe('removing an access', () => {
  it('@id:companies-413-8 goes at once and «Deshacer» brings it back', async () => {
    const { record, sent } = await openAccesses({ roles: TWO })

    await userEvent.click(record.getByRole('button', { name: 'Quitar Miembro en Sede Norte' }))

    expect(await screen.findByText('Acceso a Sede Norte quitado')).toBeTruthy()
    expect(sent).toMatchObject([{ method: 'POST', path: '/accesses/norte/remove' }])
    expect(record.getAllByRole('listitem')).toHaveLength(1)
    expect(record.getByRole('tab', { name: 'Accesos (1)' })).toBeTruthy()

    await userEvent.click(await undoButton())

    await screen.findByText('Cambio deshecho')
    await waitFor(() => expect(record.getAllByRole('listitem')).toHaveLength(2))
    expect(roleIn(record, 'Sede Norte').value).toBe('member')
  })

  it('leaves the focus on the next one', async () => {
    const { record } = await openAccesses({ roles: TWO })

    await userEvent.click(record.getByRole('button', { name: 'Quitar Miembro en Sede Norte' }))

    await waitFor(() =>
      expect(document.activeElement).toBe(
        record.getByRole('button', { name: 'Quitar Lector en Sede Sur' }),
      ),
    )
  })

  it('@id:companies-413-4 the only one cannot be removed, and says why', async () => {
    const { record, sent } = await openAccesses({ roles: [access('member', 'norte')] })
    const button = record.getByRole('button', { name: 'Quitar Miembro en Sede Norte' })
    expect(button.getAttribute('aria-disabled')).toBe('true')

    await userEvent.click(button)

    expect((await screen.findByRole('tooltip', HIDDEN)).textContent).toBe(
      'Es su único acceso. Para quitárselo todo, quítalo de la empresa.',
    )
    expect(sent).toEqual([])
  })

  it('@id:companies-413-12 the only one I see goes when there is another outside, and the record closes', async () => {
    const { router, record } = await openAccesses({
      roles: [access('member', 'norte')],
      unseen: 1,
      role: null,
      manages: ['norte', 'almacen'],
    })

    await userEvent.click(record.getByRole('button', { name: 'Quitar Miembro en Sede Norte' }))

    expect(await screen.findByText('Acceso a Sede Norte quitado')).toBeTruthy()
    await waitFor(() => expect(router.state.location.search).not.toHaveProperty('member'))
    expect(await undoButton()).toBeTruthy()
  })
})

describe('accesses nobody changes here', () => {
  it('@id:companies-413-10 the ones of the owner', async () => {
    const { record } = await openAccesses({ roles: [access('owner', 'root')] })

    expect(record.queryByRole('combobox')).toBeNull()
    expect(record.queryByRole('button', { name: /^Quitar/ })).toBeNull()
  })

  it('@id:companies-413-11 my own', async () => {
    const { record } = await openAccesses({ roles: TWO, over: { userId: 'u1' } })

    expect(
      record.getByText('Tus accesos los cambia otra persona con permiso: nadie cambia los suyos.'),
    ).toBeTruthy()
    expect(record.getByText('Miembro')).toBeTruthy()
    expect(record.queryByRole('combobox')).toBeNull()
    expect(record.queryByRole('button', { name: /^Quitar/ })).toBeNull()
  })
})
