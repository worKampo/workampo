import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AutoChecks } from './auto-pick-parts/auto-checks'
import { AutoDate } from './auto-pick-parts/auto-date'

const LABELS = { saved: 'Guardado' }
const OPTIONS = [
  { key: 'nave', label: 'Nave' },
  { key: 'corral', label: 'Corral' },
]
const flush = () => act(async () => {})

describe('AutoChecks, its error and its live region (ticket 542)', () => {
  it('E2 of ticket 542 the live region is always there, empty until there is an error', () => {
    const { container } = render(
      <AutoChecks
        label="Instalaciones"
        value={['nave']}
        options={OPTIONS}
        onSave={vi.fn()}
        labels={LABELS}
      />,
    )

    const region = container.querySelector('[aria-live]')

    expect(region).not.toBeNull()
    expect(region?.textContent).toBe('')
  })

  it('E2 of ticket 542 a refused list shows the error with its icon, marks the checkboxes and links them to it', async () => {
    const { container } = render(
      <AutoChecks
        label="Instalaciones"
        value={['nave']}
        options={OPTIONS}
        onSave={() => ({ status: 'invalid', error: 'Necesita una nave' })}
        labels={LABELS}
      />,
    )

    fireEvent.click(screen.getByRole('checkbox', { name: 'Nave' }))
    await flush()

    const region = container.querySelector('[aria-live]') as HTMLElement
    const fieldset = container.querySelector('fieldset') as HTMLElement

    expect(region.textContent).toBe('Necesita una nave')
    expect(region.querySelector('svg')).not.toBeNull()
    expect(fieldset.hasAttribute('aria-invalid')).toBe(false)
    for (const box of screen.getAllByRole('checkbox')) {
      expect(box.getAttribute('aria-invalid')).toBe('true')
      expect(box.getAttribute('aria-describedby')).toBe(region.id)
    }
  })
})

describe('AutoDate, an incomplete date (ticket 542)', () => {
  it('E2 of ticket 542 a year below 1000 typed from the keyboard waits: nothing is saved until the date is complete', async () => {
    const onSave = vi.fn(() => ({ status: 'saved' as const }))
    render(<AutoDate label="Nacimiento" value="2020-01-01" onSave={onSave} labels={LABELS} />)

    const input = screen.getByLabelText<HTMLInputElement>('Nacimiento')

    fireEvent.change(input, { target: { value: '0002-05-01' } })
    await flush()

    expect(onSave).not.toHaveBeenCalled()
    expect(input.value).toBe('0002-05-01')

    fireEvent.change(input, { target: { value: '2002-05-01' } })
    await flush()

    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onSave).toHaveBeenCalledWith('2002-05-01')
  })

  it('E2 of ticket 542 leaving with an incomplete date puts back the saved one and saves nothing', async () => {
    const onSave = vi.fn(() => ({ status: 'saved' as const }))
    render(<AutoDate label="Nacimiento" value="2020-01-01" onSave={onSave} labels={LABELS} />)

    const input = screen.getByLabelText<HTMLInputElement>('Nacimiento')

    fireEvent.change(input, { target: { value: '0002-05-01' } })
    fireEvent.blur(input)
    await flush()

    expect(onSave).not.toHaveBeenCalled()
    expect(input.value).toBe('2020-01-01')
  })

  it('E2 of ticket 542 an incomplete date typed from the keyboard (empty, badInput) is not a clear: nothing saves', async () => {
    const onSave = vi.fn(() => ({ status: 'saved' as const }))
    render(<AutoDate label="Nacimiento" value="2020-01-01" onSave={onSave} labels={LABELS} />)

    const input = screen.getByLabelText<HTMLInputElement>('Nacimiento')

    Object.defineProperty(input, 'validity', { value: { badInput: true }, configurable: true })
    fireEvent.change(input, { target: { value: '' } })
    await flush()

    expect(onSave).not.toHaveBeenCalled()

    fireEvent.blur(input)
    await flush()

    expect(onSave).not.toHaveBeenCalled()
    expect(input.value).toBe('2020-01-01')
  })

  it('E2 of ticket 542 an empty date without badInput is a real clear and saves', async () => {
    const onSave = vi.fn(() => ({ status: 'saved' as const }))
    render(<AutoDate label="Nacimiento" value="2020-01-01" onSave={onSave} labels={LABELS} />)

    fireEvent.change(screen.getByLabelText('Nacimiento'), { target: { value: '' } })
    await flush()

    expect(onSave).toHaveBeenCalledWith('')
  })
})

describe('AutoChecks, its saved status (ticket 542)', () => {
  it('E2 of ticket 542 the status is always there, empty, outside the legend; «Guardado» fills it once saved', async () => {
    const { container } = render(
      <AutoChecks
        label="Instalaciones"
        value={['nave']}
        options={OPTIONS}
        onSave={() => ({ status: 'saved' })}
        labels={LABELS}
      />,
    )

    const status = container.querySelector('[role="status"]') as HTMLElement

    expect(status.textContent).toBe('')
    expect(status.closest('legend')).toBeNull()

    fireEvent.click(screen.getByRole('checkbox', { name: 'Corral' }))
    await flush()

    expect(container.querySelector('[role="status"]')).toBe(status)
    expect(status.textContent).toBe('Guardado')
    expect(container.querySelector('legend')?.textContent).toBe('Instalaciones')
  })
})
