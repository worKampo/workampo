import type { ReactNode } from 'react'

export type TreeEmptyProps = {
  // The tree's accessible name («Unidades de Northwind Logistics»).
  label: string
  // The root's line, the same cell as in the list (the company above its units).
  root: ReactNode
  title: string
  // One paragraph that says what the first item is for.
  children: ReactNode
  // The way to add the first item; left out for whoever cannot add.
  action?: ReactNode
}

// A tree with nothing under its root yet (note #589): the root is there from the start, as a reference row with the
// page's background (`ListConfig.reference`), and one level in, the place of the first item, a row of the same tree
// with the title, the paragraph and the action. No search, filters or views: there is nothing to find yet.
export function TreeEmpty({ label, root, title, children, action }: TreeEmptyProps) {
  return (
    <ul
      aria-label={label}
      className="divide-y divide-muted overflow-clip rounded-lg border border-border bg-surface text-sm"
    >
      <li className="bg-chrome py-2 ps-2 pe-2">{root}</li>
      <li className="flex flex-col items-start gap-3 ps-12.5 pe-4 pt-4 pb-5">
        <h2 className="font-semibold text-text">{title}</h2>
        <p className="max-w-100 text-xs text-text-2">{children}</p>
        {action}
      </li>
    </ul>
  )
}
