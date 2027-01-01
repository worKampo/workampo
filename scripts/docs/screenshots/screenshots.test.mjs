import assert from 'node:assert/strict'
import { globSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname } from 'node:path'
import { test } from 'node:test'
import { LANGUAGES } from '../../../packages/i18n/src/index.ts'
import { chosenGuides, shotFile } from './screenshots.mjs'

// ADR-0028: about 500 KB at most for each image.
const MAX_BYTES = 500 * 1024

test('with no guide asked, all of them; an unknown one is said', () => {
  assert.deepEqual(chosenGuides([]), [
    'invitation',
    'home',
    'team',
    'roles',
    'structure',
    'settings',
    'history',
    'account',
  ])
  assert.deepEqual(chosenGuides(['structure']), ['structure'])
  assert.throws(() => chosenGuides(['nope']), /nope/)
})

test('each captured guide has its images in every language and theme, none too heavy', () => {
  for (const guide of chosenGuides([]))
    for (const language of LANGUAGES)
      for (const theme of ['light', 'dark']) {
        const file = shotFile({ language, guide, theme })
        assert.ok(statSync(file).size <= MAX_BYTES, `${file} is over 500 KB`)
      }
})

test('every image of a guide says what it shows', () => {
  for (const file of globSync('apps/marketing/src/content/docs/**/*.md'))
    assert.doesNotMatch(readFileSync(file, 'utf8'), /!\[\s*\]/, file)
})

test('no image is left beside the guides without its command', () => {
  const known = chosenGuides([]).flatMap((guide) => [`${guide}-light.png`, `${guide}-dark.png`])
  const images = globSync('apps/marketing/src/content/docs/**/*.{png,jpg,webp}')

  for (const file of images)
    assert.ok(known.includes(basename(file)), `${basename(file)} in ${dirname(file)}`)
})
