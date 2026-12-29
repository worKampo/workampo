import { useWide } from '../../_shared/use-wide'
import { MatrixCards } from './matrix.cards'
import { MatrixTable } from './matrix.table'
import type { MatrixProps } from './matrix.types'

// docs/design/components.md, "Matrix": what each column allows, row by row, only to read.
export function Matrix(props: MatrixProps) {
  return useWide() ? <MatrixTable {...props} /> : <MatrixCards {...props} />
}
