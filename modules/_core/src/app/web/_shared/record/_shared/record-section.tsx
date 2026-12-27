import { type ReactNode, useId } from 'react'

// A part of a record's drawer, under the drawer's own title. `lead`: the tab it fills already has its name, so a
// sentence takes the place of the title, which only a screen reader finds.
export function RecordSection({
  title,
  lead,
  children,
}: {
  title: string
  lead?: string | undefined
  children: ReactNode
}) {
  const id = useId()

  return (
    <section aria-labelledby={id} className="flex flex-col gap-2 text-sm">
      <h3 id={id} className={lead ? 'sr-only' : 'font-semibold text-text'}>
        {title}
      </h3>
      {lead && <p className="mb-2 text-xs text-text-2">{lead}</p>}
      {children}
    </section>
  )
}
