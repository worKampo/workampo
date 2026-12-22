import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Field } from '../field/field'
import { Input } from './input'

describe('Input', () => {
  it('is named by the label of its field', () => {
    render(<Field label="Email">{(control) => <Input {...control} />}</Field>)

    const input = screen.getByRole('textbox', { name: 'Email' })

    expect(input).toBeTruthy()
  })

  it('in error is invalid and described by the message', () => {
    render(
      <Field label="Code" error="The code is not valid">
        {(control) => <Input {...control} />}
      </Field>,
    )

    const input = screen.getByRole('textbox', { name: 'Code' })

    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(input.getAttribute('aria-describedby')).toBe(
      screen.getByText('The code is not valid').id,
    )
    expect(input.className).toContain('aria-invalid:border-neg')
  })

  it('can be disabled', () => {
    render(<Input aria-label="Email" disabled />)

    const input = screen.getByRole('textbox', { name: 'Email' }) as HTMLInputElement

    expect(input.disabled).toBe(true)
    expect(input.className).toContain('disabled:border-dashed')
  })

  it('shows hover, focus and error as the whole frame, in the line colour at rest', () => {
    render(<Input aria-label="Email" />)

    const { className } = screen.getByRole('textbox', { name: 'Email' })

    expect(className).toContain('border-field-line')
    expect(className).toContain('focus:not-aria-invalid:border-ui')
    expect(className).toContain('focus:not-aria-invalid:shadow-(--shadow-field-focus)')
    expect(className).toContain('hover:border-field-hover-border')
    expect(className).toContain('aria-invalid:border-neg')
    expect(className).not.toContain('border-b-')
  })

  it('shows its focus in error too: the red frame with a red halo', () => {
    render(<Input aria-label="Email" />)

    expect(screen.getByRole('textbox', { name: 'Email' }).className).toContain(
      'focus:aria-invalid:shadow-(--shadow-field-error-focus)',
    )
  })

  it('read-only has no fill and a solid line, keeps the text and ignores hover', () => {
    render(<Input aria-label="Id" readOnly defaultValue="cmp_7F3K92QD" />)

    const input = screen.getByRole('textbox', { name: 'Id' }) as HTMLInputElement
    const { className } = input

    expect(input.readOnly).toBe(true)
    expect(input.value).toBe('cmp_7F3K92QD')
    expect(className).toContain('read-only-input:bg-transparent')
    expect(className).toContain('read-only-input:not-focus:not-aria-invalid:border-border')
    expect(className).toContain(
      'enabled:not-read-only-input:not-focus:not-aria-invalid:hover:border-field-hover-border',
    )
    expect(className).not.toContain('read-only:border-dashed')
  })

  it('read-only keeps the focus and error lines of an editable field', () => {
    render(<Input aria-label="Id" readOnly />)

    const { className } = screen.getByRole('textbox', { name: 'Id' })

    expect(className).toContain('read-only-input:not-focus:not-aria-invalid:border-border')
    expect(className).toContain('focus:not-aria-invalid:border-ui')
    expect(className).toContain('aria-invalid:border-neg')
  })
})
