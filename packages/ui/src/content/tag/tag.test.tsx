import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Tag } from './tag'

afterEach(cleanup)

it('#411 a tag alone has no button', () => {
  render(<Tag>ana@northwind.example</Tag>)

  expect(screen.getByText('ana@northwind.example')).toBeTruthy()
  expect(screen.queryByRole('button')).toBeNull()
})

it('#411 an invalid one says so in words, not only in red, and its button takes it out', () => {
  const onRemove = vi.fn()
  render(
    <Tag invalid="No es válida" remove={{ label: 'Quitar ana', onRemove }}>
      ana
    </Tag>,
  )
  expect(screen.getByText('No es válida')).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Quitar ana' }))

  expect(onRemove).toHaveBeenCalledOnce()
})
