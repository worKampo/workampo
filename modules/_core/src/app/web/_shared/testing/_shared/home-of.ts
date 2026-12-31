import { screen, waitFor } from '@testing-library/react'
import { expect } from 'vitest'

// The home of `company` is on the screen, in Spanish. Its greeting names the person, so the window's title is what
// says which company it is.
export async function homeOf(company: string) {
  await waitFor(() => expect(document.title).toBe(`Inicio · ${company} · worKampo`))
  return screen.findByText(/^Hola/, { selector: 'h1' })
}
