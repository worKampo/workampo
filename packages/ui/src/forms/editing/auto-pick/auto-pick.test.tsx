import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AutoPickResult } from '../_shared/planned.test-support'
import { loadAutoPick, loadEditSurface } from '../_shared/planned.test-support'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

// Ticket 542: the controls that save themselves (docs/design/components.md, "Control that saves itself").
const LABELS = { saved: 'Guardado' }
const LABEL = 'Tipo'
const OPTIONS = [
  { key: 'nave', label: 'Nave' },
  { key: 'corral', label: 'Corral' },
  { key: 'pastizal', label: 'Pastizal ñandú 北京' },
]

type Save<Value> = (value: Value) => Promise<AutoPickResult> | AutoPickResult

const flush = () => act(async () => {})
const saved = () => screen.queryByText(LABELS.saved)

async function setupSelect(
  onSave: Save<string> = vi.fn<Save<string>>(() => ({ status: 'saved' })),
) {
  const { AutoSelect } = await loadAutoPick()
  const view = render(
    <AutoSelect label={LABEL} value="nave" options={OPTIONS} onSave={onSave} labels={LABELS} />,
  )
  const select = screen.getByRole<HTMLSelectElement>('combobox', {
    name: LABEL,
  })
  const choose = (key: string) => fireEvent.change(select, { target: { value: key } })

  return { ...view, select, choose, onSave }
}

