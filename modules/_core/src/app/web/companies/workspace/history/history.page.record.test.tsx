// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { initI18n } from '../../../_shared/i18n/i18n'
import { problem, renderApp } from '../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../_shared/testing/_shared/warm-app'
import { entries, entry, person, recordOf, recordsApi, SUPPORT } from './history.page.test-support'

// Ticket #596: the record of an entry, opened from its row or by its address.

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

const open = (answer: ReturnType<typeof recordsApi>, search = '') =>
  renderApp({ path: `/c/northwind/history${search}`, answer })
const rows = async () => {
  const table = await screen.findByRole('table', { hidden: true })

  return within(table).getAllByRole('row', { hidden: true }).slice(1)
}
const record = () => screen.findByRole('dialog')

const unit = (id: string, name: string) => ({ id, name, isRoot: false })
const ROOT = { id: 'c1', name: 'Northwind Logistics', isRoot: true }
const MOVE = entry(1, {
  action: 'core.units.moved',
  target: { type: 'unit', ...unit('as', 'Almacén Sur') },
  changes: [
    {
      field: 'parent',
      type: 'unit',
      before: ROOT,
      after: unit('ss', 'Sede Sur'),
    },
  ],
  consequences: [
    { person: person('Nora Puig'), effect: 'gains', roleKey: 'viewer' },
    { person: person('Pablo Ruiz'), effect: 'loses', roleKey: 'admin' },
  ],
  units: [unit('as', 'Almacén Sur')],
})

