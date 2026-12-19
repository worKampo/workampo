import { type ComponentProps, useEffect, useRef } from 'react'
import { cx } from '../../_shared/cx'
import { FormsIcons } from '../forms-icons'

// A native checkbox, drawn by this box: `indeterminate` is the select-all of a table with some rows chosen.
// The input covers the whole touch area (44 px on coarse pointers).
export function Checkbox({
  checked,
  onCheckedChange,
  className,
  ref,
  ...props
}: Omit<ComponentProps<'input'>, 'type' | 'checked' | 'onChange'> & {
  checked: boolean | 'indeterminate'
  onCheckedChange: (checked: boolean) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const mixed = checked === 'indeterminate'

  useEffect(() => {
    if (input.current) input.current.indeterminate = mixed
  }, [mixed])

  return (
    <span
      className={cx(
        'relative inline-flex size-5 shrink-0 items-center justify-center pointer-coarse:size-11',
        className,
      )}
    >
      <input
        ref={(element) => {
          input.current = element
          if (typeof ref === 'function') ref(element)
          else if (ref) ref.current = element
        }}
        type="checkbox"
        checked={checked === true}
        aria-checked={mixed ? 'mixed' : undefined}
        onChange={() => !props.disabled && onCheckedChange(checked !== true)}
        className="peer absolute inset-0 m-0 size-full cursor-pointer appearance-none disabled:cursor-not-allowed"
        {...props}
      />
      <span
        aria-hidden="true"
        className={cx(
          'pointer-events-none flex size-4 items-center justify-center rounded border border-field-border bg-field-bg text-on-ui',
          'peer-checked:border-ui peer-checked:bg-ui peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ui',
          'peer-disabled:opacity-50',
          mixed && 'border-ui bg-ui',
        )}
      >
        {checked === true && FormsIcons.checkMark}
        {mixed && FormsIcons.mixedMark}
      </span>
    </span>
  )
}
