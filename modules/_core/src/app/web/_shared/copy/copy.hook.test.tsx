import { cleanup, configure, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../i18n/i18n'
import { ToastProvider } from '../toast/toast'
import { loadCopyHook, stubClipboard, type UseCopy } from './copy.test-support'

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

afterEach(cleanup)

// One button per way of copying, inside the toast the app has.
function renderProbe(
  useCopy: UseCopy,
  { text = 'hola@ejemplo.test', url }: { text?: string; url?: string } = {},
) {
  function Probe() {
    const { copyText, copyLink } = useCopy()
    return (
      <>
        <button type="button" onClick={() => void copyText(text)}>
          texto
        </button>
        <button type="button" onClick={() => void copyText(text, 'Email copiado')}>
          texto con aviso
        </button>
        <button type="button" onClick={() => void copyLink(url)}>
          enlace
        </button>
      </>
    )
  }
  render(
    <ToastProvider>
      <Probe />
    </ToastProvider>,
  )
  const user = userEvent.setup()

  return user
}

describe('useCopy', () => {
  it.fails('@id:companies-359-1 E1 copyLink writes the current URL and says «Enlace copiado»', async () => {
    const { useCopy } = await loadCopyHook()
    const user = renderProbe(useCopy)
    const writeText = stubClipboard('allow')

    await user.click(screen.getByRole('button', { name: 'enlace' }))

    expect(writeText).toHaveBeenCalledExactlyOnceWith(window.location.href)
    expect(await screen.findByText('Enlace copiado')).toBeTruthy()
  })

  it.fails('@id:companies-359-1 E1 copyLink copies the URL it is given as it is, with its filters', async () => {
    const { useCopy } = await loadCopyHook()
    const url = 'https://app.test/c/northwind/team?q=Ñandú%20日本&member=123#accesos'
    const user = renderProbe(useCopy, { url })
    const writeText = stubClipboard('allow')

    await user.click(screen.getByRole('button', { name: 'enlace' }))

    expect(writeText).toHaveBeenCalledExactlyOnceWith(url)
  })

  it.fails('@id:companies-359-1 E1 copyText says «Copiado» by default and its own notice when given one', async () => {
    const { useCopy } = await loadCopyHook()
    const user = renderProbe(useCopy)
    const writeText = stubClipboard('allow')

    await user.click(screen.getByRole('button', { name: 'texto' }))
    expect(await screen.findByText('Copiado')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'texto con aviso' }))

    expect(await screen.findByText('Email copiado')).toBeTruthy()
    expect(writeText).toHaveBeenCalledTimes(2)
    expect(writeText).toHaveBeenLastCalledWith('hola@ejemplo.test')
  })

  it.fails('@id:companies-359-2 E2 a clipboard that refuses gives an error with the text to copy by hand', async () => {
    const { useCopy } = await loadCopyHook()
    const url = 'https://app.test/c/northwind/'
    const user = renderProbe(useCopy, { url })
    stubClipboard('refuse')

    await user.click(screen.getByRole('button', { name: 'enlace' }))

    const alert = await screen.findByRole('alert', { hidden: true })
    expect(alert.textContent).toContain(
      `No se ha podido copiar. Selecciónalo y cópialo a mano: ${url}`,
    )
    expect(screen.queryByText('Enlace copiado')).toBeNull()
  })

  it.fails('@id:companies-359-2 E2 a page with no clipboard gives the same error, also for a text', async () => {
    const { useCopy } = await loadCopyHook()
    const user = renderProbe(useCopy, { text: 'Ñandú 日本 <b>x</b>' })
    stubClipboard('missing')

    await user.click(screen.getByRole('button', { name: 'texto' }))

    const alert = await screen.findByRole('alert', { hidden: true })
    expect(alert.textContent).toContain(
      'No se ha podido copiar. Selecciónalo y cópialo a mano: Ñandú 日本 <b>x</b>',
    )
    expect(alert.querySelector('b')).toBeNull()
  })
})
