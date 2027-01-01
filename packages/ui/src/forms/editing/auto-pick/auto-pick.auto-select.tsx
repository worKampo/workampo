import { type ComponentProps, type Ref, useId, useImperativeHandle } from 'react'
import { Field } from '../../field/field'
import { Select } from '../../select/select'
import { ChangeNotice } from '../_shared/change-notice'
import { SelfSaving } from '../_shared/self-saving'
import { DataField } from '../data-field/data-field'
import { SavedMark } from './auto-pick.saved-mark'
import type { AutoPickBase, AutoPickOption } from './auto-pick.types'
import { useAutoSave } from './auto-pick.use-auto-save'
import { usePickMode } from './auto-pick.use-pick-mode'

export type AutoSelectHandle = {
  // As if the person had chosen it: it saves, with its ✓.
  choose: (value: string) => void
  // What it held when the choice being saved was made: another value there now is someone else's.
  editedFrom: () => string
}

// `compact`: at the end of a line of a list, which already says what it is of. The label is only its accessible name and
// there is no room for an error under it: the screen's toast says why it was not saved. Only the notice that someone else changed it goes there. A line that explains it gives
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
  const { shown, error, notice, done, change, editedFrom } = useAutoSave({ value, same, onSave })
  const noticeId = useId()
  useImperativeHandle(handle, () => ({ choose: change, editedFrom }))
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
  if (compact)
    return (
      <div className="flex min-w-0 flex-col items-start sm:items-end">
        {select({
          'aria-label': label,
          'aria-describedby':
            [describedBy, notice && noticeId].filter(Boolean).join(' ') || undefined,
        })}
        <div className="max-w-80">
          <ChangeNotice id={noticeId}>{notice}</ChangeNotice>
        </div>
      </div>
    )

  return (
    <Field label={label} help={help || undefined} error={error} warning={notice}>
      {select}
    </Field>
  )
}
