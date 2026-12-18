import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { Form, FormActions } from './form'

describe('Form', () => {
  it('leaves validation to the app', () => {
    render(<Form aria-label="Sign in" />)

    const form = screen.getByRole('form', { name: 'Sign in' })

    expect(form.hasAttribute('novalidate')).toBe(true)
  })

  it('puts the focus on its first field, skipping hidden, unrendered and disabled ones', () => {
    render(
      <Form aria-label="Create">
        <input type="hidden" name="token" />
        <input aria-label="Locked" disabled />
        <input aria-label="Not rendered" hidden />
        <div hidden>
          <input aria-label="In a hidden section" />
        </div>
        <input aria-label="Name" />
        <input aria-label="Slug" />
      </Form>,
    )

    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Name' }))
  })

  it('leaves the focus alone when it is not the page task', () => {
    render(
      <Form aria-label="Filters" focusFirstField={false}>
        <input aria-label="Search" />
      </Form>,
    )

    expect(document.activeElement).toBe(document.body)
  })

  it('keeps its actions in the order given', () => {
    render(
      <FormActions>
        <a href="/">Cancel</a>
        <button type="submit">Create</button>
      </FormActions>,
    )

    const [cancel, create] = [screen.getByRole('link'), screen.getByRole('button')]

    expect(cancel.compareDocumentPosition(create) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  // Ticket 542, E9: «Dar de alta» without the birth date marks that field and the focus goes there.
  function Create({ missing }: { missing: boolean }) {
    const [invalid, setInvalid] = useState(false)

    return (
      <Form aria-label="Nuevo animal" onSubmit={() => setInvalid(missing)}>
        <input aria-label="Crotal" />
        <input aria-label="Nacimiento" aria-invalid={invalid || undefined} />
        <input aria-label="Nombre" />
        <button type="submit">Dar de alta</button>
      </Form>
    )
  }

  it.fails('E9 of ticket 542 on submit the focus goes to the first field marked aria-invalid', async () => {
    render(<Create missing />)

    screen.getByRole('button', { name: 'Dar de alta' }).focus()
    fireEvent.submit(screen.getByRole('form', { name: 'Nuevo animal' }))

    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Nacimiento' })),
    )
  })

  it('E9 of ticket 542 with no field marked invalid the focus does not move on submit', async () => {
    render(<Create missing={false} />)

    const button = screen.getByRole('button', { name: 'Dar de alta' })

    button.focus()
    fireEvent.submit(screen.getByRole('form', { name: 'Nuevo animal' }))
    await Promise.resolve()

    expect(document.activeElement).toBe(button)
  })
})
