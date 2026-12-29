import type { AnyRouter } from '@tanstack/react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { focusOnNavigation, focusTitleIfLost, pageTitle } from './page-title-focus'

// Ticket #73: after «Desactivar» or «Reactivar» the focus never falls to the page body.

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

// Ticket #167: only the two events the focus listens to.
function fakeRouter() {
  const listeners = new Map<string, (event: object) => void>()
  const router = {
    subscribe: (name: string, listener: (event: object) => void) => listeners.set(name, listener),
  } as unknown as AnyRouter

  return {
    router,
    leave: () => listeners.get('onBeforeNavigate')?.({}),
    arrive: () => listeners.get('onRendered')?.({ fromLocation: {}, pathChanged: true }),
  }
}

describe('the focus on the title of the page just opened', () => {
  it('@id:companies-167-10 leaves whoever already types in the search of the new page', async () => {
    document.body.innerHTML = '<main><h1>Equipo</h1><input type="search" /></main>'
    const search = document.querySelector('input') as HTMLInputElement
    const { router, leave, arrive } = fakeRouter()
    focusOnNavigation(router)

    leave()
    arrive()
    search.focus()
    // The first letter goes to the address: another navigation, before the focus has moved.
    leave()
    await new Promise((resolve) => setTimeout(resolve, 100))

    expect(document.activeElement).toBe(search)
  })

  // A test that ended on a page just opened took the focus from the next one's account button, before its Enter.
  it('leaves the focus alone when the page it was for is gone', async () => {
    document.body.innerHTML = '<main><h1>Entrar</h1></main>'
    const { router, leave, arrive } = fakeRouter()
    focusOnNavigation(router)

    leave()
    arrive()
    document.body.innerHTML = '<button type="button">Ana</button><main><h1>Inicio</h1></main>'
    const account = document.querySelector('button') as HTMLButtonElement
    account.focus()
    await new Promise((resolve) => setTimeout(resolve, 100))

    expect(document.activeElement).toBe(account)
  })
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
