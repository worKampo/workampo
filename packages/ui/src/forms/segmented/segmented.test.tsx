import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

// First wave of #279: the file does not exist yet, so it is imported by a variable path and a missing
// file fails the tests instead of the run. T2 turns this into `import { Segmented } from './segmented'`
// and the `it.fails` into `it`. Contract: `label` names the group (radiogroup), `options` are
// { value, name (accessible name and tooltip), label (what shows), lang? }, `busy` is the value being saved.
const SEGMENTED = './segmented'
const load = () => import(/* @vite-ignore */ SEGMENTED)

const LANGUAGES = [
  { value: 'en', name: 'English', label: 'EN', lang: 'en' },
  { value: 'es', name: 'Español', label: 'ES', lang: 'es' },
  { value: 'ca', name: 'Català', label: 'CA', lang: 'ca' },
]

async function renderSegmented({
  onValueChange = () => {},
  busy,
  value = 'es',
}: {
  onValueChange?: (value: string) => void
  busy?: string
  value?: string
} = {}) {
  const { Segmented } = await load()
  render(
    <Segmented
      label="Idioma"
      value={value}
      onValueChange={onValueChange}
      busy={busy}
      options={LANGUAGES}
    />,
  )
}

it('@id:companies-279-1 is a radio group named by its label, one radio per option with its name and lang', async () => {
  await renderSegmented()

  const group = screen.getByRole('radiogroup', { name: 'Idioma' })
  const radios = screen.getAllByRole('radio')
  expect(radios.map((radio) => radio.getAttribute('aria-label') ?? radio.textContent)).toEqual([
    'English',
    'Español',
    'Català',
  ])
  expect(radios.map((radio) => radio.getAttribute('aria-checked'))).toEqual([
    'false',
    'true',
    'false',
  ])
  expect(radios.map((radio) => radio.getAttribute('lang'))).toEqual(['en', 'es', 'ca'])
  // WCAG 2.5.3: the name contains the visible code.
  expect(radios.map((radio) => radio.textContent)).toEqual(['EN', 'ES', 'CA'])
  for (const radio of radios) expect(group.contains(radio)).toBe(true)
})

it('E1 links the group to the text that describes it', async () => {
  const { Segmented } = await load()
  render(
    <Segmented
      label="Idioma"
      aria-describedby="help"
      value="es"
      onValueChange={() => {}}
      options={LANGUAGES}
    />,
  )

  expect(screen.getByRole('radiogroup', { name: 'Idioma' }).getAttribute('aria-describedby')).toBe(
    'help',
  )
})

it('@id:companies-279-1 choosing an option reports its value, and the checked one reports nothing', async () => {
  const onValueChange = vi.fn()
  await renderSegmented({ onValueChange })

  fireEvent.click(screen.getByRole('radio', { name: 'Español' }))
  expect(onValueChange).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('radio', { name: 'Català' }))

  expect(onValueChange).toHaveBeenCalledExactlyOnceWith('ca')
})

// jsdom has no Tab order: the tab stop is the one radio with tabindex 0, the checked one.
it('the checked option is the only tab stop and arrows move and choose', async () => {
  const onValueChange = vi.fn()
  await renderSegmented({ onValueChange })
  const stops = screen
    .getAllByRole('radio')
    .filter((radio) => radio.getAttribute('tabindex') === '0')
  expect(stops).toEqual([screen.getByRole('radio', { name: 'Español' })])

  const spanish = screen.getByRole('radio', { name: 'Español' })
  spanish.focus()
  fireEvent.keyDown(spanish, { key: 'ArrowRight' })
  expect(onValueChange).toHaveBeenLastCalledWith('ca')
  expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Català' }))
  fireEvent.keyDown(screen.getByRole('radio', { name: 'Català' }), { key: 'ArrowRight' })
  expect(onValueChange).toHaveBeenLastCalledWith('en')
  fireEvent.keyDown(screen.getByRole('radio', { name: 'English' }), { key: 'ArrowLeft' })
  expect(onValueChange).toHaveBeenLastCalledWith('ca')
})

it('@id:companies-279-1 a busy option shows a spinner state, is aria-busy and aria-disabled and does not report again', async () => {
  const onValueChange = vi.fn()
  await renderSegmented({ onValueChange, busy: 'en' })
  const english = screen.getByRole('radio', { name: 'English' })

  fireEvent.click(english)

  expect(english.getAttribute('aria-busy')).toBe('true')
  expect(english.getAttribute('aria-disabled')).toBe('true')
  expect(onValueChange).not.toHaveBeenCalled()
  expect(screen.getByRole('radio', { name: 'Español' }).getAttribute('aria-busy')).not.toBe('true')
})

