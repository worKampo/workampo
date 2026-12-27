import { screen, within } from '@testing-library/react'
import { problem, renderApp } from '../../../../_shared/testing/_shared/render-app'
import { NORTHWIND_TREE } from '../../structure/structure.page.test-support'
import { notMember, recordOf, teamApi } from '../team.page.test-support'

type Role = { roleKey: string; unit: { id: string; name: string; isRoot: boolean } }
type Sent = { method: string; path: string; body: unknown; key: string | null }

const PEOPLE = '/api/t/northwind/people/u-Ana'

const unitOf = (id: string): Role['unit'] => {
  const { name, isRoot } = NORTHWIND_TREE.find((unit) => unit.id === id) ?? {}

  return { id, name: String(name), isRoot: isRoot === true }
}

export const access = (roleKey: string, unitId: string): Role => ({ roleKey, unit: unitOf(unitId) })

// Ticket #413: the accesses of Ana behind an API that keeps what it is sent and undoes the last change. `answer` answers
// instead of it, `unseen` counts the accesses the reader does not see, and `sent` keeps the requests that change something.
export function accessesApi({
  roles,
  unseen = 0,
  answer,
  over = {},
  ...options
}: {
  roles: Role[]
  unseen?: number
  answer?: (request: Request) => Response | undefined
  over?: Record<string, unknown>
} & NonNullable<Parameters<typeof teamApi>[0]>) {
  const sent: Sent[] = []
  let now = roles
  let before = roles
  const team = teamApi({
    ...options,
    people: {
      'u-Ana': () =>
        now.length === 0
          ? notMember()
          : Response.json(
              recordOf('Ana', { roles: now, hasOneAccess: now.length + unseen === 1, ...over }),
            ),
    },
  })
  const change = (next: Role[], action: string) => {
    before = now
    now = next

    return { changes: [{ id: 'c1', action: `core.members.access_${action}` }] }
  }

  async function changed(request: Request, path: string) {
    const body = request.method === 'POST' && path.endsWith('/remove') ? null : await request.json()
    const { roleKey, unitId: given } = (body ?? {}) as { roleKey: string; unitId?: string }
    const unitId = given ?? path.split('/')[2] ?? ''
    sent.push({ method: request.method, path, body, key: request.headers.get('idempotency-key') })
    const refused = answer?.(request)
    if (refused) return refused
    const others = now.filter(({ unit }) => unit.id !== unitId)
    if (body === null) return Response.json(change(others, 'removed'))
    const action = others.length === now.length ? 'given' : 'changed'

    return Response.json({
      unitId,
      roleKey,
      ...change([...others, access(roleKey, unitId)], action),
    })
  }

  return {
    sent,
    answer: (request: Request) => {
      const { pathname } = new URL(request.url)
      if (pathname.startsWith(`${PEOPLE}/`)) return changed(request, pathname.slice(PEOPLE.length))
      if (!pathname.endsWith('/undo')) return team(request)
      const refused = answer?.(request)
      if (refused) return refused
      now = before

      return Response.json({ id: 'c2' })
    },
  }
}

// `search`: what else the address asks of the list under the record.
export async function openAccesses({
  search = '',
  ...options
}: Parameters<typeof accessesApi>[0] & { search?: string }) {
  const { sent, answer } = accessesApi(options)
  const rendered = renderApp({
    path: `/c/northwind/team?member=u-Ana&pane=access${search}`,
    answer,
  })
  const record = within(await screen.findByRole('dialog', { name: 'Ana' }))
  await record.findByText('Dónde puede entrar y con qué rol.')
  await record.findAllByText(/^(Todo, también|En toda|Solo en|También en|Ya lo cubre)/)

  return { ...rendered, record, sent }
}

export const refusal = (status: number, code: string) => () => problem({ status, code })
