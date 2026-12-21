import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AutoFieldResult } from './test-support/planned.test-support'
import { loadAutoField, loadAutoFieldAsking } from './test-support/planned.test-support'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const LABELS = {
  edit: 'Editar nombre de la empresa',
  hint: 'Enter guarda, Esc deja lo que había',
  saved: 'Guardado',
  save: 'Guardar',
  discard: 'Descartar cambios',
}
const LABEL = 'Nombre de la empresa'
const UNICODE = 'Ñandú Ågård 北京 مرحبا'

type Save = (value: string) => Promise<AutoFieldResult> | AutoFieldResult

async function setup(
  onSave: Save = vi.fn<Save>(() => ({ status: 'saved' })),
  props: {
    value?: string
    placeholder?: string
    maxLength?: number
    help?: string
  } = {},
) {
  const AutoField = await loadAutoField()
  const view = render(
    <AutoField label={LABEL} value="Nave 1" onSave={onSave} labels={LABELS} {...props} />,
  )
  const input = screen.getByRole<HTMLInputElement>('textbox', { name: LABEL })
  const type = (value: string) => fireEvent.change(input, { target: { value } })
  const enter = () => fireEvent.keyDown(input, { key: 'Enter' })
  const esc = () => fireEvent.keyDown(input, { key: 'Escape' })
  // ✓ and ✕ by their names; the pencil is aria-hidden, so it is not a button here.
  const keys = () => screen.queryAllByRole('button').map((key) => key.getAttribute('aria-label'))

  return { ...view, input, type, enter, esc, keys, onSave }
}

const flush = () => act(async () => {})

