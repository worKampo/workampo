import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Field } from '../field/field'
import { Textarea } from './textarea'

describe('Textarea', () => {
  it('is named by the label of its field and, in error, described by the message', () => {
    render(
      <Field label="Reason" error="Write why">
        {(control) => <Textarea {...control} />}
      </Field>,
    )

    const area = screen.getByRole('textbox', { name: 'Reason' })

    expect(area.tagName).toBe('TEXTAREA')
    expect(area.getAttribute('aria-invalid')).toBe('true')
    expect(area.getAttribute('aria-describedby')).toBe(screen.getByText('Write why').id)
  })

  it('has the frame of every field', () => {
    render(<Textarea aria-label="Reason" />)

    const { className } = screen.getByRole('textbox', { name: 'Reason' })

    expect(className).toContain('border-field-line')
    expect(className).toContain('focus:not-aria-invalid:border-ui')
    expect(className).toContain('aria-invalid:border-neg')
  })
})
