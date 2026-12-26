import { useId } from 'react'

export type ChoiceCard = { value: string; label: string; description?: string }

// docs/design/components.md, "Choice card": one of a few options, each with a line that says what it means. Native radios, so
// the arrows and Tab work by themselves; each is named by its label and described by its line.
export function ChoiceCards({
  label,
  options,
  value,
  onValueChange,
  disabled = false,
}: {
  label: string
  options: ChoiceCard[]
  value: string
  onValueChange: (value: string) => void
  disabled?: boolean
}) {
  const id = useId()

  return (
    <div role="radiogroup" aria-labelledby={`${id}-label`} className="flex flex-col gap-2">
      <span id={`${id}-label`} className="text-xs leading-4 font-medium text-text-1">
        {label}
      </span>
      {options.map((option) => (
        <label
          key={option.value}
          className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border bg-surface p-3 has-checked:border-text has-checked:ring-1 has-checked:ring-text has-disabled:cursor-not-allowed has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ui"
        >
          <input
            type="radio"
            name={id}
            value={option.value}
            checked={option.value === value}
            disabled={disabled}
            aria-labelledby={`${id}-${option.value}`}
            aria-describedby={option.description && `${id}-${option.value}-text`}
            onChange={() => onValueChange(option.value)}
            className="mt-0.5 size-4 shrink-0 cursor-pointer accent-ui disabled:cursor-not-allowed focus:outline-none"
          />
          <span className="flex min-w-0 flex-col">
            <span id={`${id}-${option.value}`} className="text-body font-medium text-text">
              {option.label}
            </span>
            {option.description && (
              <span id={`${id}-${option.value}-text`} className="text-xs leading-4 text-text-2">
                {option.description}
              </span>
            )}
          </span>
        </label>
      ))}
    </div>
  )
}
