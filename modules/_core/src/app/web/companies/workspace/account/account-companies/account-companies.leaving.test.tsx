// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { companyContextQueryKey } from '#app/use-cases/companies/_api/query-keys'
import { initI18n } from '../../../../_shared/i18n/i18n'
import { problem, renderApp } from '../../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../../_shared/testing/_shared/warm-app'
import { ANA, companiesAnswer, NORTHWIND } from '../../workspace.route.test-support'

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

const OUTSIDE = '/account'
const LEFT = 'Has salido de Acme'
const gone = () => problem({ status: 404, code: 'companies.not_found' })
const offline = () => {
  throw new TypeError('Failed to fetch')
}

// Ana, member of Acme and owner of Northwind. `leave` answers instead of letting her out; `mine` is what the API holds.
function openAccount({
  path = OUTSIDE,
  leave,
  slow,
  others = [],
}: {
  path?: string
  others?: { name: string; slug: string; role: string }[]
  // What answers late once she is out.
  slow?: string
  leave?: (out: () => void) => Response | Promise<Response>
} = {}) {
  const mine = [
    { name: 'Acme', slug: 'acme', role: 'member' },
    { name: 'Northwind', slug: 'northwind', role: 'owner' },
    ...others,
  ]
  const asked: string[] = []
  const out = () => void mine.splice(0, 1)
  const isIn = (slug: string) => mine.some((company) => company.slug === slug)

  const answer = async (request: Request) => {
    const { pathname } = new URL(request.url)
    if (pathname === slow && !isIn('acme')) await new Promise((resolve) => setTimeout(resolve, 300))
    if (pathname === '/api/me') return Response.json({ ...ANA, language: 'es' })
    if (pathname === '/api/companies') return companiesAnswer(mine)
    if (pathname === '/api/t/acme/leave') {
      asked.push(request.method)
      if (leave) return leave(out)
      out()

      return new Response(null, { status: 204 })
    }
    if (pathname === '/api/t/acme/' && isIn('acme'))
      return Response.json({ name: 'Acme', slug: 'acme', role: 'member', defaultLanguage: 'es' })
    if (pathname === '/api/t/northwind/')
      return Response.json({ ...NORTHWIND, name: 'Northwind', defaultLanguage: 'es' })
    if (pathname === '/api/t/northwind/owner-candidates') return Response.json({ items: [] })

    return gone()
  }

  return { asked, mine, ...renderApp({ path, answer }) }
}

const companies = async () => within(await screen.findByRole('region', { name: 'Empresas' }))

async function askToLeave() {
  await userEvent.click(await (await companies()).findByRole('button', { name: 'Salir de Acme' }))

  return within(await screen.findByRole('alertdialog', { name: '¿Salir de Acme?' }))
}

const confirm = async (dialog: Awaited<ReturnType<typeof askToLeave>>) =>
  userEvent.click(dialog.getByRole('button', { name: 'Salir de la empresa' }))

