import { expect, type Page, test } from '@playwright/test'

// Ticket #753: the search of the help, from its home and from a guide.
test.use({ locale: 'es-ES' })

const GUIDE = {
  es: 'Unidades: la estructura de tu empresa',
  ca: 'Unitats: l’estructura de la teva empresa',
} as const
const TOPICS = ['Empezar', 'Equipo y roles', 'Tu empresa', 'Tu cuenta y tus datos']

const searchField = (page: Page, name = 'Buscar en la ayuda') =>
  page.getByRole('searchbox', { name, exact: true })
const topics = (page: Page) => page.locator('main').getByRole('heading', { level: 2 })
const foundGuides = (page: Page) => page.locator('main section').getByRole('link')

test('@id:public-site-753-1 a word of a guide leaves only that guide, and an empty field brings the topics back', async ({
  page,
}) => {
  await page.goto('/es/docs/')
  await expect(topics(page)).toHaveText(TOPICS)

  // With no accent, and not in the title: the text is searched too.
  await searchField(page).fill('arbol')

  await expect(page.getByRole('status').filter({ hasText: '1 guía encontrada' })).toHaveCount(1)
  await expect(topics(page)).toHaveText(['Tu empresa'])
  await expect(foundGuides(page)).toHaveText([GUIDE.es])
  await expect(page.locator('main')).not.toContainText('{{')

  await searchField(page).fill('')
  await expect(topics(page)).toHaveText(TOPICS)
})

test('@id:public-site-753-1 the search is done with the keyboard alone, and is still there on the way back', async ({
  page,
}) => {
  await page.goto('/es/docs/')
  await searchField(page).focus()
  await page.keyboard.type('mover')
  await page.keyboard.press('Enter')
  await expect(topics(page)).toHaveText(['Tu empresa'])

  await page.keyboard.press('Tab')
  await expect(foundGuides(page)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: GUIDE.es })).toBeVisible()

  await page.goBack()
  await expect(searchField(page)).toHaveValue('mover')
  await expect(topics(page)).toHaveText(['Tu empresa'])
})

test('@id:public-site-753-2 the field of a guide leads to the home with the word searched, in the same language', async ({
  page,
}) => {
  // The address the «?» opens, with no language.
  await page.goto('/docs/structure')
  await searchField(page).fill('árbol & más')
  await searchField(page).press('Enter')

  await expect(page).toHaveURL((url) => url.pathname === '/es/docs/')
  await expect(searchField(page)).toHaveValue('árbol & más')
  await expect(foundGuides(page)).toHaveText([GUIDE.es])
  await expect(topics(page)).toHaveText(['Tu empresa'])
})

test('@id:public-site-753-3 a word of no guide says so, and leaves the topics and the contact', async ({
  page,
}) => {
  await page.goto('/es/docs/')
  // Its beginning, «el», is in the guide.
  await searchField(page).fill('elefante')

  await expect(page.getByText('Ninguna guía habla de «elefante»')).toHaveRole('status')
  await expect(topics(page)).toHaveText(TOPICS)
  await expect(page.getByRole('link', { name: 'Escribir a soporte' })).toBeVisible()

  // The guide has «pero» and «pulsa».
  for (const word of ['perro', 'pulso']) {
    await searchField(page).fill(word)
    await expect(page.getByText(`Ninguna guía habla de «${word}»`)).toHaveRole('status')
  }
})

test('@id:public-site-753-4 a word only the Spanish guide has is not found in Catalan', async ({
  page,
}) => {
  await page.goto('/es/docs/?q=unidad')
  await expect(topics(page)).toHaveText(['Equipo y roles', 'Tu empresa'])
  await page.goto('/ca/docs/')

  // The Catalan guides have «unitat», «accés» and «nom».
  for (const word of ['unidad', 'acceso', 'nombre']) {
    await searchField(page, 'Cerca a l’ajuda').fill(word)
    await expect(
      page.getByRole('status').filter({ hasText: `Cap guia parla de «${word}»` }),
    ).toHaveCount(1)
  }

  await searchField(page, 'Cerca a l’ajuda').fill('botiga')
  await expect(foundGuides(page)).toHaveText([GUIDE.ca])
})

test('@id:public-site-779-3 whoever is invited finds how to join by searching «invitación»', async ({
  page,
}) => {
  await page.goto('/es/docs/')
  await searchField(page).fill('invitación')

  const guide = foundGuides(page).filter({ hasText: 'Entrar con una invitación' })
  await guide.click()

  await expect(page).toHaveURL((url) => url.pathname === '/es/docs/invitation/')
})

test('@id:public-site-835-3 whoever has a new company finds its first steps by searching them', async ({
  page,
}) => {
  await page.goto('/es/docs/')
  await searchField(page).fill('primeros pasos')

  await foundGuides(page).filter({ hasText: 'Primeros pasos de tu empresa' }).click()

  await expect(page).toHaveURL((url) => url.pathname === '/es/docs/home/')
})
