import { problem, renderApp } from '../../../_shared/testing/_shared/render-app'
import { ANA, NORTHWIND } from '../workspace.route.test-support'

type Sent = Record<string, string>

// Two companies, so the menu has its switcher.
const myCompanies = ({ name, role }: { name: string; role: string | null }) => ({
  items: [
    { name, slug: 'northwind', url: 'https://app.test/c/northwind/', role },
    {
      name: 'Sol Bakery',
      slug: 'sol-bakery',
      url: 'https://app.test/c/sol-bakery/',
      role: 'member',
    },
  ],
  total: 2,
})

// Ana in Northwind, whose name and default language change as the API would. `language` is the one of her account and
// `patch` answers the change instead, to make it fail or wait. `company` is what the API holds: a test may change it as
// someone else would.
export function openSettings({
  role = 'owner',
  language = 'es',
  path = '/c/northwind/settings',
  patch,
}: Partial<{
  role: string | null
  language: string | null
  path: string
  patch: (sent: Sent) => Response | undefined | Promise<Response | undefined>
}> = {}) {
  const sent: Sent[] = []
  const company = { ...NORTHWIND, role, seesPeople: role !== 'member', defaultLanguage: 'es' }

  const answer = async (request: Request) => {
    const { pathname } = new URL(request.url)
    if (pathname === '/api/me') return Response.json({ ...ANA, language })
    if (pathname === '/api/companies') return Response.json(myCompanies(company))
    if (pathname === '/api/t/sol-bakery/')
      return Response.json({ ...NORTHWIND, name: 'Sol Bakery', slug: 'sol-bakery', role: 'member' })
    if (pathname !== '/api/t/northwind/')
      return problem({ status: 404, code: 'companies.not_found' })
    if (request.method !== 'PATCH') return Response.json(company)
    const body = await request.json<Sent>()
    sent.push(body)
    const other = await patch?.(body)
    if (other) return other
    Object.assign(company, body)

    return Response.json(body)
  }

  return { sent, company, ...renderApp({ path, answer }) }
}
