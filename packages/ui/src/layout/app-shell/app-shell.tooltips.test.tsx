import { act, cleanup, fireEvent, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { UserButton } from './items/_shared/user-button'
import { ABOUT, companyLink, layOutText } from './test-support/_shared/fixtures.test-support'
import { renderShell } from './test-support/_shared/render.test-support'

const LONG_NAME = 'Cooperativa de Transportes y Logística del Noroeste Peninsular, Sociedad Anónima'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

// Ticket #446: the company's tooltip always reads «name · role», cut or not.
it('@id:companies-92-9 a cut company name is read whole in its tooltip, with the role', async () => {
  layOutText({ cut: true })
  renderShell({ name: LONG_NAME })
  const company = companyLink(new RegExp(LONG_NAME))

  fireEvent.focus(company)

  expect((await screen.findByRole('tooltip')).textContent).toBe(`${LONG_NAME} · Propietario`)
})

it('@id:companies-92-9 a company name that fits still has its tooltip, with the role', async () => {
  layOutText({ cut: false })
  renderShell()
  const company = companyLink(/Northwind Logistics/)

  fireEvent.focus(company)

  expect((await screen.findByRole('tooltip')).textContent).toBe('Northwind Logistics · Propietario')
})

it('@id:companies-92-9 in the open sidebar the user button shows a tooltip only when its name is cut', async () => {
  layOutText({ cut: false })
  renderShell({ user: <UserButton avatar={null} name="Ana" email="ana@northwind.test" /> })
  fireEvent.focus(screen.getByRole('button', { name: /Ana/ }))
  expect(screen.queryByRole('tooltip')).toBeNull()
})

it('@id:companies-92-9 a cut user name shows whole in a tooltip', async () => {
  layOutText({ cut: true })
  renderShell({
    user: <UserButton avatar={null} name={LONG_NAME} email="ana@northwind.test" />,
  })

  fireEvent.focus(screen.getByRole('button', { name: new RegExp(LONG_NAME) }))

  expect((await screen.findByRole('tooltip')).textContent).toBe(LONG_NAME)
})

it('@id:companies-446-4 the ⓘ has its tooltip on the sidebar, and none in the side menu, where it would take the Esc that closes it', async () => {
  renderShell()
  fireEvent.focus(screen.getByRole('button', { name: ABOUT }))
  expect((await screen.findByRole('tooltip')).textContent).toBe(ABOUT)
  cleanup()

  renderShell()
  fireEvent.click(screen.getByRole('button', { name: 'Abrir menú' }))
  const dialog = await screen.findByRole('dialog', { name: 'Menú' })
  const about = within(dialog).getByRole('button', { name: ABOUT })
  act(() => about.focus())
  fireEvent.pointerMove(about, { pointerType: 'mouse' })

  expect(screen.queryByRole('tooltip')).toBeNull()
})
