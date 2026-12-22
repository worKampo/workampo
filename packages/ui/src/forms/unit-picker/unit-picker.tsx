import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { useContext, useState } from 'react'
import { cx } from '../../_shared/cx'
import { MenuScopeContext } from '../../_shared/menu-scope'
import { Tooltip } from '../../overlays/tooltip/tooltip'
import { useLooseControlCheck } from '../editing/_shared/self-saving'
import { UnitPickerButton } from './unit-picker.button'
import { UnitPickerList } from './unit-picker.list'
import type { Folds } from './unit-picker.tree'

export type UnitPickerOption = {
  id: string
  name: string
  // 0 is the root; the options arrive in tree order (pre-order), already filtered by the caller.
  depth: number
  // «Northwind Logistics › Norte › Almacén»: under a search result deeper than depth 1, and the default button text.
  path?: string
  // A line under the name, always (it wins over the path): «Toda la empresa» under the root.
  note?: string
  // The avatar's initials and colour come from this name instead of `name`.
  avatarName?: string
  // Not one place («Toda la finca»): the chip shows the place pin instead of the avatar.
  generic?: boolean
}

export type UnitPickerLabels = {
  // The search box's placeholder and accessible name, and the list's accessible name.
  search: string
  noMatch: string
  fold: (name: string) => string
  unfold: (name: string) => string
}

export type UnitPickerProps = {
  options: UnitPickerOption[]
  value: string | undefined
  onChange: (id: string) => void
  labels: UnitPickerLabels
  buttonLabel?: (option: UnitPickerOption) => string
  // The button's text while no value is chosen (no avatar then).
  placeholder?: string
  variant?: 'field' | 'chip'
  tooltip?: string
  // Units open when it first opens, besides the chosen unit's branch (moving a unit: its place's own units).
  unfolded?: string[]
  'aria-label'?: string
  // Field's control props, put on the button.
  id?: string
  'aria-invalid'?: true
  'aria-describedby'?: string
}

const defaultLabel = (option: UnitPickerOption) =>
  option.depth === 0 ? option.name : (option.path ?? option.name)

// Radix runs this when the menu opens, but its types leave it out of the dropdown's content: the focus goes to the
// search box instead of the first row.
const focusOnOpen = {
  onOpenAutoFocus: (event: Event) => {
    event.preventDefault()
    const content = event.currentTarget as HTMLElement
    ;(content.querySelector<HTMLElement>('[data-unit-search]') ?? content).focus({
      preventScroll: true,
    })
  },
}

// docs/design/components.md, "Unit picker": a button with the chosen unit's avatar, and a menu with a search box and
// the tree of units, which a search flattens. What the person folds is kept while it stays mounted.
export function UnitPicker({
  options,
  value,
  onChange,
  labels,
  buttonLabel = defaultLabel,
  placeholder = '',
  variant = 'field',
  tooltip,
  unfolded = [],
  ...control
}: UnitPickerProps) {
  useLooseControlCheck('UnitPicker')
  const scope = useContext(MenuScopeContext)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [folds, setFolds] = useState<Folds>(() =>
    Object.fromEntries(unfolded.map((id) => [id, true])),
  )
  const chosen = options.find((option) => option.id === value)
  const chip = variant === 'chip'
  // Closing clears the search: the next time the tree comes back.
  const change = (next: boolean) => {
    setOpen(next)
    if (!next) setQuery('')
  }

  const mark =
    chip && (!chosen || chosen.generic)
      ? ('place' as const)
      : chosen && { avatar: chosen.avatarName ?? chosen.name }
  const trigger = (
    <DropdownMenu.Trigger asChild>
      <UnitPickerButton
        variant={variant}
        mark={mark}
        text={chosen ? buttonLabel(chosen) : placeholder}
        {...control}
      />
    </DropdownMenu.Trigger>
  )
  // Non-modal: the modal one's scroll lock injects a <style> that the CSP blocks.
  const dir = document.documentElement.dir === 'rtl' ? 'rtl' : 'ltr'

  return (
    <DropdownMenu.Root modal={false} dir={dir} open={open} onOpenChange={change}>
      {tooltip ? (
        <Tooltip content={tooltip} hideOnTouch>
          {trigger}
        </Tooltip>
      ) : (
        trigger
      )}
      <DropdownMenu.Portal container={scope.container}>
        <DropdownMenu.Content
          side="bottom"
          align="start"
          sideOffset={4}
          collisionPadding={8}
          {...(control.id ? { 'aria-labelledby': control.id } : {})}
          {...focusOnOpen}
          onKeyDown={(event) => {
            if (event.key === 'Tab') change(false)
          }}
          className={cx(
            'z-50 flex max-h-80 max-w-(--radix-dropdown-menu-content-available-width) flex-col overflow-hidden rounded-xl border border-border bg-surface p-1 shadow-(--shadow-pop) menu-side motion-safe:animate-menu',
            chip ? 'min-w-70' : 'w-(--radix-dropdown-menu-trigger-width) min-w-50',
          )}
        >
          <UnitPickerList
            options={options}
            value={value}
            onChoose={onChange}
            labels={labels}
            query={query}
            onQuery={setQuery}
            folds={folds}
            onFold={(id, unfolded) => setFolds((now) => ({ ...now, [id]: unfolded }))}
          />
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
