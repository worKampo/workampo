import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { TagsInput } from './tags-input'

afterEach(cleanup)

const submit = vi.fn()

function Probe({ readOnly = false }: { readOnly?: boolean }) {
  const [values, setValues] = useState<string[]>([])
  const [writing, setWriting] = useState('')
  return (
    <form onSubmit={submit}>
      <label htmlFor="emails">Emails</label>
      <TagsInput
        id="emails"
        values={values}
        onChange={setValues}
        onWriting={setWriting}
        isValid={(value) => value.includes('@')}
        labels={{
          remove: (value) => `Remove ${value}`,
          invalid: 'not valid',
          count: (n) => `${n} emails`,
        }}
        readOnly={readOnly}
      />
      <output>{writing}</output>
    </form>
  )
}
const field = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Emails' })
// Letter by letter, as a person writes: what a letter leaves in the field is what the next one adds to.
function write(text: string) {
  field().focus()
  for (const letter of text)
    fireEvent.change(field(), { target: { value: field().value + letter } })
}
const tags = () =>
  screen
    .queryAllByRole('button', { name: /^Remove / })
    .map((button) => button.getAttribute('aria-label')?.slice('Remove '.length))

it('#411 adds nothing while a value is written, and the value on Enter, without sending the form', () => {
  render(<Probe />)

  write('ana@northwind.example')
  expect(tags()).toEqual([])
  fireEvent.keyDown(field(), { key: 'Enter' })

  expect(tags()).toEqual(['ana@northwind.example'])
  expect(field().value).toBe('')
  expect(document.activeElement).toBe(field())
  expect(submit).not.toHaveBeenCalled()
})

it('#411 a comma and leaving the field end a value too', () => {
  render(<Probe />)

  write('ana@northwind.example,luis@northwind.example')
  expect(tags()).toEqual(['ana@northwind.example'])
  fireEvent.blur(field())

  expect(tags()).toEqual(['ana@northwind.example', 'luis@northwind.example'])
})

it('#411 of what is pasted, line breaks included, the complete ones are added and the last stays with the focus', () => {
  render(<Probe />)
  field().focus()

  fireEvent.paste(field(), {
    clipboardData: {
      getData: () =>
        'ana@northwind.example; luis@northwind.example\r\nnora@northwind.example tom@part',
    },
  })

  expect(tags()).toEqual([
    'ana@northwind.example',
    'luis@northwind.example',
    'nora@northwind.example',
  ])
  expect(field().value).toBe('tom@part')
  expect(document.activeElement).toBe(field())
})

it('#411 a value already there is not added again, whatever its case', () => {
  render(<Probe />)

  write('ana@northwind.example,ANA@northwind.example,')

  expect(tags()).toEqual(['ana@northwind.example'])
  expect(field().value).toBe('')
})

it('#411 says which value is not valid, and taking one out returns the focus to the field', () => {
  render(<Probe />)
  write('ana,luis@northwind.example,')
  expect(screen.getAllByText('not valid')).toHaveLength(1)

  fireEvent.click(screen.getByRole('button', { name: 'Remove ana' }))

  expect(tags()).toEqual(['luis@northwind.example'])
  expect(screen.queryByText('not valid')).toBeNull()
  expect(document.activeElement).toBe(field())
})

it('#411 Enter while a word is being composed does not end the value', () => {
  render(<Probe />)
  fireEvent.change(field(), { target: { value: 'ana@' } })

  fireEvent.keyDown(field(), { key: 'Enter', isComposing: true })

  expect(tags()).toEqual([])
  expect(field().value).toBe('ana@')
})

it('#411 tells what is still being written, and nothing once it is a tag', () => {
  render(<Probe />)

  write('ana@northwind.example')
  expect(screen.getByRole('status').textContent).toBe('ana@northwind.example')
  fireEvent.blur(field())

  expect(tags()).toEqual(['ana@northwind.example'])
  expect(screen.getByRole('status').textContent).toBe('')
})

it('#411 says how many there are after each change, and with the field', () => {
  render(<Probe />)
  const count = () =>
    document.getElementById(field().getAttribute('aria-describedby') ?? '')?.textContent

  write('ana@northwind.example,luis@northwind.example,')
  expect(count()).toBe('2 emails')
  fireEvent.click(screen.getByRole('button', { name: 'Remove ana@northwind.example' }))

  expect(count()).toBe('1 emails')
})

it('#411 going to a tag of the box keeps what is being written; pressing the box goes on writing it', () => {
  render(<Probe />)
  write('ana@northwind.example,luis')
  const remove = screen.getByRole('button', { name: 'Remove ana@northwind.example' })

  fireEvent.blur(field(), { relatedTarget: remove })
  remove.focus()
  expect([tags(), field().value]).toEqual([['ana@northwind.example'], 'luis'])
  fireEvent.mouseDown(field().parentElement as HTMLElement)

  expect(document.activeElement).toBe(field())
  expect(field().value).toBe('luis')
})
