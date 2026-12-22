import { cx } from '../../../_shared/cx'
import { DataIcons } from '../../data-icons'
import type { DataListLabels } from '../../data-list/data-list.types'
import { FOCUS, type Line } from './table-rows'

type BranchToggleProps<Row> = {
  line: Line<Row>
  labels: DataListLabels
  name: string
  onToggle: (() => void) | undefined
}

// A tree row's expand and collapse button; a leaf gets a spacer of the same size.
export function BranchToggle<Row>({ line, labels, name, onToggle }: BranchToggleProps<Row>) {
  if (line.kids === 0) return <span className="inline-block size-6 shrink-0" aria-hidden="true" />

  return (
    <button
      type="button"
      aria-expanded={line.open}
      aria-label={line.open ? labels.treeClose(name) : labels.treeOpen(name)}
      onClick={onToggle}
      className={cx(
        'inline-flex size-6 shrink-0 items-center justify-center rounded text-text-2 hover:bg-surface-hover hover:text-text',
        FOCUS,
      )}
    >
      <span className={cx('motion-safe:transition-transform', line.open && 'rotate-90')}>
        {DataIcons.treeToggle}
      </span>
    </button>
  )
}
