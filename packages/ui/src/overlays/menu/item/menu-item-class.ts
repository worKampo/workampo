import { cx } from '../../../_shared/cx'

export const menuItemClassName = cx(
  'flex h-9 cursor-default items-center gap-2 rounded-lg px-2.5 text-body text-text-1 outline-none select-none pointer-coarse:h-11',
  'data-highlighted:bg-surface-hover data-highlighted:text-text',
  'data-disabled:cursor-not-allowed data-disabled:text-text-3',
)