describe('the record of an entry', () => {
  it('@id:companies-596-1 opens from its row, which stays marked, with what changed and who it reaches', async () => {
    const { router } = open(
      recordsApi({
        items: [MOVE],
        records: {
          e1: recordOf(MOVE, { paths: [[unit('ss', 'Sede Sur'), unit('as', 'Almacén Sur')]] }),
        },
      }),
    )
    const [row] = await rows()
    await userEvent.click(within(row as HTMLElement).getAllByRole('cell')[0] as HTMLElement)

    const dialog = await record()
    expect(within(dialog).getByRole('heading', { level: 2 }).textContent).toBe('Movió la unidad')
    expect(row?.getAttribute('aria-current')).toBe('true')
    expect(router.state.location.search).toMatchObject({ entry: 'e1' })
    expect(within(dialog).getByText('Movió Almacén Sur dentro de Sede Sur.')).toBeTruthy()
    expect(within(dialog).getByRole('img', { name: 'pasa a' })).toBeTruthy()
    await waitFor(() => expect(dialog.textContent).toContain('Sede Sur›'))
    // The path is one link, to the unit's own record.
    const links = within(dialog).getAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      // The «?» of the record's title.
      '/docs/history?lang=es#entry',
      '/c/northwind/structure?unit=as',
      // Its icon, beside the unit the change is about (ticket #662).
      '/c/northwind/history?unit=as',
      '/c/northwind/structure?unit=as',
    ])
    // Each unit of it after its own avatar.
    expect(links.map((link) => link.textContent)).toContain('SSSede Sur›ASAlmacén Sur')
    const [gains, loses] = within(
      within(dialog).getByRole('region', { name: 'Consecuencias' }),
    ).getAllByRole('listitem')
    expect(gains?.textContent).toBe('NPNora PuigGana acceso: + Lector')
    expect(loses?.textContent).toBe('PRPablo RuizPierde acceso: − Administrador')
  })

  it('@id:companies-596-3 J, K and the arrows walk the loaded entries without a step more in the history of the browser', async () => {
    const { router } = open(recordsApi({ items: entries(3) }), '?entry=e1')
    const dialog = await record()
    await within(dialog).findByRole('heading', { name: 'Qué pasó' })
    const steps = router.history.length

    fireEvent.keyDown(dialog, { key: 'j' })
    await waitFor(() => expect(dialog.textContent).toContain('Unidad 2'))
    // The last one loaded has nothing after.
    const next = within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Siguiente · J' })
    expect(next.disabled).toBe(true)
    // Only the click: with the pointer comes the tooltip, which draws the button again, and `userEvent` would go on
    // pressing the one that is gone.
    const press = (name: string) => fireEvent.click(within(dialog).getByRole('button', { name }))
    press('Anterior · K')
    await waitFor(() => expect(dialog.textContent).toContain('Unidad 1'))
    press('Siguiente · J')
    await waitFor(() => expect(dialog.textContent).toContain('Unidad 2'))
    press('Anterior · K')
    await waitFor(() => expect(dialog.textContent).toContain('Unidad 1'))
    fireEvent.keyDown(dialog, { key: 'k' })
    await waitFor(() => expect(dialog.textContent).toContain('Unidad 0'))

    expect(router.history.length).toBe(steps)
    expect(router.state.location.search).toMatchObject({ entry: 'e0' })
    // Its row is the marked one, and no other.
    const marked = (await rows()).map((row) => row.getAttribute('aria-current') === 'true')
    expect(marked).toEqual([true, false, false])
  })

  it('@id:companies-685-6 the whole row opens it, in the list and in «Parte del mismo cambio», with no underline', async () => {
    const [first, other] = [entry(0), entry(7, { action: 'core.units.moved' })]
    const records = { e0: recordOf(first, { sameRequest: [other] }), e7: recordOf(other) }
    const { router } = open(recordsApi({ items: [first], records }), '?entry=e0')
    const dialog = await record()
    const same = await within(dialog).findByRole('link', { name: 'Movió la unidad' })
    const [row] = await rows()
    const inRow = within(row as HTMLElement).getByRole('link', { hidden: true })
    expect(inRow.classList.contains('hover:underline')).toBe(false)
    expect(same.classList.contains('hover:underline')).toBe(false)
    // Its link covers the row, which stands out with the pointer on it.
    expect(same.classList.contains('after:inset-0')).toBe(true)
    const around = same.closest('li') as HTMLElement
    expect(around.classList.contains('relative')).toBe(true)
    expect(around.classList.contains('hover:bg-muted')).toBe(true)

    await userEvent.click(same)

    expect(await screen.findByRole('dialog', { name: 'Movió la unidad' })).toBeTruthy()
    expect(router.state.location.search).toMatchObject({ entry: 'e7' })
  })

  it('a link to a record, for another tab, keeps the order and the size of the list', async () => {
    const other = { ...entry(7), action: 'core.units.moved' }
    const [first = {}] = entries(1)
    open(
      recordsApi({ items: [first], records: { e0: recordOf(first, { sameRequest: [other] }) } }),
      '?sort=createdAt&pageSize=20&entry=e0',
    )
    const dialog = await record()
    const same = await within(dialog).findByRole('link', { name: 'Movió la unidad' })
    const [row] = await rows()
    const inRow = within(row as HTMLElement).getByRole('link', { hidden: true })

    for (const [link, id] of [
      [same, 'e7'],
      [inRow, 'e0'],
    ] as const)
      expect(Object.fromEntries(new URLSearchParams(link.getAttribute('href') ?? ''))).toEqual({
        sort: 'createdAt',
        pageSize: '20',
        entry: id,
      })
  })

  it('one opened by a link that is not in the list shows, with no way to walk it', async () => {
    const away = entry(9)
    open(recordsApi({ items: entries(2), records: { e9: recordOf(away) } }), '?entry=e9')

    const dialog = await record()
    await waitFor(() => expect(dialog.textContent).toContain('Unidad 9'))
    for (const name of ['Anterior · K', 'Siguiente · J'])
      expect(within(dialog).getByRole<HTMLButtonElement>('button', { name }).disabled).toBe(true)
  })

  it('@id:companies-596-5 one that does not exist is the 404 of the record, with the list behind', async () => {
    open(recordsApi({ items: entries(2) }), '?entry=none')

    const dialog = await record()
    expect(await within(dialog).findByText('Error 404')).toBeTruthy()
    expect(within(dialog).queryByText('Qué pasó')).toBeNull()
    expect(await rows()).toHaveLength(2)
  })

  // The address is anybody's: what is not an id never becomes a path of the API, where `..` would read another company.
  it.each(['', '..', '../units', '../../otra/history/e1', 'e1?x=1'])(
    'an address with «%s» for an entry is the same 404, and asks nothing',
    async (value) => {
      const paths: string[] = []
      const api = recordsApi({ items: entries(1) })
      renderApp({
        path: `/c/northwind/history?entry=${encodeURIComponent(value)}`,
        answer: (request) => {
          paths.push(new URL(request.url).pathname)

          return api(request)
        },
      })

      const dialog = await record()
      expect(await within(dialog).findByText('Error 404')).toBeTruthy()
      expect(await rows()).toHaveLength(1)
      expect(paths.filter((path) => path === '/api/t/northwind/history')).toHaveLength(1)
      // Only what the filters offer, once each: one more would be the address' own.
      expect(paths.filter((path) => /otra|units|history./.test(path)).sort()).toEqual([
        '/api/t/northwind/history-participants',
        '/api/t/northwind/units',
      ])
    },
  )

  it('a failure keeps what the list knows and offers to try again', async () => {
    let fails = true
    const [first = {}] = entries(1)
    const answer = () =>
      fails ? problem({ status: 400, code: 'api.bad_request' }) : Response.json(recordOf(first))
    open(recordsApi({ items: [first], records: { e0: answer } }), '?entry=e0')

    const dialog = await record()
    expect(await within(dialog).findByText(/No se ha podido cargar todo el cambio/)).toBeTruthy()
    expect(within(dialog).getByText('Qué pasó')).toBeTruthy()
    fails = false
    within(dialog).getByRole('button', { name: 'Reintentar' }).focus()
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(within(dialog).queryByText(/No se ha podido/)).toBeNull())
    // Ticket #729: the focus goes on from the data, not from the start of the page.
    expect(document.activeElement).not.toBe(dialog)
    expect(dialog.contains(document.activeElement)).toBe(true)
  })

  it('@id:companies-729-6 what is asked again of one entry says nothing of the next one', async () => {
    const failure = () => problem({ status: 400, code: 'api.bad_request' })
    const [first = {}, second = {}] = entries(2)
    const late = Promise.withResolvers<Response>()
    let asked = 0
    let secondFails = true
    const records = {
      e0: () => (asked++ === 0 ? failure() : late.promise),
      e1: () => (secondFails ? failure() : Response.json(recordOf(second))),
    }
    open(recordsApi({ items: [first, second], records }), '?entry=e0')
    const dialog = await record()
    const retry = () => within(dialog).findByRole('button', { name: 'Reintentar' })
    await userEvent.click(await retry())
    await waitFor(() => expect(asked).toBe(2))
    expect((await retry()).getAttribute('aria-busy')).toBe('true')

    fireEvent.keyDown(dialog, { key: 'j' })
    await waitFor(() => expect(dialog.textContent).toContain('Unidad 1'))

    // The next one failed too: its own notice, which can be tried with the first still on its way.
    await waitFor(async () => expect((await retry()).getAttribute('aria-busy')).toBe('false'))
    secondFails = false
    await userEvent.click(await retry())
    await waitFor(() => expect(within(dialog).queryByText(/No se ha podido/)).toBeNull())
    late.resolve(Response.json(recordOf(first)))
  })

  it('@id:companies-596-4 one of support says it was support, and the others of its access', async () => {
    const other = { ...entry(7), action: 'core.units.renamed' }
    open(
      recordsApi({
        items: [SUPPORT],
        records: { e1: recordOf(SUPPORT, { sameRequest: [other] }), e7: recordOf(other) },
      }),
      '?entry=e1',
    )

    const dialog = await record()
    expect(within(dialog).getByText(/^Lo hizo el soporte de worKampo\./)).toBeTruthy()
    expect(within(dialog).queryByRole('button', { name: /^Resumen de/ })).toBeNull()
    expect(within(dialog).getAllByText('Toda la empresa')).toHaveLength(1)
    const same = await within(dialog).findByRole('region', { name: 'Del mismo acceso del soporte' })
    await userEvent.click(within(same).getByRole('link', { name: 'Renombró la unidad' }))
    await waitFor(() => expect(dialog.textContent).toContain('Cambió el nombre'))
  })

  it('@id:companies-617-2 says the type of a unit in the language of who reads, also in an entry that kept its name', async () => {
    const change = entry(1, {
      action: 'core.units.kind_changed',
      target: { type: 'unit', ...unit('f', 'Finanzas') },
      changes: [{ field: 'kind', type: 'text', before: 'Team', after: 'building' }],
      units: [unit('f', 'Finanzas')],
    })
    open(recordsApi({ items: [change] }), '?entry=e1')

    const drawer = await record()

    expect(
      await within(drawer).findByText('Cambió el tipo de Finanzas de Equipo a Edificio.'),
    ).toBeTruthy()
    expect(within(drawer).getByText('Equipo')).toBeTruthy()
    expect(within(drawer).getByText('Edificio')).toBeTruthy()
  })
})