describe('AutoSelect', () => {
  it('E2 of ticket 542 choosing another option saves it once with its key and shows the ✓', async () => {
    const { choose, onSave } = await setupSelect()

    choose('corral')
    await flush()

    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onSave).toHaveBeenCalledWith('corral')
    expect(saved()).toBeTruthy()
  })

  it('E2 of ticket 542 the ✓ goes after 1.5 s', async () => {
    vi.useFakeTimers()
    const { choose } = await setupSelect()

    choose('corral')
    await flush()
    await act(async () => {
      vi.advanceTimersByTime(1400)
    })
    expect(saved()).not.toBeNull()

    await act(async () => {
      vi.advanceTimersByTime(100)
    })
    expect(saved()).toBeNull()
  })

  it('E3 of ticket 542 when the screen passes the previous value back (undo) the select shows it', async () => {
    const { AutoSelect } = await loadAutoPick()
    const onSave = vi.fn<Save<string>>(() => ({ status: 'saved' }))
    const props = { label: LABEL, options: OPTIONS, onSave, labels: LABELS }
    const { rerender } = render(<AutoSelect {...props} value="nave" />)
    const select = screen.getByRole<HTMLSelectElement>('combobox', {
      name: LABEL,
    })

    fireEvent.change(select, { target: { value: 'corral' } })
    await flush()
    expect(select.value).toBe('corral')

    rerender(<AutoSelect {...props} value="corral" />)
    rerender(<AutoSelect {...props} value="nave" />)

    expect(select.value).toBe('nave')
  })

  it('a refused value goes back to the saved one with the error under it and no ✓', async () => {
    const error = 'No se puede cambiar el tipo'
    const { select, choose } = await setupSelect(
      vi.fn<Save<string>>(() => ({ status: 'invalid', error })),
    )

    choose('corral')
    await flush()

    expect(select.value).toBe('nave')
    expect(select.getAttribute('aria-invalid')).toBe('true')
    expect(select.getAttribute('aria-describedby')?.split(' ')).toContain(
      screen.getByText(error).id,
    )
    expect(saved()).toBeNull()
  })

  it('a failed save shows the saved value again, with no ✓ and no error under it', async () => {
    const { select, choose, onSave } = await setupSelect(
      vi.fn<Save<string>>(() => ({ status: 'failed' })),
    )

    choose('corral')
    await flush()

    expect(onSave).toHaveBeenCalledTimes(1)
    expect(select.value).toBe('nave')
    expect(saved()).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('ask shows the saved value again with no ✓: the screen opens its dialog', async () => {
    const { select, choose, onSave } = await setupSelect(
      vi.fn<Save<string>>(() => ({ status: 'ask' })),
    )

    choose('corral')
    await flush()

    expect(onSave).toHaveBeenCalledWith('corral')
    expect(select.value).toBe('nave')
    expect(saved()).toBeNull()
  })

  it('ticket 413 compact, its label is only its accessible name, and it saves the same', async () => {
    const { AutoSelect } = await loadAutoPick()
    const onSave = vi.fn<Save<string>>(() => ({ status: 'saved' }))
    render(
      <AutoSelect
        compact
        label={LABEL}
        value="nave"
        options={OPTIONS}
        onSave={onSave}
        labels={LABELS}
      />,
    )
    expect(screen.queryByText(LABEL)).toBeNull()

    fireEvent.change(screen.getByRole('combobox', { name: LABEL }), { target: { value: 'corral' } })
    await flush()

    expect(onSave).toHaveBeenCalledWith('corral')
    expect(saved()).toBeTruthy()
  })

  it('choosing the saved value saves nothing', async () => {
    const { choose, onSave } = await setupSelect()

    choose('nave')
    await flush()

    expect(onSave).not.toHaveBeenCalled()
  })

  it('choosing the saved value again after a refusal clears the error', async () => {
    const { select, choose } = await setupSelect(
      vi.fn<Save<string>>(() => ({ status: 'invalid', error: 'No se puede' })),
    )

    choose('corral')
    await flush()

    expect(screen.getByText('No se puede')).toBeTruthy()

    choose('nave')
    await flush()

    expect(select.getAttribute('aria-invalid')).toBeNull()
    expect(screen.queryByText('No se puede')).toBeNull()
  })

  it('the «Guardado» status is mounted empty before saving', async () => {
    const { container } = await setupSelect()

    expect(container.querySelector('[role="status"]')?.textContent).toBe('')
  })

  it('a change made while saving waits for the answer and then saves too', async () => {
    let finish: (result: AutoPickResult) => void = () => {}
    const onSave = vi
      .fn<Save<string>>()
      .mockImplementationOnce(() => new Promise<AutoPickResult>((resolve) => (finish = resolve)))
      .mockImplementation(() => ({ status: 'saved' }))
    const { choose } = await setupSelect(onSave)

    choose('corral')
    choose('pastizal')
    expect(onSave).toHaveBeenCalledTimes(1)

    await act(async () => finish({ status: 'saved' }))
    await flush()

    expect(onSave.mock.calls.map(([value]) => value)).toEqual(['corral', 'pastizal'])
  })

  it('read-only it is a data field: the label and the option label as text, no select', async () => {
    const { AutoSelect } = await loadAutoPick()
    const { container } = render(
      <AutoSelect
        label={LABEL}
        value="pastizal"
        options={OPTIONS}
        onSave={vi.fn()}
        readOnly
        labels={LABELS}
      />,
    )

    expect(screen.getByText(LABEL)).toBeTruthy()
    expect(screen.getByText('Pastizal ñandú 北京')).toBeTruthy()
    expect(container.querySelector('select')).toBeNull()
  })

  it('inside a read-only surface it is a data field too', async () => {
    const { AutoSelect } = await loadAutoPick()
    const { EditSurface } = await loadEditSurface()
    const { container } = render(
      <EditSurface type="record" readOnly>
        <AutoSelect label={LABEL} value="nave" options={OPTIONS} onSave={vi.fn()} labels={LABELS} />
      </EditSurface>,
    )

    expect(screen.getByText('Nave')).toBeTruthy()
    expect(container.querySelector('select')).toBeNull()
  })

  it('inside a form surface it throws: there the data save together', async () => {
    const { AutoSelect } = await loadAutoPick()
    const { EditSurface } = await loadEditSurface()
    vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(() =>
      render(
        <EditSurface type="form">
          <AutoSelect
            label={LABEL}
            value="nave"
            options={OPTIONS}
            onSave={vi.fn()}
            labels={LABELS}
          />
        </EditSurface>,
      ),
    ).toThrow(/Auto|form/)
  })
})

describe('AutoDate', () => {
  async function setupDate(
    onSave: Save<string> = vi.fn<Save<string>>(() => ({ status: 'saved' })),
  ) {
    const { AutoDate } = await loadAutoPick()
    const view = render(
      <AutoDate label="Desde" value="2026-12-01" onSave={onSave} labels={LABELS} />,
    )
    const input = screen.getByLabelText<HTMLInputElement>('Desde')

    return { ...view, input, onSave }
  }

  it('E2 of ticket 542 choosing another date saves its ISO value once and shows the ✓', async () => {
    const { input, onSave } = await setupDate()

    fireEvent.change(input, { target: { value: '2026-12-18' } })
    await flush()

    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onSave).toHaveBeenCalledWith('2026-12-18')
    expect(saved()).toBeTruthy()
  })

  it('a refused date shows the saved one again with the error under it', async () => {
    const error = 'La fecha no puede ser futura'
    const { input } = await setupDate(vi.fn<Save<string>>(() => ({ status: 'invalid', error })))

    fireEvent.change(input, { target: { value: '2027-01-01' } })
    await flush()

    expect(input.value).toBe('2026-12-01')
    expect(screen.getByText(error)).toBeTruthy()
    expect(saved()).toBeNull()
  })

  it('read-only it shows the date as text, with no input', async () => {
    const { AutoDate } = await loadAutoPick()
    const { container } = render(
      <AutoDate label="Desde" value="2026-12-01" onSave={vi.fn()} readOnly labels={LABELS} />,
    )

    expect(screen.getByText('Desde')).toBeTruthy()
    expect(container.querySelector('input')).toBeNull()
  })
})

