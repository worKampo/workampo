import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseArgs, parseIssueNumber } from './work-args.mjs'

test('issue numbers take 15 and #15', () => {
  assert.equal(parseIssueNumber('15'), 15)
  assert.equal(parseIssueNumber('#15'), 15)
  for (const bad of ['', '#', '0', '15a', '-3', '##15', '1.5'])
    assert.throws(() => parseIssueNumber(bad), /15 or #15/, bad)
})

test('parses commands, numbers and flags', () => {
  assert.equal(parseArgs([]).command, 'help')
  assert.equal(parseArgs(['--help']).command, 'help')
  assert.deepEqual(parseArgs(['status', '#9', '12', '--json']), {
    command: 'status',
    numbers: [9, 12],
    json: true,
    dryRun: false,
  })
  assert.equal(parseArgs(['resume', '--dry-run']).dryRun, true)
  assert.throws(() => parseArgs(['deploy']), /Unknown command/)
  assert.throws(() => parseArgs(['status', '--force']), /Unknown option/)
  assert.throws(() => parseArgs(['resume', '1', '2']), /at most one/)
  assert.throws(() => parseArgs(['inbox', '3']), /no issue numbers/)
})

test('start parses --refined-ok, which only start takes', () => {
  assert.equal(parseArgs(['start', '15', '--refined-ok']).refinedOk, true)
  assert.throws(() => parseArgs(['verify', '15', '--refined-ok']), /Unknown option "--refined-ok"/)
})

test('write commands parse their options', () => {
  assert.deepEqual(parseArgs(['start', '#15', '--dry-run']), {
    command: 'start',
    numbers: [15],
    json: false,
    dryRun: true,
  })
  assert.equal(parseArgs(['pr', '--title', 'feat: x', '--body-file', 's.md']).bodyFile, 's.md')
  assert.equal(parseArgs(['close', '15', '--learning', 'a b']).learning, 'a b')
  assert.equal(parseArgs(['verify', '96', '--keep-data']).keepData, true)
  assert.throws(() => parseArgs(['verify', '--fresh-data']), /one issue number/)
  assert.throws(() => parseArgs(['start', '96', '--keep-data']), /Unknown option "--keep-data"/)
  assert.throws(() => parseArgs(['start']), /one issue number/)
  assert.throws(() => parseArgs(['pr', '3']), /no issue numbers/)
  assert.throws(() => parseArgs(['close', '3', '--title', 'x']), /close takes no --title/)
  assert.throws(() => parseArgs(['pr', '--title']), /needs a value/)
  assert.throws(() => parseArgs(['close', '15', '--learning', '--dry-run']), /needs a value/)
  assert.throws(() => parseArgs(['pr', '--title', '--body-file', 's.md']), /needs a value/)
  assert.throws(() => parseArgs(['close', '15', '--learning', '--dryrun']), /needs a value/)
  assert.equal(parseArgs(['close', '15', '--learning=--dryrun']).learning, '--dryrun')
  assert.equal(parseArgs(['close', '15', '--learning', '-1 retry']).learning, '-1 retry')
  assert.throws(() => parseArgs(['close', '15', '--json=1']), /Unknown option "--json=1"/)
})

test('sync takes no issue numbers, only --dry-run', { todo: 'T1 of ticket 262' }, () => {
  const args = parseArgs(['sync'])
  assert.equal(args.command, 'sync')
  assert.deepEqual(args.numbers, [])
  assert.equal(parseArgs(['sync', '--dry-run']).dryRun, true)
  assert.throws(() => parseArgs(['sync', '3']), /no issue numbers/)
  assert.throws(() => parseArgs(['sync', '--keep-data']), /Unknown option "--keep-data"/)
})
