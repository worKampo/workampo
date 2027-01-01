import { type ComponentProps, type Ref, useImperativeHandle } from 'react'
import { Field } from '../../field/field'
import { Select } from '../../select/select'
import { SelfSaving } from '../_shared/self-saving'
import { DataField } from '../data-field/data-field'
import { SavedMark } from './auto-pick.saved-mark'
import type { AutoPickBase, AutoPickOption } from './auto-pick.types'
import { useAutoSave } from './auto-pick.use-auto-save'
import { usePickMode } from './auto-pick.use-pick-mode'

export type AutoSelectHandle = {
  // As if the person had chosen it: it saves, with its ✓.
  choose: (value: string) => void
}

// `compact`: at the end of a line of a list, which already says what it is of. The label is only its accessible name and
// there is no room for an error under it: the screen's toast says why it was not saved. A line that explains it gives
// the id of its text in `aria-describedby`.
export type AutoSelectProps = AutoPickBase<string> & {
  options: AutoPickOption[]
  compact?: boolean
  'aria-describedby'?: string
  handle?: Ref<AutoSelectHandle>
}

const same = (a: string, b: string) => a === b

// docs/design/components.md, "Control that saves itself": a select of a record or a settings page that saves when it changes.
export function AutoSelect(props: AutoSelectProps) {
  if (usePickMode('AutoSelect', props.readOnly) === 'read') {
    const option = props.options.find((candidate) => candidate.key === props.value)
    const text = option ? option.label : props.value

    return props.compact ? text : <DataField label={props.label}>{text}</DataField>
  }
  return (
    <SelfSaving>
      <EditableAutoSelect {...props} />
    </SelfSaving>
  )
}

function EditableAutoSelect({
  label,
  value,
  options,
  onSave,
  help,
  labels,
  compact = false,
  'aria-describedby': describedBy,
  handle,
}: AutoSelectProps) {
  const { shown, error, done, change } = useAutoSave({ value, same, onSave })
  useImperativeHandle(handle, () => ({ choose: change }))
  const select = (control: ComponentProps<'select'>) => (
    <div className="relative">
      <Select
        {...control}
        compact={compact}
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
  )
  if (compact) return select({ 'aria-label': label, 'aria-describedby': describedBy })

  return (
    <Field label={label} help={help || undefined} error={error}>
      {select}
    </Field>
  )
}
