import { QueryClientProvider, useMutation, useQuery } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { ApiError } from '#app/use-cases/_shared/api-error/api-error'
import { createQueryClient } from '#app/use-cases/_shared/query-client/query-client'
import { initI18n } from '../../i18n/i18n'
import { ToastProvider } from '../../toast/toast'
import { ForbiddenActionWatch } from './forbidden-action-watch'

// Ticket #103: an action answered 403, on a screen and inside a drawer-like form.

beforeAll(async () => {
  await initI18n(['es-ES'])
})

afterEach(cleanup)

const TOAST = 'No tienes permiso para hacer esto. Puede que tu acceso haya cambiado.'
// jsdom keeps a popover closed (hidden) without the popover API.
const HIDDEN = { hidden: true }

// A screen with a field and a «Guardar» button that exists while the person may save; the API answers
// `canSave` false (the role changed) after the first read, and the action then answers `status`.
function Screen({ status = 403 }: { status?: number }) {
  const access = useQuery({
    queryKey: ['access'],
    queryFn: () => Promise.resolve(accessNow.canSave),
  })
  const save = useMutation({
    mutationFn: () => {
      accessNow.canSave = false
      return Promise.reject(new ApiError({ code: 'unknown', status }))
    },
  })

  return (
    <form>
      <label>
        Nombre
        <input defaultValue="" />
      </label>
      {access.data && (
        <button type="button" onClick={() => save.mutate()}>
          Guardar
        </button>
      )}
    </form>
  )
}
const accessNow = { canSave: true }

function renderScreen(status?: number) {
  accessNow.canSave = true
  render(
    <QueryProvider>
      <ToastProvider>
        <ForbiddenActionWatch />
        <Screen {...(status !== undefined && { status })} />
      </ToastProvider>
    </QueryProvider>,
  )
}

const client = createQueryClient()
function QueryProvider({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

describe('an action the API answers 403', () => {
  it('@id:companies-103-6 says so, stays on the screen and refreshes it without the button', async () => {
    client.clear()
    renderScreen()
    await userEvent.type(await screen.findByLabelText('Nombre'), 'Almacén Este')
    await userEvent.click(await screen.findByRole('button', { name: 'Guardar' }))

    expect((await screen.findByRole('alert', HIDDEN)).textContent).toContain(TOAST)
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Guardar' })).toBeNull())
    // Still the same screen, with what was written.
    expect((screen.getByLabelText('Nombre') as HTMLInputElement).value).toBe('Almacén Este')
  })

  it('@id:companies-103-7 inside an open form the written text is kept and only the save button goes', async () => {
    client.clear()
    renderScreen()
    await userEvent.type(await screen.findByLabelText('Nombre'), 'Cambio sin guardar')
    await userEvent.click(await screen.findByRole('button', { name: 'Guardar' }))

    await screen.findByRole('alert', HIDDEN)
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Guardar' })).toBeNull())
    expect((screen.getByLabelText('Nombre') as HTMLInputElement).value).toBe('Cambio sin guardar')
  })

  it('any other failure of an action does not show the 403 notice', async () => {
    client.clear()
    renderScreen(500)
    await userEvent.click(await screen.findByRole('button', { name: 'Guardar' }))

    await waitFor(() => expect(screen.queryByRole('alert', HIDDEN)).toBeNull())
  })
})
