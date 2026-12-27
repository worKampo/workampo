import type { ReactNode } from 'react'
import { CopyButton } from './copy-button'

// A datum of a record with its copy at its right, seen with the pointer on the line. The button is taller than the
// text, and the line keeps the text's height.
export function CopyLine({
  label,
  onCopy,
  children,
}: {
  label: string
  onCopy: () => void
  children: ReactNode
}) {
  return (
    <div className="group/copy flex max-w-full items-center gap-1.5">
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 wrap-anywhere">{children}</div>
      <CopyButton
        icon="data"
        onHover
        label={label}
        onCopy={onCopy}
        className="-my-1.5 pointer-coarse:-my-3"
      />
    </div>
  )
}
