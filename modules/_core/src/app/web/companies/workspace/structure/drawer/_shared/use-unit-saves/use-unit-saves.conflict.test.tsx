// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../../../../_shared/i18n/i18n'
import { problem, renderApp } from '../../../../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../../../../_shared/testing/_shared/warm-app'
import { NORTHWIND_TREE, structureApi } from '../../../structure.page.test-support'

// Ticket 548: two people change the same unit. The API here keeps a version as the real one does, and `someone` is the
// other person, whose change the page does not know of until it reads again.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

const HIDDEN = { hidden: true }
const NOTICE =
  'Alguien ha puesto «Norte 2» mientras editabas. Guarda para dejar lo tuyo o descarta para quedarte con lo suyo.'

type Datum = { name?: string; kind?: string }

// `undoing`: what the undo waits for, once it is written, before it answers. `failures`: how many undos fail first.
async function openUnit(undoing?: Promise<void>, { failures = 0 } = {}) {
  let failing = failures
  const items = NORTHWIND_TREE.map((unit) => ({ ...unit, version: 1 })) as typeof NORTHWIND_TREE
  const unit = items.find(({ id }) => id === 'almacen') as Record<string, unknown>
  const list = structureApi({ items })
  const write = (change: Datum) =>
    Object.assign(unit, change, { version: Number(unit.version) + 1 })
  const sent: unknown[] = []
  const before: Datum[] = []
  renderApp({
    path: '/c/northwind/structure?unit=almacen',
    answer: async (request) => {
      if (new URL(request.url).pathname.endsWith('/undo')) {
        if (failing-- > 0) return problem({ status: 500, code: 'api.internal' })
        write(before.at(-1) ?? {})
        await undoing
        return Response.json({ id: 'undo' })
      }
      if (request.method !== 'PATCH') return list(request)
      const { version, ...change } = (await request.json()) as Datum & { version?: number }
      sent.push({ version, ...change })
      if (version !== unit.version) return problem({ status: 409, code: 'companies.stale_version' })
      before.push({ name: String(unit.name) })
      write(change)
      const action = change.name ? 'core.units.renamed' : 'core.units.kind_changed'

      return Response.json({ ...unit, changes: [{ id: 'c1', action }] })
    },
  })
  const drawer = await screen.findByRole('dialog', { name: 'Almacén Norte' })
  const name = within(drawer).getByRole<HTMLInputElement>('textbox', { name: 'Nombre' })

  return {
    unit,
    sent,
    drawer,
    name,
    kind: within(drawer).getByRole<HTMLInputElement>('combobox', { name: 'Tipo' }),
    someone: write,
    rename: async (to: string) => {
      await userEvent.clear(name)
      await userEvent.type(name, to)
    },
  }
}

