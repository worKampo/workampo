// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { stubClipboard } from '../../../../_shared/copy/copy.test-support'
import { initI18n } from '../../../../_shared/i18n/i18n'
import { problem, renderApp } from '../../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../../_shared/testing/_shared/warm-app'
import { entries, entry, page } from '../../history/history.page.test-support'
import { ALMACEN, ANA, LUCIA, NORTE, notMember, recordOf, teamApi } from '../team.page.test-support'

// Tickets #410 and #685: the record of a person in Empresa › Equipo, in tabs.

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

type Options = NonNullable<Parameters<typeof teamApi>[0]>

async function openRecord(
  name: string,
  {
    id = `u-${name}`,
    pane,
    changes = [],
    ...options
  }: Options & { id?: string; pane?: 'access' | 'history'; changes?: ReturnType<typeof entries> },
) {
  const team = teamApi(options)
  const askedHistory: URLSearchParams[] = []
  const rendered = renderApp({
    path: `/c/northwind/team?member=${id}${pane ? `&pane=${pane}` : ''}`,
    answer: (request: Request) => {
      const { pathname, searchParams } = new URL(request.url)
      if (pathname !== '/api/t/northwind/history') return team(request)
      askedHistory.push(searchParams)

      return page(changes)
    },
  })
  const record = within(await screen.findByRole('dialog', { name }))

  return { ...rendered, askedHistory, record }
}

const tabsOf = (record: Awaited<ReturnType<typeof openRecord>>['record']) =>
  record.getAllByRole('tab').map((tab) => tab.textContent)

