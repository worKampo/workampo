import { type ClipboardEvent, type KeyboardEvent, type MouseEvent, useId, useRef } from 'react'
import { cx } from '../../_shared/cx'
import { Tag } from '../../content/tag/tag'
import { groupBox } from '../_shared/field-box'
import { splitTags } from './tags-input.split'

export type TagsInputLabels = {
  remove: (value: string) => string
  // Said after a value that is not valid; its colour alone would not tell.
  invalid: string
  // How many there are, said after each change and with the field: a tag comes and goes in silence otherwise.
  count: (count: number) => string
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
  'aria-describedby': describedBy,
  ...invalid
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
  const countId = useId()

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

  // The whole box is the field: pressing beside the tags writes, without leaving the field first.
  function onMouseDown(event: MouseEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return
    event.preventDefault()
    input.current?.focus({ preventScroll: true })
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: a larger target for the input inside, which has its own keys
    <div
      onMouseDown={onMouseDown}
      // Going to a tag of the same box does not leave the field.
      onBlur={({ currentTarget, relatedTarget }) => {
        if (!currentTarget.contains(relatedTarget)) take(input.current?.value ?? '', true)
      }}
      className={cx(
        groupBox,
        'flex max-h-60 min-h-9 w-full cursor-text flex-wrap items-center gap-1.5 overflow-y-auto p-1.5 text-body pointer-coarse:min-h-11 pointer-coarse:text-base',
      )}
    >
      <span id={countId} aria-live="polite" className="sr-only">
        {labels.count(values.length)}
      </span>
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
        className="h-6 min-w-52 flex-1 bg-transparent px-1.5 text-text focus:outline-hidden pointer-coarse:h-8 pointer-coarse:min-w-64"
        aria-describedby={cx(describedBy, countId)}
        {...invalid}
      />
    </div>
  )
}
