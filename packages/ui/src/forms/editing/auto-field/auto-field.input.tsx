import type { ComponentProps } from 'react'
import { cx } from '../../../_shared/cx'
import { Input } from '../../input/input'
import { SuggestInput, type Suggestion } from '../../suggest/suggest-input/suggest-input'

type Control = { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string }

type Props = Omit<ComponentProps<'input'>, 'value' | 'onChange'> & {
  control: Control
  value: string
  suggestions: Suggestion[] | undefined
  // Which of ✓ and ✕ show over the end of the box, which leaves them room.
  keys: 'none' | 'discard' | 'both'
  // Someone else changed it meanwhile: the amber frame, and the keys without the focus too.
  warned: boolean
  onText: (text: string) => void
  onPick: (text: string) => void
}

// The field's text box: a plain input, or a combobox when the field has suggestions to pick from.
export function AutoFieldInput({
  control,
  value,
  suggestions,
  keys,
  warned,
  onText,
  onPick,
  ...rest
}: Props) {
  // On touch too: ✓ and ✕ show there, and the touch padding would hide the text under them.
  const input = {
    ...rest,
    className: cx(
      !warned && 'pe-9 pointer-coarse:pe-3',
      keys === 'discard' && 'focus:pe-9.5 pointer-coarse:focus:pe-9.5',
      keys === 'both' && 'focus:pe-16.5 pointer-coarse:focus:pe-16.5',
      warned && 'pe-16.5 pointer-coarse:pe-16.5',
      // The frame of an error wins over it.
      warned && !control['aria-invalid'] && 'border-warn-text!',
    ),
  }
  if (suggestions) {
    return (
      <SuggestInput
        {...input}
        control={control}
        value={value}
        suggestions={suggestions}
        onChange={onText}
        onPick={onPick}
      />
    )
  }
  return (
    <Input
      {...input}
      {...control}
      type="text"
      dir="auto"
      value={value}
      aria-describedby={cx(control['aria-describedby'], input['aria-describedby'])}
      onChange={(event) => onText(event.target.value)}
    />
  )
}
