import {
  type ListConfig,
  type ListSnapshot,
  type ListState,
  type ListView,
  resolveListConfig,
  type SavedViewActions,
  type SaveResult,
} from '@workampo/ui/data'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import { useCreateView } from '#app/use-cases/companies/views/create-view/create-view.hook'
import { useDeleteView } from '#app/use-cases/companies/views/delete-view/delete-view.hook'
import {
  type SavedViews,
  useViews,
} from '#app/use-cases/companies/views/list-views/list-views.hook'
import { useUpdateView } from '#app/use-cases/companies/views/update-view/update-view.hook'
import { useRememberView } from '#app/use-cases/companies/views/use-view/use-view.hook'
import type { ViewState, ViewTable } from '#domain/companies/views/saved-view/saved-view'
import { useToast } from '../../../../_shared/toast/toast'

type Search = Record<string, unknown>

// The person's views as the list takes them.
export const listViewsOf = (views: SavedViews | undefined): ListView[] =>
  (views?.items ?? []).map(({ id, name, state }) => ({
    id,
    label: name,
    set: state.f,
    saved: state,
  }))

// After the predefined ones.
export const withSavedViews = <Row>(config: ListConfig<Row>, saved: ListView[]): ListConfig<Row> =>
  saved.length > 0 ? { ...config, views: [...(config.views ?? []), ...saved] } : config

// `count`, on a table that has all its rows in the browser, gives the number beside each saved view: the rows it
// shows, asked with what the view still keeps (a kind that is gone filters nothing).
export const useSavedViewsConfig = <Row>(
  config: ListConfig<Row>,
  { views: saved, count }: { views: ListView[]; count?: (state: ListSnapshot) => number },
) =>
  useMemo(() => {
    const all = withSavedViews(config, saved)
    if (!count) return all
    const views = resolveListConfig(all).views ?? []

    return withSavedViews(
      config,
      views.flatMap((view) => (view.saved ? [{ ...view, value: count(view.saved) }] : [])),
    )
  }, [config, saved, count])

// What the page opens with: the view used last when its address says nothing at all, not even a record, whose row that
// view may leave out.
export const openingSearch = (address: Search, last: string | null | undefined): Search =>
  last && Object.values(address).every((value) => value === undefined) ? { view: last } : address

// The sizes are the API's (the list types them as any number); the filters, in one order: the same view, the same request.
const kept = (state: ListSnapshot) =>
  ({ ...state, f: Object.fromEntries(Object.entries(state.f).sort()) }) as ViewState

// What the views button does, through the API, and what the person is told of it.
function useViewActions(
  at: { slug: string; table: ViewTable },
  views: SavedViews | undefined,
): SavedViewActions | undefined {
  const { t } = useTranslation('lists')
  const { t: te } = useTranslation(['companies', 'access', 'api', 'common'])
  const toast = useToast()
  const { mutateAsync: create } = useCreateView(at)
  const { mutateAsync: update } = useUpdateView(at)
  const { mutateAsync: remove } = useDeleteView(at)
  // The key of the last attempt, sent again with the same view: a retry cannot save it twice.
  const attempt = useRef({ signature: '', key: '' })
  if (!views) return undefined

  const failed = (error: unknown): SaveResult => ({ ok: false, error: te(errorKeyOf(error)) })
  const done = {
    saved: t('saved_views.was_saved'),
    renamed: t('saved_views.was_renamed'),
    deleted: t('saved_views.was_removed'),
  }

  return {
    full: views.full,
    save: async ({ name, state }) => {
      const input = { name, state: kept(state) }
      const signature = JSON.stringify([at, input])
      if (attempt.current.signature !== signature)
        attempt.current = { signature, key: crypto.randomUUID() }
      const tried = attempt.current
      try {
        const { id } = await create({ input, idempotencyKey: tried.key })
        // Another save may be on its way with its own.
        if (attempt.current === tried) attempt.current = { signature: '', key: '' }

        return { ok: true, id }
      } catch (error) {
        return failed(error)
      }
    },
    update: async ({ id, name, state }) => {
      try {
        await update({
          id,
          input: { ...(name !== undefined && { name }), ...(state && { state: kept(state) }) },
        })

        return { ok: true, id }
      } catch (error) {
        return failed(error)
      }
    },
    remove: async (id) => {
      try {
        await remove(id)

        return { ok: true, id }
      } catch (error) {
        return failed(error)
      }
    },
    onDone: (what) => toast({ tone: 'success', text: done[what] }),
    onFailed: (text) => toast({ tone: 'error', text }),
  }
}

// The views a person saved in a table of the company: what the list draws, what its menu does with them, and how the
// page opens. While they are not known (the request failed) the table goes on without them.
export function useSavedViews({
  slug,
  table,
  address,
}: {
  slug: string
  table: ViewTable
  address: Search
}) {
  const at = { slug, table }
  const { data } = useViews(at)
  const last = data?.last
  // Only as it opens: an address left empty later is the home view.
  const [opened, setOpened] = useState<string>()
  const search = opened === slug ? address : openingSearch(address, last)
  const opening = search !== address
  useEffect(() => {
    if (!opening) setOpened(slug)
  }, [opening, slug])

  return {
    views: useMemo(() => listViewsOf(data), [data]),
    search,
    actions: useViewActions(at, data),
    last,
    remember: useRememberView(at),
    known: data !== undefined,
    onOpened: () => setOpened(slug),
  }
}

// Keeps the view the table is in as the one used last, and in the address when it opened in that one. A view the
// address names and the table does not have is the home one, which nobody chose: it is not kept.
export function useCurrentView<Row>({
  config,
  address,
  state,
  saved,
  change,
}: {
  config: ListConfig<Row>
  address: Search
  state: ListState
  saved: ReturnType<typeof useSavedViews>
  change: (next: ListState) => void
}) {
  const { last, remember, known, onOpened } = saved
  const home = resolveListConfig(config).startView
  const pick = (next: ListState) => {
    onOpened()
    const view = next.view ?? home
    // Only another view: changing the table a link opened at home does not take the last one's place.
    if (known && view && view !== (state.view ?? home) && view !== last) remember(view)
    change(next)
  }
  const latest = useRef(() => {})
  useEffect(() => {
    latest.current = () => {
      if (address.view === undefined && state.view !== undefined) change(state)
      const named = address.view === (state.view ?? home) ? address.view : undefined
      if (known && typeof named === 'string' && named !== last) remember(named)
    }
  })
  const { view } = state
  useEffect(() => latest.current(), [address.view, view, known])

  return pick
}
