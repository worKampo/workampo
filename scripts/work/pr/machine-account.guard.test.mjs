// The guard of the machine account: exactly two calls, the PR create and the one request comment.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { machineAccount, REQUEST, runAsMachine } from './machine-account.mjs'

const REPO = 'repos/worKampo/workampo'
const MACHINE = 'github_pat_machine_secret'
const LOGIN = 'workampo-bot'
const CREATE = [
  'pr',
  'create',
  '--repo',
  'worKampo/workampo',
  '--base',
  'master',
  '--head',
  'feature/15-x',
]
CREATE.push('--title', 'chore(work): t', '--body-file', 'workampo-pr-15.md')

test('the machine account runs gh pr create and the request comment only: any other gh command is refused before it runs', () => {
  const calls = []
  const io = { run: (command, args) => calls.push([command, ...args]) }
  const account = { login: LOGIN, env: { GH_TOKEN: MACHINE } }
  for (const args of [
    ['api', 'user'],
    ['pr', 'comment', '50'],
    ['pr', 'merge', '50'],
  ])
    assert.throws(() => runAsMachine(io, { account, args }), /only opens PRs/)
  assert.deepEqual(calls, [])
  runAsMachine(io, { account, args: CREATE })
  assert.deepEqual(calls, [['gh', ...CREATE]])
})

test('the guard refuses a create call of another shape: other flags, missing or extra ones, a flag as a value', () => {
  const calls = []
  const io = { run: (command, args) => calls.push([command, ...args]) }
  const account = { login: LOGIN, env: { GH_TOKEN: MACHINE } }
  const at = (i, value) => CREATE.map((arg, j) => (j === i ? value : arg))
  for (const args of [
    ['pr', 'create', '--title', 't'],
    [...CREATE, '--web'],
    CREATE.slice(0, -2),
    at(2, '--fill'),
    at(5, 'main'),
    at(3, '--web'),
    at(7, '--draft'),
    at(11, '-'),
  ])
    assert.throws(() => runAsMachine(io, { account, args }), /only opens PRs/, args.join(' '))
  assert.deepEqual(calls, [])
})

test('the guard refuses a comments path with a dot segment', () => {
  const calls = []
  const io = { run: (command, args) => calls.push([command, ...args]) }
  const account = { login: LOGIN, env: { GH_TOKEN: MACHINE } }
  for (const path of [
    'repos/../../issues/1/comments',
    'repos/./x/issues/1/comments',
    'repos/a/../issues/1/comments',
  ])
    assert.throws(
      () =>
        runAsMachine(io, {
          account,
          args: ['api', '--method', 'POST', path, '-f', `body=${REQUEST}`],
        }),
      /only opens PRs/,
      path,
    )
  assert.deepEqual(calls, [])
})

test('the machine account comments exactly @coderabbitai review on a PR: the one shape the guard allows', () => {
  const calls = []
  const io = { run: (...[command, args, { env }]) => calls.push([command, ...args, env.GH_TOKEN]) }
  const account = { login: LOGIN, env: { GH_TOKEN: MACHINE } }
  const args = ['api', '--method', 'POST', `${REPO}/issues/7/comments`, '-f', `body=${REQUEST}`]
  runAsMachine(io, { account, args })
  assert.deepEqual(calls, [['gh', ...args, MACHINE]])
})

test('the guard refuses a POST with another body, another path, extra or missing args', () => {
  const calls = []
  const io = { run: (command, args) => calls.push([command, ...args]) }
  const account = { login: LOGIN, env: { GH_TOKEN: MACHINE } }
  const path = `${REPO}/issues/7/comments`
  for (const args of [
    ['api', '--method', 'POST', path, '-f', 'body=@coderabbitai review please'],
    ['api', '--method', 'POST', path, '-f', 'body=hello'],
    ['api', '--method', 'POST', `${REPO}/issues/7/labels`, '-f', `body=${REQUEST}`],
    ['api', '--method', 'POST', `${REPO}/pulls/7/merge`, '-f', `body=${REQUEST}`],
    ['api', '--method', 'POST', 'user/repos', '-f', `body=${REQUEST}`],
    ['api', '--method', 'POST', path, '-f', `body=${REQUEST}`, '-f', 'extra=1'],
    ['api', '--method', 'POST', path, '--input', '-'],
    ['api', '--method', 'DELETE', path, '-f', `body=${REQUEST}`],
    ['api', '--method', 'POST', path],
    ['api', path],
  ])
    assert.throws(() => runAsMachine(io, { account, args }), /only opens PRs/, args.join(' '))
  assert.deepEqual(calls, [])
})

test('a token file that cannot be read gives a reason, never its error, and checks nothing', () => {
  const calls = []
  const io = {
    exists: () => true,
    readFile: () => {
      throw new Error(`EACCES: ${MACHINE}`)
    },
    run: (command, args) => calls.push([command, ...args]),
  }
  const account = machineAccount(io, { github: { machineAccount: LOGIN } })
  assert.match(account.reason, /token in ~\/\.workampo\/agent-pr-token could not be read/)
  assert.ok(!account.reason.includes(MACHINE))
  assert.equal(account.env, undefined)
  assert.deepEqual(calls, [])
})
