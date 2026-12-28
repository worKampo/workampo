import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { takeQueue } from './go.place.mjs'
import { readQueue, writeQueue } from './go.queue.mjs'

function folders(t) {
  const root = mkdtempSync(join(tmpdir(), 'pnpm-go-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const [main, dir] = [join(root, 'main'), join(root, 'ticket')]
  for (const path of [main, join(dir, '.work')]) mkdirSync(path, { recursive: true })
  return { main, dir, work: join(dir, '.work') }
}
const queue = writeQueue({ tickets: [412, 685] })
const mark = (at) => JSON.stringify({ pid: process.pid, at })

test('a queue halfway in the main folder moves to .work and goes on', (t) => {
  const { main, dir, work } = folders(t)
  writeFileSync(join(main, 'queue.md'), queue)
  writeFileSync(join(main, 'queue.lock'), mark(0))
  const path = takeQueue({ main, dir })
  assert.equal(path, join(work, 'queue.md'))
  assert.deepEqual(readQueue(readFileSync(path, 'utf8')), { tickets: [412, 685] })
  assert.equal(existsSync(join(main, 'queue.md')), false)
  assert.equal(existsSync(join(main, 'queue.lock')), false)
})

test('the queue already in .work is never replaced by an old one, which is not deleted', (t) => {
  const { main, dir, work } = folders(t)
  writeFileSync(join(work, 'queue.md'), queue)
  writeFileSync(join(main, 'queue.md'), writeQueue({ prd: 11 }))
  assert.equal(readFileSync(takeQueue({ main, dir }), 'utf8'), queue)
  assert.equal(existsSync(join(main, 'queue.md')), true)
})

test('two consoles never work at once, wherever the other keeps its mark', (t) => {
  for (const place of ['main', 'work']) {
    const all = folders(t)
    writeFileSync(join(all[place], 'queue.lock'), mark(Date.now()))
    writeFileSync(join(all.main, 'queue.md'), queue)
    assert.throws(() => takeQueue(all), /otra consola/)
    assert.equal(existsSync(join(all.main, 'queue.md')), true)
  }
})
