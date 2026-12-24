import { type ComponentProps, type KeyboardEvent, type ReactNode, useId, useState } from 'react'
import { plain } from '../../../_shared/plain'
import { Input } from '../../input/input'

type Control = { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string }

// A value to pick: its text, or its text with an icon, which is decorative.
export type Suggestion = string | { label: string; icon?: ReactNode }

const optionOf = (suggestion: Suggestion) =>
  typeof suggestion === 'string' ? { label: suggestion, icon: undefined } : suggestion

type Props = Omit<ComponentProps<'input'>, 'value' | 'onChange'> & {
  control: Control
  value: string
  suggestions: Suggestion[]
  onChange: (text: string) => void
  onPick?: (text: string) => void
}

// A text field that suggests values while it is typed in (a combobox with a list of options) but takes any text.
// It lists every suggestion until the person types, then those that match. `onPick` runs when an option is chosen;
// `onKeyDown` gets the keys the list does not use.
export function SuggestInput({
  control,
  value,
  suggestions,
  onChange,
  onPick,
  onFocus,
  onBlur,
  onKeyDown,
  ...input
}: Props) {
  const listId = useId()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [typing, setTyping] = useState(false)
  const typed = typing ? plain(value.trim()) : ''
  const all = suggestions.map(optionOf)
  const options = all.filter(({ label }) => plain(label).includes(typed))
  // With an icon in the list, the options that have none keep its room, so every text starts at the same place.
  const hasIcons = all.some(({ icon }) => icon !== undefined)
  const shown = open && options.length > 0
  const choose = (text: string) => {
    setOpen(false)
    setActive(-1)
    onChange(text)
    onPick?.(text)
  }
  const close = () => {
    setOpen(false)
    setActive(-1)
  }
  const keys = (event: KeyboardEvent<HTMLInputElement>) => {
    // The Enter that confirms an IME composition belongs to the composition, not to the field.
    if (event.nativeEvent.isComposing) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      setOpen(true)
      setActive((current) => (current + step + options.length) % Math.max(options.length, 1))
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      const picked = shown ? options[active]?.label : undefined
      close()
      if (picked !== undefined) return choose(picked)
    } else if (event.key === 'Escape' && shown) {
      // The Esc is the list's: neither the field nor the dialog around takes it.
      event.preventDefault()
      event.stopPropagation()
      return close()
    }
    onKeyDown?.(event)
  }

  return (
    <div className="relative">
      <Input
        dir="auto"
        {...input}
        {...control}
        // What the screen describes it with, on top of what the field already does.
        aria-describedby={
          [control['aria-describedby'], input['aria-describedby']].filter(Boolean).join(' ') ||
          undefined
        }
        type="text"
        role="combobox"
        aria-expanded={shown}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={shown && active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        value={value}
        onChange={(event) => {
          setOpen(true)
          setActive(-1)
          setTyping(true)
          onChange(event.target.value)
        }}
        onFocus={(event) => {
          setOpen(true)
          setTyping(false)
          onFocus?.(event)
        }}
        onBlur={(event) => {
          close()
          onBlur?.(event)
        }}
        onKeyDown={keys}
      />
      <div
        id={listId}
        role="listbox"
        hidden={!shown}
        // The mouse goes down before the input blurs: keeping the focus makes a press on an option or on the
        // list's scrollbar part of the field, not a leave that saves what is half typed.
        onMouseDown={(event) => event.preventDefault()}
        className="absolute inset-x-0 top-full z-10 mt-1 max-h-60 overflow-y-auto rounded-lg border border-border bg-surface py-1 shadow-(--shadow-modal)"
      >
        {options.map(({ label, icon }, index) => (
          // biome-ignore lint/a11y/useKeyWithClickEvents: the keyboard works on the input (aria-activedescendant), the options are a pointer shortcut
          // biome-ignore lint/a11y/useFocusableInteractive: the focus stays on the input (aria-activedescendant)
          <div
            key={label}
            id={`${listId}-${index}`}
            role="option"
            aria-selected={index === active}
            onClick={() => choose(label)}
            className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-body text-text pointer-coarse:min-h-11 hover:bg-surface-hover aria-selected:bg-surface-hover"
          >
            {hasIcons && (
              <span aria-hidden="true" className="flex size-4 shrink-0 items-center justify-center">
                {icon}
              </span>
            )}
            {label}
          </div>
        ))}
      </div>
    </div>
  )
}
