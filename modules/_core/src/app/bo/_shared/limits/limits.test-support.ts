import type { LimitUse } from '#app/use-cases/companies/backoffice/platform-settings/company-limits/company-limits.hook'
import type { SettingRow } from '#app/use-cases/companies/backoffice/platform-settings/list-settings/list-settings.hook'

type Sent = { path: string; body: unknown; key: string | null }

// The limits of whoever has the record open, as the backoffice's API answers them: one with the general figure until an
// exception is created, changed or removed. `sent` is what was written; `refuse` answers a write instead.
export function limitsApi({
  path,
  limitKey,
  owner,
  general,
  used,
  exception,
  refuse,
}: {
  // Of the record: `/api/companies/c1`.
  path: string
  limitKey: LimitUse['key']
  owner: Pick<SettingRow, 'company' | 'person'>
  general: number
  used: number
  exception?: number
  refuse?: { status: number; code: string }
}) {
  let own: number | null | undefined = exception
  const sent: Sent[] = []

  function limit(): LimitUse {
    const value = own === undefined ? general : own
    const share = value === null ? 0 : used / value
    const level = share >= 0.8 ? 'near' : 'ok'
    const common = {
      key: limitKey,
      value,
      version: 1,
      lastChange: null,
      general,
      used,
      request: null,
    }

    return own === undefined
      ? { ...common, id: limitKey, for: 'all', company: null, person: null, level }
      : {
          ...common,
          ...owner,
          id: 'x1',
          for: owner.company ? 'company' : 'person',
          level: share >= 1 ? 'full' : level,
        }
  }

  async function write(request: Request, pathname: string) {
    const body = (await request.json()) as { value?: number | null }
    sent.push({ path: pathname, body, key: request.headers.get('idempotency-key') })
    if (refuse) return Response.json(refuse, { status: refuse.status })
    own = pathname.endsWith('/remove') ? undefined : body.value
    if (own === undefined) return new Response(null, { status: 204 })

    return Response.json({}, { status: pathname === '/api/settings' ? 201 : 200 })
  }

  // Undefined for what is not about them.
  function answer(request: Request): Response | Promise<Response> | undefined {
    const { pathname } = new URL(request.url)
    if (pathname === `${path}/limits`) return Response.json({ items: [limit()] })
    if (pathname === '/api/settings/x1' && request.method === 'GET')
      return Response.json({ ...limit(), history: [] })
    if (pathname.startsWith('/api/settings')) return write(request, pathname)

    return undefined
  }

  return { sent, answer }
}
