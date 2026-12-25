import type { ViewState } from '#domain/companies/views/saved-view/saved-view'
import { problem } from '../../../../_shared/testing/_shared/render-app'

type Answer = (request: Request) => Response | Promise<Response>
type View = { id: string; name: string; state: ViewState }

// What a table has as it opens, but for what each test sets.
export const viewState = (over: Partial<ViewState> = {}): ViewState => ({
  q: '',
  sort: '',
  pageSize: 50,
  hidden: [],
  f: {},
  ...over,
})

// The API of the views each person saves, before `next`, which answers the rest. `asked` keeps what was sent, in
// order; `fails` answers a request with its error instead.
export function withViewsApi(
  next: Answer,
  {
    items = [],
    last = null,
    full = false,
    fails = () => undefined,
  }: {
    items?: View[]
    last?: string | null
    full?: boolean
    fails?: (method: string) => string | undefined
  } = {},
) {
  const store = { items: [...items], last }
  const asked: { method: string; id?: string; body?: unknown; key?: string }[] = []
  const answer: Answer = async (request) => {
    const [, rest] = /^\/api\/t\/northwind\/views(?:\/(.+))?$/.exec(
      new URL(request.url).pathname,
    ) ?? [undefined, null]
    if (rest === null) return next(request)
    const { method } = request
    const body: { name: string; state: ViewState; view: string } | undefined =
      method === 'POST' || method === 'PATCH' ? await request.json() : undefined
    const key = request.headers.get('idempotency-key')
    asked.push({ method, ...(rest && { id: rest }), ...(body && { body }), ...(key && { key }) })
    const error = fails(method)
    if (error) return problem({ status: 409, code: error })
    if (method === 'GET') return Response.json({ ...store, full })
    if (rest === 'last' && body) {
      store.last = body.view
      return new Response(null, { status: 204 })
    }
    if (method === 'DELETE') {
      if (!store.items.some(({ id }) => id === rest))
        return problem({ status: 404, code: 'companies.view_not_found' })
      store.items = store.items.filter(({ id }) => id !== rest)
      return new Response(null, { status: 204 })
    }
    if (method === 'POST' && body) {
      const view = { id: `new-${store.items.length}`, name: body.name, state: body.state }
      store.items.push(view)
      return Response.json(view, { status: 201 })
    }
    const view = store.items.find(({ id }) => id === rest)
    if (!view) return problem({ status: 404, code: 'companies.view_not_found' })
    Object.assign(view, body)
    return Response.json(view)
  }

  return { answer, asked, store }
}
