import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  commit,
  commitMessage,
  doingTask,
  isOwnTasks,
  parseCommitArgs,
  subjectText,
} from './commit.mjs'

test('the subject starts in lower case; one that starts with an acronym or a name stops', () => {
  assert.equal(subjectText('Unit tree in the menu.'), 'unit tree in the menu')
  for (const subject of [
    'ADR-0093 says who writes the code',
    'SystemPage takes a help line',
    'D1 limits',
  ])
    assert.throws(
      () => subjectText(subject),
      /commitlint refuses \(subject-case\): start with another word/,
    )
})

test('the message carries the branch trailers in one final paragraph', () => {
  const message = commitMessage({
    type: 'feat',
    scope: 'companies',
    subject: 'Unit tree in the menu',
    body: 'Why it changed.\n',
    ticket: 73,
    prd: 71,
    task: 'T3',
    coAuthor: 'Claude Opus 5.5 <bot@example.test>',
  })
  assert.equal(
    message,
    'feat(companies): unit tree in the menu\n\nWhy it changed.\n\nRefs: #73\nPRD: #71\nTask: T3\nCo-Authored-By: Claude Opus 5.5 <bot@example.test>\n',
  )
})

test('in a batch the note is named in the body and Refs stays the branch note; - means no scope', () => {
  const message = commitMessage({
    type: 'build',
    scope: '-',
    subject: 'x',
    body: 'Why.',
    ticket: 560,
    note: 576,
  })
  assert.equal(message, 'build: x\n\nWhy.\nNote 576 of the batch.\n\nRefs: #560\n')
  assert.equal(
    commitMessage({ type: 'build', scope: '-', subject: 'x', ticket: 560, note: 560 }),
    'build: x\n\nRefs: #560\n',
  )
})

test('a header over 100 characters stops before anything runs', () => {
  assert.throws(
    () => commitMessage({ type: 'feat', scope: 'companies', subject: 'x'.repeat(90), ticket: 1 }),
    /over 100/,
  )
})

test('the task is the one marked doing, and a tasks file of another ticket is ignored', () => {
  const table = (title, rows) =>
    `# Tasks: ${title}\n\n| ID | Task | Depends on | Touches | Size | Level | Status |\n|--|--|--|--|--|--|--|\n${rows}`
  const text = table(
    'Ticket #73 x',
    '| T1 | a | — | x | S | 1 | done |\n| T2 | b | T1 | y | S | 1 | doing |\n',
  )
  assert.equal(doingTask(text), 'T2')
  assert.equal(
    doingTask(
      table(
        'Ticket #73',
        '| T1 | a | — | x | S | 1 | doing |\n| T2 | b | — | y | S | 1 | doing |\n',
      ),
    ),
    undefined,
  )
  assert.equal(isOwnTasks(text, 73), true)
  assert.equal(isOwnTasks(text, 455), false)
})

test('--reopen adds the Reopen trailer in the final paragraph', () => {
  const args = parseCommitArgs(['test', 'e2e', 'Reorder the invite scenario', '--reopen', '4242'])
  assert.match(commitMessage({ ...args, ticket: 73 }), /\n\nRefs: #73\nReopen: 4242\n$/)
  assert.throws(() => parseCommitArgs(['test', 'e2e', 'x', '--reopen', 'abc']), /--reopen takes/)
})

test('pnpm work commit takes type, scope and subject, and its own options', () => {
  const args = parseCommitArgs(['feat', 'companies', 'Unit tree', '--note', '#576', '--task', 'T2'])
  assert.deepEqual(
    [args.type, args.scope, args.subject, args.note, args.task],
    ['feat', 'companies', 'Unit tree', 576, 'T2'],
  )
  assert.throws(() => parseCommitArgs(['feat', 'Unit tree']), /<type> <scope\|-> "<subject>"/)
  assert.throws(() => parseCommitArgs(['feat', 'x', 'y', '--no-verify']), /takes no --no-verify/)
})

const fakeIo = (calls, { changed = [], logs = [] } = {}) => ({
  // biome-ignore lint/complexity/useMaxParams: io.run keeps execFileSync's (file, args, options).
  run: (command, args, options) => {
    calls.push([command, ...args, options?.input ?? ''])
    if (args[0] === 'symbolic-ref') return 'feature/576-commit\n'
    if (args[0] === 'diff') return changed.join('\0')
    return ''
  },
  exists: () => false,
  readFile: () => '',
  log: (line) => logs.push(line),
})

test('a valid message is committed with git commit -F -, the hooks on', async () => {
  const calls = []
  const args = parseCommitArgs(['feat', 'work', 'Commit command'])
  await commit(fakeIo(calls), { args })
  const gitCommit = calls.find((call) => call[1] === 'commit')
  assert.deepEqual(gitCommit.slice(0, 4), ['git', 'commit', '-F', '-'])
  assert.equal(gitCommit[4], 'feat(work): commit command\n\nRefs: #576\n')
  assert.ok(!gitCommit.includes('--no-verify'))
})

test('a message commitlint refuses never reaches git commit', async () => {
  const calls = []
  const args = parseCommitArgs(['feature', 'work', 'Commit command'])
  await assert.rejects(commit(fakeIo(calls), { args }), /type-enum/)
  assert.ok(!calls.some((call) => call[1] === 'commit'))
})

test('after the commit the PR size shows, with the warning from 80 files', async () => {
  const logs = []
  const changed = Array.from({ length: 85 }, (_, i) => `src/file-${i}.ts`)
  const args = parseCommitArgs(['feat', 'work', 'Commit command'])
  await commit(fakeIo([], { changed, logs }), { args })
  assert.match(logs.at(-1), /^PR size: 85 reviewable files of 100\. From 80 on, cut/)
})

test('a subject with an acronym after its first word passes commitlint through commit', async () => {
  const calls = []
  const args = parseCommitArgs(['docs', 'adr', 'Say who writes the code in ADR-0093'])
  await commit(fakeIo(calls), { args })
  assert.match(
    calls.find((call) => call[1] === 'commit')[4],
    /^docs\(adr\): say who writes the code in ADR-0093\n/,
  )
})

test('the PRD trailer comes from the git config start keeps, never from GitHub', async () => {
  const calls = []
  const io = fakeIo(calls)
  const run = io.run
  const kept = 'branch.feature/576-commit.workampoPrd'
  // biome-ignore lint/complexity/useMaxParams: io.run keeps execFileSync's (file, args, options).
  io.run = (command, args, options) => {
    if (args[0] !== 'config') return run(command, args, options)
    return args.includes(kept) ? '71\n' : ''
  }
  io.exists = () => true
  io.readFile = () => '# Tasks: Ticket #576\n'
  await commit(io, { args: parseCommitArgs(['feat', 'work', 'Commit command']) })
  assert.match(calls.find((call) => call[1] === 'commit')[4], /Refs: #576\nPRD: #71\n$/)
  assert.ok(!calls.some((call) => call[0] !== 'git'), 'no gh, no node app-token')
})
