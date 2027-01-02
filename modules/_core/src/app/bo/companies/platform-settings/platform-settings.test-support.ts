import type {
  SettingRow,
  SettingsPage,
} from '#app/use-cases/companies/backoffice/platform-settings/list-settings/list-settings.hook'
import type { SettingRecord } from '#app/use-cases/companies/backoffice/platform-settings/setting-record/setting-record.hook'
import type { StaffRole } from '#domain/access/staff'

const northwind = { id: 'c1', name: 'Northwind' }

export const PEOPLE: SettingRow = {
  id: 'core.max-people',
  key: 'core.max-people',
  for: 'all',
  company: null,
  person: null,
  value: 25,
  version: 1,
  lastChange: null,
}

export const NORTHWIND: SettingRow = {
  ...PEOPLE,
  id: 's1',
  for: 'company',
  company: northwind,
  value: 50,
  lastChange: { at: '2026-12-12T10:00:00.000Z', by: 'Ana Ruiz', reason: 'Plantilla de 42' },
}

const ENTRY: SettingRecord['history'][number] = {
  id: 'h1',
  at: '2026-12-12T10:00:00.000Z',
  by: 'Ana Ruiz',
  reason: 'Plantilla de 42',
  step: { kind: 'created', after: 50 },
}

type Sent = { method: string; path: string; body: unknown; key: string | null }

// The backoffice's API with the general limit of people and the exception of Northwind. `sent` is what was written;
// `refuse` answers a write instead.
export function settingsApi({
  role = 'owner',
  refuse,
  history = [ENTRY],
}: {
  role?: StaffRole
  refuse?: { status: number; code: string }
  history?: SettingRecord['history']
} = {}) {
  let rows = [PEOPLE, NORTHWIND]
  const asked: URLSearchParams[] = []
  const sent: Sent[] = []

  const put = (id: string, value: number | null) => {
    rows = rows.map((row) => (row.id === id ? { ...row, value, version: row.version + 1 } : row))
  }

  function write({ method, path, body }: Omit<Sent, 'key'>) {
    const id = path.replace('/api/settings/', '').replace('/remove', '')
    const row = rows.find((one) => one.id === id)
    if (row && row.version !== (body as { version: number }).version)
      return Response.json({ status: 409, code: 'companies.stale_version' }, { status: 409 })
    if (path.endsWith('/remove')) {
      rows = rows.filter((one) => one.id !== id)
      return new Response(null, { status: 204 })
    }
    put(id, (body as { value: number | null }).value)
    return Response.json({}, { status: method === 'POST' ? 201 : 200 })
  }

  async function answer(request: Request) {
    const { pathname: path, searchParams } = new URL(request.url)
    if (path === '/api/me')
      return Response.json({ id: 's1', email: 'ana@example.com', name: 'Ana', role })
    if (path === '/api/companies')
      return Response.json({
        items: [
          { ...northwind, slug: 'northwind' },
          { id: 'c2', name: 'Kilo', slug: 'kilo' },
        ],
        total: 2,
        counts: {},
      })
    if (path === '/api/users')
      return Response.json({
        items: [{ id: 'u1', name: 'Sara Lin', email: 'sara@example.com' }],
        total: 1,
        counts: {},
        companies: [],
      })
    if (request.method !== 'GET') {
      const body = await request.json()
      sent.push({ method: request.method, path, body, key: request.headers.get('idempotency-key') })
      return refuse
        ? Response.json(refuse, { status: refuse.status })
        : write({ method: request.method, path, body })
    }
    if (path === '/api/settings') {
      asked.push(searchParams)
      const company = searchParams.get('f.company')
      const items = company ? rows.filter((row) => row.company?.id === company) : rows
      const page: SettingsPage = { items, total: items.length, counts: {}, companies: [northwind] }
      return Response.json(page)
    }
    const row = rows.find(({ id }) => path === `/api/settings/${id}`)
    if (!row) return Response.json({ status: 404, code: 'companies.not_found' }, { status: 404 })

    return Response.json({
      ...row,
      general: 25,
      history: row.for === 'all' ? [] : history,
    } satisfies SettingRecord)
  }

  // `changedByOther`: somebody else of the team changes one meanwhile.
  return { asked, sent, answer, changedByOther: put }
}
