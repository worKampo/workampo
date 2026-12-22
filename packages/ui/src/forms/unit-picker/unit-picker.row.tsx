import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import type { KeyboardEvent } from 'react'
import { cx } from '../../_shared/cx'
import { Avatar } from '../../content/avatar/avatar'
import { Tooltip } from '../../overlays/tooltip/tooltip'
import { FormsIcons } from '../forms-icons'
import type { Unit } from './unit-picker.tree'

// Each chevron sits under its parent's avatar: the root's avatar comes after the row's 4 and the item's 6, and each
// level adds the chevron (24), the gap (2) and that 6. With a search the list is flat.
const indentOf = (depth: number, flat: boolean) => (flat || depth === 0 ? 4 : 10 + (depth - 1) * 32)

// One option of the list: the fold chevron (a unit with units under it) or its spacer (a leaf), then the item.
// The chevron is for the pointer only: on the item, → and ← fold (mirrored in right-to-left).
export function UnitPickerRow({
  option,
  flat,
  sub,
  folding,
}: {
  option: Unit
  flat: boolean
  // The line under the name: the note, else the path of a deep search result.
  sub: string | undefined
  // A unit with units under it, in the tree: whether it is unfolded, how to change it and what the chevron does.
  folding: { unfolded: boolean; set: (unfolded: boolean) => void; action: string } | undefined
}) {
  const treeSlot = !flat && option.depth > 0

  const keys = (event: KeyboardEvent<HTMLElement>) => {
    if (!folding || (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft')) return
    const rtl = event.currentTarget.closest('[dir]')?.getAttribute('dir') === 'rtl'
    const opens = (event.key === 'ArrowRight') !== rtl
    if (opens === folding.unfolded) return
    event.preventDefault()
    folding.set(opens)
  }

  return (
    <div
      className="flex items-start gap-0.5"
      style={{ paddingInlineStart: indentOf(option.depth, flat) }}
    >
      {treeSlot &&
        (folding ? (
          <Tooltip content={folding.action} hideOnTouch>
            <button
              type="button"
              tabIndex={-1}
              aria-expanded={folding.unfolded}
              aria-label={folding.action}
              // The focus stays where it was (the search box or a row): the chevron is not a stop.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => folding.set(!folding.unfolded)}
              className="mt-1.5 grid size-6 shrink-0 cursor-default place-items-center rounded-md text-text-2 hover:bg-muted hover:text-text aria-expanded:*:rotate-180 motion-safe:*:transition-transform pointer-coarse:mt-2.5"
            >
              {FormsIcons.chevron}
            </button>
          </Tooltip>
        ) : (
          <span aria-hidden="true" className="mt-1.5 size-6 shrink-0 pointer-coarse:mt-2.5" />
        ))}
      <DropdownMenu.RadioItem
        value={option.id}
        // The typeahead matches the name, not the avatar's initials that start the text.
        textValue={option.name}
        aria-expanded={folding?.unfolded}
        onKeyDown={keys}
        className={cx(
          'flex min-h-9 min-w-0 grow cursor-default gap-2.5 rounded-lg py-1.5 ps-1.5 pe-2.5 text-body text-text-1 outline-none select-none pointer-coarse:min-h-11',
          'data-highlighted:bg-surface-hover data-highlighted:text-text forced-colors:aria-checked:outline-solid',
          // An avatar beside two lines sits at the top, beside one it is centred (docs/design/components.md, Avatars).
          sub ? 'items-start' : 'items-center',
        )}
      >
        <Avatar kind="company" size="sm" name={option.avatarName ?? option.name} />
        <span className="min-w-0 grow">
          <span className="block break-words">{option.name}</span>
          {sub && <span className="block break-words text-xs text-text-2">{sub}</span>}
        </span>
        <DropdownMenu.ItemIndicator>{FormsIcons.chosen}</DropdownMenu.ItemIndicator>
      </DropdownMenu.RadioItem>
    </div>
  )
}
