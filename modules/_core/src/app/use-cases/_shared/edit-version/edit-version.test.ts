import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api-error/api-error'
import { EditConflict, saveOnVersion } from './edit-version'

// Ticket 548: what the app does with the version of a row, whatever the datum.

type Row = { name: string; kind: string; version: number }

const stale = () => new ApiError({ status: 409, code: 'companies.stale_version' })

// A server with `there` and an app that still holds `held`; sending on an older version is refused.
function setup({ held, there }: { held: Row; there: Row }) {
  let cached = held
  const refresh = vi.fn(async () => {
    cached = { ...there }
  })
  const send = vi.fn(async (version: number | undefined) => {
    if (version !== undefined && version !== there.version) throw stale()
    return 'saved'
  })
  const rename = (from: string | null, mine: string) =>
    saveOnVersion({
      row: () => cached,
      refresh,
      edited: { shown: (row) => row.name, from, mine },
      send,
    })

  return { refresh, send, rename }
}

const first: Row = { name: 'Norte', kind: 'Sede', version: 1 }

describe('saveOnVersion', () => {
  it('sends the version the app holds', async () => {
    const { rename, send, refresh } = setup({ held: first, there: first })

    await expect(rename('Norte', 'Finca')).resolves.toBe('saved')

    expect(send.mock.calls).toEqual([[1]])
    expect(refresh).not.toHaveBeenCalled()
  })

  it('@id:companies-548-1 another datum changed: it reads again and sends it by itself', async () => {
    const { rename, send } = setup({ held: first, there: { ...first, kind: 'Área', version: 2 } })

    await expect(rename('Norte', 'Finca')).resolves.toBe('saved')

    expect(send.mock.calls).toEqual([[1], [2]])
  })

  it('@id:companies-548-2 the same datum changed: a conflict with what is there now', async () => {
    const { rename, send } = setup({
      held: first,
      there: { ...first, name: 'Norte 2', version: 2 },
    })

    const error = await rename('Norte', 'Finca').catch((reason: unknown) => reason)

    expect(error).toBeInstanceOf(EditConflict)
    expect(error).toMatchObject({ theirs: 'Norte 2' })
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('@id:companies-548-2 already read while it was being edited: a conflict without sending it', async () => {
    const changed = { ...first, name: 'Norte 2', version: 2 }
    const { rename, send } = setup({ held: changed, there: changed })

    await expect(rename('Norte', 'Finca')).rejects.toBeInstanceOf(EditConflict)

    expect(send).not.toHaveBeenCalled()
  })

  it('both put the same: it is sent, and the API says nothing changed', async () => {
    const changed = { ...first, name: 'Finca', version: 2 }
    const { rename } = setup({ held: first, there: changed })

    await expect(rename('Norte', 'Finca')).resolves.toBe('saved')
  })

  it('@id:companies-548-5 after undoing one’s own change there is nothing to compare with', async () => {
    const { rename } = setup({ held: first, there: { ...first, name: 'Antes', version: 2 } })

    await expect(rename(null, 'Finca')).resolves.toBe('saved')
  })

  it('any other refusal is told as it came, and it does not go on for ever', async () => {
    const taken = new ApiError({ status: 409, code: 'companies.unit_name_taken' })
    const row = () => first
    const refresh = async () => {}

    await expect(saveOnVersion({ row, refresh, send: () => Promise.reject(taken) })).rejects.toBe(
      taken,
    )
    const send = vi.fn(() => Promise.reject(stale()))
    await expect(saveOnVersion({ row, refresh, send })).rejects.toMatchObject({
      code: 'companies.stale_version',
    })
    expect(send).toHaveBeenCalledTimes(4)
  })
})
