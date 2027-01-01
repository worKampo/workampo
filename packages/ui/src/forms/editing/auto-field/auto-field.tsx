import { type FocusEvent, type KeyboardEvent, useId } from 'react'
import { Field } from '../../field/field'
import { SelfSaving } from '../_shared/self-saving'
import { leavesToQuestion } from '../auto-text/auto-text.guard'
import { useAutoText } from '../auto-text/auto-text.hook'
import { DataField } from '../data-field/data-field'
import { reportMisuse, useEditSurface, usePendingReport } from '../edit-surface/edit-surface'
import { AutoFieldInput } from './auto-field.input'
import { AutoFieldSlot } from './auto-field.slot'
import type { AutoFieldProps } from './auto-field.types'

// docs/design/components.md, "Field that saves itself": one datum of a record or a settings page that saves on its own.
export function AutoField(props: AutoFieldProps) {
  const surface = useEditSurface()

  if (surface?.type === 'form') {
    reportMisuse('AutoField inside a form: there the data save together, use a Field.')
  }
  if (props.readOnly || surface?.readOnly) {
    return <DataField label={props.label}>{props.value}</DataField>
  }
  return (
    <SelfSaving>
      <EditableAutoField {...props} />
    </SelfSaving>
  )
}

function EditableAutoField({
  handle,
  label,
  value,
  onSave,
  help,
  placeholder,
  maxLength,
  keepSpaces = false,
  suggestions,
  labels,
}: AutoFieldProps) {
  const hintId = useId()
  const text = useAutoText({ value, handle, keepSpaces, onSave })
  const { input, dirty, error } = text
  const warned = text.notice !== null
  // Typed and not saved: closing the record around it asks first.
  usePendingReport(dirty)
  // A refused value shows only ✕.
  let keys: 'none' | 'discard' | 'both' = 'none'
  if (error !== null) keys = 'discard'
  else if (dirty || warned) keys = 'both'

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      text.save()
    } else if (event.key === 'Escape') {
      // Clean, Esc is the dialog's or the page's: it closes what is around the field.
      if (keys === 'none') return
      event.preventDefault()
      event.stopPropagation()
      text.discard()
    }
  }

  return (
    <Field label={label} help={help || undefined} error={error} warning={text.notice}>
      {(control) => (
        <div className="group relative">
          <AutoFieldInput
            ref={input}
            placeholder={placeholder}
            maxLength={maxLength}
            aria-describedby={hintId}
            keys={keys}
            warned={warned}
            onKeyDown={onKeyDown}
            onBlur={(event: FocusEvent<HTMLInputElement>) => {
              if (!leavesToQuestion(event)) text.left(event.currentTarget.value)
            }}
            control={control}
            value={text.shown}
            suggestions={suggestions}
            onText={text.type}
            onPick={text.pick}
          />
          <span id={hintId} className="sr-only">
            {labels.hint}
          </span>
          <AutoFieldSlot
            keys={keys}
            held={warned}
            done={text.done && !dirty}
            labels={
              warned
                ? {
                    ...labels,
                    save: labels.keepMine ?? labels.save,
                    discard: labels.keepTheirs ?? labels.discard,
                  }
                : labels
            }
            onEdit={() => input.current?.focus()}
            onSave={text.save}
            onDiscard={text.discard}
          />
        </div>
      )}
    </Field>
  )
}
