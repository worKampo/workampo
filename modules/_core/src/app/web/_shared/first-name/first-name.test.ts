import { expect, it } from 'vitest'
import { firstName } from './first-name'

it.each([
  { name: 'Luis Pérez', expected: 'Luis' },
  { name: '  Ana  ', expected: 'Ana' },
  { name: '', expected: 'luis@example.com' },
  { name: null, expected: 'luis@example.com' },
])('names whoever is called «$name» in passing: $expected', ({ name, expected }) => {
  expect(firstName({ name, email: 'luis@example.com' })).toBe(expected)
})