it('@id:companies-303-7 a change of the default language names both languages, with nothing to undo', async () => {
  const change = entry(1, {
    action: 'core.company.language_changed',
    area: 'core.company',
    target: { type: 'company', id: 'c1', name: 'Northwind Logistics' },
    changes: [{ field: 'language', type: 'text', before: 'es', after: 'en' }],
    units: [ROOT],
  })
  open(recordsApi({ items: [change] }), '?entry=e1')

  const drawer = await record()

  expect(within(drawer).getByRole('heading', { level: 2 }).textContent).toBe(
    'Cambió el idioma por defecto',
  )
  expect(await within(drawer).findByText('Idioma por defecto')).toBeTruthy()
  expect(within(drawer).getByText('Español')).toBeTruthy()
  expect(within(drawer).getByText('English')).toBeTruthy()
  expect(within(drawer).queryByRole('button', { name: 'Deshacer' })).toBeNull()
})

it('@id:companies-809-1 a change of the time zone names both zones, with nothing to undo', async () => {
  const change = entry(1, {
    action: 'core.company.time_zone_changed',
    area: 'core.company',
    target: { type: 'company', id: 'c1', name: 'Northwind Logistics' },
    changes: [
      { field: 'time_zone', type: 'text', before: 'Europe/Madrid', after: 'Atlantic/Canary' },
    ],
    units: [ROOT],
  })
  open(recordsApi({ items: [change] }), '?entry=e1')

  const drawer = await record()

  expect(within(drawer).getByRole('heading', { level: 2 }).textContent).toBe(
    'Cambió la zona horaria',
  )
  expect(await within(drawer).findByText('Zona horaria')).toBeTruthy()
  expect(within(drawer).getByText('Península y Baleares')).toBeTruthy()
  expect(within(drawer).getByText('Canarias')).toBeTruthy()
  expect(within(drawer).queryByRole('button', { name: 'Deshacer' })).toBeNull()
})

