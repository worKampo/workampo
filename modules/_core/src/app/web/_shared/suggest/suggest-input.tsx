import { Input } from '@workampo/ui/forms'
import { type KeyboardEvent, useId, useState } from 'react'

type Control = { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string }

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

// A text field that suggests values while it is typed in (a combobox with a list of options) but takes any text.
// The design system has no such control yet; this one is the candidate to move there when a second screen needs it.
// `onPick` runs when an option is chosen, `onCommit` when the person leaves with Enter or by moving away, and
// `onCancel` on Esc with the list closed.
export function SuggestInput({
  control,
  value,
  suggestions,
  maxLength,
  readOnly,
  onChange,
  onPick,
  onCommit,
  onCancel,
}: {
  control: Control
  value: string
  suggestions: string[]
  maxLength?: number | undefined
  readOnly?: boolean
  onChange: (text: string) => void
  onPick?: (text: string) => void
  onCommit?: (text: string, via: 'enter' | 'blur') => void
  onCancel?: () => void
}) {
  const listId = useId()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const typed = plain(value.trim())
  const options = suggestions.filter((option) => plain(option).includes(typed))
  const shown = open && options.length > 0
  const choose = (text: string) => {
    setOpen(false)
    setActive(-1)
    onChange(text)
    onPick?.(text)
  }
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // The Enter that confirms an IME composition belongs to the composition, not to the field.
    if (event.nativeEvent.isComposing) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      setOpen(true)
      setActive((current) => (current + step + options.length) % Math.max(options.length, 1))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const picked = shown ? options[active] : undefined
      if (picked !== undefined) choose(picked)
      else onCommit?.(event.currentTarget.value, 'enter')
    } else if (event.key === 'Escape') {
      if (shown) {
        event.preventDefault()
        event.stopPropagation()
        setOpen(false)
        setActive(-1)
      } else if (onCancel) {
        // The Esc is the field's: the dialog around it must not take it as its own and close.
        event.preventDefault()
        event.stopPropagation()
        onCancel()
      }
    }
  }

  return (
    <div className="relative">
      <Input
        {...control}
        type="text"
        role="combobox"
        aria-expanded={shown}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={shown && active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        dir="auto"
        value={value}
        maxLength={maxLength}
        readOnly={readOnly}
        onChange={(event) => {
          setOpen(true)
          setActive(-1)
          onChange(event.target.value)
        }}
        onFocus={() => setOpen(true)}
        onBlur={(event) => {
          setOpen(false)
          setActive(-1)
          onCommit?.(event.currentTarget.value, 'blur')
        }}
        onKeyDown={onKeyDown}
      />
      <div
        id={listId}
        role="listbox"
        hidden={!shown}
        className="absolute inset-x-0 top-full z-10 mt-1 max-h-60 overflow-y-auto rounded-lg border border-border bg-surface py-1 shadow-(--shadow-modal)"
      >
        {options.map((option, index) => (
          // biome-ignore lint/a11y/useKeyWithClickEvents: the keyboard works on the input (aria-activedescendant), the options are a pointer shortcut
          // biome-ignore lint/a11y/useFocusableInteractive: the focus stays on the input (aria-activedescendant)
          <div
            key={option}
            id={`${listId}-${index}`}
            role="option"
            aria-selected={index === active}
            // The mouse goes down before the input blurs: keeping the focus makes the pick, not a leave.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => choose(option)}
            className="cursor-pointer px-3 py-2 text-body text-text hover:bg-surface-hover aria-selected:bg-surface-hover"
          >
            {option}
          </div>
        ))}
      </div>
    </div>
  )
}
