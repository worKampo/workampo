// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../../../_shared/i18n/i18n'
import { warmAppBeforeAll } from '../../../../../_shared/testing/_shared/warm-app'
import { offline } from '../../team.page.test-support'
import { access, openAccesses, refusal } from '../record.test-support'

// Ticket #413: giving another access to a person, with the «+» of their record.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

type Opened = Awaited<ReturnType<typeof openAccesses>>

async function openBlock(options: Parameters<typeof openAccesses>[0]) {
  const opened = await openAccesses(options)
  await userEvent.click(opened.record.getByRole('button', { name: 'Dar acceso' }))

  return { ...opened, block: within(opened.record.getByRole('group', { name: 'Dar acceso' })) }
}

type Block = Awaited<ReturnType<typeof openBlock>>['block']

const roleOf = (block: Block) => block.getByLabelText<HTMLInputElement>('Rol')
const chooseRole = (block: Block, role: string) => userEvent.selectOptions(roleOf(block), role)
async function chooseUnit(block: Block, name: RegExp) {
  await userEvent.click(block.getByLabelText('Dónde'))
  await userEvent.click(await screen.findByRole('menuitemradio', { name }))
}
const save = (block: Block) => userEvent.click(block.getByRole('button', { name: 'Guardar' }))
const closed = (record: Opened['record']) =>
  waitFor(() => expect(record.queryByRole('group', { name: 'Dar acceso' })).toBeNull())

describe('giving an access', () => {
  it('@id:companies-413-1 adds it, the record stays open and «Deshacer» takes it back', async () => {
    const { record, block, sent } = await openBlock({ roles: [access('member', 'norte')] })
    expect(document.activeElement).toBe(roleOf(block))

    await chooseRole(block, 'Administrador')
    await chooseUnit(block, /^Sede Sur/)
    expect(block.getByText(/y todo lo que tiene dentro\.$/)).toBeTruthy()
    await save(block)

    expect(await screen.findByText('Ana tiene acceso a Sede Sur como Administrador')).toBeTruthy()
    await closed(record)
    expect(sent).toMatchObject([
      { method: 'POST', path: '/accesses', body: { unitId: 'sur', roleKey: 'admin' } },
    ])
    expect(sent[0]?.key).toBeTruthy()
    expect(record.getByRole('tab', { name: 'Accesos (2)' })).toBeTruthy()
    expect(record.getAllByRole('listitem')).toHaveLength(2)
    expect(document.activeElement).toBe(record.getByRole('button', { name: 'Dar acceso' }))

    await userEvent.click(await screen.findByRole('button', { name: 'Deshacer', hidden: true }))

    await screen.findByText('Cambio deshecho')
    await waitFor(() => expect(record.getAllByRole('listitem')).toHaveLength(1))
  })

  it('#732 tells what the chosen role can do, and what was chosen stays', async () => {
    const { record, block, sent } = await openBlock({ roles: [access('member', 'norte')] })
    await chooseUnit(block, /^Sede Sur/)
    await chooseRole(block, 'Administrador')
    const icon = block.getByRole('button', { name: 'Qué puede hacer un Administrador' })

    await userEvent.click(icon)
    const dialog = within(await screen.findByRole('dialog', { name: /^Qué puede hacer/ }))
    await userEvent.click(dialog.getAllByRole('button', { name: 'Cerrar' })[0] as Element)

    await waitFor(() => expect(document.activeElement).toBe(icon))
    expect(roleOf(block).value).toBe('admin')
    expect(block.getByLabelText('Dónde').textContent).toContain('Sede Sur')
    expect(record.getByRole('group', { name: 'Dar acceso' })).toBeTruthy()
    expect(sent).toEqual([])
  })

  it('@id:companies-413-2 one they already have says so and is not sent', async () => {
    const { block, sent } = await openBlock({ roles: [access('member', 'norte')] })

    await chooseUnit(block, /^Sede Norte/)

    expect(block.getByText('Ya tiene este acceso.')).toBeTruthy()
    await save(block)
    expect(sent).toEqual([])
    await waitFor(() => expect(document.activeElement).toBe(block.getByLabelText('Dónde')))
  })

  it('@id:companies-413-13 another role where they have one says what changes, and changes it', async () => {
    const { record, block } = await openBlock({ roles: [access('member', 'norte')] })

    await chooseUnit(block, /^Sede Norte/)
    await chooseRole(block, 'Administrador')

    expect(block.getByLabelText('Dónde').getAttribute('aria-describedby')).toBeTruthy()
    expect(
      block.getByText(
        (_, node) =>
          node?.tagName === 'P' &&
          node.textContent === 'Ahora es Miembro en Sede Norte. Al guardar, pasa a Administrador.',
      ),
    ).toBeTruthy()
    await save(block)

    expect(await screen.findByText('Ana es ahora Administrador en Sede Norte')).toBeTruthy()
    await closed(record)
    expect(record.getAllByRole('listitem')).toHaveLength(1)
  })

  it('@id:companies-413-3 one already covered says so, and can be added', async () => {
    const { record, block } = await openBlock({ roles: [access('admin', 'root')] })

    await chooseUnit(block, /^Sede Norte/)

    expect(
      block.getByText(
        (_, node) =>
          node?.tagName === 'P' &&
          node.textContent ===
            'Ya lo cubre Administrador en toda la empresa. Puedes añadirlo igualmente: sigue si un día se quita aquel.',
      ),
    ).toBeTruthy()
    await save(block)

    await closed(record)
    expect(record.getAllByRole('listitem')).toHaveLength(2)
  })

  it('@id:companies-413-5 whoever manages a branch chooses only in it', async () => {
    const { block } = await openBlock({
      roles: [access('viewer', 'almacen')],
      role: null,
      manages: ['norte', 'almacen'],
    })

    await userEvent.click(block.getByLabelText('Dónde'))

    const places = (await screen.findAllByRole('menuitemradio')).map((place) => place.textContent)
    expect(places.some((place) => place?.includes('Sede Norte'))).toBe(true)
    expect(places.some((place) => /Sede Sur|Northwind/.test(place ?? ''))).toBe(false)
  })

  it('without connection it stays as it was, and a second try sends the same key', async () => {
    const { block, sent } = await openBlock({ roles: [access('member', 'norte')], answer: offline })
    await chooseUnit(block, /^Sede Sur/)

    await save(block)
    expect(
      await screen.findByText(
        'Sin conexión: no se ha podido hacer el cambio. Vuelve a intentarlo.',
      ),
    ).toBeTruthy()
    await save(block)

    await waitFor(() => expect(sent).toHaveLength(2))
    expect(sent[1]?.key).toBe(sent[0]?.key)
    expect(block.getByLabelText('Dónde').textContent).toContain('Sede Sur')
  })

  it('a refusal says why and keeps what was chosen', async () => {
    const { block } = await openBlock({
      roles: [access('member', 'norte')],
      answer: refusal(403, 'companies.role_not_held'),
    })
    await chooseRole(block, 'Administrador')

    await save(block)

    expect(
      await screen.findByText(/No puedes dar un rol con permisos que tú no tienes/),
    ).toBeTruthy()
    expect(roleOf(block).value).toBe('admin')
  })
})