// Ticket #597: the record leads to the history of its person or unit, each from an icon beside its datum (#662).
describe('the links to more changes of a record', () => {
  const removal = (person_: Record<string, unknown>, units: Record<string, unknown>[]) =>
    entry(1, {
      action: 'core.members.removed',
      area: 'core.members',
      target: { type: 'member', ...person_ },
      units,
    })
  const href = (link: HTMLElement) => new URL(link.getAttribute('href') ?? '', 'https://app.test')
  const openFirst = (items: Record<string, unknown>[]) => open(recordsApi({ items }), '?entry=e1')

  it('@id:companies-597-6 «Más cambios de» the person and «en» the first unit that is not the root', async () => {
    const { router } = openFirst([
      removal(person('Pablo Ruiz', 'left'), [ROOT, unit('fin', 'Finanzas'), unit('al', 'Almacén')]),
    ])
    const drawer = await record()

    const inUnit = await within(drawer).findByRole('link', { name: 'Más cambios en Finanzas' })
    expect(href(inUnit).pathname).toBe('/c/northwind/history')
    expect(href(inUnit).searchParams.get('unit')).toBe('fin')
    const ofPerson = within(drawer).getByRole('link', { name: 'Más cambios de Pablo Ruiz' })
    expect(href(ofPerson).searchParams.get('about')).toBe('u-Pablo Ruiz')
    expect(within(drawer).queryByRole('link', { name: 'Más cambios en Almacén' })).toBeNull()

    await userEvent.click(ofPerson)
    await waitFor(() =>
      expect(router.state.location.search).toMatchObject({ about: 'u-Pablo Ruiz' }),
    )
  })

  it('@id:companies-597-6 a deleted account has no «Más cambios de»', async () => {
    openFirst([removal(person(null, 'deleted'), [unit('fin', 'Finanzas')])])
    const drawer = await record()

    await within(drawer).findByRole('link', { name: 'Más cambios en Finanzas' })
    expect(within(drawer).queryByRole('link', { name: /^Más cambios de/ })).toBeNull()
  })

  it('@id:companies-597-6 a change on the whole company has no «Más cambios en»', async () => {
    openFirst([removal(person('Pablo Ruiz'), [ROOT])])
    const drawer = await record()

    await within(drawer).findByRole('link', { name: 'Más cambios de Pablo Ruiz' })
    expect(within(drawer).queryByRole('link', { name: /^Más cambios en/ })).toBeNull()
  })
})
