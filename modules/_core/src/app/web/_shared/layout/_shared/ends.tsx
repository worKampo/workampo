import type { ComponentProps } from 'react'

// What a line says and, at its end, a badge about it; on a phone the badge goes under the text, which keeps the width.
export function Ends(props: ComponentProps<'div'>) {
  return (
    <div
      className="flex min-w-0 grow flex-col items-start gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
      {...props}
    />
  )
}
