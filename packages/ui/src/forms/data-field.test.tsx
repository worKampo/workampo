import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { loadDataField } from './test-support/planned.test-support'

const UNICODE = 'Ñandú Ågård 北京 مرحبا'

describe('DataField', () => {
  it.fails('E9 shows the label and the value as text, with no input and no border', async () => {
    const DataField = await loadDataField()
    const { container } = render(<DataField label="Nombre">Aisha</DataField>)

    expect(screen.getByText('Nombre')).toBeTruthy()
    expect(screen.getByText('Aisha')).toBeTruthy()
    expect(container.querySelector('input, textarea, select, button')).toBeNull()
  })

  it.fails('E9 the value is left to the browser to orient: dir="auto"', async () => {
    const DataField = await loadDataField()
    render(<DataField label="Nombre">{UNICODE}</DataField>)

    expect(screen.getByText(UNICODE).getAttribute('dir')).toBe('auto')
  })

  it.fails('E9 an empty, undefined or blank value shows a dash', async () => {
    const DataField = await loadDataField()
    const { container, rerender } = render(<DataField label="Teléfono" />)

    expect(screen.getByText('—')).toBeTruthy()

    rerender(<DataField label="Teléfono">{''}</DataField>)
    expect(container.textContent).toContain('—')

    rerender(<DataField label="Teléfono">{undefined}</DataField>)
    expect(container.textContent).toContain('—')
  })

  it.fails('E9 a long label and a long value are kept whole', async () => {
    const DataField = await loadDataField()
    const label = `Etiqueta muy larga ${'palabra '.repeat(40)}`.trim()
    const value = 'x'.repeat(500)
    render(<DataField label={label}>{value}</DataField>)

    expect(screen.getByText(label)).toBeTruthy()
    expect(screen.getByText(value)).toBeTruthy()
  })
})
