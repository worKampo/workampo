import {
  Fragment,
  type KeyboardEvent,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { cx } from '../_shared/cx'

// The tooltip (Radix) stays out of the first load of the screens that use this control (ticket 304, ADR-0073):
// it loads on the first pointer or focus over the group, and once loaded every later mount has it at once.
type TooltipComponent = typeof import('../overlays/tooltip').Tooltip
let loadedTooltip: TooltipComponent | undefined
let loadingTooltip: Promise<TooltipComponent> | undefined
function loadTooltip(): Promise<TooltipComponent> {
  loadingTooltip ??= import('../overlays/tooltip').then(
    (module) => {
      loadedTooltip = module.Tooltip
      return module.Tooltip
    },
    (error: unknown) => {
      // A failed load (offline) is not kept: the next pointer or focus tries again.
      loadingTooltip = undefined
      throw error
    },
  )
  return loadingTooltip
}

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
  const groupRef = useRef<HTMLDivElement>(null)
  const [Tooltip, setTooltip] = useState<TooltipComponent | undefined>(() => loadedTooltip)
  // Wrapping the buttons in the tooltip remounts them, so the focused option is put back once it arrives.
  const refocus = useRef<number>(-1)

  useLayoutEffect(() => {
    if (!Tooltip || refocus.current < 0) return
    const target = groupRef.current?.children[refocus.current]
    refocus.current = -1
    if (target instanceof HTMLElement && document.activeElement !== target) target.focus()
  }, [Tooltip])

  // A press in progress (pointer down, Space or Enter held) must not lose its element to the swap: its click
  // would go to a button that is no longer there. The swap waits for the release.
  const pressing = useRef(false)
  const pending = useRef<TooltipComponent | undefined>(undefined)

  const apply = (loaded: TooltipComponent) => {
    const group = groupRef.current
    const active = document.activeElement
    refocus.current =
      group && active && group.contains(active) ? Array.from(group.children).indexOf(active) : -1
    setTooltip(() => loaded)
  }

  const release = () => {
    pressing.current = false
    const loaded = pending.current
    pending.current = undefined
    // After the click that ends the press.
    if (loaded) setTimeout(() => apply(loaded), 0)
  }

  const press = () => {
    pressing.current = true
    window.addEventListener('pointerup', release, { once: true })
    window.addEventListener('pointercancel', release, { once: true })
  }

  const warm = () => {
    if (Tooltip) return
    // A failed load is silent: the control works without tooltips.
    loadTooltip().then(
      (loaded) => {
        if (pressing.current) pending.current = loaded
        else apply(loaded)
      },
      () => {},
    )
  }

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
      ref={groupRef}
      onPointerEnter={warm}
      onFocus={warm}
      onPointerDown={press}
      onKeyDown={(event) => {
        if (event.key === ' ' || event.key === 'Enter') pressing.current = true
      }}
      onKeyUp={release}
      onBlur={release}
      className={cx(
        'inline-flex gap-0.5 rounded-lg border border-border bg-muted p-0.5',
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
              'aria-busy:cursor-progress aria-busy:text-text-3 aria-busy:before:absolute aria-busy:before:size-3 aria-busy:before:animate-spin aria-busy:before:rounded-full aria-busy:before:border-2 aria-busy:before:border-current aria-busy:before:border-e-transparent motion-reduce:aria-busy:before:animate-none',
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
