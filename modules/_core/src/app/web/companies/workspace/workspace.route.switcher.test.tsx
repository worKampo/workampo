// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { initI18n } from '../../_shared/i18n/i18n'
import { problem, renderApp } from '../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../_shared/testing/_shared/warm-app'
import {
  companyButton,
  companyTooltip,
  findCompanyName,
  listSettled,
  openSwitcher,
  switcherApi,
} from './workspace.route.switcher.test-support'

// Ticket #447: inside a company the person changes company from a switcher on its name in the side menu,
// with their role in each company, without going through «Elige una empresa».

// The first visit downloads the lazy screen and its translations; under a busy check that is slow.
configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

const rowsOf = (menu: HTMLElement) => within(menu).getAllByRole('menuitemradio')
const rowNamed = (menu: HTMLElement, name: RegExp) =>
  within(menu).getByRole('menuitemradio', { name })

describe('the company switcher', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('@id:companies-447-1 choosing «Clínica Norte» from a page of Northwind Logistics opens the Inicio of Clínica Norte, and the menu names it', async () => {
    const { router } = renderApp({ path: '/c/northwind/equipo', answer: switcherApi() })
    // Equipo has no page yet: its address opens inside the menu of Northwind Logistics all the same.
    await screen.findByRole('heading', { name: 'No encontramos esta página' })
    const { menu } = await openSwitcher(/Northwind Logistics/)

    await userEvent.click(rowNamed(menu, /Clínica Norte/))

    expect(await screen.findByText('Bienvenido a Clínica Norte')).toBeTruthy()
    // Its Inicio, not the same page: the person's permissions may differ there.
    expect(router.state.location.pathname).toMatch(/^\/c\/clinica-norte\/?$/)
    expect(await companyButton(/Clínica Norte/)).toBeTruthy()
    expect(screen.queryAllByRole('button', { name: /Northwind Logistics/ })).toHaveLength(0)
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
  })

  it('@id:companies-447-1 after the change the context and the menu are those of the new company', async () => {
    const asked: string[] = []
    renderApp({ path: '/c/northwind', answer: switcherApi({ asked }) })
    await screen.findByText('Bienvenido a Northwind Logistics')
    const { menu } = await openSwitcher(/Northwind Logistics/)

    await userEvent.click(rowNamed(menu, /Clínica Norte/))

    await screen.findByText('Bienvenido a Clínica Norte')
    expect(asked).toContain('GET /api/t/clinica-norte/')
    const button = await companyButton(/Clínica Norte/)
    // By keyboard: after a click, focus alone opens no tooltip.
    await userEvent.tab()
    button.focus()
    await waitFor(() =>
      expect(screen.getByRole('tooltip').textContent).toBe('Clínica Norte · Administrador'),
    )
  })

  it('@id:companies-447-2 each company shows my role in it, the current one is checked, and nothing offers to create a company', async () => {
    renderApp({ path: '/c/northwind', answer: switcherApi() })
    await screen.findByText('Bienvenido a Northwind Logistics')

    const { button, menu } = await openSwitcher(/Northwind Logistics/)

    expect(button.getAttribute('aria-haspopup')).toBe('menu')
    expect(button.getAttribute('aria-expanded')).toBe('true')
    // Alphabetical for the language, as «Elige una empresa».
    const rows = await waitFor(() => {
      const found = rowsOf(menu)
      expect(found).toHaveLength(3)
      return found
    })
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringMatching(/Clínica Norte.*Administrador/),
      expect.stringMatching(/Northwind Logistics.*Propietario/),
      expect.stringMatching(/Sol Bakery.*Miembro/),
    ])
    expect(rows.map((row) => row.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false'])
    expect(within(menu).queryByText(/crear|nueva/i)).toBeNull()
    expect(within(menu).queryAllByRole('menuitem')).toHaveLength(0)
  })

  it('@id:companies-447-2 the side menu no longer shows my role: only its tooltip and the switcher do', async () => {
    renderApp({ path: '/c/northwind', answer: switcherApi() })
    await screen.findByText('Bienvenido a Northwind Logistics')

    const button = await companyButton(/Northwind Logistics/)

    expect(button.textContent).not.toContain('Propietario')
    expect(screen.getAllByRole('complementary')[0]?.textContent).not.toContain('Propietario')
  })

  it('@id:companies-447-2 a company whose role did not arrive shows its name alone', async () => {
    renderApp({
      path: '/c/northwind',
      answer: switcherApi({
        companies: [
          { name: 'Northwind Logistics', slug: 'northwind', role: 'owner' },
          { name: 'Half Created', slug: 'half', role: null },
        ],
      }),
    })
    await screen.findByText('Bienvenido a Northwind Logistics')

    const { menu } = await openSwitcher(/Northwind Logistics/)

    const half = await waitFor(() => rowNamed(menu, /Half Created/))
    // The row has the name and no role line (the avatar's initials are text too, so no exact match).
    const roles = /Propietario|Administrador|Miembro|Lector/
    expect(half.textContent).toContain('Half Created')
    expect(half.textContent).not.toMatch(roles)
    // Not vacuous: the row of the company whose role did arrive does show it.
    expect(rowNamed(menu, /Northwind Logistics/).textContent).toContain('Propietario')
  })

  it('@id:companies-729-1 with one company its name is only a name, with no button', async () => {
    const list = vi.fn(() =>
      Response.json({
        items: [
          {
            name: 'Northwind Logistics',
            slug: 'northwind',
            url: 'https://app.test/c/northwind/',
            role: 'owner',
          },
        ],
        total: 1,
      }),
    )
    const { queryClient } = renderApp({ path: '/c/northwind', answer: switcherApi({ list }) })
    await screen.findByText('Bienvenido a Northwind Logistics')
    await listSettled(queryClient, 'success')

    const name = await findCompanyName('Northwind Logistics')

    expect((await companyTooltip(name)).textContent).toBe('Northwind Logistics · Propietario')
    expect(screen.queryByRole('button', { name: /Northwind Logistics/ })).toBeNull()
  })

  it('@id:companies-729-2 with two companies it opens with both', async () => {
    renderApp({
      path: '/c/northwind',
      answer: switcherApi({
        companies: [
          { name: 'Northwind Logistics', slug: 'northwind', role: 'owner' },
          { name: 'Clínica Norte', slug: 'clinica-norte', role: 'admin' },
        ],
      }),
    })
    await screen.findByText('Bienvenido a Northwind Logistics')

    const { menu } = await openSwitcher(/Northwind Logistics/)

    expect(rowsOf(menu)).toHaveLength(2)
  })

  it('the list is asked for once, with the menu, and opening the switcher does not ask again', async () => {
    const asked: string[] = []
    renderApp({ path: '/c/northwind', answer: switcherApi({ asked }) })
    await screen.findByText('Bienvenido a Northwind Logistics')

    const { menu } = await openSwitcher(/Northwind Logistics/)

    await waitFor(() => expect(rowsOf(menu)).toHaveLength(3))
    expect(asked.filter((call) => call === 'GET /api/companies')).toHaveLength(1)
  })

  it('@id:companies-447-1 each row links to its company: the workspace route, or its own address on another origin', async () => {
    renderApp({
      path: '/c/northwind',
      answer: switcherApi({
        companies: [
          { name: 'Northwind Logistics', slug: 'northwind', role: 'owner' },
          { name: 'Clínica Norte', slug: 'clinica-norte', role: 'admin' },
          {
            name: 'Sol Bakery',
            slug: 'sol-bakery',
            role: 'member',
            url: 'https://sol-bakery.workampo.test/',
          },
        ],
      }),
    })
    await screen.findByText('Bienvenido a Northwind Logistics')

    const { menu } = await openSwitcher(/Northwind Logistics/)

    const clinica = await waitFor(() => rowNamed(menu, /Clínica Norte/))
    expect(clinica.tagName).toBe('A')
    expect(clinica.getAttribute('href')).toMatch(/^\/c\/clinica-norte\/?$/)
    expect(rowNamed(menu, /Sol Bakery/).getAttribute('href')).toBe(
      'https://sol-bakery.workampo.test/',
    )
  })

  it('@id:companies-447-2 choosing the current company closes the switcher and stays on the page', async () => {
    const { router } = renderApp({ path: '/c/northwind', answer: switcherApi() })
    await screen.findByText('Bienvenido a Northwind Logistics')
    const { menu } = await openSwitcher(/Northwind Logistics/)

    await userEvent.click(await waitFor(() => rowNamed(menu, /Northwind Logistics/)))

    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    expect(router.state.location.pathname).toMatch(/^\/c\/northwind\/?$/)
    expect(screen.getByText('Bienvenido a Northwind Logistics')).toBeTruthy()
  })

  it('the list does not arrive: the name stays alone and the menu keeps working', async () => {
    const list = vi.fn(() => problem({ status: 403, code: 'api.forbidden' }))
    const { queryClient } = renderApp({ path: '/c/northwind', answer: switcherApi({ list }) })
    await screen.findByText('Bienvenido a Northwind Logistics')
    await listSettled(queryClient, 'error')

    expect(await findCompanyName('Northwind Logistics')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Northwind Logistics/ })).toBeNull()
    expect(screen.getByRole('link', { name: 'Inicio' })).toBeTruthy()
  })

  it('@id:companies-92-4 the company button no longer leads to «Elige una empresa»', async () => {
    renderApp({ path: '/c/northwind', answer: switcherApi() })
    await screen.findByText('Bienvenido a Northwind Logistics')

    const button = await companyButton(/Northwind Logistics/)

    expect(button.tagName).toBe('BUTTON')
    expect(document.querySelector('a[href="/companies"]')).toBeNull()
  })

  it('@id:companies-92-4 choosing another company goes straight to it, never through the picker', async () => {
    const { router } = renderApp({ path: '/c/northwind', answer: switcherApi() })
    await screen.findByText('Bienvenido a Northwind Logistics')
    const visited: string[] = []
    const stop = router.subscribe('onResolved', ({ toLocation }) => {
      visited.push(toLocation.pathname)
    })
    const { menu } = await openSwitcher(/Northwind Logistics/)

    await userEvent.click(await waitFor(() => rowNamed(menu, /Sol Bakery/)))

    expect(await screen.findByText('Bienvenido a Sol Bakery')).toBeTruthy()
    stop()
    expect(visited).not.toContain('/companies')
  })

  it('a company name with markup and right-to-left text is shown as text in the switcher', async () => {
    const name = '<img src=x onerror=alert(1)> شركة الشمال'
    renderApp({
      path: '/c/northwind',
      answer: switcherApi({
        companies: [
          { name: 'Northwind Logistics', slug: 'northwind', role: 'owner' },
          { name, slug: 'rtl', role: 'viewer' },
        ],
      }),
    })
    await screen.findByText('Bienvenido a Northwind Logistics')

    const { menu } = await openSwitcher(/Northwind Logistics/)

    const label = await within(menu).findByText(name)
    expect(label.getAttribute('dir')).toBe('auto')
    expect(document.querySelector('img[src="x"]')).toBeNull()
  })
})
