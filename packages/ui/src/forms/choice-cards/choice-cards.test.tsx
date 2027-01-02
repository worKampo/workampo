import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, expect, it } from 'vitest'
import { ChoiceCards } from './choice-cards'

afterEach(cleanup)

function Probe() {
  const [value, setValue] = useState('member')
  return (
    <ChoiceCards
      label="Rol"
      options={[
        {
          value: 'admin',
          label: 'Administrador',
          description: 'Todo menos la propiedad.',
          aside: <button type="button">Qué puede hacer</button>,
        },
        { value: 'member', label: 'Miembro' },
      ]}
      value={value}
      onValueChange={setValue}
    />
  )
}
const radio = (name: string) => screen.getByRole<HTMLInputElement>('radio', { name })

it('#411 a group of radios, each named by its label and described by its line', () => {
  render(<Probe />)

  expect(screen.getByRole('radiogroup', { name: 'Rol' })).toBeTruthy()
  expect(radio('Miembro').checked).toBe(true)
  const text = document.getElementById(
    radio('Administrador').getAttribute('aria-describedby') ?? '',
  )
  expect(text?.textContent).toBe('Todo menos la propiedad.')
  expect(radio('Miembro').getAttribute('aria-describedby')).toBeNull()
})

it('#732 pressing what a card has at its end does not choose it', () => {
  render(<Probe />)

  fireEvent.click(screen.getByRole('button', { name: 'Qué puede hacer' }))

  expect(radio('Miembro').checked).toBe(true)
  expect(radio('Administrador').checked).toBe(false)
})

it('#360 what goes before the name is not part of it, and chooses the card too', () => {
  const chosen: string[] = []
  render(
    <ChoiceCards
      label="Nuevo propietario"
      options={[{ value: 'luis', label: 'Luis Pérez', leading: <span>LP</span> }]}
      value=""
      onValueChange={(value) => chosen.push(value)}
    />,
  )

  fireEvent.click(screen.getByText('LP'))

  expect(radio('Luis Pérez').checked).toBe(false)
  expect(chosen).toEqual(['luis'])
})

it('#827 a disabled card is not chosen, and its line still says why', () => {
  const chosen: string[] = []
  render(
    <ChoiceCards
      label="Nuevo propietario"
      options={[
        { value: 'luis', label: 'Luis Pérez', description: 'No puede recibirla.', disabled: true },
      ]}
      value=""
      onValueChange={(value) => chosen.push(value)}
    />,
  )

  fireEvent.click(screen.getByText('No puede recibirla.'))

  expect(radio('Luis Pérez').disabled).toBe(true)
  expect(chosen).toEqual([])
})

it('#411 pressing anywhere on a card chooses it', () => {
  render(<Probe />)

  fireEvent.click(screen.getByText('Todo menos la propiedad.'))

  expect(radio('Administrador').checked).toBe(true)
  expect(radio('Miembro').checked).toBe(false)
})
