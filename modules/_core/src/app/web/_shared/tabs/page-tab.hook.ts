import { useMatches, useNavigate } from '@tanstack/react-router'

// The current page's tab, kept in the URL: `search.tab` when it is one of the route's `tabs`, else the first.
export function usePageTab(): [tab: string | undefined, setTab: (tab: string) => void] {
  const last = useMatches().at(-1)
  const navigate = useNavigate()
  const tabs = last?.staticData.tabs
  const asked = (last?.search as { tab?: unknown } | undefined)?.tab
  const tab = tabs && typeof asked === 'string' && tabs.includes(asked) ? asked : tabs?.[0]
  const setTab = (next: string) =>
    void navigate({
      to: '.',
      replace: true,
      // The page's own search is not known here, so the reducer is typed loosely.
      search: ((previous: Record<string, unknown>) => ({
        ...previous,
        tab: next === tabs?.[0] ? undefined : next,
      })) as never,
    })

  return [tab, setTab]
}
