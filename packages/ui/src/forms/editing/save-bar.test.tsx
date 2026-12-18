import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { loadEditSurface, loadSaveBar } from './test-support/planned.test-support'

const LABELS = {
  text: 'Cambios sin guardar',
  cancel: 'Cancelar',
  save: 'Guardar cambios',
  saving: 'Guardando…',
}

async function setup(
  props: { dirty?: boolean; busy?: boolean; docked?: boolean; size?: 'form' | 'group' } = {},
) {
  const SaveBar = await loadSaveBar()
  const onSave = vi.fn()
  const onCancel = vi.fn()
  const view = render(
    <SaveBar dirty onSave={onSave} onCancel={onCancel} labels={LABELS} {...props} />,
  )

  return { onSave, onCancel, ...view }
}

describe('SaveBar', () => {
  it('E7 of ticket 453 dirty, it is a region named «Cambios sin guardar» with Cancelar and Guardar cambios', async () => {
    await setup()

    const region = screen.getByRole('region', { name: LABELS.text })

    expect(region.textContent).toContain(LABELS.text)
    expect(screen.getByRole('button', { name: LABELS.cancel })).toBeTruthy()
    expect(screen.getByRole('button', { name: LABELS.save })).toBeTruthy()
  })

  it('its buttons carry the ink variants and none of the colours that would win over them', async () => {
    await setup()

    for (const name of [LABELS.cancel, LABELS.save]) {
      const classes = screen.getByRole('button', { name }).className.split(/\s+/)

      for (const wrong of [
        'bg-ui',
        'text-on-ui',
        'text-text-1b',
        'border-border-hard',
        'text-text-1',
      ]) {
        expect(classes).not.toContain(wrong)
      }
      expect(classes).toContain('focus-visible:outline-bg')
      expect(classes).not.toContain('focus-visible:outline-ui')
    }
    expect(screen.getByRole('button', { name: LABELS.save }).className).toContain('bg-bg text-text')
    expect(screen.getByRole('button', { name: LABELS.cancel }).className).toContain('text-bg')
  })

  it('E7 of ticket 453 clean, nothing is drawn', async () => {
    const { container } = await setup({ dirty: false })

    expect(container.textContent).toBe('')
    expect(screen.queryByRole('region')).toBeNull()
  })

  it('E7 of ticket 453 Guardar cambios calls onSave and Cancelar calls onCancel', async () => {
    const { onSave, onCancel } = await setup()

    fireEvent.click(screen.getByRole('button', { name: LABELS.save }))
    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onCancel).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: LABELS.cancel }))
    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it('E7 of ticket 453 busy, the save button says Guardando…, is aria-busy and a click does not save again', async () => {
    const { onSave } = await setup({ busy: true })

    const save = screen.getByRole('button', { name: LABELS.saving })

    expect(save.getAttribute('aria-busy')).toBe('true')
    expect(screen.queryByRole('button', { name: LABELS.save })).toBeNull()

    fireEvent.click(save)
    expect(onSave).not.toHaveBeenCalled()
  })

  it('E7 of ticket 453 not busy, the save button is not aria-busy', async () => {
    await setup()

    expect(screen.getByRole('button', { name: LABELS.save }).getAttribute('aria-busy')).not.toBe(
      'true',
    )
  })

  it('E7 of ticket 453 docked, it is still the region and keeps its two buttons', async () => {
    await setup({ docked: true })

    expect(screen.getByRole('region', { name: LABELS.text })).toBeTruthy()
    expect(screen.getByRole('button', { name: LABELS.cancel })).toBeTruthy()
    expect(screen.getByRole('button', { name: LABELS.save })).toBeTruthy()
  })

  it('E9 of ticket 453 inside a read-only surface it is not drawn, even dirty', async () => {
    const SaveBar = await loadSaveBar()
    const { EditSurface } = await loadEditSurface()
    const { container } = render(
      <EditSurface type="record" readOnly>
        <SaveBar dirty onSave={vi.fn()} onCancel={vi.fn()} labels={LABELS} />
      </EditSurface>,
    )

    expect(screen.queryByRole('region')).toBeNull()
    expect(container.textContent).toBe('')
  })

  it('E7 of ticket 453 inside an editable surface it is drawn when dirty', async () => {
    const SaveBar = await loadSaveBar()
    const { EditSurface } = await loadEditSurface()
    render(
      <EditSurface type="record">
        <SaveBar dirty onSave={vi.fn()} onCancel={vi.fn()} labels={LABELS} />
      </EditSurface>,
    )

    expect(screen.getByRole('region', { name: LABELS.text })).toBeTruthy()
  })

  it('E7 of ticket 453 long and unicode texts are kept whole', async () => {
    const SaveBar = await loadSaveBar()
    const labels = {
      text: `Ñandú Ågård 北京 مرحبا ${'sin guardar '.repeat(20)}`.trim(),
      cancel: 'Cancelar 北京',
      save: 'Guardar Ñandú',
      saving: 'Guardando…',
    }
    render(<SaveBar dirty onSave={vi.fn()} onCancel={vi.fn()} labels={labels} />)

    expect(screen.getByRole('region', { name: labels.text })).toBeTruthy()
    expect(screen.getByRole('button', { name: labels.cancel })).toBeTruthy()
    expect(screen.getByRole('button', { name: labels.save })).toBeTruthy()
  })

  it('ticket 542 a form-size bar shows its text, floats sticky on a page and is the default size', async () => {
    const { container } = await setup()

    expect(container.querySelector('.sticky')).not.toBeNull()
    expect(screen.getByRole('region', { name: LABELS.text }).textContent).toContain(LABELS.text)
  })

  it('ticket 542 the group size is static under its group: no sticky wrapper, no float shadow', async () => {
    const { container } = await setup({ size: 'group' })
    const region = screen.getByRole('region', { name: LABELS.text })

    expect(container.querySelector('.sticky')).toBeNull()
    expect(region.className).not.toContain('shadow')
    expect(screen.getByRole('button', { name: LABELS.cancel })).toBeTruthy()
    expect(screen.getByRole('button', { name: LABELS.save })).toBeTruthy()
  })

  it('ticket 542 a form-size bar on a page is sticky and as wide as its container, text at the start', async () => {
    const { container } = await setup()
    const region = screen.getByRole('region', { name: LABELS.text })

    expect(container.querySelector('.sticky')).not.toBeNull()
    expect(region.className).toContain('w-full')
    expect(region.className).not.toContain('w-max')
    expect(region.className).toContain('justify-between')
  })

  it('ticket 542 the group size is drawn only while dirty, and not on a read-only surface', async () => {
    const { container } = await setup({ size: 'group', dirty: false })

    expect(container.textContent).toBe('')

    const SaveBar = await loadSaveBar()
    const { EditSurface } = await loadEditSurface()
    render(
      <EditSurface type="settings" readOnly>
        <SaveBar dirty size="group" onSave={vi.fn()} onCancel={vi.fn()} labels={LABELS} />
      </EditSurface>,
    )
    expect(screen.queryByRole('region')).toBeNull()
  })

  it('ticket 542 the group size: Cancelar calls onCancel, Guardar onSave, busy reads Guardando… and ignores a second press', async () => {
    const { onSave, onCancel, rerender } = await setup({ size: 'group' })

    fireEvent.click(screen.getByRole('button', { name: LABELS.cancel }))
    expect(onCancel).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: LABELS.save }))
    expect(onSave).toHaveBeenCalledTimes(1)

    const SaveBar = await loadSaveBar()
    rerender(
      <SaveBar dirty busy size="group" onSave={onSave} onCancel={onCancel} labels={LABELS} />,
    )
    fireEvent.click(screen.getByRole('button', { name: LABELS.saving }))
    expect(onSave).toHaveBeenCalledTimes(1)
  })

  it('ticket 542 docked, only Cancelar and the save button are shown: its text is the region name, not visible text', async () => {
    await setup({ docked: true })

    const region = screen.getByRole('region', { name: LABELS.text })

    expect(region.textContent).not.toContain(LABELS.text)
    expect(
      within(region)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual([LABELS.cancel, LABELS.save])
  })
})
