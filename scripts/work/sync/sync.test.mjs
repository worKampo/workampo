import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pushEnv } from '../github-cli.mjs'
import {
  CONFIG,
  fakeIo,
  joined,
  MAIN,
  slashes,
  TOKEN,
  workspaceGit,
} from '../work-test-support.mjs'

const TODO = { todo: 'T1 of ticket 262' }
// A variable, so knip does not resolve the module before its task writes it; a static import once the todo goes.
const MODULE = './sync.mjs'
const load = () => import(MODULE)
const main = slashes(MAIN)
const FF = `git -C ${main} merge --ff-only origin/master`
const ANCESTOR = `git -C ${main} merge-base --is-ancestor HEAD origin/master`
const said = (io) => [...io.output, ...io.warnings].join('\n')
const fetches = (io) => joined(io).filter((c) => /^git (-C \S+ )?fetch /.test(c))
// Never anything that can lose or rewrite the person's work in the main folder.
const destructive = (io) =>
  joined(io).filter((c) =>
    / (merge(?! --ff-only origin\/master$)(?!-base)|reset|stash|rebase|checkout|switch|clean|pull)( |$)/.test(
      c,
    ),
  )

function syncIo(state = {}, options = {}) {
  return fakeIo({ ...workspaceGit(state), 'git fetch': '', ...state.overrides }, options)
}

test(
  'sync: a clean master fast-forwards to origin/master after checking it is an ancestor',
  TODO,
  async () => {
    const { syncMaster } = await load()
    const io = syncIo()
    await syncMaster(io, { args: { numbers: [] }, config: CONFIG })
    const calls = joined(io)
    const fetch = calls.findIndex((c) => /^git (-C \S+ )?fetch .*refs\/heads\/master/.test(c))
    const ancestor = calls.indexOf(ANCESTOR)
    const merge = calls.indexOf(FF)
    assert.ok(fetch >= 0 && fetch < ancestor && ancestor < merge, calls.join('\n'))
    assert.equal(calls.filter((c) => c === FF).length, 1)
    assert.deepEqual(destructive(io), [])
  },
)

test('sync: uncommitted changes in the main folder change nothing and say why', TODO, async () => {
  const { syncMaster } = await load()
  const io = syncIo({ mainStatus: ' M docs/x.md\n?? notes.txt\n' })
  await syncMaster(io, { args: { numbers: [] }, config: CONFIG })
  assert.ok(!joined(io).some((c) => c.includes(' merge')), joined(io).join('\n'))
  assert.deepEqual(fetches(io), [])
  assert.match(said(io), /uncommitted|changes/i)
  assert.deepEqual(destructive(io), [])
})

for (const [name, mainBranch] of [
  ['another branch', 'feature/9-automation'],
  ['a detached HEAD', ''],
])
  test(`sync: the main folder on ${name} changes nothing and says why`, TODO, async () => {
    const { syncMaster } = await load()
    const io = syncIo({ mainBranch })
    await syncMaster(io, { args: { numbers: [] }, config: CONFIG })
    assert.ok(!joined(io).some((c) => c.includes(' merge')), joined(io).join('\n'))
    assert.match(said(io), /master/)
    if (mainBranch) assert.match(said(io), /feature\/9-automation/)
    assert.deepEqual(destructive(io), [])
  })

test(
  'sync: a master that diverged from origin/master is not merged and says so',
  TODO,
  async () => {
    const { syncMaster } = await load()
    const io = syncIo({
      overrides: { [ANCESTOR]: Object.assign(new Error('exit 1'), { status: 1 }) },
    })
    await syncMaster(io, { args: { numbers: [] }, config: CONFIG })
    const calls = joined(io)
    assert.ok(calls.includes(ANCESTOR), calls.join('\n'))
    assert.ok(!calls.includes(FF))
    assert.match(said(io), /diverged|fast-forward|ahead/i)
    assert.deepEqual(destructive(io), [])
  },
)

test(
  'sync: with GH_TOKEN it fetches over HTTPS with the token in the environment, never in argv',
  TODO,
  async () => {
    const { syncMaster } = await load()
    const io = syncIo({}, { env: { GH_TOKEN: TOKEN } })
    await syncMaster(io, { args: { numbers: [] }, config: CONFIG })
    const [fetch] = fetches(io)
    assert.match(fetch, /https:\/\/github\.com\/worKampo\/workampo\.git refs\/heads\/master/)
    const index = joined(io).indexOf(fetch)
    assert.deepEqual(io.options[index].env, pushEnv(TOKEN))
    assert.ok(!io.calls.flat().some((arg) => arg.includes(TOKEN)))
    assert.ok(!said(io).includes(TOKEN))
    assert.ok(joined(io).includes(FF))
  },
)

test('sync: without GH_TOKEN it fetches from origin', TODO, async () => {
  const { syncMaster } = await load()
  const io = syncIo()
  await syncMaster(io, { args: { numbers: [] }, config: CONFIG })
  assert.match(fetches(io)[0] ?? '', /fetch origin .*master/)
})

test('sync: a failed fetch merges nothing and never shows the token', TODO, async () => {
  const { syncMaster } = await load()
  const env = pushEnv(TOKEN)
  const failing = Object.assign(new Error(`fatal: ${TOKEN} ${env.GIT_CONFIG_VALUE_0}`), {
    status: 128,
  })
  const io = syncIo(
    { overrides: { 'git fetch': failing, [`git -C ${main} fetch`]: failing } },
    { env: { GH_TOKEN: TOKEN } },
  )
  try {
    await syncMaster(io, { args: { numbers: [] }, config: CONFIG })
  } catch (error) {
    assert.ok(!error.message.includes(TOKEN))
    assert.ok(!error.message.includes(env.GIT_CONFIG_VALUE_0))
  }
  assert.ok(!joined(io).includes(FF))
  assert.ok(!said(io).includes(TOKEN))
})

test('sync --dry-run fetches and merges nothing and prints the fast-forward', TODO, async () => {
  const { syncMaster } = await load()
  const io = syncIo({}, { env: { GH_TOKEN: TOKEN } })
  await syncMaster(io, { args: { numbers: [], dryRun: true }, config: CONFIG })
  assert.deepEqual(fetches(io), [])
  assert.ok(!joined(io).some((c) => c.includes(' merge')))
  assert.match(
    slashes(io.output.join('\n')),
    /Would run: git -C \S+ merge --ff-only origin\/master/,
  )
  assert.ok(!io.output.join('\n').includes(TOKEN))
})
