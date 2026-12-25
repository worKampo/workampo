import { expect, type Page, test } from '@playwright/test'

// Note 679: the landing's movements, on the compiled page. A minifier can write a rule the browser
// refuses, and then the page stays still with no error (docs/adr/0087-theme-and-type-of-workampos-web.md).

// The two that do not follow the scroll: the main button's, on hover, and the cover's letters, on load.
const BY_TIME = ['button-swing', 'fall-into-line']

const motionOf = (page: Page) =>
  page.evaluate(() => {
    const written: string[] = []
    const read = (rules: CSSRuleList) => {
      for (const rule of rules) {
        if (rule instanceof CSSKeyframesRule) written.push(rule.name)
        else if (rule instanceof CSSGroupingRule) read(rule.cssRules)
      }
    }
    for (const sheet of document.styleSheets) read(sheet.cssRules)
    const running = document
      .getAnimations()
      .filter(({ timeline }) => timeline?.constructor.name === 'ViewTimeline')
      .filter(({ timeline }) => timeline?.currentTime !== null)
      .map((animation) => (animation as CSSAnimation).animationName)
    return { written, running: [...new Set(running)] }
  })

test('every movement of the landing follows the scroll in the compiled page', async ({ page }) => {
  await page.goto('/es/')
  const { written, running } = await motionOf(page)

  expect(written).toContain('phone-up')
  expect(running.sort()).toEqual(written.filter((name) => !BY_TIME.includes(name)).sort())
})

test('the phone of the first section rises as the page goes down', async ({ page }) => {
  await page.goto('/es/')
  const phone = page.locator('.phone')
  const moved = () => phone.evaluate((element) => getComputedStyle(element).translate)
  const before = await moved()
  await phone.scrollIntoViewIfNeeded()

  await expect.poll(moved).not.toBe(before)
})
