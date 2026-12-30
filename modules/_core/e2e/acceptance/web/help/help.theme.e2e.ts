import { expect, type Page, test } from '@playwright/test'
import { chooseInUserMenu, openStructure, title } from './help.test-support'

// Ticket #438: the help follows the theme of the app, from the first paint.
test.use({ locale: 'es-ES' })

const TITLE = 'Ayuda'
const THEME_KEY = 'workampo:theme'

// How light each of the first frames of the next pages is (0 black, 1 white).
async function sampleFirstFrames(page: Page) {
  await page.addInitScript(() => {
    const frames: number[] = []
    Object.assign(window, { frames_: frames })
    const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    // body's background, else html's, else the white canvas.
    const luminance = () => {
      for (const node of [document.body, document.documentElement]) {
        if (!context) break
        context.clearRect(0, 0, 1, 1)
        context.fillStyle = getComputedStyle(node).backgroundColor
        context.fillRect(0, 0, 1, 1)
        const [r = 0, g = 0, b = 0, a = 0] = context.getImageData(0, 0, 1, 1).data
        if (a > 0) return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
      }

      return 1
    }
    const sample = () => {
      if (document.body) frames.push(luminance())
      if (frames.length < 20) requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  })
}

async function expectFromFirstPaint(page: Page, theme: 'dark' | 'light') {
  await page.waitForFunction(
    () => (window as Window & { frames_?: number[] }).frames_?.length === 20,
  )
  const frames = await page.evaluate(
    () => (window as Window & { frames_?: number[] }).frames_ ?? [],
  )
  for (const luminance of frames)
    if (theme === 'dark') expect(luminance).toBeLessThan(0.25)
    else expect(luminance).toBeGreaterThan(0.75)
  const html = page.locator('html')
  if (theme === 'dark') await expect(html).toHaveClass(/(^| )dark( |$)/)
  else await expect(html).not.toHaveClass(/(^| )dark( |$)/)
}

test('@id:public-site-438-6 with the dark theme chosen in the app, the help is dark from the first paint', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await openStructure(page)
  await chooseInUserMenu(page, 'Oscuro')
  await sampleFirstFrames(page)

  await page.goto('/docs')

  await expect(title(page, TITLE)).toBeVisible()
  await expectFromFirstPaint(page, 'dark')
})

for (const [choice, system, shown] of [
  ['light', 'dark', 'light'],
  [null, 'dark', 'dark'],
  [null, 'light', 'light'],
  ['system', 'dark', 'dark'],
] as const)
  test(`@id:public-site-438-6 with ${choice ?? 'no'} choice in the app and a ${system} system, the help is ${shown}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: system })
    if (choice)
      await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [
        THEME_KEY,
        choice,
      ] as const)
    await sampleFirstFrames(page)

    await page.goto('/docs')

    await expect(title(page, TITLE)).toBeVisible()
    await expectFromFirstPaint(page, shown)
  })
