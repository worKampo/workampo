import { Field } from '../../field'
import { Input } from '../../input'
import { DataField } from '../data-field'
import { SelfSaving } from '../self-saving'
import { SavedMark } from './saved-mark'
import type { AutoPickBase } from './types'
import { useAutoSave } from './use-auto-save'
import { usePickMode } from './use-pick-mode'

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

  return (
    <Field label={label} help={help || undefined} error={error}>
      {(control) => (
        <div className="relative">
          <Input
            {...control}
            type="date"
            value={shown}
            onChange={(event) => change(event.target.value)}
          />
          {done && (
            <SavedMark label={labels.saved} className="absolute end-9 top-1/2 -translate-y-1/2" />
          )}
        </div>
      )}
    </Field>
  )
}
