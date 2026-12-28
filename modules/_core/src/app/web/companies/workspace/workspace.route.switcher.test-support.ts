import type { QueryClient } from '@tanstack/react-query'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect } from 'vitest'
import { myCompaniesQueryPrefix } from '#app/use-cases/companies/_api/query-keys'
import { problem } from '../../_shared/testing/_shared/render-app'
import { ANA } from './workspace.route.test-support'

// Ticket #447: my companies as GET /api/companies gives them, in its raw order (not how people read
// them), each with my role in it; `null` is a company whose role did not arrive (#161).
export type MyCompany = {
  name: string
  slug: string
  role: 'owner' | 'admin' | 'member' | 'viewer' | null
  /** Another origin (its subdomain); by default the app's own `/c/<slug>/`. */
  url?: string
}

const MY_COMPANIES: MyCompany[] = [
  { name: 'Sol Bakery', slug: 'sol-bakery', role: 'member' },
  { name: 'Northwind Logistics', slug: 'northwind', role: 'owner' },
  { name: 'Clínica Norte', slug: 'clinica-norte', role: 'admin' },
]

// Ana with `companies`: me, the list of her companies (or what `list` answers) and the context of each.
// Every request goes to `asked` as «METHOD /path».
export function switcherApi({
  companies = MY_COMPANIES,
  list,
  asked = [],
}: Partial<{
  companies: MyCompany[]
  list: () => Response | Promise<Response>
  asked: string[]
}> = {}) {
  return (request: Request) => {
    const { pathname } = new URL(request.url)
    asked.push(`${request.method} ${pathname}`)
    if (pathname === '/api/me') return Response.json(ANA)
    if (pathname === '/api/companies' && request.method === 'GET')
      return (
        list?.() ??
        Response.json({
          items: companies.map(({ name, slug, role, url }) => ({
            name,
            slug,
            url: url ?? `${window.location.origin}/c/${slug}/`,
            role,
          })),
          total: companies.length,
        })
      )
    const slug = /^\/api\/t\/([^/]+)\/$/.exec(pathname)?.[1]
    const found = companies.find((company) => company.slug === slug)
    if (found)
      return Response.json({
        name: found.name,
        slug: found.slug,
        role: found.role ?? 'viewer',
        defaultLanguage: 'es',
      })

    return problem({ status: 404, code: 'companies.not_found' })
  }
}

// The list of my companies has its answer: until then the name is alone, whatever comes.
export const listSettled = (queryClient: QueryClient, status: 'success' | 'error') =>
  waitFor(() => {
    const lists = queryClient.getQueryCache().findAll({ queryKey: myCompaniesQueryPrefix })
    expect(lists.map(({ state }) => state.status)).toEqual([status])
  })

// The company switcher of the sidebar: the one company button, as the side menu renders only while open.
export async function companyButton(name: RegExp) {
  const [button] = await screen.findAllByRole('button', { name })
  if (!button) throw new Error(`no company button named ${name}`)
  return button
}

// Opens the switcher with the keyboard, as the person would with Enter.
export async function openSwitcher(name: RegExp) {
  const button = await companyButton(name)
  button.focus()
  await userEvent.keyboard('{Enter}')
  return { button, menu: await screen.findByRole('menu') }
}

// The company at the top of the menu while there is no other to change to: its name alone, whose tooltip
// «name · role» opens under the pointer.
export async function findCompanyName(name: RegExp | string) {
  const [menu] = await screen.findAllByRole('complementary')
  if (!menu) throw new Error('no menu')
  return within(menu).findByText(name)
}

export async function companyTooltip(name: HTMLElement) {
  fireEvent.pointerMove(name, { pointerType: 'mouse' })
  return screen.findByRole('tooltip')
}
