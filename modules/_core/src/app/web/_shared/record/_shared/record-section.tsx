import { type ReactNode, useId } from 'react'

// A part of a record's drawer, under the drawer's own title.
export function RecordSection({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()

  return (
    <section aria-labelledby={id} className="flex flex-col gap-2 text-sm">
      <h3 id={id} className="font-semibold text-text">
        {title}
      </h3>
      {children}
    </section>
  )
}
