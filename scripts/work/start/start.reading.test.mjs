import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TOKEN } from '../test-support/fake-io.mjs'
import { CONFIG, ISSUE_15 } from '../test-support/fixtures.mjs'
import {
  READING_ALL_SIZES,
  READING_AT_PR,
  READING_COMPANIES,
  READING_FILES,
  READING_M_EXTRA,
} from '../test-support/reading.mjs'
import { start } from './start.mjs'
import { said, startIo } from './start.test-support.mjs'

// Ticket 268: start prints what to read for the size and the domains, as line ranges, after its last line.
const afterRead = (io) =>
  said(io)
    .split('Read:')[1]
    ?.split('\n')
    .map((line) => line.trim()) ?? []

test('start prints the reading of its size and domain as line ranges, under "Read:" after its last line', () => {
  const io = startIo({}, { env: { GH_TOKEN: TOKEN }, files: READING_FILES })
  start(io, { args: { numbers: [15] }, config: CONFIG })
  const out = said(io)
  assert.ok(out.indexOf('Read:') > out.indexOf('open its session there'), out)
  const lines = afterRead(io)
  for (const line of [...READING_ALL_SIZES, ...READING_M_EXTRA, READING_COMPANIES])
    assert.ok(lines.includes(line), `${line} in ${lines.join(' | ')}`)
  assert.ok(!lines.some((line) => line.startsWith('docs/learnings.md') && /access/.test(line)))
})

test('start for an S ticket with no area label prints only the reading every size has', () => {
  const issue = { ...ISSUE_15, labels: [{ name: 'size:S' }, { name: 'type:feature' }] }
  const io = startIo(
    { 'gh issue view 15': issue },
    { env: { GH_TOKEN: TOKEN }, files: READING_FILES },
  )
  start(io, { args: { numbers: [15] }, config: CONFIG })
  const lines = afterRead(io).filter((line) => line.startsWith('docs/'))
  assert.deepEqual(lines.sort(), [...READING_ALL_SIZES].sort())
})

test('start ignores an area label with no section in the learnings and a missing section in a doc', () => {
  const issue = { ...ISSUE_15, labels: [{ name: 'size:M' }, { name: 'area:billing' }] }
  const files = { ...READING_FILES, 'docs/agents/orchestrator.md': '# Orchestrator\n## Waves\nw\n' }
  const io = startIo({ 'gh issue view 15': issue }, { env: { GH_TOKEN: TOKEN }, files })
  start(io, { args: { numbers: [15] }, config: CONFIG })
  const lines = afterRead(io).filter((line) => line.startsWith('docs/'))
  assert.ok(lines.includes('docs/agents/orchestrator.md:2-3 Waves'), lines.join(' | '))
  assert.ok(!lines.some((line) => /Brief|billing/.test(line)))
  assert.equal(lines.filter((line) => line.startsWith('docs/learnings.md')).length, 1)
})

test('readingFor: the size is decided, so no "Flow by size"; the PR review only once the PR is open', async () => {
  const before = await readingFor({ size: 'M', areas: [] })
  assert.ok(!before.some((line) => /Flow by size|PR review|Review$/.test(line)), before.join(' | '))
  const after = await readingFor({ size: 'S', areas: [], hasPr: true })
  assert.deepEqual([...after].sort(), [...READING_ALL_SIZES, ...READING_AT_PR].sort())
})

// reading.mjs is pure: a section runs from its heading to the line before the next heading of the same or higher level.
const READING = '../_shared/reading.mjs'
const readingFor = async (input) => {
  const { readingFor: read } = await import(READING)
  return read({ readFile: (path) => READING_FILES[path], ...input })
}

test('readingFor: line ranges of the sections every size reads, the M and L ones, and the area', async () => {
  const small = await readingFor({ size: 'S', areas: [] })
  assert.deepEqual([...small].sort(), [...READING_ALL_SIZES].sort())
  for (const size of ['M', 'L']) {
    const lines = await readingFor({ size, areas: ['companies'] })
    assert.deepEqual(
      [...lines].sort(),
      [...READING_ALL_SIZES, ...READING_M_EXTRA, READING_COMPANIES].sort(),
      size,
    )
  }
})

test('readingFor: an area without a section adds nothing and a missing section is skipped', async () => {
  const none = await readingFor({ size: 'S', areas: ['billing'] })
  assert.deepEqual([...none].sort(), [...READING_ALL_SIZES].sort())
  const lines = await readingFor({
    size: 'M',
    areas: [],
    readFile: (path) =>
      path === 'docs/agents/orchestrator.md' ? '# O\n## Waves\nw\n' : READING_FILES[path],
  })
  assert.ok(lines.includes('docs/agents/orchestrator.md:2-3 Waves'))
  assert.ok(!lines.some((line) => line.endsWith('Brief')))
})
