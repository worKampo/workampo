import { act, fireEvent, render, screen } from '@testing-library/react'
import { createRef } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { AutoFieldResult } from '../auto-field/auto-field.types'
import { AutoSelect, type AutoSelectHandle } from './auto-pick.auto-select'

// Ticket #548: someone else changed the value while another was being chosen.

const NOTICE = 'Alguien lo ha cambiado mientras editabas'
const CONFLICT: AutoFieldResult = { status: 'conflict', theirs: 'pastizal', notice: NOTICE }
const OPTIONS = [
  { key: 'nave', label: 'Nave' },
  { key: 'corral', label: 'Corral' },
  { key: 'pastizal', label: 'Pastizal' },
  { key: 'bosque', label: 'Bosque' },
]

const flush = () => act(async () => {})
const select = () => screen.getByRole<HTMLSelectElement>('combobox', { name: 'Tipo' })
const choose = (value: string) => fireEvent.change(select(), { target: { value } })

function open(
  onSave: (value: string) => Promise<AutoFieldResult> | AutoFieldResult,
  { compact = false } = {},
) {
  const handle = createRef<AutoSelectHandle>()
  const props = {
    label: 'Tipo',
    options: OPTIONS,
    onSave,
    handle,
    compact,
    labels: { saved: 'Guardado' },
  }
  const { rerender } = render(<AutoSelect {...props} value="nave" />)

  return { handle, pass: (value: string) => rerender(<AutoSelect {...props} value={value} />) }
}

describe('a select someone else changed meanwhile', () => {
  it.each([false, true])(
    '@id:companies-548-7 shows theirs with the notice, until the next choice (compact: %s)',
    async (compact) => {
      const onSave = vi.fn().mockResolvedValueOnce(CONFLICT).mockResolvedValue({ status: 'saved' })
      const { pass } = open(onSave, { compact })

      choose('corral')
      pass('pastizal')
      await flush()

      expect(select().value).toBe('pastizal')
      const notice = screen.getByText(NOTICE)
      expect(notice.getAttribute('aria-live')).toBe('polite')
      expect(select().getAttribute('aria-describedby')).toContain(notice.id)
      expect(screen.queryByText('Guardado')).toBeNull()

      choose('corral')
      expect(screen.queryByText(NOTICE)).toBeNull()
      await flush()
      expect(select().value).toBe('corral')
    },
  )

  it('@id:companies-548-7 a choice waiting behind the one that met it is not sent over theirs', async () => {
    let finish: (result: AutoFieldResult) => void = () => {}
    const onSave = vi.fn(() => new Promise<AutoFieldResult>((resolve) => (finish = resolve)))
    const { pass } = open(onSave)

    choose('corral')
    choose('nave')
    pass('pastizal')
    await act(async () => finish(CONFLICT))

    expect(onSave).toHaveBeenCalledTimes(1)
    expect(select().value).toBe('pastizal')
    expect(screen.getByText(NOTICE)).toBeTruthy()
  })

  it('@id:companies-548-7 tells its screen what it held before each choice, its own included', async () => {
    const from: (string | undefined)[] = []
    const { handle } = open(async () => {
      from.push(handle.current?.editedFrom())

      return { status: 'saved' }
    })

    choose('corral')
    choose('pastizal')
    await flush()

    expect(from).toEqual(['nave', 'corral'])
  })

  it('@id:companies-548-7 a choice that waited behind a failed one began where that one did, not at theirs', async () => {
    const from: (string | undefined)[] = []
    let fail = () => {}
    const { handle, pass } = open((value) => {
      from.push(handle.current?.editedFrom())
      if (value !== 'corral') return CONFLICT

      return new Promise<AutoFieldResult>((resolve) => (fail = () => resolve({ status: 'failed' })))
    })

    choose('corral')
    choose('bosque')
    pass('pastizal')
    await act(async () => fail())

    expect(from).toEqual(['nave', 'nave'])
  })
})
