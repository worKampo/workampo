import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { StepsBand } from './steps-band'
import { StepCard, type StepState } from './steps-band.card'

afterEach(cleanup)

const TEXTS = { heading: 'Invite your team', done: 'Done', time: '1 min' }

function renderBand({ open = true, onOpenChange = vi.fn() } = {}) {
  const steps: StepState[] = ['done', 'next', 'later']
  render(
    <StepsBand
      heading="First steps"
      progress="1 of 3 done"
      steps={steps}
      open={open}
      onOpenChange={onOpenChange}
    >
      {steps.map((state, index) => (
        <StepCard
          key={state}
          {...TEXTS}
          number={index + 1}
          state={state}
          position={`Step ${index + 1} of 3`}
          actions={<button type="button">Go</button>}
        >
          What it is
        </StepCard>
      ))}
    </StepsBand>,
  )

  return onOpenChange
}

it('its title says whether it is open, and asks for the other', () => {
  const onOpenChange = renderBand()
  const title = screen.getByRole('button', { name: 'First steps' })

  expect(title.getAttribute('aria-expanded')).toBe('true')
  fireEvent.click(title)

  expect(onOpenChange).toHaveBeenCalledWith(false)
})

it('folded, the steps cannot be reached and the progress stays', () => {
  renderBand({ open: false })

  const title = screen.getByRole('button', { name: 'First steps' })
  const panel = document.getElementById(title.getAttribute('aria-controls') ?? '')
  expect(title.getAttribute('aria-expanded')).toBe('false')
  expect(panel?.hasAttribute('inert')).toBe(true)
  expect(panel?.contains(screen.getByRole('img', { name: '1 of 3 done' }))).toBe(false)
})

it('the progress has one segment per step, with its state', () => {
  renderBand()

  const segments = [...screen.getByRole('img', { name: '1 of 3 done' }).children]
  expect(segments.map((segment) => segment.getAttribute('data-state'))).toEqual([
    'done',
    'next',
    'later',
  ])
})

it('the progress is reached with the keyboard, and its tooltip opens', async () => {
  renderBand()
  const progress = () => screen.getByRole('img', { name: '1 of 3 done' })
  expect(progress().tabIndex).toBe(0)

  act(() => progress().focus())

  expect((await screen.findByRole('tooltip')).textContent).toBe('1 of 3 done')
  expect(document.activeElement).toBe(progress())
})

it('a step done has a check in place of its number and no buttons nor time', () => {
  renderBand()

  const [done, next] = screen.getAllByRole('listitem')
  if (!done || !next) throw new Error('no steps')
  expect(within(done).getByText('Done')).toBeTruthy()
  expect(within(done).queryByText('1')).toBeNull()
  expect(within(done).queryByRole('button')).toBeNull()
  expect(within(done).queryByText('1 min')).toBeNull()
  expect(within(next).getByRole('button', { name: 'Go' })).toBeTruthy()
  expect(within(next).getByText('1 min')).toBeTruthy()
})

it('the number is not read: the position says it', () => {
  renderBand()

  expect(screen.getByText('2').getAttribute('aria-hidden')).toBe('true')
  expect(screen.getByText('Step 2 of 3').className).toBe('sr-only')
})
