import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { Input } from '../../input/input'
import { EditGroup } from './edit-group'

const LABELS = { text: 'Sin guardar', cancel: 'Cancelar', save: 'Guardar', saving: 'Guardando…' }

function Group() {
  const [dirty, setDirty] = useState(true)

  return (
    <>
      <button type="button">Antes</button>
      <EditGroup
        label="Manejo"
        dirty={dirty}
        onSave={() => setDirty(false)}
        onCancel={() => setDirty(false)}
        labels={LABELS}
      >
        <Input aria-label="Número" />
        <Input aria-label="Nombre" />
      </EditGroup>
    </>
  )
}

describe('EditGroup, the focus when its bar goes (ticket 542)', () => {
  for (const name of ['Guardar', 'Cancelar']) {
    it(`E8 of ticket 542 «${name}» with the focus in the bar gives it to the first field of the group`, () => {
      render(<Group />)

      const button = screen.getByRole('button', { name })

      button.focus()
      fireEvent.click(button)

      expect(screen.queryByRole('region')).toBeNull()
      expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Número' }))
    })
  }

  it('E8 of ticket 542 with the focus elsewhere, the bar going leaves it where it was', () => {
    render(<Group />)

    const before = screen.getByRole('button', { name: 'Antes' })

    before.focus()
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(document.activeElement).toBe(before)
  })
})
