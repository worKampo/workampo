import { afterEach, describe, expect, it } from 'vitest'
import { focusTitleIfLost, pageTitle } from './page-title-focus'

// Ticket #73: after «Desactivar» or «Reactivar» the focus never falls to the page body.

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

describe('the page title as the place the focus goes back to', () => {
  it('@id:companies-73-13 is the page heading, made focusable by code only', () => {
    document.body.innerHTML = '<main><h1>Estructura</h1></main>'

    const title = pageTitle()

    expect(title?.textContent).toBe('Estructura')
    expect(title?.tabIndex).toBe(-1)
  })

  it('@id:companies-73-14 takes the focus when the row that had it left the list', async () => {
    document.body.innerHTML =
      '<main><h1>Estructura</h1><button type="button">Acciones</button></main>'
    const row = document.querySelector('button') as HTMLButtonElement
    row.focus()
    row.remove()

    focusTitleIfLost()
    await frame()

    expect(document.activeElement?.textContent).toBe('Estructura')
  })

  it('@id:companies-73-14 leaves the focus where the person moved it', async () => {
    document.body.innerHTML =
      '<main><h1>Estructura</h1><button type="button">Buscar</button></main>'
    const search = document.querySelector('button') as HTMLButtonElement
    search.focus()

    focusTitleIfLost()
    await frame()

    expect(document.activeElement).toBe(search)
  })
})
