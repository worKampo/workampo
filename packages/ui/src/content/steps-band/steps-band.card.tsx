import type { ReactNode } from 'react'
import { cx } from '../../_shared/cx'
import { ContentIcons } from '../content-icons'

// `next` is the first one not done; those after it are `later`.
export type StepState = 'done' | 'next' | 'later'

const CARDS: Record<StepState, string> = {
  done: 'border-card-border',
  next: 'border-info-border',
  later: 'border-card-border',
}
const MARKS: Record<StepState, string> = {
  done: 'text-pos',
  next: 'text-info',
  later: 'text-text-3',
}

// A step of a StepsBand. The big number is decoration: `position` says it, and its state, to a screen reader. Done, a
// check takes its place and `done` that of the buttons.
export function StepCard({
  number,
  state,
  heading,
  position,
  done,
  time,
  actions,
  children,
}: {
  number: number
  state: StepState
  heading: string
  position: string
  done: string
  time: string
  actions: ReactNode
  children: ReactNode
}) {
  const isDone = state === 'done'

  return (
    <li
      className={cx(
        'relative flex items-start gap-3 overflow-hidden rounded-xl border bg-surface p-4 sm:p-5',
        CARDS[state],
      )}
    >
      {state === 'next' && (
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-0.75 bg-info" />
      )}
      <div className="flex min-w-0 grow flex-col items-start">
        <h3 className="text-body font-semibold text-text">{heading}</h3>
        <p className="sr-only">{position}</p>
        <p className="mt-2 text-body text-text-2">{children}</p>
        {isDone ? (
          <p aria-hidden="true" className="mt-4 text-body font-medium text-pos">
            {done}
          </p>
        ) : (
          <>
            <div className="mt-4 flex flex-wrap gap-2">{actions}</div>
            <p className="mt-2 text-xs/4 text-text-2">{time}</p>
          </>
        )}
      </div>
      <span
        aria-hidden="true"
        className={cx('flex shrink-0 text-3xl/8 font-semibold sm:text-4xl/8', MARKS[state])}
      >
        {isDone ? ContentIcons.done : number}
      </span>
    </li>
  )
}
