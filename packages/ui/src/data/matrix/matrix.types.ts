import type { ReactNode } from 'react'

// `text` says how far a partial answer reaches («Solo ver»).
export type MatrixCell = 'yes' | 'no' | { text: string }

export type MatrixColumn = {
  id: string
  name: string
  // On touch, under the selector, while this column is the chosen one.
  description?: ReactNode
}

export type MatrixRow = {
  id: string
  label: string
  note?: string | undefined
  // By the id of the column.
  cells: Record<string, MatrixCell>
}

export type MatrixGroup = { id: string; name: string; rows: MatrixRow[] }

export type MatrixLabels = {
  // The head of the first column («Qué puede hacer»); it also names the table.
  rows: string
  // The name of the selector on touch («Rol»).
  columns: string
  yes: string
  no: string
}

export type MatrixProps = {
  columns: MatrixColumn[]
  groups: MatrixGroup[]
  labels: MatrixLabels
  // The column shown on touch.
  column: string
  onColumnChange: (id: string) => void
}
