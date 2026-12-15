import assert from 'node:assert/strict'
import { test } from 'node:test'
import { HELP, parseArgs, parseIssueNumber } from './work-args.mjs'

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

test('--refined-ok is gone', () => {
  assert.throws(() => parseArgs(['start', '15', '--refined-ok']), /Unknown option "--refined-ok"/)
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

test('sync takes no issue numbers, only --dry-run', () => {
  const args = parseArgs(['sync'])
  assert.equal(args.command, 'sync')
  assert.deepEqual(args.numbers, [])
  assert.equal(parseArgs(['sync', '--dry-run']).dryRun, true)
  assert.throws(() => parseArgs(['sync', '3']), /no issue numbers/)
  assert.throws(() => parseArgs(['sync', '--keep-data']), /Unknown option "--keep-data"/)
})

// Ticket 291: the verbs through which agents write to GitHub.

test('issue create parses its options', () => {
  const args = parseArgs([
    'issue',
    'create',
    '--title',
    't',
    '--body-file',
    'b.md',
    '--milestone',
    'MVP',
    '--label',
    'size:M',
    '--label',
    'type:chore',
    '--refinement-file',
    'r.md',
    '--json',
  ])
  assert.equal(args.command, 'issue')
  assert.equal(args.subcommand, 'create')
  assert.deepEqual(args.numbers, [])
  assert.deepEqual(args.labels, ['size:M', 'type:chore'])
  assert.deepEqual(
    [args.title, args.bodyFile, args.milestone, args.refinementFile, args.json],
    ['t', 'b.md', 'MVP', 'r.md', true],
  )
  assert.throws(() => parseArgs(['issue', 'create', '15']), /no issue numbers/)
  assert.throws(() => parseArgs(['issue']), /create|comment|edit/)
  assert.throws(() => parseArgs(['issue', 'delete', '15']), /Unknown/)
})

test('issue comment and issue edit take one number', () => {
  const comment = parseArgs(['issue', 'comment', '#15', '--body-file', 'c.md', '--replace'])
  assert.deepEqual(
    [comment.command, comment.subcommand, comment.numbers, comment.bodyFile, comment.replace],
    ['issue', 'comment', [15], 'c.md', true],
  )
  const edit = parseArgs([
    'issue',
    'edit',
    '15',
    '--label',
    'size:M',
    '--remove-label',
    'size:S',
    '--milestone',
    'MVP',
    '--dry-run',
  ])
  assert.deepEqual(edit.numbers, [15])
  assert.deepEqual(edit.labels, ['size:M'])
  assert.deepEqual(edit.removeLabels, ['size:S'])
  assert.equal(edit.dryRun, true)
  assert.throws(() => parseArgs(['issue', 'comment', '--body-file', 'c.md']), /one issue number/)
  assert.throws(() => parseArgs(['issue', 'edit', '15', '--replace']), /replace/)
  assert.throws(() => parseArgs(['issue', 'edit', '15', '--json']), /nothing to edit/)
  assert.throws(
    () => parseArgs(['issue', 'edit', '15', '--label', 'size:S', '--remove-label', 'size:S']),
    /both name size:S/,
  )
})

test('board move takes a number and a column', () => {
  const args = parseArgs(['board', 'move', '15', 'Review', '--json'])
  assert.deepEqual(
    [args.command, args.subcommand, args.numbers, args.column, args.json],
    ['board', 'move', [15], 'Review', true],
  )
  assert.throws(() => parseArgs(['board', 'move', '15']), /column/)
  assert.throws(() => parseArgs(['board', 'move', 'Review']), /one issue number/)
  assert.throws(() => parseArgs(['board', 'move', '15', 'Nowhere', 'Review']), /one column/)
  assert.equal(parseArgs(['board', 'move', '15', 'In review']).column, 'In review')
})

test('block takes a number and --by, sub-issue takes the PRD and the number', () => {
  const block = parseArgs(['block', '15', '--by', '9'])
  assert.deepEqual([block.command, block.numbers, block.by], ['block', [15], 9])
  assert.equal(parseArgs(['block', '15', '--by', '#9']).by, 9)
  assert.throws(() => parseArgs(['block', '15']), /--by/)
  assert.throws(() => parseArgs(['block', '15', '--by', 'x']), /15 or #15/)
  const sub = parseArgs(['sub-issue', '4', '15', '--dry-run'])
  assert.deepEqual([sub.command, sub.numbers, sub.dryRun], ['sub-issue', [4, 15], true])
  assert.throws(() => parseArgs(['sub-issue', '4']), /two issue numbers|PRD/)
})

test('the help lists the new verbs', () => {
  for (const verb of [
    'issue create',
    'issue comment',
    'issue edit',
    'board move',
    'block',
    'sub-issue',
  ])
    assert.match(HELP, new RegExp(verb), verb)
})

// Ticket 302: board move takes --after and --first; board sort takes a column only.
test('board move accepts --after <m> and --first', () => {
  const after = parseArgs(['board', 'move', '15', 'Ready', '--after', '#12'])
  assert.equal(after.after, 12)
  assert.equal(parseArgs(['board', 'move', '15', 'Ready', '--first']).first, true)
})

test('board move refuses --after and --first together', () => {
  assert.throws(
    () => parseArgs(['board', 'move', '15', 'Ready', '--after', '12', '--first']),
    /do not go together/,
  )
})

test('board sort takes a column, no numbers and no position', () => {
  const args = parseArgs(['board', 'sort', 'Ready', '--dry-run'])
  assert.equal(args.subcommand, 'sort')
  assert.equal(args.column, 'Ready')
  assert.throws(() => parseArgs(['board', 'sort']), /needs a column/)
  assert.throws(() => parseArgs(['board', 'sort', '15', 'Ready']), /takes no issue numbers/)
  assert.throws(() => parseArgs(['board', 'sort', 'Ready', '--first']), /no --after nor --first/)
  assert.throws(
    () => parseArgs(['board', 'sort', 'Ready', '--after', '3']),
    /no --after nor --first/,
  )
})

test('board takes only move or sort', () => {
  assert.throws(() => parseArgs(['board', 'jump']), /move or sort/)
})

test('--after on another command is still refused', () => {
  assert.throws(() => parseArgs(['close', '15', '--after', '3']), /close takes no --after/)
})

test('pr takes --part and --by-person; no other command does', () => {
  const args = parseArgs(['pr', '--part', '--by-person'])
  assert.equal(args.part, true)
  assert.equal(args.byPerson, true)
  assert.equal(parseArgs(['pr']).part, undefined)
  assert.throws(() => parseArgs(['close', '3', '--part']), /Unknown option/)
})

// The head the reviewer saw: `pnpm work review` posts the pass only while it is still the PR's head.
const SEEN = 'c'.repeat(40)

test('--reviewer-clean is accepted only on review, alone', () => {
  const args = parseArgs(['review', '7', '--reviewer-clean', SEEN])
  assert.deepEqual([args.reviewerClean, args.reviewedSha], [true, SEEN])
  assert.throws(() => parseArgs(['review', '7', '--reviewer-clean', SEEN, '--wait']), /alone/)
  assert.throws(() => parseArgs(['pr', '7', '--reviewer-clean', SEEN]))
  assert.match(HELP, /--reviewer-clean/)
})

test('merge takes one PR number and --dry-run; it is in the help', () => {
  const args = parseArgs(['merge', '#7', '--dry-run'])
  assert.deepEqual([args.command, args.numbers, args.dryRun], ['merge', [7], true])
  assert.throws(() => parseArgs(['merge']), /merge takes one issue number/)
  assert.throws(() => parseArgs(['merge', '7', '8']), /merge takes one issue number/)
  assert.throws(() => parseArgs(['merge', '7', '--wait']), /Unknown option/)
  assert.match(HELP, /merge <pr>/)
})

test('--reviewer-clean takes an optional kind, security, and the SHA the reviewer saw', () => {
  const security = parseArgs(['review', '7', '--reviewer-clean', 'security', SEEN])
  assert.deepEqual([security.reviewerClean, security.reviewedSha], ['security', SEEN])
  assert.deepEqual(security.numbers, [7])
  assert.deepEqual(parseArgs(['review', '--reviewer-clean', SEEN, '7']).numbers, [7])
  assert.equal(parseArgs(['review', '7', '--reviewer-clean', SEEN.toUpperCase()]).reviewedSha, SEEN)
  assert.throws(() => parseArgs(['review', '7', '--reviewer-clean', 'style', SEEN]))
  assert.match(HELP, /--reviewer-clean \[security\] <sha>/)
})

test('--reviewer-clean without the full SHA the reviewer saw is a usage error', () => {
  for (const rest of [[], ['security'], ['abc1234'], ['security', '--wait']])
    assert.throws(
      () => parseArgs(['review', '7', '--reviewer-clean', ...rest]),
      /--reviewer-clean \[security\] <sha>/,
      rest.join(' '),
    )
  assert.throws(() => parseArgs(['review', '--reviewer-clean', '7']), /<sha>/)
})

test('the help keeps the close usage on its own line', () => {
  assert.ok(HELP.split('\n').some((line) => line.startsWith('  close <n>')))
})
