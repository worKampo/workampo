import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { Tabs } from './tabs'

afterEach(cleanup)

const ITEMS = [
  { id: 'general', label: 'General' },
  { id: 'accesos', label: 'Accesos' },
  { id: 'otros', label: 'Otros' },
]

it.each([
  { tone: 'warning' as const, text: 'cerca del límite', sign: true },
  { tone: 'info' as const, text: 'pide más', sign: false },
])('a tab with something to look at says what after its name: $text', ({ sign, ...notice }) => {
  render(
    <Tabs
      items={[
        { id: 'general', label: 'General' },
        { id: 'limits', label: 'Límites', notice },
      ]}
      value="general"
      onChange={() => {}}
      label="Secciones"
    />,
  )

  expect(screen.getByRole('tab', { name: 'General' })).toBeTruthy()
  const tab = screen.getByRole('tab', { name: new RegExp(`^Límites\\s*, ${notice.text}$`) })
  expect(tab.querySelector('svg') !== null).toBe(sign)
})

function Harness({ onChange = () => {} }: { onChange?: (id: string) => void }) {
  const [value, setValue] = useState('general')
  return (
    <Tabs
      items={ITEMS}
      value={value}
      onChange={(id) => {
        onChange(id)
        setValue(id)
      }}
      label="Secciones"
      idPrefix="t"
    >
      <p>{`panel ${value}`}</p>
    </Tabs>
  )
}

it('is a tablist of tabs, only the selected one with aria-selected and tab stop', () => {
  render(<Harness />)

  expect(screen.getByRole('tablist', { name: 'Secciones' })).toBeTruthy()
  const tabs = screen.getAllByRole('tab')
  expect(tabs.map((tab) => tab.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false'])
  expect(tabs.map((tab) => tab.tabIndex)).toEqual([0, -1, -1])
})

it('links each tab to the panel and the panel back to the selected tab', () => {
  render(<Harness />)

  const tab = screen.getByRole('tab', { name: 'General' })
  const panel = screen.getByRole('tabpanel')
  expect(tab.getAttribute('aria-controls')).toBe(panel.id)
  expect(panel.getAttribute('aria-labelledby')).toBe(tab.id)
  expect(panel.textContent).toBe('panel general')
})

it('a click selects the tab', () => {
  const onChange = vi.fn()
  render(<Harness onChange={onChange} />)

  fireEvent.click(screen.getByRole('tab', { name: 'Accesos' }))

  expect(onChange).toHaveBeenCalledWith('accesos')
  expect(screen.getByRole('tabpanel').textContent).toBe('panel accesos')
})

it('arrow keys move and select, wrapping around; Home and End go to the ends', () => {
  render(<Harness />)
  screen.getByRole('tab', { name: 'General' }).focus()

  fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowRight' })
  expect(document.activeElement?.textContent).toBe('Accesos')
  expect(screen.getByRole('tab', { name: 'Accesos' }).getAttribute('aria-selected')).toBe('true')

  fireEvent.keyDown(document.activeElement as Element, { key: 'End' })
  expect(document.activeElement?.textContent).toBe('Otros')

  fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowRight' })
  expect(document.activeElement?.textContent).toBe('General')

  fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowLeft' })
  expect(document.activeElement?.textContent).toBe('Otros')

  fireEvent.keyDown(document.activeElement as Element, { key: 'Home' })
  expect(document.activeElement?.textContent).toBe('General')
})
