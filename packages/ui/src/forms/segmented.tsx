import type { KeyboardEvent, ReactNode } from 'react'
import { cx } from '../_shared/cx'
import { Tooltip } from '../overlays/tooltip'

type SegmentedOption = {
  value: string
  // Accessible name and tooltip.
  name: string
  // What shows; WCAG 2.5.3: `name` contains it.
  label: ReactNode
  lang?: string
}

// docs/design/components.md, "Segmented", as a radio group (ticket 279): the checked option is the tab stop,
// arrows move focus and choose, one tooltip per option, `busy` is the value being saved.
export function Segmented({
  label,
  options,
  value,
  onValueChange,
  busy,
  className,
}: {
  label: string
  options: SegmentedOption[]
  value: string
  onValueChange: (value: string) => void
  busy?: string
  className?: string
}) {
  const choose = (next: string) => {
    if (next !== value && next !== busy) onValueChange(next)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
    if (!step) return
    event.preventDefault()
    const target = options[(index + step + options.length) % options.length]
    if (!target) return
    choose(target.value)
    ;(
      event.currentTarget.parentElement?.children[options.indexOf(target)] as
        | HTMLElement
        | undefined
    )?.focus()
  }

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cx(
        'inline-flex gap-0.5 rounded-lg border border-border bg-muted p-0.5',
        className,
      )}
    >
      {options.map((option, index) => {
        const checked = option.value === value
        const isBusy = option.value === busy
        return (
          <Tooltip key={option.value} content={option.name} side="top" hideOnTouch>
            {/* biome-ignore lint/a11y/useSemanticElements: a button styled as a radio; an input cannot show the spinner */}
            <button
              type="button"
              role="radio"
              aria-label={option.name}
              aria-checked={checked}
              aria-busy={isBusy || undefined}
              aria-disabled={isBusy || undefined}
              lang={option.lang}
              tabIndex={checked ? 0 : -1}
              onClick={() => choose(option.value)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={cx(
                'group relative inline-flex h-7 min-w-8 items-center justify-center gap-1.5 rounded-md px-2 text-xs text-text-2',
                'pointer-coarse:h-9 pointer-coarse:min-w-10',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui',
                'aria-checked:border aria-checked:border-border-hard aria-checked:bg-surface aria-checked:font-semibold aria-checked:text-text aria-checked:shadow-sm',
                'aria-busy:cursor-progress aria-busy:text-text-3 aria-busy:before:absolute aria-busy:before:size-3 aria-busy:before:animate-spin aria-busy:before:rounded-full aria-busy:before:border-2 aria-busy:before:border-current aria-busy:before:border-e-transparent motion-reduce:aria-busy:before:animate-none',
              )}
            >
              <span className="group-aria-busy:opacity-0">{option.label}</span>
            </button>
          </Tooltip>
        )
      })}
    </div>
  )
}
