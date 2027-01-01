import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../../_shared/i18n/i18n'
import { homeOf } from '../../../../_shared/testing/_shared/home-of'
import { problem, renderApp } from '../../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../../_shared/testing/_shared/warm-app'
import { NORTHWIND, shellApi } from '../../workspace.route.test-support'

// Ticket #361. The first visit downloads the lazy screen and its translations; under a busy check that is slow.
configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(() => {
  cleanup()
  localStorage.clear()
})

type Done = { review?: boolean; organize?: boolean; invite?: boolean }

const stepsOf = ({ review = false, organize = false, invite = false }: Done) =>
  Response.json({
    items: [
      { key: 'review_company', isDone: review },
      { key: 'organize_structure', isDone: organize },
      { key: 'invite_team', isDone: invite },
    ],
  })

// `read` and `confirm` answer the steps' calls.
async function openHome({
  company = NORTHWIND,
  id = 'u1',
  role = 'owner',
  unit = null,
  read = () => stepsOf({}),
  confirm = () => new Response(null, { status: 204 }),
}: Partial<{
  company: typeof NORTHWIND
  id: string
  role: string | null
  unit: string | null
  read: () => Response
  confirm: () => Response
}> = {}) {
  const asked: string[] = []
  const access = { role: role ?? 'admin', unit, more: 0 }
  const shell = shellApi({ id })
  const api = `/api/t/${company.slug}`
  const answer = (request: Request) => {
    const { pathname } = new URL(request.url)
    asked.push(`${request.method} ${pathname}`)
    if (pathname === `${api}/`) return Response.json({ ...company, role, access })
    if (pathname === `${api}/first-steps`) return read()
    if (pathname.startsWith(`${api}/first-steps/confirm`)) return confirm()

    return shell(request)
  }
  const app = renderApp({ path: `/c/${company.slug}`, answer })
  await homeOf(company.name)

  return { ...app, asked }
}

const title = () => screen.getByRole('button', { name: 'Primeros pasos' })
const card = (heading: string) => {
  const found = screen.getByRole('heading', { level: 3, name: heading }).closest('li')
  if (!found) throw new Error(`no card ${heading}`)
  return within(found)
}
const review = () => card('Revisa tu empresa')
const organize = () => card('Organiza tu estructura')
const invite = () => card('Invita a tu equipo')

describe('the first steps of a company', () => {
  it('@id:companies-361-1 @id:companies-830-1 a new company has three steps to do, in order, and the greeting says so', async () => {
    await openHome()

    expect(review().getByText('Paso 1 de 3, siguiente')).toBeTruthy()
    expect(organize().getByText('Paso 2 de 3, pendiente')).toBeTruthy()
    expect(organize().getByText('2 min')).toBeTruthy()
    expect(invite().getByText('Paso 3 de 3, pendiente')).toBeTruthy()
    expect(screen.getByRole('img', { name: '0 de 3 hechos' })).toBeTruthy()
    expect(
      screen.getByRole('button', { name: 'Te quedan 3 pasos para ponerla en marcha' }),
    ).toBeTruthy()
    expect(review().getByRole('link', { name: 'Ir a Configuración' }).getAttribute('href')).toBe(
      '/c/northwind/settings',
    )
    expect(organize().getByRole('link', { name: 'Ir a Estructura' }).getAttribute('href')).toBe(
      '/c/northwind/structure',
    )
    expect(invite().getByRole('link', { name: 'Invitar miembros' }).getAttribute('href')).toBe(
      '/c/northwind/team?panel=invite',
    )
  })

  it('@id:companies-361-2 a step done says so and has no buttons', async () => {
    await openHome({ read: () => stepsOf({ review: true, organize: true }) })

    expect(review().getByText('Hecho')).toBeTruthy()
    expect(review().getByText('Paso 1 de 3, hecho')).toBeTruthy()
    expect(review().queryByRole('link')).toBeNull()
    expect(review().queryByRole('button')).toBeNull()
    expect(invite().getByText('Paso 3 de 3, siguiente')).toBeTruthy()
    expect(
      screen.getByRole('button', { name: 'Te queda 1 paso para ponerla en marcha' }),
    ).toBeTruthy()
  })

  it('@id:companies-361-3 with all done the band is gone and all is in order', async () => {
    await openHome({
      role: 'admin',
      read: () => stepsOf({ review: true, organize: true, invite: true }),
    })

    expect(screen.getByText('Todo en orden')).toBeTruthy()
    expect(screen.queryByText('Primeros pasos')).toBeNull()
  })

  it.each([
    { role: 'member', unit: null },
    { role: 'viewer', unit: null },
    { role: null, unit: 'Sede Norte' },
  ])(
    '@id:companies-361-4 $role in $unit sees no steps, and they are not asked for',
    async (who) => {
      const { asked } = await openHome(who)

      expect(screen.getByText('Todo en orden')).toBeTruthy()
      expect(screen.queryByText('Primeros pasos')).toBeNull()
      expect(asked).not.toContain('GET /api/t/northwind/first-steps')
    },
  )

  it('steps that cannot be read leave the home as it is, with no band nor line', async () => {
    await openHome({ read: () => problem({ status: 500, code: 'api.unexpected' }) })

    expect(screen.getByRole('heading', { name: 'Tu dirección' })).toBeTruthy()
    expect(screen.queryByText('Primeros pasos')).toBeNull()
    expect(screen.queryByText('Todo en orden')).toBeNull()
  })
})

