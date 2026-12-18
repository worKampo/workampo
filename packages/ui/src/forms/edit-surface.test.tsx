import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Form } from './form'
import { loadEditSurface } from './test-support/planned.test-support'

async function probe() {
  const { EditSurface, useEditSurface } = await loadEditSurface()

  function Probe() {
    const surface = useEditSurface()

    return <output data-testid="surface">{surface ? JSON.stringify(surface) : 'none'}</output>
  }

  return { EditSurface, Probe }
}

describe('EditSurface', () => {
  it.fails('E1 outside any surface, useEditSurface is null', async () => {
    const { Probe } = await probe()
    render(<Probe />)

    expect(screen.getByTestId('surface').textContent).toBe('none')
  })

  it.fails('E1 inside, it gives its type and not read-only by default', async () => {
    const { EditSurface, Probe } = await probe()
    render(
      <EditSurface type="record">
        <Probe />
      </EditSurface>,
    )

    expect(JSON.parse(screen.getByTestId('surface').textContent ?? '')).toEqual({
      type: 'record',
      readOnly: false,
    })
  })

  it.fails('E9 inside, it gives read-only and the type of a settings page', async () => {
    const { EditSurface, Probe } = await probe()
    render(
      <EditSurface type="settings" readOnly>
        <Probe />
      </EditSurface>,
    )

    expect(JSON.parse(screen.getByTestId('surface').textContent ?? '')).toEqual({
      type: 'settings',
      readOnly: true,
    })
  })

  it.fails('E1 a Form inside a record does not take the focus, even with the default', async () => {
    const { EditSurface } = await probe()
    render(
      <EditSurface type="record">
        <Form aria-label="Ficha">
          <input aria-label="Nombre" />
        </Form>
      </EditSurface>,
    )

    expect(document.activeElement).toBe(document.body)
  })

  it.fails('E2 a Form inside a form surface takes the focus on its first field', async () => {
    const { EditSurface, Probe } = await probe()
    render(
      <EditSurface type="form">
        <Probe />
        <Form aria-label="Invitar">
          <input aria-label="Nombre" />
        </Form>
      </EditSurface>,
    )

    expect(screen.getByTestId('surface').textContent).toContain('"form"')
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Nombre' }))
  })
})
