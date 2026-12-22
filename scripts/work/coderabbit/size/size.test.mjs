import assert from 'node:assert/strict'
import { test } from 'node:test'
import { branchReviewable, showSize, sizeLine } from './size.mjs'

const files = (count) => Array.from({ length: count }, (_, i) => `src/file-${i}.ts`)

const diffIo = (changed, logs) => ({
  run: () => changed.join('\0'),
  readFile: () => 'reviews:\n  path_filters:\n    - "!**/*.lock"\n',
  log: (line) => logs.push(line),
})

test('the size counts what CodeRabbit reviews, without .work/ nor excluded files', () => {
  const io = diffIo([...files(3), '.work/tasks.md', 'pnpm.lock'], [])
  assert.deepEqual(branchReviewable(io), files(3))
})

test('the size warns from 80 reviewable files, so the cut falls at the end of a layer', () => {
  assert.equal(sizeLine(79), 'PR size: 79 reviewable files of 100.')
  assert.match(sizeLine(80), /From 80 on, cut: finish this layer/)
  const logs = []
  showSize(diffIo(files(85), logs))
  assert.equal(logs.length, 1)
  assert.match(logs[0], /^PR size: 85 reviewable files of 100\. From 80 on, cut/)
})

test('without origin/master the size is not shown and nothing fails', () => {
  const logs = []
  const io = {
    run: () => {
      throw new Error('unknown revision origin/master')
    },
    log: (line) => logs.push(line),
  }
  showSize(io)
  assert.deepEqual(logs, [])
})
