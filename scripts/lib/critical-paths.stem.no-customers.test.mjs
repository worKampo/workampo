import assert from 'node:assert/strict'
import { test } from 'node:test'
import { criticalFiles, parseCriticalPaths } from './critical-paths.mjs'

// Ticket #501: the stem widening of the tagged apps/api/src/index.ts entry, with the mode on and off.

const PATHS = parseCriticalPaths(
  '## Level 1\n- `apps/api/src/index.ts` `no-customers: level 2` - composes the API\n',
)
const INDEX = 'apps/api/src/index.ts'

function classify(changes, noCustomers) {
  const sides = new Map(changes.map(({ file, before, after }) => [file, { before, after }]))
  return criticalFiles({
    files: [...sides.keys()],
    paths: PATHS,
    contentOf: (file) => sides.get(file),
    noCustomers,
  })
}

test('E4: in the mode the tag lowers only the exact file; its stem siblings stay level 1', () => {
  const siblings = [
    'apps/api/src/index.tsx',
    'apps/api/src/index.js',
    'apps/api/src/index.mjs',
    'apps/api/src/index',
    'apps/api/src/index/index.ts',
  ]
  const changes = [...siblings, INDEX, 'APPS/api/src/Index.ts'].map((file) => ({
    file,
    before: 'export const a = 1\n',
    after: 'export const a = 2\n',
  }))
  assert.deepEqual(classify(changes, true), {
    level1: siblings,
    level2: [INDEX, 'APPS/api/src/Index.ts'],
  })
})

test('E5: the stem widening of index.ts is level 1 with the mode off', () => {
  const files = ['apps/api/src/index.tsx', 'apps/api/src/index', 'apps/api/src/index/index.ts']
  const changes = files.map((file) => ({
    file,
    before: 'export const a = 1\n',
    after: 'export const a = 2\n',
  }))
  assert.deepEqual(classify(changes, false), { level1: files, level2: [] })
})
