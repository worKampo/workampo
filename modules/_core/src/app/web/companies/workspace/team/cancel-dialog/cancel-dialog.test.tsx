// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { initI18n } from '../../../../_shared/i18n/i18n'
import { problem, renderApp } from '../../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../../_shared/testing/_shared/warm-app'
import { ANA, INVITED, notMember, offline, teamApi } from '../team.page.test-support'

// Ticket #411: cancelling an invitation, after a question.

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

async function askFromRow(cancel: () => Response, others: Record<string, unknown>[] = [ANA]) {
  let items: Record<string, unknown>[] = [...others, INVITED]
  const asked: string[] = []
  const rendered = renderApp({
    path: '/c/northwind/team',
    answer: teamApi({
      list: () => Response.json({ items, total: items.length, counts: { role: {}, state: {} } }),
      invitations: (path) => {
        asked.push(path)
        const response = cancel()
        if (response.ok || response.status === 404) items = others
        return response
      },
    }),
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Acciones de eva@example.com' }))
  await userEvent.click(await screen.findByRole('menuitem', { name: 'Cancelar invitación' }))
  const dialog = within(
    await screen.findByRole('alertdialog', {
      name: '¿Cancelar la invitación de eva@example.com?',
    }),
  )

  return { ...rendered, asked, dialog }
}
const confirm = (dialog: ReturnType<typeof within>) =>
  userEvent.click(dialog.getByRole('button', { name: 'Cancelar invitación' }))
const isGone = () =>
  waitFor(() => expect(screen.queryByRole('link', { name: 'eva@example.com' })).toBeNull())

describe('cancelling an invitation', () => {
  it('@id:companies-411-4 asks first, and once cancelled it leaves the list', async () => {
    const { asked, dialog } = await askFromRow(() => new Response(null, { status: 204 }))
    expect(asked).toEqual([])

    await confirm(dialog)

    expect(await screen.findByText('Invitación cancelada')).toBeTruthy()
    expect(asked).toEqual(['/i-eva/cancel'])
    expect(screen.queryByRole('alertdialog')).toBeNull()
    await isGone()
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Ana' })),
    )
  })

  it('with no row left the focus goes to the title', async () => {
    const { dialog } = await askFromRow(() => new Response(null, { status: 204 }), [])

    await confirm(dialog)

    await isGone()
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 })),
    )
  })

  it('«No cancelar» changes nothing', async () => {
    const { asked, dialog } = await askFromRow(notMember)

    await userEvent.click(dialog.getByRole('button', { name: 'No cancelar' }))

    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(asked).toEqual([])
    expect(screen.getByRole('link', { name: 'eva@example.com' })).toBeTruthy()
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Acciones de eva@example.com' }),
      ),
    )
  })

  it('without connection it says so and stays open to try again', async () => {
    const { dialog } = await askFromRow(offline)

    await confirm(dialog)

    expect(await screen.findByText('Sin conexión: no se ha cancelado la invitación.')).toBeTruthy()
    expect(screen.getByRole('alertdialog')).toBeTruthy()
  })

  it('one accepted or cancelled meanwhile closes the question and says it', async () => {
    const { dialog } = await askFromRow(notMember)

    await confirm(dialog)

    expect(
      await screen.findByText('Esta invitación ya no está pendiente: la han aceptado o cancelado.'),
    ).toBeTruthy()
    expect(screen.queryByRole('alertdialog')).toBeNull()
    await isGone()
  })

  it('any other refusal is said with the question still open', async () => {
    const { dialog } = await askFromRow(() =>
      problem({ status: 429, code: 'api.too_many_changes' }),
    )

    await confirm(dialog)

    expect(await screen.findByText(/demasiados cambios/i)).toBeTruthy()
    expect(screen.getByRole('alertdialog')).toBeTruthy()
  })
})
