import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { AppLoader } from './app-loader'

it.fails('@id:companies-92-11 AppLoader is a status named by its label around a decorative 96 px logo and its bar', () => {
  render(<AppLoader label="Cargando" />)

  const status = screen.getByRole('status', { name: 'Cargando' })
  const logo = status.querySelector('svg')
  expect(logo?.getAttribute('aria-hidden')).toBe('true')
  expect(logo?.getAttribute('width')).toBe('96')
  expect(status.querySelector('.app-loader-bar')?.getAttribute('aria-hidden')).toBe('true')
})
