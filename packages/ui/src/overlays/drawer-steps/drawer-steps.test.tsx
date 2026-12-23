import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { Drawer } from '../drawer/drawer'

// Ticket #596: ↑ ↓ go to the records around the open one without closing the drawer.
const LABELS = {
  close: 'Cerrar',
  discard: { title: '¿?', description: '', keep: 'Seguir', confirm: 'Descartar' },
}
const record = (title: string, steps: { previous?: () => void; next?: () => void }) => (
  <Drawer
    open
    type="record"
    title={title}
    onClose={() => {}}
    labels={LABELS}
    steps={{
      at: title,
      previous: { label: 'Anterior · K', ...(steps.previous && { onStep: steps.previous }) },
      next: { label: 'Siguiente · J', ...(steps.next && { onStep: steps.next }) },
    }}
  >
    <p>Cuerpo</p>
  </Drawer>
)
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name })

it('each goes its way, and is off when there is no record there', () => {
  const next = vi.fn()
  render(record('Unidad movida', { next }))

  expect(button('Anterior · K').disabled).toBe(true)
  fireEvent.click(button('Siguiente · J'))
  expect(next).toHaveBeenCalledOnce()
})

it('the button keeps the focus while there is more, and the title takes it at the end', () => {
  const step = () => {}
  const { rerender } = render(record('Uno', { next: step }))
  button('Siguiente · J').focus()

  rerender(record('Dos', { previous: step, next: step }))
  expect(document.activeElement).toBe(button('Siguiente · J'))

  rerender(record('Tres', { previous: step }))
  expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Tres' }))
})

it('a drawer with no list behind has no steps', () => {
  render(
    <Drawer open type="record" title="Uno" onClose={() => {}} labels={LABELS}>
      <p>Cuerpo</p>
    </Drawer>,
  )

  expect(screen.getAllByRole('button')).toHaveLength(1)
})

it('K and J do the same, but not while typing, with another key held or in a dialog over it', () => {
  const [previous, next] = [vi.fn(), vi.fn()]
  render(
    <Drawer
      open
      type="record"
      title="Uno"
      onClose={() => {}}
      labels={LABELS}
      steps={{
        at: 'uno',
        previous: { label: 'Anterior · K', onStep: previous },
        next: { label: 'Siguiente · J', onStep: next },
      }}
    >
      <input aria-label="Campo" />
      <dialog>
        <button type="button">Encima</button>
      </dialog>
      <div role="dialog" aria-label="Tarjeta" tabIndex={-1} />
    </Drawer>,
  )
  const heading = screen.getByRole('heading', { name: 'Uno' })

  fireEvent.keyDown(screen.getByLabelText('Campo'), { key: 'j' })
  fireEvent.keyDown(screen.getByText('Encima'), { key: 'j' })
  fireEvent.keyDown(screen.getByRole('dialog', { name: 'Tarjeta' }), { key: 'j' })
  fireEvent.keyDown(heading, { key: 'j', ctrlKey: true })
  expect(next).not.toHaveBeenCalled()

  fireEvent.keyDown(heading, { key: 'j' })
  fireEvent.keyDown(heading, { key: 'K' })
  expect(next).toHaveBeenCalledOnce()
  expect(previous).toHaveBeenCalledOnce()
})
