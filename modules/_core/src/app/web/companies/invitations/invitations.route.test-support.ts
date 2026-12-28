import { screen } from '@testing-library/react'
import { expect } from 'vitest'
import { problem, renderApp } from '../../_shared/testing/_shared/render-app'

export const TOKEN = 'k7Qm-3xP_link'
export const INVITED = 'ana@northwind.example'
const COMPANY = 'Northwind Logistics'
const URL_OF_COMPANY = `${window.location.origin}/c/northwind/`
const CONTEXT = { name: COMPANY, slug: 'northwind', altKey: 'NRT-1111', role: 'member' }
// Another company of the same person, from before the invitation.
export const EARLIER_COMPANY = {
  name: 'Sol Bakery',
  slug: 'sol-bakery',
  altKey: 'SLB-2222',
  role: 'owner',
  url: `${window.location.origin}/c/sol-bakery/`,
}

const ONE = [{ roleKey: 'member', unitNames: ['Sede Norte', 'Almacén Norte'] }]
export const SEVERAL = [...ONE, { roleKey: 'viewer', unitNames: [] }]

type Me = { id: string; email: string; name: string | null } | null
export const ANA: Me = { id: 'u1', email: INVITED, name: 'Ana Prado' }
export const NAMELESS: Me = { id: 'u1', email: INVITED, name: null }
export const SOMEONE_ELSE: Me = { id: 'u2', email: 'ana.garcia@example.com', name: 'Ana García' }

const DAY_MS = 24 * 60 * 60 * 1000
export const inDays = (days: number) => new Date(Date.now() + days * DAY_MS)

// The API of one invitation: who has the session, and what its link says. Every call is kept.
export function invitationApi({
  me = null,
  link = {},
  companies = [],
  accept,
}: {
  me?: Me
  // The ones the person is in before accepting.
  companies?: (typeof EARLIER_COMPANY)[]
  // Over an invitation that works; with another `state`, only what it holds.
  link?: Record<string, unknown> & { state?: string }
  // Answers instead of accepting.
  accept?: () => Response | undefined
} = {}) {
  let session = me
  let joined = false
  const calls: { path: string; body: unknown }[] = []

  const opened = () => {
    if (link.state && link.state !== 'open') return link
    if (session && session.email !== INVITED)
      return {
        state: 'other_email',
        companyName: COMPANY,
        invitedBy: 'Lucía Ortega',
        email: INVITED,
      }
    if (joined) return { state: 'member', companyName: COMPANY, url: URL_OF_COMPANY }

    return {
      state: 'open',
      companyName: COMPANY,
      invitedBy: 'Lucía Ortega',
      email: INVITED,
      expiresAt: inDays(6).toISOString(),
      accesses: ONE,
      ...link,
      hasSession: session !== null,
      needsName: session !== null && session.name === null,
    }
  }

  const answers: Record<string, (body: Record<string, string>) => Response> = {
    'GET /api/me': () =>
      session
        ? Response.json({ language: 'es', ...session })
        : problem({ status: 401, code: 'access.unauthenticated' }),
    'PATCH /api/me': (body) => {
      session = session && { ...session, ...body }

      return Response.json({ language: 'es', ...session })
    },
    'POST /api/sign-in-codes': () => new Response(null, { status: 202 }),
    'POST /api/sessions': (body) => {
      session = { id: 'u1', email: body.email ?? '', name: nameOnSignIn }

      return Response.json({ user: { id: 'u1', email: body.email } }, { status: 201 })
    },
    'DELETE /api/sessions/current': () => {
      session = null

      return new Response(null, { status: 204 })
    },
    'POST /api/invitations/open': () => Response.json(opened()),
    'POST /api/invitations/accept': () => {
      const refused = accept?.()
      if (refused) return refused
      joined = true

      return Response.json({
        companyName: COMPANY,
        url: URL_OF_COMPANY,
        accesses: link.accesses ?? ONE,
      })
    },
    'GET /api/companies': () => {
      const items = joined ? [{ ...CONTEXT, url: URL_OF_COMPANY }, ...companies] : companies

      return Response.json({ items, total: items.length })
    },
    'GET /api/t/northwind/': () => Response.json(CONTEXT),
  }
  // The name of the account the code opens.
  let nameOnSignIn: string | null = 'Ana Prado'

  return {
    calls,
    accepted: () => calls.filter(({ path }) => path === 'POST /api/invitations/accept').length,
    signsInAs: (name: string | null) => {
      nameOnSignIn = name
    },
    // What another person does to the link meanwhile.
    change: (next: typeof link) => {
      link = next
    },
    answer: async (request: Request) => {
      const path = `${request.method} ${new URL(request.url).pathname}`
      const text = await request.text()
      const body = text ? JSON.parse(text) : undefined
      calls.push({ path, body })

      return answers[path]?.(body ?? {}) ?? problem({ status: 404, code: 'companies.not_found' })
    },
  }
}

type Api = ReturnType<typeof invitationApi>

export function openInvitation(
  api: Api,
  options: Omit<Partial<Parameters<typeof renderApp>[0]>, 'answer'> = {},
) {
  return renderApp({ path: `/invite/${TOKEN}`, answer: api.answer, ...options })
}

export const companyTitle = () => screen.findByRole('heading', { level: 1, name: COMPANY })
export const heading = (name: string) => screen.findByRole('heading', { name })
export const button = (name: string) => screen.findByRole('button', { name })

// All that the card says, as one text.
export function cardText() {
  const card = document.querySelector('[data-slot="card"]')

  return card?.textContent?.replaceAll(/\s+/g, ' ') ?? ''
}

export function expectInCompany(router: ReturnType<typeof renderApp>['router']) {
  expect(router.state.location.pathname).toMatch(/^\/c\/northwind\/?$/)
}
