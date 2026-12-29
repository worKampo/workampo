import { Fragment, type KeyboardEvent } from 'react'
import { cx } from '../../_shared/cx'
import { useDeferredTooltip } from './segmented.hook'
import type { SegmentedOption } from './segmented.option'

// docs/design/components.md, "Segmented", as a radio group (ticket 279): the checked option is the tab stop,
// arrows move focus and choose, one tooltip per option, `busy` is the value being saved.
export function Segmented({
  label,
  options,
  value,
  onValueChange,
  busy,
  className,
  'aria-describedby': describedBy,
}: {
  label: string
  options: SegmentedOption[]
  value: string
  onValueChange: (value: string) => void
  busy?: string
  className?: string
  'aria-describedby'?: string | undefined
}) {
  const { groupRef, Tooltip, warm, press, startKeyPress, endKeyPress } = useDeferredTooltip()

  const choose = (next: string) => {
    // The checked option is reported only while another one is busy: that returns to it and cancels the load.
    if (next === busy) return
    if (next !== value || busy !== undefined) onValueChange(next)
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
      aria-describedby={describedBy}
      ref={groupRef}
      onPointerEnter={warm}
      onFocus={warm}
      onPointerDown={press}
      onKeyDown={(event) => {
        if (event.key === ' ' || event.key === 'Enter') startKeyPress()
      }}
      onKeyUp={endKeyPress}
      onBlur={endKeyPress}
      className={cx(
        'inline-flex gap-0.5 rounded-lg border border-border bg-chrome-control p-0.5',
        className,
      )}
    >
      {options.map((option, index) => {
        const checked = option.value === value
        const isBusy = option.value === busy
        const button = (
          // biome-ignore lint/a11y/useSemanticElements: a button styled as a radio; an input cannot show the spinner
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
              'aria-busy:cursor-progress aria-busy:text-text-3 aria-busy:before:absolute aria-busy:before:size-3 aria-busy:before:animate-spin aria-busy:before:rounded-full aria-busy:before:border-2 aria-busy:before:border-info aria-busy:before:border-e-transparent motion-reduce:aria-busy:before:animate-none',
            )}
          >
            <span className="group-aria-busy:opacity-0">{option.label}</span>
          </button>
        )
        return Tooltip ? (
          <Tooltip key={option.value} content={option.name} side="top" hideOnTouch>
            {button}
          </Tooltip>
        ) : (
          <Fragment key={option.value}>{button}</Fragment>
        )
      })}
    </div>
  )
}