describe('the record of a person', () => {
  it('@id:companies-410-4 the whole row opens it, with the email, when they joined and nothing to edit', async () => {
    const { router } = renderApp({
      path: '/c/northwind/team',
      answer: teamApi({ people: { 'u-Ana': () => Response.json(recordOf('Ana')) } }),
    })
    await userEvent.click(await screen.findByText('Administrador'))

    const dialog = await screen.findByRole('dialog', { name: 'Ana' })
    const record = within(dialog)
    expect(await record.findByText('Se unió')).toBeTruthy()
    expect(record.getByText('ana@example.com')).toBeTruthy()
    expect(dialog.querySelector('time')?.dateTime).toBe('2026-11-28T09:30:15.000Z')
    for (const role of ['textbox', 'combobox', 'radio', 'switch'])
      expect(record.queryByRole(role)).toBeNull()
    expect(
      record.queryByRole('button', { name: /editar|cambiar|guardar|subir|foto|idioma/i }),
    ).toBeNull()
    expect(router.state.location.search).toMatchObject({ member: 'u-Ana' })
  })

  it('@id:companies-411-15 says who invited them when they joined with an invitation, and nobody when not', async () => {
    const invitedBy = { userId: 'u-Lucia', name: 'Lucía' }
    const invited = await openRecord('Ana', {
      people: { 'u-Ana': () => Response.json(recordOf('Ana', { invitedBy })) },
    })

    expect(await invited.record.findByText('Se unió')).toBeTruthy()
    expect(invited.record.getByText('Invitado por')).toBeTruthy()
    expect(invited.record.getByRole('button', { name: 'Resumen de Lucía' })).toBeTruthy()
    expect(invited.record.getByRole('link', { name: 'Lucía' })).toBeTruthy()
    cleanup()

    const { record } = await openRecord('Ana', {
      people: { 'u-Ana': () => Response.json(recordOf('Ana')) },
    })
    expect(await record.findByText('Se unió')).toBeTruthy()
    expect(record.queryByText('Invitado por')).toBeNull()
  })

  it('@id:companies-685-4 copies the email from beside it, and says so', async () => {
    const writeText = stubClipboard()
    const { record } = await openRecord('Ana', {
      people: { 'u-Ana': () => Response.json(recordOf('Ana')) },
    })

    await userEvent.click(record.getByRole('button', { name: 'Copiar email' }))

    expect(writeText).toHaveBeenCalledWith('ana@example.com')
    expect(await screen.findByText('Email copiado')).toBeTruthy()
  })

  it('@id:companies-685-4 who has no name has the email as the title, and its copy beside it', async () => {
    const writeText = stubClipboard()
    const { record } = await openRecord('ana@example.com', {
      id: 'u-Ana',
      items: [],
      people: { 'u-Ana': () => Response.json(recordOf('Ana', { name: null })) },
    })

    const title = record.getByRole('heading', { name: 'ana@example.com' })
    const copy = within(title.parentElement as HTMLElement).getByRole('button', {
      name: 'Copiar email',
    })
    expect(record.getAllByRole('button', { name: 'Copiar email' })).toHaveLength(1)
    await userEvent.click(copy)
    expect(writeText).toHaveBeenCalledWith('ana@example.com')
  })

  it('@id:companies-410-5 the one of the owner says where the ownership is passed on', async () => {
    const root = { id: 'root', name: 'Northwind Logistics', isRoot: true }
    const lucia = recordOf('Lucía', { roles: [{ roleKey: 'owner', unit: root }] })
    const { record } = await openRecord('Lucía', {
      id: 'u-Lucia',
      pane: 'access',
      people: { 'u-Lucia': () => Response.json(lucia) },
    })

    expect(await record.findByText('Toda la empresa')).toBeTruthy()
    expect(record.getByText('Propietario')).toBeTruthy()
    expect(
      record.getByText('La propiedad se pasa a otra persona desde Empresa › Configuración.'),
    ).toBeTruthy()
    expect(record.queryByRole('combobox')).toBeNull()
    expect(record.queryByRole('button', { name: /quitar|cambiar|dar acceso/i })).toBeNull()
  })

  it('each access says where, down from the company, and whether another one covers it', async () => {
    const roles = [
      { roleKey: 'admin', unit: NORTE },
      { roleKey: 'viewer', unit: ALMACEN },
    ]
    const { record } = await openRecord('Ana', {
      pane: 'access',
      people: { 'u-Ana': () => Response.json(recordOf('Ana', { roles })) },
    })

    // The way to the unit first, then what it covers and, at the end, the role.
    expect(await record.findByText('Sede Norte ›')).toBeTruthy()
    expect(record.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      expect.stringContaining('Sede NorteTambién en la unidad que tiene dentro.'),
      expect.stringContaining('Sede Norte › Almacén NorteYa lo cubre Administrador en Sede Norte.'),
    ])
    expect(record.getAllByRole<HTMLInputElement>('combobox').map((select) => select.value)).toEqual(
      ['admin', 'viewer'],
    )
    // Only the unit stands out, not the way to it.
    expect(record.getByText('Almacén Norte').tagName).toBe('STRONG')
    expect(record.getByText('Sede Norte ›').closest('strong')).toBeNull()
  })

  it('@id:companies-685-1 has its tabs, and each shows only its own', async () => {
    const roles = [
      { roleKey: 'admin', unit: NORTE },
      { roleKey: 'viewer', unit: ALMACEN },
    ]
    const { record, router } = await openRecord('Ana', {
      people: { 'u-Ana': () => Response.json(recordOf('Ana', { roles })) },
    })

    await record.findByRole('tab', { name: 'Accesos (2)' })
    expect(tabsOf(record)).toEqual(['Ficha', 'Accesos (2)', 'Historial'])
    expect(record.getByRole('tablist', { name: 'Secciones' })).toBeTruthy()
    expect(record.getByText('Se unió')).toBeTruthy()
    expect(record.queryByRole('region', { name: 'Accesos' })).toBeNull()

    await userEvent.click(record.getByRole('tab', { name: 'Accesos (2)' }))

    expect(await record.findByRole('region', { name: 'Accesos' })).toBeTruthy()
    expect(record.getByText('Dónde puede entrar y con qué rol.')).toBeTruthy()
    expect(record.queryByText('Se unió')).toBeNull()
    expect(router.state.location.search).toMatchObject({ member: 'u-Ana', pane: 'access' })
  })

  it('@id:companies-410-7 «Historial» has the latest changes of the person, and «Ver todo» goes to all of them', async () => {
    const changes = [
      entry(1, { target: { type: 'person', userId: 'u-Ana', name: 'Ana', state: 'member' } }),
      ...entries(7, 2),
    ]
    const { record, askedHistory } = await openRecord('Ana', {
      changes,
      people: { 'u-Ana': () => Response.json(recordOf('Ana')) },
    })
    expect(askedHistory).toHaveLength(0)

    await userEvent.click(record.getByRole('tab', { name: 'Historial' }))

    const list = await record.findByRole('list', { name: 'Últimos cambios' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(5)
    expect(
      record.getByText('Los últimos cambios que le afectan: accesos, invitaciones y salidas.'),
    ).toBeTruthy()
    expect(askedHistory.at(-1)?.get('f.targetId')).toBe('u-Ana')
    expect(askedHistory.at(-1)?.has('f.unitId')).toBe(false)
    const all = record.getByRole('link', { name: 'Ver todo el historial de esta persona' })
    expect(all.textContent).toContain('Ver todo')
    expect(all.getAttribute('href')).toBe('/c/northwind/history?about=u-Ana')
  })

  it('@id:companies-410-7 «Historial» says when there is nothing in the last 30 days', async () => {
    const { record } = await openRecord('Ana', {
      pane: 'history',
      people: { 'u-Ana': () => Response.json(recordOf('Ana')) },
    })

    expect(await record.findByText('No hay cambios en los últimos 30 días.')).toBeTruthy()
  })

  it('@id:companies-685-2 who administers only a unit has no «Historial», nor by its address', async () => {
    const { record, askedHistory } = await openRecord('Ana', {
      role: null,
      manages: ['norte'],
      pane: 'history',
      people: { 'u-Ana': () => Response.json(recordOf('Ana')) },
    })

    expect(await record.findByText('Se unió')).toBeTruthy()
    expect(tabsOf(record)).toEqual(['Ficha', 'Accesos (1)'])
    expect(askedHistory).toHaveLength(0)
  })

  it('a failure is of the record alone and can be tried again', async () => {
    let fails = true
    const { record } = await openRecord('Ana', {
      people: {
        'u-Ana': () =>
          fails ? problem({ status: 400, code: 'api.x' }) : Response.json(recordOf('Ana')),
      },
    })
    expect(await record.findByText('No se ha podido cargar la ficha.')).toBeTruthy()
    fails = false

    await userEvent.click(record.getByRole('button', { name: 'Reintentar' }))

    expect(await record.findByText('Se unió')).toBeTruthy()
    // Ticket #729: «Reintentar» is gone, and the focus goes on from the open tab.
    expect(document.activeElement).toBe(record.getByRole('tab', { name: 'Ficha' }))
  })

  it('@id:companies-729-6 «Reintentar» keeps the focus and says it is asking, also if it fails again', async () => {
    let answer = () => problem({ status: 400, code: 'api.x' })
    const { record } = await openRecord('Ana', { people: { 'u-Ana': () => answer() } })
    const retry = await record.findByRole('button', { name: 'Reintentar' })
    let asked = 0
    answer = () => {
      asked += 1
      // While it is asked again the notice stays, with its button busy.
      expect(retry.isConnected).toBe(true)
      expect(retry.getAttribute('aria-busy')).toBe('true')
      return problem({ status: 400, code: 'api.x' })
    }

    retry.focus()
    await userEvent.keyboard('{Enter}')

    await waitFor(() => expect(asked).toBe(1))
    await waitFor(() => expect(retry.getAttribute('aria-busy')).toBe('false'))
    expect(document.activeElement).toBe(retry)
  })

  it('@id:companies-729-6 «Reintentar» in «Historial» leaves the focus on the latest change', async () => {
    let fails = true
    const team = teamApi({ people: { 'u-Ana': () => Response.json(recordOf('Ana')) } })
    renderApp({
      path: '/c/northwind/team?member=u-Ana&pane=history',
      answer: (request: Request) => {
        if (new URL(request.url).pathname !== '/api/t/northwind/history') return team(request)
        return fails ? problem({ status: 400, code: 'api.x' }) : page(entries(3, 1))
      },
    })
    const record = within(await screen.findByRole('dialog', { name: 'Ana' }))
    const retry = await record.findByRole('button', { name: 'Reintentar' })
    fails = false

    retry.focus()
    await userEvent.keyboard('{Enter}')

    const list = await record.findByRole('list', { name: 'Últimos cambios' })
    expect(document.activeElement).toBe(within(list).getAllByRole('listitem')[0])
  })

  describe('without the units', () => {
    const inAlmacen = recordOf('Ana', { roles: [{ roleKey: 'member', unit: ALMACEN }] })
    const people = { 'u-Ana': () => Response.json(inAlmacen) }

    it('keeps the accesses, says so and can ask for them again', async () => {
      let fails = true
      const { record } = await openRecord('Ana', {
        people,
        pane: 'access',
        units: () => (fails ? problem({ status: 400, code: 'api.x' }) : undefined),
      })
      expect(await record.findByText('No se han podido cargar las unidades.')).toBeTruthy()
      expect(record.getByText('Almacén Norte')).toBeTruthy()
      fails = false

      await userEvent.click(record.getByRole('button', { name: 'Reintentar' }))

      expect(await record.findByText('Sede Norte ›')).toBeTruthy()
      expect(record.queryByText('No se han podido cargar las unidades.')).toBeNull()
      expect(document.activeElement).toBe(record.getAllByRole('listitem')[0])
    })

    // A 500 is tried again for some seconds.
    it('does not wait for them to open', async () => {
      const units = () => problem({ status: 500, code: 'api.unexpected' })
      const { record } = await openRecord('Ana', { people, units, pane: 'access' })

      expect(await record.findByText('Almacén Norte')).toBeTruthy()
    })
  })

  it('@id:companies-410-6 a link to someone the reader does not see says that nothing was found', async () => {
    renderApp({ path: '/c/northwind/team?member=u-Carla', answer: teamApi() })

    const dialog = await screen.findByRole('dialog', { name: 'Miembro' })
    expect(await within(dialog).findByText('Error 404')).toBeTruthy()
    expect(dialog.textContent).not.toContain('Carla')
  })

  it('@id:companies-410-8 it closes when the reader stops seeing the person, and the list loses them', async () => {
    let isThere = true
    const { router, record } = await openRecord('Ana', {
      list: () => {
        const items = isThere ? [LUCIA, ANA] : [LUCIA]

        return Response.json({ items, total: items.length, counts: {} })
      },
      people: { 'u-Ana': () => (isThere ? Response.json(recordOf('Ana')) : notMember()) },
    })
    await record.findByText('Se unió')
    expect(screen.getByRole('link', { name: 'Ana', hidden: true })).toBeTruthy()
    isThere = false

    document.dispatchEvent(new Event('visibilitychange', { bubbles: true }))

    await waitFor(() => expect(router.state.location.search).not.toHaveProperty('member'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.queryByText('Error 404')).toBeNull()
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Ana' })).toBeNull())
    expect(screen.getByRole('link', { name: 'Lucía' })).toBeTruthy()
  })
})
