import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { loadEditSurface, loadSaveBar } from './test-support/planned.test-support'

const LABELS = {
  text: 'Cambios sin guardar',
  discard: 'Descartar',
  save: 'Guardar cambios',
  saving: 'Guardando…',
}

async function setup(props: { dirty?: boolean; busy?: boolean; docked?: boolean } = {}) {
  const SaveBar = await loadSaveBar()
  const onSave = vi.fn()
  const onDiscard = vi.fn()
  const view = render(
    <SaveBar dirty onSave={onSave} onDiscard={onDiscard} labels={LABELS} {...props} />,
  )

  return { onSave, onDiscard, ...view }
}

describe('SaveBar', () => {
  it('E7 dirty, it is a region named «Cambios sin guardar» with Descartar and Guardar cambios', async () => {
    await setup()

    const region = screen.getByRole('region', { name: LABELS.text })

    expect(region.textContent).toContain(LABELS.text)
    expect(screen.getByRole('button', { name: LABELS.discard })).toBeTruthy()
    expect(screen.getByRole('button', { name: LABELS.save })).toBeTruthy()
  })

  it('its buttons carry the ink variants and none of the colours that would win over them', async () => {
    await setup()

    for (const name of [LABELS.discard, LABELS.save]) {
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
    expect(screen.getByRole('button', { name: LABELS.discard }).className).toContain('text-bg')
  })

  it('E7 clean, nothing is drawn', async () => {
    const { container } = await setup({ dirty: false })

    expect(container.textContent).toBe('')
    expect(screen.queryByRole('region')).toBeNull()
  })

  it('E7 Guardar cambios calls onSave and Descartar calls onDiscard', async () => {
    const { onSave, onDiscard } = await setup()

    fireEvent.click(screen.getByRole('button', { name: LABELS.save }))
    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onDiscard).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: LABELS.discard }))
    expect(onDiscard).toHaveBeenCalledTimes(1)
  })

  it('E7 busy, the save button says Guardando…, is aria-busy and a click does not save again', async () => {
    const { onSave } = await setup({ busy: true })

    const save = screen.getByRole('button', { name: LABELS.saving })

    expect(save.getAttribute('aria-busy')).toBe('true')
    expect(screen.queryByRole('button', { name: LABELS.save })).toBeNull()

    fireEvent.click(save)
    expect(onSave).not.toHaveBeenCalled()
  })

  it('E7 not busy, the save button is not aria-busy', async () => {
    await setup()

    expect(screen.getByRole('button', { name: LABELS.save }).getAttribute('aria-busy')).not.toBe(
      'true',
    )
  })

  it('E7 docked, it keeps its text and its two buttons', async () => {
    await setup({ docked: true })

    expect(screen.getByRole('region', { name: LABELS.text })).toBeTruthy()
    expect(screen.getByRole('button', { name: LABELS.discard })).toBeTruthy()
    expect(screen.getByRole('button', { name: LABELS.save })).toBeTruthy()
  })

  it('E9 inside a read-only surface it is not drawn, even dirty', async () => {
    const SaveBar = await loadSaveBar()
    const { EditSurface } = await loadEditSurface()
    const { container } = render(
      <EditSurface type="record" readOnly>
        <SaveBar dirty onSave={vi.fn()} onDiscard={vi.fn()} labels={LABELS} />
      </EditSurface>,
    )

    expect(screen.queryByRole('region')).toBeNull()
    expect(container.textContent).toBe('')
  })

  it('E7 inside an editable surface it is drawn when dirty', async () => {
    const SaveBar = await loadSaveBar()
    const { EditSurface } = await loadEditSurface()
    render(
      <EditSurface type="record">
        <SaveBar dirty onSave={vi.fn()} onDiscard={vi.fn()} labels={LABELS} />
      </EditSurface>,
    )

    expect(screen.getByRole('region', { name: LABELS.text })).toBeTruthy()
  })

  it('E7 long and unicode texts are kept whole', async () => {
    const SaveBar = await loadSaveBar()
    const labels = {
      text: `Ñandú Ågård 北京 مرحبا ${'sin guardar '.repeat(20)}`.trim(),
      discard: 'Descartar 北京',
      save: 'Guardar Ñandú',
      saving: 'Guardando…',
    }
    render(<SaveBar dirty onSave={vi.fn()} onDiscard={vi.fn()} labels={labels} />)

    expect(screen.getByRole('region', { name: labels.text })).toBeTruthy()
    expect(screen.getByRole('button', { name: labels.discard })).toBeTruthy()
    expect(screen.getByRole('button', { name: labels.save })).toBeTruthy()
  })
})