describe('Mi cuenta: leaving a company', () => {
  it('@id:access-768-1 asks first, and once out the row goes and it says so', async () => {
    const { asked } = openAccount()
    const dialog = await askToLeave()
    expect(dialog.getByText(/^Pierdes el acceso al instante\./)).toBeTruthy()

    await confirm(dialog)

    expect(await screen.findByText(LEFT)).toBeTruthy()
    expect(asked).toEqual(['POST'])
    expect(screen.queryByRole('alertdialog')).toBeNull()
    const list = await companies()
    expect(list.queryByRole('link', { name: 'Acme' })).toBeNull()
    expect(list.getByRole('link', { name: 'Northwind' })).toBeTruthy()
    // The button that had the focus is gone.
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { level: 1, name: 'Mi cuenta' }),
    )
  })

  it('«Cancelar» leaves everything as it was', async () => {
    const { asked } = openAccount()
    const dialog = await askToLeave()

    await userEvent.click(dialog.getByRole('button', { name: 'Cancelar' }))

    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(asked).toEqual([])
    expect((await companies()).getByRole('link', { name: 'Acme' })).toBeTruthy()
  })

  it('@id:access-768-2 the owner has no «Salir», and «Transferir la propiedad» opens its dialog in Configuración', async () => {
    const { router } = openAccount()
    const list = await companies()
    expect(
      await list.findByText('Para salir, pasa antes la propiedad a otra persona.'),
    ).toBeTruthy()
    expect(list.queryByRole('button', { name: 'Salir de Northwind' })).toBeNull()

    await userEvent.click(list.getByRole('link', { name: 'Transferir la propiedad de Northwind' }))

    expect(await screen.findByRole('dialog', { name: 'Transferir la propiedad' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/c/northwind/settings')
    // Asked once: a reload finds Configuración without it.
    await waitFor(() => expect(router.state.location.search).toEqual({}))
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('@id:access-768-3 leaving the company of the menu stays in Mi cuenta, without that menu', async () => {
    const { router, queryClient } = openAccount({ path: '/c/acme/account' })

    await confirm(await askToLeave())

    expect(await screen.findByText(LEFT)).toBeTruthy()
    expect(router.state.location.pathname).toBe('/account')
    expect(await screen.findByRole('heading', { level: 1, name: 'Mi cuenta' })).toBeTruthy()
    expect(screen.queryByText(/Ya no estás en/)).toBeNull()
    expect(screen.queryByRole('navigation')).toBeNull()
    expect((await companies()).queryByRole('link', { name: 'Acme' })).toBeNull()
    const kept = queryClient.getQueryCache().getAll()
    expect(kept.filter(({ queryKey }) => queryKey.includes('acme'))).toEqual([])
  })

  it('@id:access-768-7 without connection the question stays, to try again', async () => {
    openAccount({ leave: offline })
    const dialog = await askToLeave()

    await confirm(dialog)

    expect(await screen.findByText(/^Sin conexión: no se ha podido confirmar/)).toBeTruthy()
    expect(screen.getByRole('alertdialog')).toBeTruthy()
  })

  it.each([OUTSIDE, '/c/acme/account'])(
    '@id:access-768-8 out already and the answer lost, confirming again in %s says it is done',
    async (path) => {
      let isFirst = true
      const { asked } = openAccount({
        path,
        leave: (out) => {
          if (!isFirst) return gone()
          isFirst = false
          out()
          return offline()
        },
      })
      const dialog = await askToLeave()
      await confirm(dialog)
      await screen.findByText(/^Sin conexión/)

      await confirm(dialog)

      expect(await screen.findByText(LEFT)).toBeTruthy()
      expect(asked).toHaveLength(2)
      expect(screen.queryByText(/Ya no estás en/)).toBeNull()
    },
  )

  // Coming back to the window, or the connection, reads the company and the list again, and either may answer first.
  it.each([
    { first: 'the company', slow: '/api/companies', closes: false },
    { first: 'the list', slow: '/api/t/acme/', closes: false },
    { first: 'the company, the question closed', slow: '/api/companies', closes: true },
  ])(
    '@id:access-768-8 out already and the answer lost, coming back to the window says it is done: $first first',
    async ({ slow, closes }) => {
      const { router } = openAccount({
        path: '/c/acme/account',
        slow,
        leave: (out) => {
          out()
          return offline()
        },
      })
      const dialog = await askToLeave()
      await confirm(dialog)
      await screen.findByText(/^Sin conexión/)
      if (closes) await userEvent.click(dialog.getByRole('button', { name: 'Cancelar' }))
      const saidRemoved = vi.fn()
      const watch = new MutationObserver(() => {
        if (screen.queryByText(/Ya no estás en/)) saidRemoved()
      })
      watch.observe(document.body, { childList: true, subtree: true })

      window.dispatchEvent(new Event('visibilitychange'))

      expect(await screen.findByText(LEFT)).toBeTruthy()
      watch.disconnect()
      expect(saidRemoved).not.toHaveBeenCalled()
      expect(router.state.location.pathname).toBe('/account')
      expect(screen.queryByRole('alertdialog')).toBeNull()
      expect(screen.queryByRole('navigation')).toBeNull()
      expect(screen.getAllByText(LEFT)).toHaveLength(1)
    },
  )

  it('@id:access-768-8 out already, the answer lost and the question closed in /account: coming back says it and keeps nothing of it', async () => {
    const { queryClient } = openAccount({
      leave: (out) => {
        out()
        return offline()
      },
    })
    queryClient.setQueryData(companyContextQueryKey('acme'), { name: 'Acme', slug: 'acme' })
    const dialog = await askToLeave()
    await confirm(dialog)
    await screen.findByText(/^Sin conexión/)
    await userEvent.click(dialog.getByRole('button', { name: 'Cancelar' }))

    window.dispatchEvent(new Event('visibilitychange'))

    expect(await screen.findByText(LEFT)).toBeTruthy()
    expect((await companies()).queryByRole('link', { name: 'Acme' })).toBeNull()
    await waitFor(() =>
      expect(queryClient.getQueryData(companyContextQueryKey('acme'))).toBeUndefined(),
    )
    expect(screen.getAllByText(LEFT)).toHaveLength(1)
  })

  it('@id:access-768-8 out of the open company and the answer lost, asking about another one does not hide it', async () => {
    const { router } = openAccount({
      path: '/c/acme/account',
      others: [{ name: 'Contoso', slug: 'contoso', role: 'member' }],
      leave: (out) => {
        out()
        return offline()
      },
    })
    const dialog = await askToLeave()
    await confirm(dialog)
    await screen.findByText(/^Sin conexión/)
    await userEvent.click(dialog.getByRole('button', { name: 'Cancelar' }))
    await userEvent.click((await companies()).getByRole('button', { name: 'Salir de Contoso' }))
    await screen.findByRole('alertdialog', { name: '¿Salir de Contoso?' })

    window.dispatchEvent(new Event('visibilitychange'))

    expect(await screen.findByText(LEFT)).toBeTruthy()
    expect(router.state.location.pathname).toBe('/account')
    expect(screen.queryByText(/Ya no estás en/)).toBeNull()
  })

  it('accesses that were changing leave them in: it says so and the question stays, to try again', async () => {
    openAccount({
      leave: () => problem({ status: 409, code: 'companies.leaving_interrupted' }),
    })
    await confirm(await askToLeave())

    expect(await screen.findByText(/^No has salido: tus accesos/)).toBeTruthy()
    expect(screen.getByRole('alertdialog')).toBeTruthy()
    expect(screen.queryByText(LEFT)).toBeNull()
  })

  it('whoever became the owner meanwhile stays, and the row says how to leave', async () => {
    const { mine } = openAccount({
      leave: () => problem({ status: 403, code: 'companies.access_owner' }),
    })
    const dialog = await askToLeave()

    mine[0] = { name: 'Acme', slug: 'acme', role: 'owner' }
    await confirm(dialog)

    expect(await screen.findByText(/^Los accesos del propietario/)).toBeTruthy()
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(
      (await companies()).getByRole('link', { name: 'Transferir la propiedad de Acme' }),
    ).toBeTruthy()
  })

  it('is asked once while the answer is on its way, and the question stays', async () => {
    let answer = (_: Response) => {}
    const { asked } = openAccount({
      leave: (out) =>
        new Promise((resolve) => {
          answer = (response) => {
            out()
            resolve(response)
          }
        }),
    })
    const dialog = await askToLeave()
    await confirm(dialog)
    await waitFor(() => expect(asked).toHaveLength(1))

    await confirm(dialog)
    await userEvent.click(dialog.getByRole('button', { name: 'Cancelar' }))

    expect(asked).toHaveLength(1)
    expect(screen.getByRole('alertdialog')).toBeTruthy()
    answer(new Response(null, { status: 204 }))
    expect(await screen.findByText(LEFT)).toBeTruthy()
  })
})
