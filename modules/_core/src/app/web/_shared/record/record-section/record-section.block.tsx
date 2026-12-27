import type { ReactNode } from 'react'

// A block that opens inside a record to add something, named by what it adds (docs/design/components.md, "Section action").
export function RecordBlock({ label, children }: { label: string; children: ReactNode }) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset brings its own border and sizing.
    <div role="group" aria-label={label} className="rounded-lg border border-border p-3">
      {children}
    </div>
  )
}
