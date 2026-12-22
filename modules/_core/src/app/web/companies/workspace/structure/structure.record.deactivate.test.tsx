// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../_shared/i18n/i18n'
import { renderApp } from '../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../_shared/testing/_shared/warm-app'
import { NORTHWIND_TREE, structureApi } from './structure.page.test-support'

// Ticket #73: the risky button at the end of a unit's record.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

const open = (items = NORTHWIND_TREE) =>
  renderApp({ path: '/c/northwind/structure?unit=almacen', answer: structureApi({ items }) })

describe('the record of a unit', () => {
  const record = async (items = NORTHWIND_TREE) => {
    open(items)

    return await screen.findByRole('dialog', { name: 'Almacén Norte' })
  }

  it('@id:companies-73-13 ends with the risky button «Desactivar <name>…», which opens the dialog', async () => {
    const drawer = await record()

    await userEvent.click(within(drawer).getByRole('button', { name: 'Desactivar Almacén Norte…' }))

    expect(
      await screen.findByRole('alertdialog', { name: '¿Desactivar Almacén Norte?' }),
    ).toBeTruthy()
  })

  it('@id:companies-73-17 shows no risky button to whoever only reads', async () => {
    const read = NORTHWIND_TREE.map((unit) => ({ ...unit, manage: false, manageInside: false }))

    const drawer = await record(read)

    expect(within(drawer).queryByRole('button', { name: /^Desactivar/ })).toBeNull()
  })
})
