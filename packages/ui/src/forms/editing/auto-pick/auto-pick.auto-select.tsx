import { Field } from '../../field/field'
import { Select } from '../../select/select'
import { SelfSaving } from '../_shared/self-saving'
import { DataField } from '../data-field/data-field'
import { SavedMark } from './auto-pick.saved-mark'
import type { AutoPickBase, AutoPickOption } from './auto-pick.types'
import { useAutoSave } from './auto-pick.use-auto-save'
import { usePickMode } from './auto-pick.use-pick-mode'

export type AutoSelectProps = AutoPickBase<string> & { options: AutoPickOption[] }

const same = (a: string, b: string) => a === b

// docs/design/components.md, "Control that saves itself": a select of a record or a settings page that saves when it changes.
export function AutoSelect(props: AutoSelectProps) {
  if (usePickMode('AutoSelect', props.readOnly) === 'read') {
    const option = props.options.find((candidate) => candidate.key === props.value)
    return <DataField label={props.label}>{option ? option.label : props.value}</DataField>
  }
  return (
    <SelfSaving>
      <EditableAutoSelect {...props} />
    </SelfSaving>
  )
}

function EditableAutoSelect({ label, value, options, onSave, help, labels }: AutoSelectProps) {
  const { shown, error, done, change } = useAutoSave({ value, same, onSave })

  return (
    <Field label={label} help={help || undefined} error={error}>
      {(control) => (
        <div className="relative">
          <Select
            {...control}
            value={shown}
            // Room for the chevron and, beside it, the ✓; physical, as the Select's own padding and chevron.
            className="pr-14"
            onChange={(event) => change(event.target.value)}
          >
            {options.map((option) => (
              <option key={option.key} value={option.key}>
                {option.label}
              </option>
            ))}
          </Select>
          <SavedMark
            label={labels.saved}
            done={done}
            className="absolute right-8 top-1/2 size-6 -translate-y-1/2"
          />
        </div>
      )}
    </Field>
  )
}
