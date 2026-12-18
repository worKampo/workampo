import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { EditSurface } from '../forms/forms'
import { AutoAvatar } from './auto-avatar/auto-avatar'
import type { AutoAvatarResult } from './auto-avatar/auto-avatar-types'

const LABELS = {
  change: 'Cambiar imagen',
  remove: 'Quitar imagen',
  saved: 'Guardado',
  wrongType: 'Usa una imagen PNG, JPG o WebP.',
  tooBig: 'La imagen pasa de 5 MB. Elige una más pequeña.',
}
const png = (name = 'logo.png') => new File(['x'], name, { type: 'image/png' })
const flush = () => act(async () => {})

function setup(onSave: (file: File | null) => Promise<AutoAvatarResult> | AutoAvatarResult) {
  const view = render(<AutoAvatar kind="company" name="Finca" onSave={onSave} labels={LABELS} />)
  const choose = (file: File) =>
    fireEvent.change(view.container.querySelector('input[type="file"]') as HTMLInputElement, {
      target: { files: [file] },
    })

  return { ...view, choose }
}

describe('AutoAvatar, announcements and queue (ticket 542)', () => {
  it('E4 of ticket 542 the «Guardado» status is a sibling of the button, not inside it', async () => {
    const { choose } = setup(() => ({ status: 'saved' }))

    choose(png())
    await flush()

    const status = screen.getByText(LABELS.saved).closest('[role="status"]') as HTMLElement

    expect(status.closest('button')).toBeNull()
  })

  it('E4 of ticket 542 the error is announced and linked to the button', async () => {
    const { container } = setup(() => ({ status: 'saved' }))

    fireEvent.change(container.querySelector('input[type="file"]') as HTMLInputElement, {
      target: { files: [new File(['x'], 'a.gif', { type: 'image/gif' })] },
    })
    await flush()

    const alert = screen.getByRole('alert')

    expect(alert.textContent).toBe(LABELS.wrongType)
    expect(
      screen.getByRole('button', { name: LABELS.change }).getAttribute('aria-describedby'),
    ).toBe(alert.id)
  })

  it('E4 of ticket 542 a second choice made while saving waits and saves after the first', async () => {
    let release = () => {}
    const onSave = vi.fn<(file: File | null) => Promise<AutoAvatarResult> | AutoAvatarResult>(
      () =>
        new Promise((resolve) => {
          release = () => resolve({ status: 'saved' })
        }),
    )
    const { choose } = setup(onSave)
    const first = png('a.png')
    const second = png('b.png')
    const third = png('c.png')

    choose(first)
    choose(second)
    choose(third)
    await flush()

    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onSave).toHaveBeenLastCalledWith(first)

    release()
    await flush()

    expect(onSave).toHaveBeenCalledTimes(2)
    expect(onSave).toHaveBeenLastCalledWith(third)
  })

  it('E4 of ticket 542 inside a form edit surface it reports the misuse', () => {
    expect(() =>
      render(
        <EditSurface type="form">
          <AutoAvatar kind="company" name="Finca" onSave={vi.fn()} labels={LABELS} />
        </EditSurface>,
      ),
    ).toThrow(/AutoAvatar/)
  })
})
