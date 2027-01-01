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

test('the history’s screen rises with the scroll, and hides earlier going back up', async ({
  page,
}) => {
  await page.goto('/es/')
  const app = page.locator('.history .app')
  // How much of its own height it is still below its place. Scrolled at once: the way is what counts.
  const below = () =>
    app.evaluate((node) => Number.parseFloat(getComputedStyle(node).translate.split(' ')[1] ?? '0'))
  const scrollTo = (share: number) =>
    page.evaluate((entered) => {
      const { top } = document.querySelector('.history')?.getBoundingClientRect() ?? { top: 0 }
      window.scrollTo({ top: scrollY + top - innerHeight * (1 - entered), behavior: 'instant' })
    }, share)

  await scrollTo(0.2)
  await expect.poll(below).toBeGreaterThan(90)
  await scrollTo(0.8)
  await expect.poll(below).toBeLessThan(60)
  const goingDown = await below()
  await scrollTo(1.2)
  await expect.poll(below).toBe(0)

  await scrollTo(0.8)
  await expect.poll(below).toBeGreaterThan(goingDown + 10)
})

// The letters of the title that the script takes out of their place, each looked at when it is furthest.
const scattered = (page: Page) =>
  page.evaluate(
    () =>
      document
        .getAnimations()
        .filter((animation) => !(animation instanceof CSSAnimation))
        .filter((animation) => {
          const letter = (animation.effect as KeyframeEffect).target
          if (!letter?.closest('[data-loose]')) return false
          const now = animation.currentTime
          // The script's OUT_MS.
          animation.currentTime = 240
          const { translate } = getComputedStyle(letter)
          animation.currentTime = now

          return translate.split(' ').some((length) => Math.abs(Number.parseFloat(length)) > 1)
        }).length,
  )
const lettersAtRest = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(
        () =>
          [...document.querySelectorAll('[data-loose] i')].filter(
            (letter) => letter.getAnimations().length > 0,
          ).length,
      ),
    )
    .toBe(0)

test('the loose letters of the title scatter once each time the mouse enters, and come back', async ({
  page,
}) => {
  await page.goto('/es/')
  await lettersAtRest(page)
  const letters = page.locator('[data-loose] i')

  for (const _ of [1, 2]) {
    await page.mouse.move(5, 300)
    await page.locator('[data-loose] .word').first().hover()
    expect(await scattered(page)).toBe(await letters.count())
    await lettersAtRest(page)
    // Still over them, they do not start again.
    await page.locator('[data-loose] .word').last().hover()
    expect(await scattered(page)).toBe(0)
  }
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
