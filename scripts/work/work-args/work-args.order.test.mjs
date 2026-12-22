// Ticket 392: the arguments and help of the order commands (ADR-0094).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { HELP, parseArgs } from './work-args.mjs'

const CREATE = ['issue', 'create', '--title', 't', '--body-file', 'b.md']

test('start --out-of-order takes a reason, never a blank one, and only start takes it', () => {
  assert.equal(parseArgs(['start', '15', '--out-of-order', 'the demo']).outOfOrder, 'the demo')
  assert.equal(parseArgs(['start', '15', '--out-of-order=the demo']).outOfOrder, 'the demo')
  const args = parseArgs(['start', '#15', '--out-of-order', 'a b', '--dry-run'])
  assert.deepEqual([args.numbers, args.outOfOrder, args.dryRun], [[15], 'a b', true])
  assert.throws(
    () => parseArgs(['start', '15', '--out-of-order', '']),
    /--out-of-order needs a reason/,
  )
  assert.throws(
    () => parseArgs(['start', '15', '--out-of-order', '  ']),
    /--out-of-order needs a reason/,
  )
  assert.throws(() => parseArgs(['start', '15', '--out-of-order']), /needs a value/)
  assert.throws(
    () => parseArgs(['close', '15', '--out-of-order', 'x']),
    /close takes no --out-of-order\./,
  )
})

test('next takes no issue numbers and only --json', () => {
  assert.deepEqual(parseArgs(['next']), {
    command: 'next',
    numbers: [],
    json: false,
    dryRun: false,
  })
  assert.equal(parseArgs(['next', '--json']).json, true)
  assert.throws(() => parseArgs(['next', '3']), /next takes no issue numbers/)
  assert.throws(() => parseArgs(['next', '--title', 'x']), /next takes no --title\./)
})

test('sub-issue --after takes an issue number, --first is a flag, and not both', () => {
  assert.equal(parseArgs(['sub-issue', '4', '15', '--after', '7']).after, 7)
  assert.equal(parseArgs(['sub-issue', '4', '15', '--after', '#7']).after, 7)
  assert.equal(parseArgs(['sub-issue', '4', '15', '--first']).first, true)
  assert.deepEqual(parseArgs(['sub-issue', '4', '15']).numbers, [4, 15])
  assert.throws(() => parseArgs(['sub-issue', '4', '15', '--after', 'x']), /not an issue number/)
  assert.throws(() => parseArgs(['sub-issue', '4', '15', '--after']), /needs a value/)
  assert.throws(
    () => parseArgs(['sub-issue', '4', '15', '--after', '7', '--first']),
    /--after.*--first|--first.*--after/,
  )
})

test('--after, --first, --parent and --remove belong only to their commands', () => {
  assert.throws(
    () => parseArgs(['block', '15', '--by', '9', '--after', '7']),
    /block takes no --after\./,
  )
  assert.throws(() => parseArgs(['start', '15', '--first']), /start takes no --first\./)
  assert.throws(() => parseArgs(['start', '15', '--remove']), /start takes no --remove\./)
  assert.throws(() => parseArgs(['close', '15', '--parent', '4']), /close takes no --parent\./)
  assert.throws(
    () => parseArgs(['sub-issue', '4', '15', '--parent', '3']),
    /sub-issue takes no --parent\./,
  )
  assert.throws(
    () => parseArgs(['sub-issue', '4', '15', '--remove']),
    /sub-issue takes no --remove\./,
  )
})

test('issue create --parent takes an issue number, with --after or --first, never both', () => {
  assert.equal(parseArgs([...CREATE, '--parent', '4']).parent, 4)
  assert.equal(parseArgs([...CREATE, '--parent', '#4']).parent, 4)
  const after = parseArgs([...CREATE, '--parent', '4', '--after', '7'])
  assert.deepEqual([after.parent, after.after], [4, 7])
  assert.equal(parseArgs([...CREATE, '--parent', '4', '--first']).first, true)
  assert.throws(() => parseArgs([...CREATE, '--after', '7']), /--parent/)
  assert.throws(() => parseArgs([...CREATE, '--first']), /--parent/)
  assert.throws(
    () => parseArgs([...CREATE, '--parent', '4', '--after', '7', '--first']),
    /--after.*--first|--first.*--after/,
  )
  assert.throws(() => parseArgs([...CREATE, '--parent', 'x']), /not an issue number/)
  assert.throws(
    () => parseArgs(['issue', 'comment', '15', '--body-file', 'b.md', '--parent', '4']),
    /takes no --parent/,
  )
})

test('block --remove is a flag only block takes', () => {
  const args = parseArgs(['block', '15', '--by', '9', '--remove'])
  assert.deepEqual([args.numbers, args.by, args.remove], [[15], 9, true])
  assert.equal(parseArgs(['block', '15', '--by', '9']).remove, undefined)
  assert.equal(parseArgs(['block', '15', '--by', '9', '--remove', '--json']).json, true)
})

test('help lists next and the new options, one line each', () => {
  const lines = HELP.split('\n')
  const has = (pattern) =>
    assert.ok(
      lines.some((line) => pattern.test(line)),
      String(pattern),
    )
  has(/^ {2}next \[--json\]/)
  has(/^ {2}start <n>.*\[--out-of-order "<reason>"\]/)
  has(/^ {2}sub-issue <prd> <n> \[--move\] \[--after <m> \| --first\]/)
  has(/^ {2}issue create .*\[--parent <prd>\] \[--after <m> \| --first\]/)
  has(/^ {2}block <n> --by <m> \[--remove\]/)
})

test('--move is a flag of sub-issue only', () => {
  assert.equal(parseArgs(['sub-issue', '4', '15', '--move']).move, true)
  assert.equal(parseArgs(['sub-issue', '4', '15', '--move', '--after', '7']).after, 7)
  assert.equal(parseArgs(['sub-issue', '4', '15']).move, undefined)
  assert.throws(() => parseArgs(['start', '15', '--move']), /start takes no --move\./)
  assert.throws(() => parseArgs(['block', '15', '--by', '9', '--move']), /block takes no --move\./)
})

test('order takes no issue numbers and the flags --all, --post-mvp and --json; only order takes the first two', () => {
  assert.deepEqual(parseArgs(['order']), {
    command: 'order',
    numbers: [],
    json: false,
    dryRun: false,
  })
  const args = parseArgs(['order', '--all', '--post-mvp', '--json'])
  assert.deepEqual([args.all, args.postMvp, args.json], [true, true, true])
  assert.throws(() => parseArgs(['order', '3']), /order takes no issue numbers/)
  assert.throws(() => parseArgs(['next', '--all']), /Unknown option "--all"/)
  assert.throws(() => parseArgs(['status', '--post-mvp']), /Unknown option "--post-mvp"/)
  assert.ok(
    HELP.split('\n').some((line) => /^ {2}order \[--all\] \[--post-mvp\] \[--json\]/.test(line)),
  )
})
