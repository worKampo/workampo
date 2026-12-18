import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AutoAvatarResult } from './test-support/planned.test-support'
import { loadAutoAvatar } from './test-support/planned.test-support'

afterEach(() => {
  vi.restoreAllMocks()
})

// Ticket 542, E4: the avatar changes its own image. `auto-avatar.tsx` does not exist yet, so each test is
// `it.fails` until T5 builds it (docs/design/components.md, "Avatar that changes its image").
const LABELS = {
  change: 'Cambiar imagen',
  remove: 'Quitar imagen',
  saved: 'Guardado',
  wrongType: 'Usa una imagen PNG, JPG o WebP.',
  tooBig: 'La imagen pasa de 5 MB. Elige una más pequeña.',
}
const FIVE_MB = 5 * 1024 * 1024

type Save = (file: File | null) => Promise<AutoAvatarResult> | AutoAvatarResult

const image = ({ name = 'logo.png', type = 'image/png', size = 1024 } = {}) => {
  const file = new File(['x'], name, { type })
  Object.defineProperty(file, 'size', { value: size })

  return file
}

async function setup(props: { src?: string; readOnly?: boolean; onSave?: Save } = {}) {
  const AutoAvatar = await loadAutoAvatar()
  const onSave = props.onSave ?? vi.fn<Save>(() => ({ status: 'saved' }))
  const view = render(
    <AutoAvatar
      kind="company"
      name="Finca El Robledal"
      src={props.src}
      readOnly={props.readOnly}
      onSave={onSave}
      labels={LABELS}
    />,
  )
  const fileInput = () => view.container.querySelector<HTMLInputElement>('input[type="file"]')
  const choose = (file: File) =>
    fireEvent.change(fileInput() as HTMLInputElement, {
      target: { files: [file] },
    })

  return { ...view, onSave, fileInput, choose }
}

const flush = () => act(async () => {})

describe('AutoAvatar', () => {
  it.fails('E4 of ticket 542 with no image a hidden file input takes PNG, JPEG and WebP', async () => {
    const { fileInput } = await setup()

    const input = fileInput()

    expect(input).not.toBeNull()
    expect(
      input?.hidden || input?.className.includes('sr-only') || input?.style.display === 'none',
    ).toBe(true)
    expect(input?.accept.split(',').map((type) => type.trim())).toEqual(
      expect.arrayContaining(['image/png', 'image/jpeg', 'image/webp']),
    )
  })

  it.fails('E4 of ticket 542 pressing the avatar with no image opens the file picker', async () => {
    const { fileInput } = await setup()
    const click = vi.spyOn(fileInput() as HTMLInputElement, 'click')

    fireEvent.click(screen.getByRole('button', { name: LABELS.change }))

    expect(click).toHaveBeenCalledTimes(1)
  })

  it.fails('E4 of ticket 542 choosing a PNG saves that file and shows the ✓', async () => {
    const { choose, onSave } = await setup()
    const file = image()

    choose(file)
    await flush()

    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onSave).toHaveBeenCalledWith(file)
    expect(screen.getByRole('status', { name: LABELS.saved })).toBeTruthy()
  })

  it.fails('E4 of ticket 542 with an image, pressing the avatar offers «Cambiar imagen» and «Quitar imagen»', async () => {
    await setup({ src: '/logo.png' })

    fireEvent.keyDown(screen.getByRole('button', { name: LABELS.change }), {
      key: 'Enter',
    })

    expect(await screen.findByRole('menuitem', { name: LABELS.change })).toBeTruthy()
    expect(screen.getByRole('menuitem', { name: LABELS.remove })).toBeTruthy()
  })

  it.fails('E4 of ticket 542 «Quitar imagen» saves null', async () => {
    const { onSave } = await setup({ src: '/logo.png' })

    fireEvent.keyDown(screen.getByRole('button', { name: LABELS.change }), {
      key: 'Enter',
    })
    fireEvent.click(await screen.findByRole('menuitem', { name: LABELS.remove }))
    await flush()

    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onSave).toHaveBeenCalledWith(null)
  })

  it.fails('E4 of ticket 542 dropping an image on the avatar saves it', async () => {
    const { onSave } = await setup()
    const file = image({ name: 'foto.webp', type: 'image/webp' })

    fireEvent.drop(screen.getByRole('button', { name: LABELS.change }), {
      dataTransfer: { files: [file] },
    })
    await flush()

    expect(onSave).toHaveBeenCalledWith(file)
  })

  it.fails('a file that is not an image saves nothing and shows the type error', async () => {
    const { choose, onSave } = await setup()

    choose(image({ name: 'nota.pdf', type: 'application/pdf' }))
    await flush()

    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByText(LABELS.wrongType)).toBeTruthy()
  })

  it.fails('a file over 5 MB saves nothing and shows the size error', async () => {
    const { choose, onSave } = await setup()

    choose(image({ size: FIVE_MB + 1 }))
    await flush()

    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByText(LABELS.tooBig)).toBeTruthy()
  })

  it.fails('a file of exactly 5 MB is accepted', async () => {
    const { choose, onSave } = await setup()

    choose(image({ size: FIVE_MB }))
    await flush()

    expect(onSave).toHaveBeenCalledTimes(1)
  })

  it.fails('read-only it is the plain avatar: no button, no file input', async () => {
    const { fileInput } = await setup({ readOnly: true, src: '/logo.png' })

    expect(screen.queryByRole('button')).toBeNull()
    expect(fileInput()).toBeNull()
  })
})