it('choosing the checked option while another one is busy reports it, so the pending change can be superseded', async () => {
  const onValueChange = vi.fn()
  await renderSegmented({ onValueChange, busy: 'ca' })

  fireEvent.click(screen.getByRole('radio', { name: 'Español' }))

  expect(onValueChange).toHaveBeenCalledExactlyOnceWith('es')
})

it('a focused option shows a tooltip equal to its accessible name', async () => {
  await renderSegmented()

  act(() => screen.getByRole('radio', { name: 'Català' }).focus())

  // The tooltip loads on first use; under the whole `pnpm check` its import passed the default 1 s.
  // The wait gets 5 s and the test 15 s, so the render before it does not eat the wait's time.
  const tooltip = await screen.findByRole('tooltip', {}, { timeout: 5000 })
  expect(tooltip.textContent).toBe('Català')
}, 15_000)

it('options are 40 x 36 on a coarse pointer', async () => {
  await renderSegmented()

  for (const radio of screen.getAllByRole('radio')) {
    expect(radio.className).toMatch(/(^| )pointer-coarse:h-9( |$)/)
    expect(radio.className).toMatch(/(^| )pointer-coarse:min-w-10( |$)/)
  }
})

it('the group follows the value it is given', async () => {
  const { Segmented } = await load()
  const { rerender } = render(
    <Segmented label="Idioma" value="es" onValueChange={() => {}} options={LANGUAGES} />,
  )

  rerender(<Segmented label="Idioma" value="ca" onValueChange={() => {}} options={LANGUAGES} />)

  await waitFor(() =>
    expect(screen.getByRole('radio', { name: 'Català' }).getAttribute('aria-checked')).toBe('true'),
  )
})

it('a focused option opens its tooltip above it', async () => {
  await renderSegmented()

  act(() => screen.getByRole('radio', { name: 'Català' }).focus())

  expect((await screen.findAllByText('Català')).some((el) => el.closest('[data-side="top"]'))).toBe(
    true,
  )
})

it('a busy option keeps its label in the DOM and its accessible name', async () => {
  await renderSegmented({ busy: 'ca' })

  expect(screen.getByRole('radio', { name: 'Català' }).textContent).toBe('CA')
})

it('focus stays on the option when the tooltip arrives', async () => {
  await renderSegmented()
  act(() => screen.getByRole('radio', { name: 'Català' }).focus())

  await screen.findByRole('tooltip')

  expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Català' }))
  expect(
    screen.getAllByRole('radio').filter((radio) => radio.getAttribute('tabindex') === '0'),
  ).toEqual([screen.getByRole('radio', { name: 'Español' })])
})

it('the tooltip does not open before any pointer or focus', async () => {
  await renderSegmented()

  await new Promise((resolve) => setTimeout(resolve, 50))

  expect(screen.queryByRole('tooltip')).toBeNull()
})

// The tooltip import fails once (offline), then works. The module-level cache needs a fresh module per test.
async function renderWithFailingTooltipImport() {
  vi.resetModules()
  let calls = 0
  vi.doMock('../../overlays/tooltip/tooltip', async () => {
    calls += 1
    if (calls === 1) throw new Error('Failed to fetch dynamically imported module')
    return await vi.importActual('../../overlays/tooltip/tooltip')
  })
  await renderSegmented()
  return () => calls
}

it('a failed tooltip load is tried again on the next focus, and the tooltip then shows', async () => {
  const calls = await renderWithFailingTooltipImport()
  try {
    act(() => screen.getByRole('radio', { name: 'Català' }).focus())
    await waitFor(() => expect(calls()).toBe(1))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(screen.queryByRole('tooltip')).toBeNull()

    act(() => screen.getByRole('radio', { name: 'English' }).focus())
    fireEvent.pointerEnter(screen.getByRole('radiogroup', { name: 'Idioma' }))

    expect((await screen.findByRole('tooltip')).textContent).toBe('English')
    expect(calls()).toBe(2)
  } finally {
    vi.doUnmock('../../overlays/tooltip/tooltip')
    vi.resetModules()
  }
})

