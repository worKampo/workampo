// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { initI18n } from '../../../_shared/i18n/i18n'
import { problem, renderApp } from '../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../_shared/testing/_shared/warm-app'
import { DELETED, entry, forbidden, person, recordsApi } from './history.page.test-support'

// Ticket #596: the card of a person of the history, from their avatar.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const AISHA = {
  userId: 'u-Luis',
  name: 'Luis',
  email: 'luis@example.com',
  status: 'active',
  roles: [
    { roleKey: 'admin', unit: { id: 'sn', name: 'Sede Norte', isRoot: false } },
    { roleKey: 'viewer', unit: { id: 'c1', name: 'Northwind Logistics', isRoot: true } },
  ],
}

async function openCard(over: Partial<Parameters<typeof recordsApi>[0]>, name = 'Resumen de Luis') {
  const asked: string[] = []
  const rendered = renderApp({
    path: '/c/northwind/history',
    answer: recordsApi({ items: [entry(1)], asked, ...over }),
  })
  const avatar = await screen.findByRole('button', { name })
  expect(asked).toEqual([])
  await userEvent.click(avatar)

  return { ...rendered, asked, avatar, card: await screen.findByRole('dialog', { name }) }
}

describe('the card of a person of the history', () => {
  it('@id:companies-596-6 says their roles, state and email, which it copies, and does not open the row', async () => {
    const { router, avatar, card, asked } = await openCard({ people: { 'u-Luis': AISHA } })

    expect(
      await within(card).findByText('Administrador · Sede Norte; Lector · toda la empresa'),
    ).toBeTruthy()
    expect(within(card).getByText('Activo')).toBeTruthy()
    const writeText = vi.fn(async () => {})
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    await userEvent.click(within(card).getByRole('button', { name: 'Copiar email' }))
    expect(writeText).toHaveBeenCalledWith('luis@example.com')
    expect(asked).toEqual(['/api/t/northwind/people/u-Luis'])

    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.activeElement).toBe(avatar)
    expect(router.state.location.search).not.toHaveProperty('entry')
  })

  it('@id:companies-410-11 «Ver en Equipo» goes to their record; who may not see them does not have it', async () => {
    const seen = await openCard({ people: { 'u-Luis': AISHA } })
    const link = await within(seen.card).findByRole('link', { name: 'Ver en Equipo' })
    expect(link.getAttribute('href')).toBe('/c/northwind/team?member=u-Luis')
    cleanup()

    const unseen = await openCard({ people: { 'u-Luis': forbidden } })
    await waitFor(() => expect(within(unseen.card).queryByRole('status')).toBeNull())
    expect(within(unseen.card).queryByRole('link')).toBeNull()
  })

  it('whoever may not see the people gets the name alone, with no notice', async () => {
    const { card } = await openCard({ people: { 'u-Luis': forbidden } })

    await waitFor(() => expect(within(card).queryByRole('status')).toBeNull())
    expect(card.textContent).toBe('LULuis')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('one who has just left is «Quitado», and a failure says so', async () => {
    const gone = await openCard({})
    expect(await within(gone.card).findByText('Quitado')).toBeTruthy()
    cleanup()

    const failed = await openCard({
      people: { 'u-Luis': () => problem({ status: 400, code: 'api.bad_request' }) },
    })
    expect(await within(failed.card).findByText(/No se han podido cargar sus datos/)).toBeTruthy()
  })

  it('@id:companies-596-7 who left is «Quitado» without asking; a deleted account has no card', async () => {
    const left = entry(1, { actor: { type: 'person', ...person('Pablo Ruiz', 'left') } })
    const { card, asked } = await openCard({ items: [left, DELETED] }, 'Resumen de Pablo Ruiz')

    expect(card.textContent).toBe('PRPablo RuizQuitado')
    expect(asked).toEqual([])
    const deleted = screen.getByText('Cuenta eliminada').closest('td') as HTMLElement
    expect(within(deleted).queryByRole('button')).toBeNull()
  })
})
