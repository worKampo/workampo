// Plan of 2026-12-19: .work/ is git-ignored, so `pr` reads the folder's temporaries first, and only
// when the folder's progress is the ticket's: an earlier ticket's never reaches the new PR.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fakeIo } from '../test-support/fake-io.mjs'
import { PROGRESS } from '../test-support/fixtures.mjs'
import { readTemporaries } from './pr-temporaries.mjs'

const io = (progress) =>
  fakeIo(
    { 'git cat-file': new Error('missing'), 'git log': '' },
    { files: { '.work/PROGRESS.md': progress, '.work/plan.md': '# Plan\n' } },
  )

test("pr reads the folder's temporaries when its progress is the ticket's", () => {
  const saved = readTemporaries(9, io(PROGRESS))
  assert.equal(saved.progress, PROGRESS)
  assert.equal(saved.plan, '# Plan\n')
})

test("pr ignores the folder's temporaries of an earlier ticket", () => {
  const saved = readTemporaries(15, io(PROGRESS))
  assert.equal(saved.progress, null)
  assert.equal(saved.plan, null)
})
