import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AutoPickResult } from './test-support/planned.test-support'
import { loadAutoPick } from './test-support/planned.test-support'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const LABELS = { saved: 'Guardado' }
const LABEL = 'Tipo'
const OPTIONS = [
  { key: 'nave', label: 'Nave' },
  { key: 'corral', label: 'Corral' },
  { key: 'pastizal', label: 'Pastizal' },
]

type Save = (value: string) => Promise<AutoPickResult> | AutoPickResult

const flush = () => act(async () => {})
const saved = () => screen.queryByText(LABELS.saved)

describe('the controls that save themselves, saving attempts (ticket 542)', () => {
  it('starting another save takes the ✓ of the previous one away; only a saved answer shows it again', async () => {
    vi.useFakeTimers()
    const { AutoSelect } = await loadAutoPick()
    const onSave = vi
      .fn<Save>()
      .mockResolvedValueOnce({ status: 'saved' })
      .mockResolvedValueOnce({ status: 'ask' })
    render(
      <AutoSelect label={LABEL} value="nave" options={OPTIONS} onSave={onSave} labels={LABELS} />,
    )
    const select = screen.getByRole<HTMLSelectElement>('combobox', { name: LABEL })

    fireEvent.change(select, { target: { value: 'corral' } })
    await flush()
    expect(saved()).toBeTruthy()

    fireEvent.change(select, { target: { value: 'pastizal' } })
    await flush()

    expect(onSave).toHaveBeenCalledTimes(2)
    expect(saved()).toBeNull()
  })

  it('a value the screen passes while the save is in flight is not hidden by the saved one', async () => {
    let finish: (result: AutoPickResult) => void = () => {}
    const { AutoSelect } = await loadAutoPick()
    const onSave = vi.fn<Save>(() => new Promise<AutoPickResult>((resolve) => (finish = resolve)))
    const props = { label: LABEL, options: OPTIONS, onSave, labels: LABELS }
    const { rerender } = render(<AutoSelect {...props} value="nave" />)
    const select = screen.getByRole<HTMLSelectElement>('combobox', { name: LABEL })

    fireEvent.change(select, { target: { value: 'corral' } })
    rerender(<AutoSelect {...props} value="pastizal" />)
    await act(async () => finish({ status: 'saved' }))
    await flush()

    expect(select.value).toBe('pastizal')
  })

  it('the select keeps room at its end for the chevron and the ✓, so a long label never goes under them', async () => {
    const { AutoSelect } = await loadAutoPick()
    render(
      <AutoSelect
        label={LABEL}
        value="nave"
        options={OPTIONS}
        onSave={() => ({ status: 'saved' })}
        labels={LABELS}
      />,
    )

    // Tailwind orders pr-14 after the select's own pr-8, so it is the one that applies.
    expect(screen.getByRole('combobox', { name: LABEL }).classList.contains('pr-14')).toBe(true)
  })
})
