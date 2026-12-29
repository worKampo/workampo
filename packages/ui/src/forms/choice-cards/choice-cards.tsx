import { type ReactNode, useId } from 'react'

// `aside`: something to press about the option (what it means, in full), at the end of its card. It never chooses it.
export type ChoiceCard = { value: string; label: string; description?: string; aside?: ReactNode }

// docs/design/components.md, "Choice card": one of a few options, each with a line that says what it means. Native radios, so
// the arrows and Tab work by themselves; each is named by its label and described by its line.
export function ChoiceCards({
  label,
  options,
  value,
  onValueChange,
}: {
  label: string
  options: ChoiceCard[]
  value: string
  onValueChange: (value: string) => void
}) {
  const id = useId()

  return (
    <div role="radiogroup" aria-labelledby={`${id}-label`} className="flex flex-col gap-2">
      <span id={`${id}-label`} className="text-xs leading-4 font-medium text-text-1">
        {label}
      </span>
      {options.map((option, index) => (
        // The outline is only for the focus of its radio: what goes in `aside` has its own.
        <div
          key={option.value}
          className="flex items-start rounded-xl border border-border bg-surface has-checked:border-text has-checked:ring-1 has-checked:ring-text has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-ui"
        >
          <label className="flex min-w-0 grow cursor-pointer items-start gap-2.5 p-3">
            <input
              type="radio"
              name={id}
              value={option.value}
              checked={option.value === value}
              aria-labelledby={`${id}-${index}`}
              aria-describedby={option.description && `${id}-${index}-text`}
              onChange={() => onValueChange(option.value)}
              className="mt-0.5 size-4 shrink-0 cursor-pointer accent-ui focus:outline-none"
            />
            <span className="flex min-w-0 flex-col">
              <span id={`${id}-${index}`} className="text-body font-medium text-text">
                {option.label}
              </span>
              {option.description && (
                <span id={`${id}-${index}-text`} className="text-xs leading-4 text-text-2">
                  {option.description}
                </span>
              )}
            </span>
          </label>
          {option.aside && <div className="shrink-0 py-1.5 pe-1.5">{option.aside}</div>}
        </div>
      ))}
    </div>
  )
}
