import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Form } from './form'

// Ticket 542, E9: where the focus goes after a submit that found something wrong.
// The Node process, which the UI package does not type.
type NodeJS = {
  on: (event: string, handler: (reason: unknown) => void) => void
  off: (event: string, handler: (reason: unknown) => void) => void
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 20))

describe('Form, the focus after a submit', () => {
  it('goes to the first invalid control that can take it, not to a fieldset, a hidden or a disabled one', async () => {
    render(
      <Form aria-label="Nuevo animal" onSubmit={() => {}}>
        <fieldset aria-invalid="true">
          <legend>Sexo</legend>
          <input aria-label="Macho" type="checkbox" />
        </fieldset>
        <input aria-label="Bloqueado" aria-invalid="true" disabled />
        <div hidden>
          <input aria-label="Oculto" aria-invalid="true" />
        </div>
        <input aria-label="Nacimiento" aria-invalid="true" />
        <button type="submit">Dar de alta</button>
      </Form>,
    )

    screen.getByRole('button', { name: 'Dar de alta' }).focus()
    fireEvent.submit(screen.getByRole('form', { name: 'Nuevo animal' }))

    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Nacimiento' })),
    )
  })

  it('does not take the focus from where the screen put it during the submit', async () => {
    function Screen() {
      return (
        <Form
          aria-label="Nuevo animal"
          onSubmit={() => document.getElementById('summary')?.focus()}
        >
          <p id="summary" tabIndex={-1} />
          <input aria-label="Nacimiento" aria-invalid="true" />
          <button type="submit">Dar de alta</button>
        </Form>
      )
    }
    render(<Screen />)

    screen.getByRole('button', { name: 'Dar de alta' }).focus()
    fireEvent.submit(screen.getByRole('form', { name: 'Nuevo animal' }))
    await settle()

    expect(document.activeElement?.id).toBe('summary')
  })

  it('calls the handler at once and waits only for a promise it returns', async () => {
    let calls = 0
    let release = () => {}
    render(
      <Form
        aria-label="Nuevo animal"
        onSubmit={() => {
          calls += 1

          return new Promise<void>((resolve) => {
            release = resolve
          })
        }}
      >
        <input aria-label="Nacimiento" aria-invalid="true" />
        <button type="submit">Dar de alta</button>
      </Form>,
    )

    const button = screen.getByRole('button', { name: 'Dar de alta' })

    button.focus()
    fireEvent.submit(screen.getByRole('form', { name: 'Nuevo animal' }))
    expect(calls).toBe(1)
    await settle()
    expect(document.activeElement).toBe(button)

    release()

    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Nacimiento' })),
    )
  })

  it('does not turn an exception of the handler into an unhandled rejection', async () => {
    const node = (globalThis as unknown as { process: NodeJS }).process
    const rejections: unknown[] = []
    const onRejection = (reason: unknown) => rejections.push(reason)
    node.on('unhandledRejection', onRejection)
    const onError = (event: ErrorEvent) => event.preventDefault()
    window.addEventListener('error', onError)
    render(
      <Form
        aria-label="Nuevo animal"
        onSubmit={() => {
          throw new Error('boom')
        }}
      >
        <button type="submit">Dar de alta</button>
      </Form>,
    )

    fireEvent.submit(screen.getByRole('form', { name: 'Nuevo animal' }))
    await settle()
    node.off('unhandledRejection', onRejection)
    window.removeEventListener('error', onError)

    expect(rejections).toEqual([])
  })
})