describe('what is chosen and not saved', () => {
  const close = () => userEvent.click(screen.getByRole('button', { name: 'Cerrar' }))

  it('@id:companies-413-7 closing the record asks first', async () => {
    const { router, block } = await openBlock({ roles: [access('member', 'norte')] })
    await chooseRole(block, 'Lector')

    await close()
    const question = within(
      await screen.findByRole('alertdialog', { name: '¿Descartar los cambios?' }),
    )
    await userEvent.click(question.getByRole('button', { name: 'Seguir editando' }))
    expect(roleOf(block).value).toBe('viewer')

    await close()
    await userEvent.click(await screen.findByRole('button', { name: 'Descartar' }))

    await waitFor(() => expect(router.state.location.search).not.toHaveProperty('member'))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Ana' })).toBeNull())
  })

  it('with nothing chosen, or cancelled, it closes without asking', async () => {
    const { router, record, block } = await openBlock({ roles: [access('member', 'norte')] })
    await chooseRole(block, 'Lector')
    await userEvent.click(block.getByRole('button', { name: 'Cancelar' }))
    await userEvent.click(record.getByRole('button', { name: 'Dar acceso' }))
    expect(record.getByLabelText<HTMLInputElement>('Rol').value).toBe('member')

    await close()

    await waitFor(() => expect(router.state.location.search).not.toHaveProperty('member'))
  })

  it('stays while another tab is looked at', async () => {
    const { record, block } = await openBlock({ roles: [access('member', 'norte')] })
    await chooseRole(block, 'Lector')

    await userEvent.click(record.getByRole('tab', { name: 'Ficha' }))
    await waitFor(() => expect(record.queryByLabelText('Rol')).toBeNull())
    await userEvent.click(record.getByRole('tab', { name: 'Accesos (1)' }))

    expect((await record.findByLabelText<HTMLInputElement>('Rol')).value).toBe('viewer')
  })
})

describe('where nothing is given', () => {
  it.each([
    { who: '@id:companies-413-10 the owner', roles: [access('owner', 'root')], over: {} },
    {
      who: '@id:companies-413-11 oneself',
      roles: [access('member', 'norte')],
      over: { userId: 'u1' },
    },
  ])('$who has no «+»', async ({ roles, over }) => {
    const { record } = await openAccesses({ roles, over })

    expect(record.queryByRole('button', { name: 'Dar acceso' })).toBeNull()
  })
})