describe('AutoChecks', () => {
  async function setupChecks(
    onSave: Save<string[]> = vi.fn<Save<string[]>>(() => ({ status: 'saved' })),
  ) {
    const { AutoChecks } = await loadAutoPick()
    const view = render(
      <AutoChecks
        label="Etiquetas"
        value={['nave']}
        options={OPTIONS}
        onSave={onSave}
        labels={LABELS}
      />,
    )

    return { ...view, onSave }
  }

  it('E2 of ticket 542 checking another option saves the new list once and shows the ✓', async () => {
    const { onSave } = await setupChecks()

    fireEvent.click(screen.getByRole('checkbox', { name: 'Corral' }))
    await flush()

    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onSave).toHaveBeenCalledWith(['nave', 'corral'])
    expect(saved()).toBeTruthy()
  })

  it('unchecking an option saves the list without it', async () => {
    const { onSave } = await setupChecks()

    fireEvent.click(screen.getByRole('checkbox', { name: 'Nave' }))
    await flush()

    expect(onSave).toHaveBeenCalledWith([])
  })

  it('a failed save shows the saved list again', async () => {
    await setupChecks(vi.fn<Save<string[]>>(() => ({ status: 'failed' })))

    fireEvent.click(screen.getByRole('checkbox', { name: 'Corral' }))
    await flush()

    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: 'Corral' }).checked).toBe(false)
    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: 'Nave' }).checked).toBe(true)
    expect(saved()).toBeNull()
  })

  it('read-only it joins the checked option labels with commas, with no checkbox', async () => {
    const { AutoChecks } = await loadAutoPick()
    render(
      <AutoChecks
        label="Etiquetas"
        value={['nave', 'pastizal']}
        options={OPTIONS}
        onSave={vi.fn()}
        readOnly
        labels={LABELS}
      />,
    )

    expect(screen.getByText('Nave, Pastizal ñandú 北京')).toBeTruthy()
    expect(screen.queryByRole('checkbox')).toBeNull()
  })
})
