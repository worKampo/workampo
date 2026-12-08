import type { ReactNode } from 'react'

export type SegmentedOption = {
  value: string
  // Accessible name and tooltip.
  name: string
  // What shows; WCAG 2.5.3: `name` contains it.
  label: ReactNode
  lang?: string
}
