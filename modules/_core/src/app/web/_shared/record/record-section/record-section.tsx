import { type ReactNode, useId } from 'react'

// A part of a record's drawer, under the drawer's own title. `lead`: the tab it fills already has its name, so a
// sentence takes the place of the title, which only a screen reader finds. `action`: the «+» that adds one more.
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

  return (
    <section aria-labelledby={id} className="flex flex-col gap-2 text-sm">
      <h3 id={id} className={lead ? 'sr-only' : 'font-semibold text-text'}>
        {title}
      </h3>
      {lead && (
        // As high as the «+», so nothing moves when it goes.
        <div className="mb-2 flex min-h-8 items-center justify-between gap-3 pointer-coarse:min-h-11">
          <p className="text-xs text-text-2">{lead}</p>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}