describe('AutoField', () => {
  it('E3 of ticket 453 an input labelled by its label shows the saved value and a hidden hint tied to it', async () => {
    const { input } = await setup()

    expect(input.value).toBe('Nave 1')

    const hint = screen.getByText(LABELS.hint)

    expect(input.getAttribute('aria-describedby')?.split(' ')).toContain(hint.id)
  })

  it('E3 of ticket 453 entering the field without a change shows no keys; changing the value shows ✓ and ✕', async () => {
    const { input, type, keys } = await setup()

    input.focus()
    expect(keys()).toEqual([])

    type('Nave 2')
    expect(keys()).toEqual([LABELS.save, LABELS.discard])

    type('Nave 1')
    expect(keys()).toEqual([])
  })

  it('E4 of ticket 453 Enter with a changed value saves it once, trimmed and collapsed, and shows a ✓ for 1.5 s', async () => {
    vi.useFakeTimers()
    const { type, enter, onSave } = await setup()

    type(`  ${UNICODE}   y   más  `)
    enter()
    await flush()

    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onSave).toHaveBeenCalledWith(`${UNICODE} y más`)
    expect(screen.getByRole('status', { name: LABELS.saved })).toBeTruthy()

    await act(async () => {
      vi.advanceTimersByTime(1400)
    })
    expect(screen.queryByRole('status', { name: LABELS.saved })).not.toBeNull()

    await act(async () => {
      vi.advanceTimersByTime(100)
    })
    expect(screen.queryByRole('status', { name: LABELS.saved })).toBeNull()
  })

  it('Enter saves once: the blur it causes finds the value already saved', async () => {
    const { input, type, enter, onSave } = await setup()

    input.focus()
    type('Nave 2')
    enter()
    await flush()

    expect(onSave).toHaveBeenCalledTimes(1)
  })

  it('Esc on a clean field is left to the dialog around it', async () => {
    const { input, esc } = await setup()
    const outer = vi.fn()

    document.addEventListener('keydown', outer)
    input.focus()
    const notStopped = fireEvent.keyDown(input, { key: 'Escape' })
    document.removeEventListener('keydown', outer)

    expect(notStopped).toBe(true)
    expect(outer).toHaveBeenCalledTimes(1)
    expect(document.activeElement).toBe(input)
    esc()
  })

  it('the ✓ goes as soon as the person types again, so it never covers the keys', async () => {
    vi.useFakeTimers()
    const { type, enter } = await setup()

    type('Nave 2')
    enter()
    await flush()
    expect(screen.queryByRole('status', { name: LABELS.saved })).not.toBeNull()

    type('Nave 3')
    expect(screen.queryByRole('status', { name: LABELS.saved })).toBeNull()
  })

  it('a value the screen confirms and then changes is shown as the screen has it', async () => {
    const AutoField = await loadAutoField()
    const onSave = vi.fn<Save>(() => ({ status: 'saved' }))
    const props = { label: LABEL, onSave, labels: LABELS }
    const { rerender } = render(<AutoField {...props} value="A" />)
    const input = screen.getByRole<HTMLInputElement>('textbox', {
      name: LABEL,
    })

    input.focus()
    fireEvent.change(input, { target: { value: 'B' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    await flush()
    expect(input.value).toBe('B')

    rerender(<AutoField {...props} value="B" />)
    rerender(<AutoField {...props} value="A" />)

    expect(input.value).toBe('A')
  })

  it('a refused answer that comes after leaving with a click does not pull the focus back', async () => {
    let finish: (result: AutoFieldResult) => void = () => {}
    const onSave = vi.fn<Save>(() => new Promise<AutoFieldResult>((resolve) => (finish = resolve)))
    const { input, type, enter } = await setup(onSave)
    const other = document.createElement('button')

    document.body.append(other)
    input.focus()
    type('')
    enter()
    other.focus()
    await act(async () => finish({ status: 'invalid', error: 'Vacío' }))

    expect(document.activeElement).toBe(other)
    other.remove()
  })

  it('an edit made while the first save is pending is kept and saved after its answer', async () => {
    let finish: (result: AutoFieldResult) => void = () => {}
    const onSave = vi
      .fn<Save>()
      .mockImplementationOnce(() => new Promise<AutoFieldResult>((resolve) => (finish = resolve)))
      .mockImplementation(() => ({ status: 'saved' }))
    const { input, type, enter } = await setup(onSave)

    input.focus()
    type('B')
    enter()
    type('C')
    act(() => input.blur())
    await act(async () => finish({ status: 'saved' }))
    await flush()

    expect(onSave.mock.calls.map(([value]) => value)).toEqual(['B', 'C'])
    expect(input.value).toBe('C')
  })

  it('a refusal of the first save does not overwrite what was typed meanwhile', async () => {
    let finish: (result: AutoFieldResult) => void = () => {}
    const onSave = vi.fn<Save>(() => new Promise<AutoFieldResult>((resolve) => (finish = resolve)))
    const { input, type, enter } = await setup(onSave)

    input.focus()
    type('')
    enter()
    type('C')
    await act(async () => finish({ status: 'invalid', error: 'Vacío' }))

    expect(input.value).toBe('C')
    expect(screen.queryByText('Vacío')).toBeNull()
  })

  it('E4 of ticket 453 leaving the field with a changed value saves it too', async () => {
    const { input, type, onSave } = await setup()

    input.focus()
    type('Nave 2')
    fireEvent.blur(input)
    await flush()

    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onSave).toHaveBeenCalledWith('Nave 2')
  })

  it('E4 of ticket 453 the same value as the saved one, after trimming, saves nothing', async () => {
    const { input, type, enter, onSave } = await setup()

    input.focus()
    type('  Nave   1 ')
    enter()
    fireEvent.blur(input)
    await flush()

    expect(onSave).not.toHaveBeenCalled()
  })

  it('E5 of ticket 453 Esc with a changed value puts back the saved one and saves nothing', async () => {
    const { input, type, esc, keys, onSave } = await setup()

    input.focus()
    type('Nave 2')
    esc()
    await flush()

    expect(input.value).toBe('Nave 1')
    expect(keys()).toEqual([])
    expect(onSave).not.toHaveBeenCalled()
  })

  it('E6 of ticket 453 a refused value stays with the error, the focus stays, only Esc shows; Esc puts back the saved one', async () => {
    const error = 'El nombre no puede estar vacío'
    const { input, type, enter, esc, keys } = await setup(
      vi.fn<Save>(() => ({ status: 'invalid', error })),
    )

    input.focus()
    type('')
    enter()
    await flush()

    expect(input.value).toBe('')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(input.getAttribute('aria-describedby')?.split(' ')).toContain(screen.getByText(error).id)
    expect(document.activeElement).toBe(input)
    expect(keys()).toEqual([LABELS.discard])

    esc()
    await flush()

    expect(input.value).toBe('Nave 1')
    expect(input.getAttribute('aria-invalid')).toBeNull()
    expect(screen.queryByText(error)).toBeNull()
    expect(keys()).toEqual([])
  })

  it('E11 of ticket 453 a failed save puts back the saved value, with no ✓ and no error under the field', async () => {
    const { input, type, enter, onSave } = await setup(vi.fn<Save>(() => ({ status: 'failed' })))

    input.focus()
    type('Nave 2')
    enter()
    await flush()

    expect(onSave).toHaveBeenCalledTimes(1)
    expect(input.value).toBe('Nave 1')
    expect(input.getAttribute('aria-invalid')).toBeNull()
    expect(screen.queryByRole('status', { name: LABELS.saved })).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('E1 of ticket 542 an «ask» answer shows the saved value again, with no ✓, no error and nothing saved more', async () => {
    const AutoField = await loadAutoFieldAsking()
    const onSave = vi.fn(() => ({ status: 'ask' as const }))
    render(<AutoField label={LABEL} value="Nave 1" onSave={onSave} labels={LABELS} />)

    const input = screen.getByRole<HTMLInputElement>('textbox', { name: LABEL })

    input.focus()
    fireEvent.change(input, { target: { value: 'Nave 2' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    await flush()

    expect(onSave).toHaveBeenCalledTimes(1)
    expect(input.value).toBe('Nave 1')
    expect(input.getAttribute('aria-invalid')).toBeNull()
    expect(screen.queryByRole('status', { name: LABELS.saved })).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()

    fireEvent.blur(input)
    await flush()

    expect(onSave).toHaveBeenCalledTimes(1)
  })

  it('while saving, a second Enter or leaving does not save again', async () => {
    let finish: (result: AutoFieldResult) => void = () => {}
    const onSave = vi.fn<Save>(() => new Promise<AutoFieldResult>((resolve) => (finish = resolve)))
    const { input, type, enter } = await setup(onSave)

    input.focus()
    type('Nave 2')
    enter()
    enter()
    fireEvent.blur(input)
    await flush()

    expect(onSave).toHaveBeenCalledTimes(1)
    expect(input.value).toBe('Nave 2')

    await act(async () => finish({ status: 'saved' }))
  })

  it('E3 of ticket 453 the pencil is aria-hidden, out of the tab order, and focuses the input when pressed', async () => {
    const { container, input } = await setup()

    const pencil = container.querySelector<HTMLElement>('[aria-hidden="true"][tabindex="-1"]')

    expect(pencil).not.toBeNull()
    fireEvent.click(pencil as HTMLElement)
    expect(document.activeElement).toBe(input)
  })

  it('with an empty saved value it shows the placeholder, and maxLength reaches the input', async () => {
    const { input, keys } = await setup(undefined, {
      value: '',
      placeholder: 'Nombre de tu empresa',
      maxLength: 60,
    })

    expect(input.value).toBe('')
    expect(input.getAttribute('placeholder')).toBe('Nombre de tu empresa')
    expect(input.maxLength).toBe(60)
    expect(keys()).toEqual([])
  })

  it('a long unicode saved value is shown whole in the input', async () => {
    const value = `${UNICODE} `.repeat(40).trim()
    const { input } = await setup(undefined, { value })

    expect(input.value).toBe(value)
  })

  it('E9 of ticket 453 read-only it is a data field: label and value as text, no input, no pencil', async () => {
    const AutoField = await loadAutoField()
    const { container } = render(
      <AutoField label={LABEL} value={UNICODE} onSave={vi.fn()} readOnly labels={LABELS} />,
    )

    expect(screen.getByText(LABEL)).toBeTruthy()
    expect(screen.getByText(UNICODE)).toBeTruthy()
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(container.querySelector('input')).toBeNull()
    expect(container.querySelector('[tabindex="-1"]')).toBeNull()
  })

  it('E9 of ticket 453 read-only with an empty value shows a dash', async () => {
    const AutoField = await loadAutoField()
    render(<AutoField label={LABEL} value="" onSave={vi.fn()} readOnly labels={LABELS} />)

    expect(screen.getByText('—')).toBeTruthy()
  })
  it('a new attempt takes the ✓ of the previous save away, even when it answers «ask» within 1.5 s', async () => {
    vi.useFakeTimers()
    const AutoField = await loadAutoFieldAsking()
    const onSave = vi
      .fn<Save>()
      .mockResolvedValueOnce({ status: 'saved' })
      .mockResolvedValueOnce({ status: 'ask' })
    render(<AutoField label={LABEL} value="Nave 1" onSave={onSave} labels={LABELS} />)
    const input = screen.getByRole<HTMLInputElement>('textbox', { name: LABEL })

    input.focus()
    fireEvent.change(input, { target: { value: 'Nave 2' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    await flush()
    expect(screen.queryByRole('status', { name: LABELS.saved })).not.toBeNull()

    input.focus()
    fireEvent.change(input, { target: { value: 'Nave 3' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    await flush()

    expect(onSave).toHaveBeenCalledTimes(2)
    expect(screen.queryByRole('status', { name: LABELS.saved })).toBeNull()
  })
})