describe('«Está bien así»', () => {
  const press = () => userEvent.click(review().getByRole('button', { name: 'Está bien así' }))

  it('@id:companies-361-6 leaves the step done, with the focus on the title of the band', async () => {
    const { asked } = await openHome()

    await press()

    expect(await review().findByText('Hecho')).toBeTruthy()
    expect(asked).toContain('POST /api/t/northwind/first-steps/confirm')
    await waitFor(() => expect(document.activeElement).toBe(title()))
  })

  it('@id:companies-830-3 on the structure does only that step', async () => {
    const { asked } = await openHome()

    await userEvent.click(organize().getByRole('button', { name: 'Está bien así' }))

    expect(await organize().findByText('Hecho')).toBeTruthy()
    expect(asked).toContain('POST /api/t/northwind/first-steps/confirm-structure')
    expect(review().getByText('Paso 1 de 3, siguiente')).toBeTruthy()
  })

  it('as the last step, the band goes and the focus is on the title of the page', async () => {
    await openHome({ read: () => stepsOf({ organize: true, invite: true }) })

    await press()

    expect(await screen.findByText('Todo en orden')).toBeTruthy()
    expect(screen.queryByText('Primeros pasos')).toBeNull()
    await waitFor(() => expect(document.activeElement?.tagName).toBe('H1'))
  })

  it('a failure is said, and the step stays to do', async () => {
    await openHome({ confirm: () => problem({ status: 500, code: 'api.unexpected' }) })

    await press()

    expect(await screen.findByRole('alert', { hidden: true })).toBeTruthy()
    expect(review().getByRole('button', { name: 'Está bien así' })).toBeTruthy()
  })
})

describe('folding the steps', () => {
  const isOpen = () => title().getAttribute('aria-expanded') === 'true'

  it('@id:companies-361-7 is remembered in this browser, for that person only', async () => {
    await openHome()
    await userEvent.click(title())
    expect(isOpen()).toBe(false)

    cleanup()
    await openHome()
    expect(isOpen()).toBe(false)
    expect(screen.getByRole('img', { name: '0 de 3 hechos' })).toBeTruthy()

    cleanup()
    await openHome({ id: 'u2' })
    expect(isOpen()).toBe(true)
  })

  it('is remembered for each company: folded in one, the same person finds them open in another', async () => {
    await openHome()
    await userEvent.click(title())
    expect(isOpen()).toBe(false)

    cleanup()
    await openHome({ company: { ...NORTHWIND, name: 'Acme', slug: 'acme' } })
    expect(isOpen()).toBe(true)
  })

  it('@id:companies-361-8 the line of the greeting unfolds them and takes the focus to their title', async () => {
    await openHome()
    await userEvent.click(title())

    await userEvent.click(screen.getByRole('button', { name: /^Te quedan 3 pasos/ }))

    expect(isOpen()).toBe(true)
    expect(document.activeElement).toBe(title())
  })
})