it('a failed tooltip load raises no unhandled rejection and the control keeps working', async () => {
  // The UI package has no Node types; the test runs in Node.
  const nodeProcess = (
    globalThis as unknown as {
      process: {
        on(event: string, listener: (reason: unknown) => void): void
        off(event: string, listener: (reason: unknown) => void): void
      }
    }
  ).process
  const unhandled: unknown[] = []
  const onUnhandled = (reason: unknown) => unhandled.push(reason)
  nodeProcess.on('unhandledRejection', onUnhandled)
  const onValueChange = vi.fn()
  vi.resetModules()
  vi.doMock('../../overlays/tooltip/tooltip', () => {
    throw new Error('Failed to fetch dynamically imported module')
  })
  try {
    const { Segmented } = await load()
    render(
      <Segmented label="Idioma" value="es" onValueChange={onValueChange} options={LANGUAGES} />,
    )
    act(() => screen.getByRole('radio', { name: 'Català' }).focus())
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(unhandled).toEqual([])
    fireEvent.click(screen.getByRole('radio', { name: 'Català' }))
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('ca')
  } finally {
    nodeProcess.off('unhandledRejection', onUnhandled)
    vi.doUnmock('../../overlays/tooltip/tooltip')
    vi.resetModules()
  }
})

// The tooltip import resolves when the test says so. Fresh module per test (the cache is module-level).
async function renderWithGatedTooltipImport(onValueChange: (value: string) => void) {
  vi.resetModules()
  let open: () => void = () => {}
  const gate = new Promise<void>((resolve) => {
    open = resolve
  })
  vi.doMock('../../overlays/tooltip/tooltip', async () => {
    await gate
    return await vi.importActual('../../overlays/tooltip/tooltip')
  })
  await renderSegmented({ onValueChange })
  return open
}

it('a pointer press survives the blur of the focused option: the click is not lost to the swap', async () => {
  const onValueChange = vi.fn()
  const open = await renderWithGatedTooltipImport(onValueChange)
  try {
    const spanish = screen.getByRole('radio', { name: 'Español' })
    const catalan = screen.getByRole('radio', { name: 'Català' })
    act(() => spanish.focus())

    fireEvent.pointerDown(catalan)
    act(() => catalan.focus())
    fireEvent.blur(spanish)
    open()
    await new Promise((resolve) => setTimeout(resolve, 30))
    expect(screen.queryByRole('tooltip')).toBeNull()
    expect(screen.getByRole('radio', { name: 'Català' })).toBe(catalan)

    fireEvent.pointerUp(catalan)
    fireEvent.click(catalan)

    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('ca')
    expect(await screen.findByRole('tooltip')).not.toBeNull()
  } finally {
    vi.doUnmock('../../overlays/tooltip/tooltip')
    vi.resetModules()
  }
})

function trackPressListeners() {
  const live = new Set<unknown>()
  const isPress = (type: string) => type === 'pointerup' || type === 'pointercancel'
  const add = window.addEventListener.bind(window)
  const remove = window.removeEventListener.bind(window)
  const addSpy = vi.spyOn(window, 'addEventListener').mockImplementation((...args: unknown[]) => {
    const [type, listener] = args as [string, EventListener]
    if (isPress(type)) live.add(`${type}`.concat(String(listenerId(listener))))
    add(...(args as Parameters<typeof add>))
  })
  const removeSpy = vi
    .spyOn(window, 'removeEventListener')
    .mockImplementation((...args: unknown[]) => {
      const [type, listener] = args as [string, EventListener]
      if (isPress(type)) live.delete(`${type}`.concat(String(listenerId(listener))))
      remove(...(args as Parameters<typeof remove>))
    })
  return {
    live,
    restore: () => {
      addSpy.mockRestore()
      removeSpy.mockRestore()
    },
  }
}
const ids = new WeakMap<object, number>()
let lastId = 0
function listenerId(listener: unknown): number {
  const key = listener as object
  if (!ids.has(key)) ids.set(key, ++lastId)
  return ids.get(key) as number
}

it('ending a press removes both window listeners, whichever event ended it', async () => {
  await renderSegmented()
  const tracker = trackPressListeners()
  try {
    const group = screen.getByRole('radiogroup', { name: 'Idioma' })
    for (const end of ['pointerUp', 'pointerCancel'] as const) {
      fireEvent.pointerDown(group)
      fireEvent[end](window)
      expect([...tracker.live]).toEqual([])
    }
  } finally {
    tracker.restore()
  }
})

it('unmounting during a press leaves no window listener', async () => {
  const { Segmented } = await load()
  const { unmount } = render(
    <Segmented label="Idioma" value="es" onValueChange={() => {}} options={LANGUAGES} />,
  )
  const tracker = trackPressListeners()
  try {
    fireEvent.pointerDown(screen.getByRole('radiogroup', { name: 'Idioma' }))
    unmount()
    expect([...tracker.live]).toEqual([])
  } finally {
    tracker.restore()
  }
})

it('the busy option draws its spinner in blue and does not change its label colour (ticket 313)', async () => {
  await renderSegmented({ busy: 'ca' })

  const { className } = screen.getByRole('radio', { name: 'Català' })

  expect(className).toContain('aria-busy:before:border-info')
  expect(className).not.toContain('aria-busy:before:border-current')
})