describe('two people changing one unit', () => {
  it('@id:companies-548-1 different data: both are saved and nobody sees a notice', async () => {
    const { unit, sent, someone, rename } = await openUnit()
    someone({ kind: 'team' })

    await rename('Finca Norte{Enter}')

    await screen.findByText('Nombre guardado')
    expect(unit).toMatchObject({ name: 'Finca Norte', kind: 'team', version: 3 })
    expect(sent).toEqual([
      { name: 'Finca Norte', version: 1 },
      { name: 'Finca Norte', version: 2 },
    ])
    expect(screen.queryByText(/^Alguien/)).toBeNull()
  })

  it('@id:companies-548-2 the same datum: the field keeps mine and says what there is now; Enter again saves mine', async () => {
    const { unit, name, someone, rename } = await openUnit()
    someone({ name: 'Norte 2' })

    await rename('Finca Norte{Enter}')

    await screen.findByText(NOTICE)
    expect(name.value).toBe('Finca Norte')
    expect(unit.name).toBe('Norte 2')
    expect(screen.queryByText('Nombre guardado')).toBeNull()

    await userEvent.type(name, '{Enter}')

    await screen.findByText('Nombre guardado')
    expect(unit.name).toBe('Finca Norte')
    expect(screen.queryByText(NOTICE)).toBeNull()
  })

  it('@id:companies-548-3 changed once more when saving mine: it says it again', async () => {
    const { unit, name, someone, rename } = await openUnit()
    someone({ name: 'Norte 2' })
    await rename('Finca Norte{Enter}')
    await screen.findByText(NOTICE)
    someone({ name: 'Norte 3' })

    await userEvent.type(name, '{Enter}')

    await screen.findByText(/^Alguien ha puesto «Norte 3»/)
    expect(unit.name).toBe('Norte 3')
  })

  it('@id:companies-548-4 leaving the field saves nothing, and ✕ leaves theirs', async () => {
    const { unit, drawer, name, someone, rename } = await openUnit()
    someone({ name: 'Norte 2' })
    await rename('Finca Norte{Enter}')
    await screen.findByText(NOTICE)

    await userEvent.tab()

    expect(screen.getByText(NOTICE)).toBeTruthy()
    expect(name.value).toBe('Finca Norte')
    await userEvent.click(within(drawer).getByRole('button', { name: 'Dejar lo suyo' }))
    expect(name.value).toBe('Norte 2')
    expect(screen.queryByText(NOTICE)).toBeNull()
    expect(unit).toMatchObject({ name: 'Norte 2', version: 2 })
  })

  it('@id:companies-548-5 two quick changes of one person: both saved, each with the version of the one before', async () => {
    const { unit, sent, kind, rename } = await openUnit()

    await rename('Finca Norte')
    await userEvent.clear(kind)
    await userEvent.type(kind, 'Zona{Enter}')

    await waitFor(() => expect(unit).toMatchObject({ name: 'Finca Norte', kind: 'Zona' }))
    expect(sent).toEqual([
      { name: 'Finca Norte', version: 1 },
      { kind: 'Zona', version: 2 },
    ])
    expect(screen.queryByText(/^Alguien/)).toBeNull()
  })

  it('@id:companies-548-5 a change right after undoing one’s own is no conflict', async () => {
    const { unit, rename } = await openUnit()
    await rename('Finca Norte{Enter}')
    await userEvent.click(await screen.findByRole('button', { name: 'Deshacer', ...HIDDEN }))

    await rename('Finca Sur{Enter}')

    await waitFor(() => expect(unit.name).toBe('Finca Sur'))
    expect(screen.queryByText(/^Alguien/)).toBeNull()
  })

  it('@id:companies-548-5 a change made while the undo is tried again waits for it too', async () => {
    let finishUndo = () => {}
    const undoing = new Promise<void>((resolve) => (finishUndo = resolve))
    const { unit, sent, rename } = await openUnit(undoing, { failures: 1 })
    await rename('Finca Norte{Enter}')
    await userEvent.click(await screen.findByRole('button', { name: 'Deshacer', ...HIDDEN }))
    await userEvent.click(await screen.findByRole('button', { name: 'Reintentar', ...HIDDEN }))

    await rename('Finca Sur{Enter}')
    expect(sent).toHaveLength(1)
    finishUndo()

    await waitFor(() => expect(unit.name).toBe('Finca Sur'))
    expect(screen.queryByText(/^Alguien/)).toBeNull()
  })

  it('@id:companies-548-2 typed while undoing one’s own, and then someone changes it: it says it too', async () => {
    let finishUndo = () => {}
    const undoing = new Promise<void>((resolve) => (finishUndo = resolve))
    const { unit, name, someone, rename } = await openUnit(undoing)
    await rename('Finca Norte{Enter}')
    await userEvent.click(await screen.findByRole('button', { name: 'Deshacer', ...HIDDEN }))
    await rename('Finca Sur')
    finishUndo()
    await screen.findByText('Cambio deshecho')
    someone({ name: 'Norte 2' })

    await userEvent.type(name, '{Enter}')

    await screen.findByText(NOTICE)
    expect(name.value).toBe('Finca Sur')
    expect(unit.name).toBe('Norte 2')
  })
})
