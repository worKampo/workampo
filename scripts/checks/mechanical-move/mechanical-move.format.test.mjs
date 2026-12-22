import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatPairs } from './mechanical-move.format.mjs'

test('a file Biome cannot parse is refused alone; the others are formatted in the same run', () => {
  const sorted = "import { a } from './a.mjs'\nimport { b } from './b.mjs'\nb(a)\n"
  const unsorted = "import { b } from './b.mjs'\nimport { a } from './a.mjs'\nb(a)\n"
  const [broken, kept] = formatPairs([
    { ext: '.mjs', before: 'const a = (\n', after: 'const a = (\n' },
    { ext: '.mjs', before: sorted, after: unsorted },
  ])

  assert.equal(broken.failed, true)
  assert.equal(kept.failed, false)
  assert.equal(kept.before, kept.after)
})
