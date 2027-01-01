import type { Page } from '@playwright/test'

export const TITLES = {
  es: 'Tu ganado al día, sin papeles sueltos',
  en: 'Your herd up to date, no loose papers',
  ca: 'El teu ramat al dia, sense papers solts',
}

export const title = (page: Page, name: string = TITLES.es) =>
  page.getByRole('heading', { level: 1, name, exact: true })
// The landing's own header, at the top of the page.
export const signInLink = (page: Page) =>
  page.locator('header').getByRole('link', { name: 'Entrar', exact: true })
export const languages = (page: Page) => page.locator('#languages')
export const pathOf = (page: Page) => new URL(page.url()).pathname
