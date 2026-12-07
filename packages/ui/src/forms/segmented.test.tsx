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

it('a focused option shows a tooltip equal to its accessible name', async () => {
  await renderSegmented()

  act(() => screen.getByRole('radio', { name: 'Català' }).focus())

  const tooltip = await screen.findByRole('tooltip')
  expect(tooltip.textContent).toBe('Català')
})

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
