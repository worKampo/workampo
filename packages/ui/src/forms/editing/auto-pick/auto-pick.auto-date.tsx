import { useState } from 'react'
import { Field } from '../../field/field'
import { Input } from '../../input/input'
import { SelfSaving } from '../_shared/self-saving'
import { DataField } from '../data-field/data-field'
import { SavedMark } from './auto-pick.saved-mark'
import type { AutoPickBase } from './auto-pick.types'
import { useAutoSave } from './auto-pick.use-auto-save'
import { usePickMode } from './auto-pick.use-pick-mode'

// `format` is how the screen writes the date when it is only read.
export type AutoDateProps = AutoPickBase<string> & { format?: (iso: string) => string }

const same = (a: string, b: string) => a === b

// docs/design/components.md, "Control that saves itself": a date of a record or a settings page that saves when it changes.
export function AutoDate(props: AutoDateProps) {
  if (usePickMode('AutoDate', props.readOnly) === 'read') {
    const { value, format } = props
    return <DataField label={props.label}>{value && format ? format(value) : value}</DataField>
  }
  return (
    <SelfSaving>
      <EditableAutoDate {...props} />
    </SelfSaving>
  )
}

function EditableAutoDate({ label, value, onSave, help, labels }: AutoDateProps) {
  const { shown, error, done, change } = useAutoSave({ value, same, onSave })
  // A date typed from the keyboard passes through years such as 0002: it waits, shown, until it is complete.
  const [typing, setTyping] = useState<string | null>(null)

  return (
    <Field label={label} help={help || undefined} error={error}>
      {(control) => (
        <div className="relative">
          <Input
            {...control}
            type="date"
            value={typing ?? shown}
            onChange={(event) => {
              const next = event.target.value
              if (next && Number.parseInt(next, 10) < 1000) return setTyping(next)
              // An incomplete date from the keyboard reads as '' too, and a clear is not that: it waits.
              if (!next && event.target.validity.badInput) return setTyping(next)
              setTyping(null)
              change(next)
            }}
            onBlur={() => setTyping(null)}
          />
          <SavedMark
            label={labels.saved}
            done={done}
            className="absolute end-9 top-1/2 size-6 -translate-y-1/2"
          />
        </div>
      )}
    </Field>
  )
}
