import { fireEvent, render, screen } from '@testing-library/react'
import { createRef } from 'react'
import { describe, expect, it } from 'vitest'
import { Field } from './field'
import { InputGroup } from './input-group'

function renderUrl(error?: string) {
  render(
    <Field label="URL" error={error}>
      {(control) => <InputGroup prefix="…/c/" {...control} />}
    </Field>,
  )

  return { input: screen.getByRole('textbox', { name: 'URL' }), prefix: screen.getByText('…/c/') }
}

describe('InputGroup', () => {
  it('@id:companies-166-2 puts a decorative left-to-right prefix before the input', () => {
    const { input, prefix } = renderUrl()

    expect(prefix.getAttribute('aria-hidden')).toBe('true')
    expect(prefix.getAttribute('dir')).toBe('ltr')
    expect(prefix.compareDocumentPosition(input) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(input.getAttribute('aria-describedby')).toBeNull()
  })

  it('@id:companies-166-2 clicking the prefix focuses the input', () => {
    const { input, prefix } = renderUrl()

    fireEvent.mouseDown(prefix)
    fireEvent.click(prefix)

    expect(document.activeElement).toBe(input)
  })

  it('@id:companies-166-2 clicking the prefix focuses the input when the caller passes its own ref', () => {
    const ref = createRef<HTMLInputElement>()
    render(<InputGroup prefix="…/c/" aria-label="URL" ref={ref} />)

    fireEvent.mouseDown(screen.getByText('…/c/'))

    expect(document.activeElement).toBe(ref.current)
  })

  it('@id:companies-166-2 draws the focus ring on the group, and the error border with aria-invalid', () => {
    const { input, prefix } = renderUrl('Not valid')
    const group = prefix.parentElement

    expect(group?.contains(input)).toBe(true)
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(group?.className).toMatch(/focus-within:/)
    expect(group?.className).toMatch(/border-b-neg/)
  })

  it('hover picks out the bottom line of the whole group, unless it is disabled or read-only', () => {
    const { prefix } = renderUrl()
    const className = prefix.parentElement?.className ?? ''

    expect(className).toContain(
      'not-focus-within:not-has-aria-invalid:not-has-disabled:not-has-read-only-input:hover:border-b-field-hover-border',
    )
  })

  it('disabled has no fill, a dashed line and muted text on the whole group', () => {
    render(<InputGroup prefix="…/c/" aria-label="URL" disabled />)

    const group = screen.getByText('…/c/').parentElement

    expect(group?.className).toContain('has-disabled:border-dashed')
    expect(group?.className).toContain('has-disabled:bg-transparent')
    expect(group?.className).toContain('has-disabled:text-text-3')
    expect((screen.getByRole('textbox', { name: 'URL' }) as HTMLInputElement).disabled).toBe(true)
  })

  it('read-only has no fill and a solid line on the whole group, and the text can be selected', () => {
    render(<InputGroup prefix="…/c/" aria-label="URL" readOnly defaultValue="acme" />)

    const group = screen.getByText('…/c/').parentElement
    const input = screen.getByRole('textbox', { name: 'URL' }) as HTMLInputElement

    expect(input.readOnly).toBe(true)
    expect(input.value).toBe('acme')
    expect(group?.className).toContain('has-read-only-input:bg-transparent')
    expect(group?.className).toContain('has-read-only-input:border-x-border')
    expect(group?.className).not.toContain('has-read-only-input:border-dashed')
  })

  it('read-only keeps the focus and error lines of an editable group', () => {
    render(<InputGroup prefix="…/c/" aria-label="URL" readOnly />)

    const className = screen.getByText('…/c/').parentElement?.className ?? ''

    expect(className).toContain('focus-within:not-has-aria-invalid:border-b-ui')
    expect(className).toContain('has-aria-invalid:border-b-neg')
  })

  it('the default cursor of read-only goes only on an enabled input, so a disabled group keeps not-allowed', () => {
    render(<InputGroup prefix="…/c/" aria-label="URL" disabled />)

    const className = screen.getByRole('textbox', { name: 'URL' }).className

    expect(className).toContain('read-only-input:cursor-default')
    expect(className).not.toMatch(/(?:^|\s)read-only:cursor-default/)
  })
})
