import { type ReactNode, useId } from 'react'

// A part of a record's drawer, under the drawer's own title. `lead`: the tab it fills already has its name, so a
// sentence takes the place of the title, which only a screen reader finds. `action`: the «+» that adds one more, beside
// either of them.
export function RecordSection({
  title,
  lead,
  action,
  children,
}: {
  title: string
  lead?: string | undefined
  action?: ReactNode
  children: ReactNode
}) {
  const id = useId()
  const heading = (
    <h3 id={id} className={lead ? 'sr-only' : 'font-semibold text-text'}>
      {title}
    </h3>
  )

  return (
    <section aria-labelledby={id} className="flex flex-col gap-2 text-sm">
      {(lead || !action) && heading}
      {(lead || action) && (
        // As high as the «+», so nothing moves when it goes.
        <div
          className={`flex min-h-8 items-center justify-between gap-3 pointer-coarse:min-h-11 ${lead ? 'mb-2' : ''}`}
        >
          {lead ? <p className="text-xs text-text-2">{lead}</p> : heading}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}
