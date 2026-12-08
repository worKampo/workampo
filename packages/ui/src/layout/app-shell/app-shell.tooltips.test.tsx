import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { UserButton } from './items/user-button'
import { companyLink, layOutText } from './test-support/fixtures.test-support'
import { renderShell } from './test-support/render.test-support'

const LONG_NAME = 'Cooperativa de Transportes y Logística del Noroeste Peninsular, Sociedad Anónima'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it('@id:companies-92-9 a cut company name shows whole in a tooltip, and its link is named by it', async () => {
  layOutText({ cut: true })
  await renderShell({ name: LONG_NAME })
  const company = companyLink(new RegExp(LONG_NAME))

  fireEvent.focus(company)

  expect((await screen.findByRole('tooltip')).textContent).toBe(LONG_NAME)
})

it('@id:companies-92-9 a company name that fits shows no tooltip', async () => {
  layOutText({ cut: false })
  await renderShell()
  const company = companyLink(/Northwind Logistics/)

  fireEvent.focus(company)

  expect(screen.queryByRole('tooltip')).toBeNull()
})

it('@id:companies-92-1 the company link carries the name in its own direction and the role', async () => {
  await renderShell({ name: 'شركة الشمال' })
  const company = companyLink(/شركة الشمال/)

  expect(company.getAttribute('href')).toBe('/companies')
  expect(company.textContent).toContain('Propietario')
  expect(within(company).getByText('شركة الشمال').getAttribute('dir')).toBe('auto')
})

it('@id:companies-92-9 in the open sidebar the user button shows a tooltip only when its name is cut', async () => {
  layOutText({ cut: false })
  await renderShell({ user: <UserButton avatar={null} name="Ana" email="ana@northwind.test" /> })
  fireEvent.focus(screen.getByRole('button', { name: /Ana/ }))
  expect(screen.queryByRole('tooltip')).toBeNull()
})

it('@id:companies-92-9 a cut user name shows whole in a tooltip', async () => {
  layOutText({ cut: true })
  await renderShell({
    user: <UserButton avatar={null} name={LONG_NAME} email="ana@northwind.test" />,
  })

  fireEvent.focus(screen.getByRole('button', { name: new RegExp(LONG_NAME) }))

  expect((await screen.findByRole('tooltip')).textContent).toBe(LONG_NAME)
})
