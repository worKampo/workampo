import assert from 'node:assert/strict'
import { test } from 'node:test'
import { criticalFiles, parseCriticalPaths } from './critical-paths.mjs'

// Ticket #501: the stem widening of the tagged apps/api/src/index.ts entry, with the mode on and off.

const PATHS = parseCriticalPaths(
  '## Level 1\n- `apps/api/src/index.ts` `no-customers: level 2` - composes the API\n',
)
const INDEX = 'apps/api/src/index.ts'

function classify(changes, noCustomers) {
  const sides = new Map(
    changes.map(({ file, before, after, mode = after == null ? null : '100644' }) => [
      file,
      { before, after, mode },
    ]),
  )
  return criticalFiles({
    files: [...sides.keys()],
    paths: PATHS,
    contentOf: (file) => sides.get(file),
    noCustomers,
  })
}

test('E4: the stem widening of the tagged index.ts entry counts at level 2 in the mode, like the entry', () => {
  const files = ['apps/api/src/index.tsx', 'apps/api/src/index/index.ts', INDEX]
  const changes = files.map((file) => ({
    file,
    before: 'export const a = 1\n',
    after: 'export const a = 2\n',
  }))
  assert.deepEqual(classify(changes, true), { level1: [], level2: files })
})

test('E5: the stem widening of index.ts is level 1 with the mode off', () => {
  const files = ['apps/api/src/index.tsx', 'apps/api/src/index/index.ts']
  const changes = files.map((file) => ({
    file,
    before: 'export const a = 1\n',
    after: 'export const a = 2\n',
  }))
  assert.deepEqual(classify(changes, false), { level1: files, level2: [] })
})
