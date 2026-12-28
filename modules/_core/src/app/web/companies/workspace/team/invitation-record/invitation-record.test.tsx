// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { act, cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { initI18n } from '../../../../_shared/i18n/i18n'
import { problem, renderApp } from '../../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../../_shared/testing/_shared/warm-app'
import {
  ANA,
  INVITED,
  inDays,
  invitationOf,
  notMember,
  offline,
  recordOf,
  teamApi,
} from '../team.page.test-support'

// Ticket #411: the record of someone invited who has not joined yet.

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

function clipboard(writeText = vi.fn(async (_: string) => {})) {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
  return writeText
}

type Answer = (path: string) => Response | Promise<Response>

async function openRecord(answer: Answer = () => Response.json(invitationOf('eva'))) {
  const rendered = renderApp({
    path: '/c/northwind/team?invitation=code-eva',
    answer: teamApi({
      items: [INVITED],
      people: { 'u-Ana': () => Response.json(recordOf('Ana')) },
      invitations: answer,
    }),
  })
  const record = within(await screen.findByRole('dialog', { name: 'eva@example.com' }))

  return { ...rendered, record }
}

describe('the record of an invitation', () => {
  it('@id:companies-411-35 says who invited them, how long it has left, its accesses, and gives its link', async () => {
    const writeText = clipboard()
    const { record } = await openRecord()

    expect(await record.findByText('Invitado por')).toBeTruthy()
    expect(record.getByRole('link', { name: 'Ana' })).toBeTruthy()
    expect(record.getByText('hace 3 días')).toBeTruthy()
    expect(record.getByText('Caduca en 7 días')).toBeTruthy()
    expect(record.getByText('Miembro')).toBeTruthy()
    expect(record.getByText('Sede Norte')).toBeTruthy()

    await userEvent.click(record.getByRole('button', { name: 'Copiar enlace de invitación' }))
    expect(writeText).toHaveBeenCalledWith('https://app.test/invite/link-of-eva')
    expect(await screen.findByText('Enlace de invitación copiado')).toBeTruthy()
  })

  it('@id:companies-685-3 has no tabs: the invitation and what it gives, one after the other', async () => {
    const { record } = await openRecord()

    expect(await record.findByRole('region', { name: 'Invitación' })).toBeTruthy()
    expect(record.getByRole('region', { name: 'Entrará con' })).toBeTruthy()
    expect(record.queryByRole('tab')).toBeNull()
  })

  it('the name of who invited them goes to that person, in its place', async () => {
    const { record, router } = await openRecord()

    await userEvent.click(await record.findByRole('link', { name: 'Ana' }))

    expect(await screen.findByRole('dialog', { name: 'Ana' })).toBeTruthy()
    expect(router.state.location.search).toMatchObject({ member: 'u-Ana' })
    expect(router.state.location.search).not.toHaveProperty('invitation')
  })

  it('without who invited them, that name is not said', async () => {
    const { record } = await openRecord(() =>
      Response.json(invitationOf('eva', { invitedBy: null })),
    )

    expect(await record.findByText('Hace 3 días')).toBeTruthy()
    expect(record.queryByText('Invitado por')).toBeNull()
  })

  it('@id:companies-411-8 an expired link is not copied; renewed, it has its days and its link', async () => {
    clipboard()
    const { record } = await openRecord((path) =>
      path.endsWith('/renew')
        ? Response.json(invitationOf('eva'))
        : Response.json(invitationOf('eva', { expiresAt: inDays(-1) })),
    )
    expect(await record.findByText('Caducada')).toBeTruthy()
    expect(record.queryByRole('button', { name: 'Copiar enlace de invitación' })).toBeNull()

    await userEvent.click(record.getByRole('button', { name: 'Renovar enlace' }))

    expect(await record.findByText('Caduca en 7 días')).toBeTruthy()
    expect(record.getByRole('button', { name: 'Copiar enlace de invitación' })).toBeTruthy()
  })

  it('@id:companies-411-4 is cancelled from its end, and closes', async () => {
    const { record, router } = await openRecord((path) =>
      path.endsWith('/cancel')
        ? new Response(null, { status: 204 })
        : Response.json(invitationOf('eva')),
    )
    await userEvent.click(await record.findByRole('button', { name: 'Cancelar invitación' }))
    const dialog = within(await screen.findByRole('alertdialog'))
    await userEvent.click(dialog.getByRole('button', { name: 'Cancelar invitación' }))

    expect(await screen.findByText('Invitación cancelada')).toBeTruthy()
    await waitFor(() => expect(router.state.location.search).not.toHaveProperty('invitation'))
  })

  it('one that is not there says so', async () => {
    renderApp({
      path: '/c/northwind/team?invitation=another',
      answer: teamApi({ items: [INVITED], invitations: notMember }),
    })

    expect(await screen.findByText('Error 404')).toBeTruthy()
  })

  it('a failure is of the record alone and can be tried again', async () => {
    let fails = true
    const { record } = await openRecord(() =>
      fails ? problem({ status: 400, code: 'api.x' }) : Response.json(invitationOf('eva')),
    )
    expect(await record.findByText('No se ha podido cargar la invitación.')).toBeTruthy()
    fails = false

    record.getByRole('button', { name: 'Reintentar' }).focus()
    await userEvent.keyboard('{Enter}')

    expect(await record.findByText('Caduca en 7 días')).toBeTruthy()
    // Ticket #729: «Reintentar» is gone, and the focus goes on from the invitation.
    expect(document.activeElement).toBe(record.getByRole('region', { name: 'Invitación' }))
  })

  it('cancelled by its address, with its row in no page of the list, closes too', async () => {
    const { router } = renderApp({
      path: '/c/northwind/team?invitation=code-eva',
      answer: teamApi({
        items: [ANA],
        invitations: (path) =>
          path.endsWith('/cancel')
            ? new Response(null, { status: 204 })
            : Response.json(invitationOf('eva')),
      }),
    })
    await userEvent.click(await screen.findByRole('button', { name: 'Cancelar invitación' }))
    const dialog = within(await screen.findByRole('alertdialog'))
    await userEvent.click(dialog.getByRole('button', { name: 'Cancelar invitación' }))

    await waitFor(() => expect(router.state.location.search).not.toHaveProperty('invitation'))
  })

  it('renewed with its answer lost, it asks which link it has now', async () => {
    const writeText = clipboard()
    let link = 'https://app.test/invite/first'
    const { record } = await openRecord((path) => {
      if (!path.endsWith('/renew')) return Response.json(invitationOf('eva', { link }))
      link = 'https://app.test/invite/second'
      return offline()
    })
    await userEvent.click(await record.findByRole('button', { name: 'Renovar enlace' }))
    await screen.findByText(/^Sin conexión/)

    await waitFor(async () => {
      await userEvent.click(record.getByRole('button', { name: 'Copiar enlace de invitación' }))
      expect(writeText).toHaveBeenLastCalledWith('https://app.test/invite/second')
    })
  })

  it('a read that began before renewing does not bring back the last link', async () => {
    const writeText = clipboard()
    const late = Promise.withResolvers<Response>()
    let reads = 0
    const { record } = await openRecord((path) => {
      if (path.endsWith('/renew'))
        return Response.json(invitationOf('eva', { link: 'https://app.test/invite/second' }))
      reads += 1
      return reads === 1 ? Response.json(invitationOf('eva')) : late.promise
    })
    const renew = await record.findByRole('button', { name: 'Renovar enlace' })
    window.dispatchEvent(new Event('visibilitychange'))
    await waitFor(() => expect(reads).toBe(2))
    await userEvent.click(renew)
    await screen.findByText(/^Enlace nuevo copiado/)

    late.resolve(Response.json(invitationOf('eva')))
    await new Promise((done) => setTimeout(done, 50))

    await userEvent.click(record.getByRole('button', { name: 'Copiar enlace de invitación' }))
    expect(writeText).toHaveBeenLastCalledWith('https://app.test/invite/second')
  })

  it('the answer about another record that is gone leaves this one open', async () => {
    const late = Promise.withResolvers<Response>()
    const { record, router } = await openRecord((path) => {
      if (path.endsWith('/renew')) return late.promise
      return Response.json(invitationOf(path.includes('tom') ? 'tom' : 'eva'))
    })
    await userEvent.click(await record.findByRole('button', { name: 'Renovar enlace' }))
    await act(() => router.navigate({ to: '.', search: { invitation: 'code-tom' } as never }))
    await screen.findByRole('dialog', { name: 'tom@example.com' })

    late.resolve(notMember())

    expect(await screen.findByText(/^Esta invitación ya no está pendiente/)).toBeTruthy()
    expect(router.state.location.search).toMatchObject({ invitation: 'code-tom' })
  })

  it('opened while it is being renewed from its row, it is read all the same', async () => {
    clipboard()
    const [renewed, first] = [Promise.withResolvers<Response>(), Promise.withResolvers<Response>()]
    let reads = 0
    renderApp({
      path: '/c/northwind/team',
      answer: teamApi({
        items: [INVITED],
        invitations: (path) => {
          if (path.endsWith('/renew')) return renewed.promise
          reads += 1
          return reads === 1 ? first.promise : Response.json(invitationOf('eva'))
        },
      }),
    })
    await userEvent.click(
      await screen.findByRole('button', { name: 'Acciones de eva@example.com' }),
    )
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Renovar enlace' }))
    await userEvent.click(screen.getByRole('link', { name: 'eva@example.com' }))
    const record = within(await screen.findByRole('dialog', { name: 'eva@example.com' }))
    await waitFor(() => expect(reads).toBe(1))

    renewed.resolve(Response.json(invitationOf('eva')))

    expect(await record.findByText('Caduca en 7 días')).toBeTruthy()
  })

  it('its link stops being offered as it expires with the record open', async () => {
    const soon = new Date(Date.now() + 1500).toISOString()
    const { record } = await openRecord(() =>
      Response.json(invitationOf('eva', { expiresAt: soon })),
    )
    expect(await record.findByRole('button', { name: 'Copiar enlace de invitación' })).toBeTruthy()

    expect(await record.findByText('Caducada')).toBeTruthy()
    expect(record.queryByRole('button', { name: 'Copiar enlace de invitación' })).toBeNull()
  })
})
