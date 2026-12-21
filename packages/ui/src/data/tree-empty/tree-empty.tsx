import type { ReactNode } from 'react'

export type TreeEmptyProps = {
  // The tree's accessible name («Unidades de Northwind Logistics»).
  label: string
  // The root's line, the same cell as in the list (the company above its units).
  root: ReactNode
  icon?: ReactNode
  title: string
  // One paragraph that says what the first item is for.
  children: ReactNode
  // The way to add the first item; left out for whoever cannot add.
  action?: ReactNode
}

// A tree with nothing under its root yet (note #589): the root is there from the start, as a reference row with the
// page's background (`ListConfig.reference`), and one level in, the slot of the first item, drawn as the empty
// state: dashed border, the icon in a muted circle, the title, the paragraph and the action. No search, filters or
// views: there is nothing to find yet.
export function TreeEmpty({ label, root, icon, title, children, action }: TreeEmptyProps) {
  return (
    <ul
      aria-label={label}
      className="divide-y divide-muted overflow-clip rounded-lg border border-border bg-surface"
    >
      <li className="bg-chrome px-3 py-2">{root}</li>
      <li className="py-4 ps-8 pe-3">
        <div className="flex flex-col items-start gap-2 rounded-lg border border-dashed border-border-hard px-4 py-5">
          {icon && (
            <span className="flex size-9 items-center justify-center rounded-full bg-muted text-text-2">
              {icon}
            </span>
          )}
          <h2 className="text-base font-semibold text-text">{title}</h2>
          <p className="max-w-120 text-sm text-text-2">{children}</p>
          {action}
        </div>
      </li>
    </ul>
  )
}
