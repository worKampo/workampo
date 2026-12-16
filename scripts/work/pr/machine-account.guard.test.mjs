// The guard of the machine account: exactly two calls, the PR create and the one request comment.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { REQUEST, runAsMachine } from './machine-account.mjs'

const REPO = 'repos/worKampo/workampo'
const MACHINE = 'github_pat_machine_secret'
const LOGIN = 'workampo-bot'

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
  runAsMachine(io, { account, args: ['pr', 'create', '--title', 't'] })
  assert.deepEqual(calls, [['gh', 'pr', 'create', '--title', 't']])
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
