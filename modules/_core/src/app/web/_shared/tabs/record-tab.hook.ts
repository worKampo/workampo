import { useMatches, useNavigate } from '@tanstack/react-router'

// The URL param of a record's tab. A page's own tabs are `tab`, so a page with tabs can open a record with tabs.
export const RECORD_TAB = 'pane'

// The tab of a record that opens in a drawer, kept in the URL as `pane=<name>`: the first of `tabs` is the default
// and is left out. A tab that is not among `tabs` (one this reader cannot see) falls back to the first. The tab
// stays when another record opens, since only the record's own param changes; closing the drawer drops it.
export function useRecordTab(
  tabs: readonly [string, ...string[]],
): [tab: string, setTab: (tab: string) => void] {
  const last = useMatches().at(-1)
  const navigate = useNavigate()
  const asked = (last?.search as Record<string, unknown> | undefined)?.[RECORD_TAB]
  const tab = typeof asked === 'string' && tabs.includes(asked) ? asked : tabs[0]
  const setTab = (next: string) =>
    void navigate({
      to: '.',
      replace: true,
      // The page's own search is not known here, so the reducer is typed loosely.
      search: ((previous: Record<string, unknown>) => ({
        ...previous,
        [RECORD_TAB]: next === tabs[0] ? undefined : next,
      })) as never,
    })

  return [tab, setTab]
}
