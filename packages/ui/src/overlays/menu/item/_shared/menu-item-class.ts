import { cx } from '../../../../_shared/cx'

// Everything of an item but its text colour: `MenuItem` picks one colour (plain, quiet or danger), since two text
// colours on one element let the stylesheet's order, not the variant, decide.
export const menuItemBaseClassName = cx(
  // 36 high, 44 on touch, and more only when its text takes a second line.
  'flex min-h-9 cursor-default items-center gap-2 rounded-lg px-2.5 py-1.5 text-body outline-none select-none pointer-coarse:min-h-11',
  'data-highlighted:bg-surface-hover',
  'data-disabled:cursor-not-allowed data-disabled:text-text-3',
  // One that can be reached, to say why it does nothing.
  'aria-disabled:cursor-not-allowed aria-disabled:text-text-3 aria-disabled:data-highlighted:text-text-3',
)

export const menuItemColour = {
  plain: 'text-text-1 data-highlighted:text-text',
  quiet: 'text-xs text-text-2 data-highlighted:text-text',
  danger: 'text-neg data-highlighted:text-neg',
}

export const menuItemClassName = cx(menuItemBaseClassName, menuItemColour.plain)
