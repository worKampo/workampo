import { type ClipboardEvent, type KeyboardEvent, useRef } from 'react'
import { cx } from '../../_shared/cx'
import { Tag } from '../../content/tag/tag'
import { groupBox } from '../_shared/field-box'
import { splitTags } from './tags-input.split'

export type TagsInputLabels = {
  remove: (value: string) => string
  // Said after a value that is not valid; its colour alone would not tell.
  invalid: string
}

// docs/design/components.md, "Tags field": several short values in one box. Nothing is added while it is written: a value
// becomes a tag with a comma, a space, a semicolon or Enter, or on leaving the field; of what is pasted, the complete ones do and
// the last stays in the field. A value already there is not added again.
export function TagsInput({
  id,
  values,
  onChange,
  onWriting,
  isValid,
  labels,
  placeholder,
  readOnly = false,
  ...described
}: {
  id?: string
  values: string[]
  onChange: (values: string[]) => void
  // What is still being written, empty once it is a tag: the form may count it before that.
  onWriting?: (text: string) => void
  isValid: (value: string) => boolean
  labels: TagsInputLabels
  placeholder?: string
  readOnly?: boolean
  'aria-invalid'?: true
  'aria-describedby'?: string
}) {
  const input = useRef<HTMLInputElement>(null)

  // `whole`: the last one is complete too.
  function take(text: string, whole: boolean) {
    const { complete, rest } = splitTags(text, { whole, taken: values })
    if (input.current && input.current.value !== rest) input.current.value = rest
    onWriting?.(rest)
    if (complete.length > 0) onChange([...values, ...complete])
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // Never sends the form: with an empty field there is nothing to add either.
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
    event.preventDefault()
    take(event.currentTarget.value, true)
  }

  // An input drops the line breaks of what is pasted, which would join two values into one.
  function onPaste(event: ClipboardEvent<HTMLInputElement>) {
    const pasted = event.clipboardData.getData('text')
    if (readOnly || !/[\r\n]/.test(pasted)) return
    event.preventDefault()
    const { value, selectionStart, selectionEnd } = event.currentTarget
    const start = selectionStart ?? value.length
    take(value.slice(0, start) + pasted + value.slice(selectionEnd ?? start), false)
  }

  return (
    <div
      className={cx(
        groupBox,
        'flex max-h-60 min-h-9 w-full flex-wrap items-center gap-1.5 overflow-y-auto p-1.5 text-body pointer-coarse:min-h-11 pointer-coarse:text-base',
      )}
    >
      {values.map((value) => (
        <Tag
          key={value}
          invalid={!isValid(value) && labels.invalid}
          {...(!readOnly && {
            remove: {
              label: labels.remove(value),
              onRemove: () => {
                onChange(values.filter((other) => other !== value))
                input.current?.focus()
              },
            },
          })}
        >
          {value}
        </Tag>
      ))}
      <input
        ref={input}
        id={id}
        type="text"
        dir="auto"
        inputMode="email"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        readOnly={readOnly}
        placeholder={placeholder}
        onChange={(event) => take(event.currentTarget.value, false)}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
        onBlur={(event) => take(event.currentTarget.value, true)}
        className="h-6 min-w-40 flex-1 bg-transparent px-1.5 text-text focus:outline-none"
        {...described}
      />
    </div>
  )
}
