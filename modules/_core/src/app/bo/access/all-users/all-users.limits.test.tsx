// @vitest-environment-options {"jsdom":{"url":"https://bo.test/"}}

import { cleanup, configure, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../web/_shared/i18n/i18n'
import { limitsApi } from '../../_shared/limits/limits.test-support'
import { renderBackoffice } from '../../_shared/testing/_shared/render-backoffice'

// The first visit downloads the lazy screen and its texts; under a busy check that is slow.
configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

afterEach(cleanup)

const pablo = {
  id: 'u2',
  altKey: 'PB1',
  name: 'Pablo Ruiz',
  email: 'pablo@example.com',
  company: null,
}

describe('Usuarios › Límites', () => {
  it('@id:companies-851-3 removing the exception from the record asks why, and the general one applies', async () => {
    const limits = limitsApi({
      path: '/api/users/u2',
      limitKey: 'core.max-owned',
      owner: { company: null, person: { id: 'u2', name: pablo.name, email: pablo.email } },
      general: 3,
      used: 4,
      exception: 10,
    })
    renderBackoffice({
      path: '/users?user=PB1',
      answer: (request) => {
        const { pathname } = new URL(request.url)
        if (pathname === '/api/me')
          return Response.json({ id: 's1', email: 'ana@example.com', name: 'Ana', role: 'support' })
        if (pathname === '/api/users')
          return Response.json({
            items: [{ ...pablo, companies: 0 }],
            total: 1,
            counts: {},
            companies: [],
          })
        if (pathname === '/api/users/PB1')
          return Response.json({
            ...pablo,
            language: null,
            createdAt: '2026-10-28T10:00:00.000Z',
            companies: [],
          })

        if (pathname === '/api/users/u2/history')
          return Response.json({
            items: limits.sent.map(() => ({
              id: 'h1',
              at: '2026-11-02T10:00:00.000Z',
              by: 'Ana',
              reason: 'Ya no hace falta',
              setting: { key: 'core.max-owned', step: { kind: 'removed', before: 10 } },
            })),
          })

        return limits.answer(request) ?? Response.json({ status: 404 }, { status: 404 })
      },
    })
    const record = await screen.findByRole('dialog', { name: /Pablo Ruiz/ })
    expect(await within(record).findByRole('tab', { name: 'Empresas (0)' })).toBeTruthy()
    await userEvent.click(within(record).getByRole('tab', { name: /^Límites/ }))
    expect(await within(record).findByText('4 de 10')).toBeTruthy()
    const all = within(record).getByRole('link', { name: 'Ver en Configuración' })
    expect(all.getAttribute('href')).toBe('/settings')

    await userEvent.click(within(record).getByRole('button', { name: /^Quitar la excepción…/ }))
    const dialog = await screen.findByRole('alertdialog')
    const remove = within(dialog).getByRole('button', { name: 'Quitar' }) as HTMLButtonElement
    expect(remove.disabled).toBe(true)
    await userEvent.type(
      within(dialog).getByRole('textbox', { name: 'Motivo' }),
      'Ya no hace falta',
    )
    await userEvent.click(remove)

    expect(await screen.findByText('Pablo Ruiz vuelve al límite general')).toBeTruthy()
    // It keeps the four it has, over the general figure.
    expect(await within(record).findByText('4 de 3')).toBeTruthy()
    expect(limits.sent.map(({ path, body }) => ({ path, body }))).toEqual([
      {
        path: '/api/settings/x1/remove',
        body: { reason: 'Ya no hace falta', version: 1 },
      },
    ])

    await userEvent.click(within(record).getByRole('tab', { name: 'Historial' }))
    const entry = await within(record).findByRole('listitem')
    expect(entry.textContent).toContain('Quitó la excepción: 10.')
    expect(entry.textContent).toContain('Ana · Motivo: Ya no hace falta')
  })
})
