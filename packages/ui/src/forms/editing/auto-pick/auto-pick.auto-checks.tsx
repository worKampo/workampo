import { useId } from 'react'
import { cx } from '../../../_shared/cx'
import { FormsIcons } from '../../forms-icons'
import { SelfSaving } from '../_shared/self-saving'
import { DataField } from '../data-field/data-field'
import { SavedMark } from './auto-pick.saved-mark'
import type { AutoPickBase, AutoPickOption } from './auto-pick.types'
import { useAutoSave } from './auto-pick.use-auto-save'
import { usePickMode } from './auto-pick.use-pick-mode'

export type AutoChecksProps = AutoPickBase<string[]> & { options: AutoPickOption[] }

const same = (a: string[], b: string[]) =>
  a.length === b.length && a.every((key) => b.includes(key))

// docs/design/components.md, "Control that saves itself": a group of checkboxes that saves its list when one changes.
export function AutoChecks(props: AutoChecksProps) {
  if (usePickMode('AutoChecks', props.readOnly) === 'read') {
    const checked = props.options.filter((option) => props.value.includes(option.key))
    return (
      <DataField label={props.label}>{checked.map((option) => option.label).join(', ')}</DataField>
    )
  }
  return (
    <SelfSaving>
      <EditableAutoChecks {...props} />
    </SelfSaving>
  )
}

function EditableAutoChecks({ label, value, options, onSave, help, labels }: AutoChecksProps) {
  const { shown, error, done, change } = useAutoSave({ value, same, onSave })
  const messageId = useId()
  const message = error || help

  const toggle = (key: string) =>
    change(
      options
        .map((option) => option.key)
        .filter((candidate) =>
          candidate === key ? !shown.includes(key) : shown.includes(candidate),
        ),
    )

  return (
    <fieldset
      aria-describedby={message && !error ? messageId : undefined}
      className="relative m-0 flex min-w-0 flex-col gap-1.5 border-0 p-0"
    >
      {/* Outside the legend, so the group's name stays its label. */}
      <SavedMark label={labels.saved} done={done} className="absolute end-0 top-0 size-4" />
      <legend className="float-left mb-1.5 flex items-center gap-1.5 p-0 text-xs leading-4 font-medium text-text-1">
        {label}
      </legend>
      <div className="clear-both flex flex-wrap gap-x-3 gap-y-1.5">
        {options.map((option) => (
          <label key={option.key} className="flex items-center gap-1.5 text-body text-text">
            <input
              type="checkbox"
              checked={shown.includes(option.key)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? messageId : undefined}
              onChange={() => toggle(option.key)}
              className="size-4 accent-ui"
            />
            {option.label}
          </label>
        ))}
      </div>
      {/* Always rendered: a live region added together with its text is often not announced. */}
      <p
        id={messageId}
        aria-live="polite"
        className={cx(
          'text-xs leading-4',
          error ? 'flex items-center gap-1 text-neg' : 'text-text-2',
          // Empty, it must not add the gap under the options.
          !message && '-mt-1.5',
        )}
      >
        {Boolean(error) && FormsIcons.error}
        {message}
      </p>
    </fieldset>
  )
}
