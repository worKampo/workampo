import { expect, type Page, test } from '@playwright/test'

// Note 679: the landing's movements, on the compiled page. A minifier can write a rule the browser
// refuses, and then the page stays still with no error (docs/adr/0087-theme-and-type-of-workampos-web.md).

// Those that do not follow the scroll: the main button's, on hover; the cover's letters, on load; the ear
// tags' swing and the cursor's blink, when their section comes into view.
const BY_TIME = ['button-swing', 'fall-into-line', 'tag-swing', 'cursor-blink']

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

// The animations of one section that run with the time, as their names.
const runningByTime = (page: Page, section: string) =>
  page.evaluate(
    (selector) =>
      document
        .getAnimations()
        .filter(({ timeline }) => timeline?.constructor.name === 'DocumentTimeline')
        .filter(({ effect }) => (effect as KeyframeEffect).target?.closest(selector))
        .map((animation) => (animation as CSSAnimation).animationName)
        .filter((name) => name === 'tag-swing' || name === 'cursor-blink')
        .sort(),
    section,
  )

for (const { section, names } of [
  { section: '.number', names: ['tag-swing'] },
  { section: '.start', names: ['cursor-blink', 'tag-swing'] },
]) {
  test(`${section} moves once by time when it comes into view, and rests`, async ({ page }) => {
    await page.goto('/es/')
    expect(await runningByTime(page, section)).toEqual([])

    await page.locator(section).scrollIntoViewIfNeeded()
    await expect.poll(() => runningByTime(page, section)).toEqual(names)

    // No more scrolling: the swing ends on its own, the blink (the longest) some 5 s later.
    await expect.poll(() => runningByTime(page, section), { timeout: 10_000 }).toEqual([])
    await expect(page.locator(`${section} .tag`)).toHaveCSS('rotate', 'none')
  })
}
