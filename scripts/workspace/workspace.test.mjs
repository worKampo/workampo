import assert from 'node:assert/strict'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import {
  COMMON_DIR,
  CONFIG,
  commonDirAt,
  fakeIo,
  MAIN,
  slashes,
  WORKSPACE,
} from '../work/work-test-support.mjs'

const TODO = { todo: 'T1 of ticket 262' }
// A variable, so knip does not resolve the module before its task writes it; a static import once the todo goes.
const MODULE = './workspace.mjs'
const load = () => import(MODULE)
const LOCAL = `${slashes(MAIN)}/workspace.local.yaml`
const at = (relative, main = MAIN) => slashes(resolve(main, relative))
const folders = (result) =>
  Object.fromEntries(Object.entries(result).map(([name, dir]) => [name, slashes(dir)]))
const local = (lines) => ({ [LOCAL]: `workspace:\n${lines.map((l) => `  ${l}`).join('\n')}\n` })
const ioWith = (files = {}, main = MAIN) => fakeIo(commonDirAt(main), { files })
// Strings with a drive letter are built from parts, so this file never holds a machine path.
const DRIVE = ['C', ':'].join('')

test('workspace: the logical names and the local file name', TODO, async () => {
  const { WORKSPACE_NAMES, LOCAL_FILE } = await load()
  assert.deepEqual(WORKSPACE_NAMES, ['ticket', 'prototype', 'reference'])
  assert.equal(LOCAL_FILE, 'workspace.local.yaml')
})

test('workspace: the main folder is the parent of the git common dir', TODO, async () => {
  const { mainFolder } = await load()
  const io = ioWith()
  assert.equal(slashes(mainFolder(io)), slashes(MAIN))
  assert.ok(io.calls.some((call) => call.join(' ') === COMMON_DIR))
})

test(
  'workspace: the defaults of config.workspace resolve against the main folder',
  TODO,
  async () => {
    const { workspaceFolders } = await load()
    const io = ioWith()
    assert.deepEqual(folders(workspaceFolders({ config: CONFIG, io })), {
      ticket: at(WORKSPACE.ticket),
      prototype: at(WORKSPACE.prototype),
      reference: at(WORKSPACE.reference),
    })
  },
)

test(
  'workspace: from a linked worktree the folders still resolve against the main folder and its local file',
  TODO,
  async () => {
    const { workspaceFolders } = await load()
    const worktree = resolve(MAIN, WORKSPACE.ticket)
    const io = fakeIo(
      {
        ...commonDirAt(),
        'git rev-parse --show-toplevel': `${slashes(worktree)}\n`,
        'git rev-parse --git-dir': `${slashes(MAIN)}/.git/worktrees/wip-folder\n`,
      },
      {
        files: {
          ...local(['reference: ../from-main']),
          [`${slashes(worktree)}/workspace.local.yaml`]:
            'workspace:\n  reference: ../from-worktree\n',
        },
      },
    )
    const result = folders(workspaceFolders({ config: CONFIG, io }))
    assert.equal(result.ticket, slashes(worktree))
    assert.equal(result.reference, at('../from-main'))
  },
)

test(
  'workspace: the local file in the main folder overrides each name it sets, the rest keep the default',
  TODO,
  async () => {
    const { workspaceFolders } = await load()
    const io = ioWith(local(['prototype: ../elsewhere/diseño', 'ticket: "../wip two"']))
    assert.deepEqual(folders(workspaceFolders({ config: CONFIG, io })), {
      ticket: at('../wip two'),
      prototype: at('../elsewhere/diseño'),
      reference: at(WORKSPACE.reference),
    })
  },
)

test('workspace: a local file with no workspace entries keeps every default', TODO, async () => {
  const { workspaceFolders } = await load()
  const io = ioWith({ [LOCAL]: 'workspace: {}\n' })
  assert.equal(folders(workspaceFolders({ config: CONFIG, io })).ticket, at(WORKSPACE.ticket))
})

test(
  'workspace: workspaceFolder gives one folder and throws on an unknown name',
  TODO,
  async () => {
    const { workspaceFolder } = await load()
    const io = ioWith()
    assert.equal(slashes(workspaceFolder('ticket', { config: CONFIG, io })), at(WORKSPACE.ticket))
    assert.throws(() => workspaceFolder('nope', { config: CONFIG, io }), /nope/)
    assert.throws(() => workspaceFolder('', { config: CONFIG, io }))
  },
)

const BAD_LOCAL = [
  ['an unknown name', 'tickets: ../x', /tickets/],
  ['a number', 'ticket: 3', /ticket/],
  ['null', 'ticket: null', /ticket/],
  ['a list', 'ticket: [../a]', /ticket/],
  ['a drive letter with a backslash', `ticket: '${DRIVE}\\work\\wip'`, /ticket/],
  ['a drive letter with a slash', `ticket: '${DRIVE}/work/wip'`, /ticket/],
  ['a lowercase drive letter', `ticket: 'd:/wip'`, /ticket/],
  ['a leading slash', 'ticket: /srv/wip', /ticket/],
  ['a leading backslash', `ticket: '\\wip'`, /ticket/],
  ['a network share', `ticket: '\\\\server\\share'`, /ticket/],
  ['a home path', 'ticket: ~/wip', /ticket/],
  ['the bare home', 'ticket: "~"', /ticket/],
]

for (const [name, line, field] of BAD_LOCAL)
  test(`workspace: the local file with ${name} is an error naming the file`, TODO, async () => {
    const { workspaceFolders } = await load()
    const io = ioWith(local([line]))
    assert.throws(
      () => workspaceFolders({ config: CONFIG, io }),
      (error) => {
        assert.match(error.message, /workspace\.local\.yaml/)
        assert.match(error.message, field)
        return true
      },
    )
  })

test('workspace: a local file that is not YAML is an error naming the file', TODO, async () => {
  const { workspaceFolders } = await load()
  const io = ioWith({ [LOCAL]: 'workspace: [unclosed\n' })
  assert.throws(() => workspaceFolders({ config: CONFIG, io }), /workspace\.local\.yaml/)
})

for (const [name, value] of [
  ['an absolute path', '/srv/wip'],
  ['a drive letter', `${DRIVE}\\wip`],
  ['a home path', '~/wip'],
  ['a number', 3],
])
  test(`workspace: a default with ${name} is an error naming project.yaml`, TODO, async () => {
    const { workspaceFolders } = await load()
    const config = { ...CONFIG, workspace: { ...WORKSPACE, ticket: value } }
    assert.throws(() => workspaceFolders({ config, io: ioWith() }), /project\.yaml/)
  })

test('workspace: an unknown default name is an error naming project.yaml', TODO, async () => {
  const { workspaceFolders } = await load()
  const config = { ...CONFIG, workspace: { ...WORKSPACE, extra: '../x' } }
  assert.throws(() => workspaceFolders({ config, io: ioWith() }), /project\.yaml/)
})

test('workspace: the main folder with spaces and unicode keeps them', TODO, async () => {
  const { workspaceFolders } = await load()
  const main = resolve(join('/dev', 'mi repo ñ', 'main'))
  const io = ioWith({}, main)
  assert.equal(folders(workspaceFolders({ config: CONFIG, io })).ticket, at(WORKSPACE.ticket, main))
})
