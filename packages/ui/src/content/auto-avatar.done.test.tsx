import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AutoAvatarResult } from './auto-avatar/auto-avatar-types'
import { loadAutoAvatar } from './test-support/planned.test-support'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const LABELS = {
  change: 'Cambiar imagen',
  remove: 'Quitar imagen',
  saved: 'Guardado',
  wrongType: 'Usa una imagen PNG, JPG o WebP.',
  tooBig: 'La imagen pasa de 5 MB. Elige una más pequeña.',
}

type Save = (file: File | null) => Promise<AutoAvatarResult> | AutoAvatarResult

const flush = () => act(async () => {})
const wait = (ms: number) => act(async () => vi.advanceTimersByTime(ms))
const saved = () => screen.queryByText(LABELS.saved)

async function setup(onSave: Save) {
  const AutoAvatar = await loadAutoAvatar()
  const view = render(
    <AutoAvatar kind="company" name="Finca El Robledal" onSave={onSave} labels={LABELS} />,
  )
  const input = view.container.querySelector('input[type="file"]') as HTMLInputElement
  const choose = () =>
    fireEvent.change(input, {
      target: { files: [new File(['x'], 'logo.png', { type: 'image/png' })] },
    })

  return { choose }
}

describe('AutoAvatar, the ✓ (ticket 542)', () => {
  it('a second success at 1.4 s keeps the ✓ its own 1.5 s', async () => {
    vi.useFakeTimers()
    const { choose } = await setup(() => ({ status: 'saved' }))

    choose()
    await flush()
    await wait(1400)
    expect(saved()).toBeTruthy()

    choose()
    await flush()
    await wait(1400)
    expect(saved()).toBeTruthy()

    await wait(100)
    expect(saved()).toBeNull()
  })

  it('a later refused attempt does not keep the «Guardado» of the one before', async () => {
    vi.useFakeTimers()
    const onSave = vi
      .fn<Save>()
      .mockResolvedValueOnce({ status: 'saved' })
      .mockResolvedValueOnce({ status: 'invalid', error: 'No vale' })
    const { choose } = await setup(onSave)

    choose()
    await flush()
    expect(saved()).toBeTruthy()

    choose()
    await flush()

    expect(onSave).toHaveBeenCalledTimes(2)
    expect(saved()).toBeNull()
  })
})
