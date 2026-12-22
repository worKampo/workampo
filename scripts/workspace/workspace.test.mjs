import assert from 'node:assert/strict'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { COMMON_DIR, commonDirAt, MAIN, slashes } from '../work/_shared/work-test-support.mjs'
import { fakeIo } from '../work/test-support/fake-io.mjs'
import { CONFIG, WORKSPACE } from '../work/test-support/fixtures.mjs'
import * as workspace from './workspace.mjs'
import {
  LOCAL_FILE,
  mainFolder,
  WORKSPACE_NAMES,
  workspaceFolder,
  workspaceFolders,
} from './workspace.mjs'

const LOCAL = `${slashes(MAIN)}/workspace.local.yaml`
const at = (relative, main = MAIN) => slashes(resolve(main, relative))
const folders = (result) =>
  Object.fromEntries(Object.entries(result).map(([name, dir]) => [name, slashes(dir)]))
const local = (lines) => ({ [LOCAL]: `workspace:\n${lines.map((l) => `  ${l}`).join('\n')}\n` })
const ioWith = (files = {}, main = MAIN) => fakeIo(commonDirAt(main), { files })
// Strings with a drive letter are built from parts, so this file never holds a machine path.
const DRIVE = ['C', ':'].join('')

test('workspace: the logical names and the local file name', () => {
  assert.deepEqual(WORKSPACE_NAMES, ['ticket', 'ticket2', 'prototype', 'reference'])
  assert.equal(LOCAL_FILE, 'workspace.local.yaml')
})

test('workspace: the main folder is the parent of the git common dir', () => {
  const io = ioWith()
  assert.equal(slashes(mainFolder(io)), slashes(MAIN))
  assert.ok(io.calls.some((call) => call.join(' ') === COMMON_DIR))
})

test('workspace: the defaults of config.workspace resolve against the main folder', () => {
  const io = ioWith()
  assert.deepEqual(folders(workspaceFolders({ config: CONFIG, io })), {
    ticket: at(WORKSPACE.ticket),
    prototype: at(WORKSPACE.prototype),
    reference: at(WORKSPACE.reference),
  })
})

test('workspace: from a linked worktree the folders still resolve against the main folder and its local file', () => {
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
})

test('workspace: the local file in the main folder overrides each name it sets, the rest keep the default', () => {
  const io = ioWith(local(['prototype: ../elsewhere/diseño', 'ticket: "../wip two"']))
  assert.deepEqual(folders(workspaceFolders({ config: CONFIG, io })), {
    ticket: at('../wip two'),
    prototype: at('../elsewhere/diseño'),
    reference: at(WORKSPACE.reference),
  })
})

test('workspace: a local file with no workspace entries keeps every default', () => {
  const io = ioWith({ [LOCAL]: 'workspace: {}\n' })
  assert.equal(folders(workspaceFolders({ config: CONFIG, io })).ticket, at(WORKSPACE.ticket))
})

test('workspace: workspaceFolder gives one folder and throws on an unknown name', () => {
  const io = ioWith()
  assert.equal(slashes(workspaceFolder('ticket', { config: CONFIG, io })), at(WORKSPACE.ticket))
  assert.throws(() => workspaceFolder('nope', { config: CONFIG, io }), /nope/)
  assert.throws(() => workspaceFolder('', { config: CONFIG, io }))
})

const BAD_LOCAL = [
  ['an unknown name', 'tickets: ../x', /tickets/],
  ['a number', 'ticket: 3', /ticket/],
  ['null', 'ticket: null', /ticket/],
  ['a list', 'ticket: [../a]', /ticket/],
  ['a drive letter with a backslash', `ticket: '${DRIVE}\\work\\wip'`, /ticket/],
  ['a drive letter with a slash', `ticket: '${DRIVE}/work/wip'`, /ticket/],
  ['a lowercase drive letter', `ticket: '${['d', ':'].join('')}/wip'`, /ticket/],
  ['a leading slash', 'ticket: /srv/wip', /ticket/],
  ['a leading backslash', `ticket: '\\wip'`, /ticket/],
  ['a network share', `ticket: '\\\\server\\share'`, /ticket/],
  ['a home path', 'ticket: ~/wip', /ticket/],
  ['the bare home', 'ticket: "~"', /ticket/],
  ['the main folder', 'ticket: .', /ticket/],
  ['the main folder with a slash', 'ticket: ./', /ticket/],
  ['a folder inside the repo', 'ticket: apps', /ticket/],
  ['a path back into the repo', 'ticket: ../repo-main/apps', /ticket/],
  ['only spaces', 'ticket: "  "', /ticket/],
  ['a segment with a trailing dot', 'ticket: ../wip.', /ticket/],
  ['a segment with a trailing space', 'ticket: "../wip "', /ticket/],
  ['a trailing dot before a backslash', String.raw`ticket: '..\wip.\sub'`, /ticket/],
]

for (const [name, line, field] of BAD_LOCAL)
  test(`workspace: the local file with ${name} is an error naming the file`, () => {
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

test('workspace: a local file that is not YAML is an error naming the file', () => {
  const io = ioWith({ [LOCAL]: 'workspace: [unclosed\n' })
  assert.throws(() => workspaceFolders({ config: CONFIG, io }), /workspace\.local\.yaml/)
})

for (const [name, value] of [
  ['an absolute path', '/srv/wip'],
  ['a drive letter', `${DRIVE}\\wip`],
  ['a home path', '~/wip'],
  ['a number', 3],
  ['the main folder', '.'],
  ['a folder inside the repo', 'apps'],
])
  test(`workspace: a default with ${name} is an error naming project.yaml`, () => {
    const config = { ...CONFIG, workspace: { ...WORKSPACE, ticket: value } }
    assert.throws(() => workspaceFolders({ config, io: ioWith() }), /project\.yaml/)
  })

test('workspace: an unknown default name is an error naming project.yaml', () => {
  const config = { ...CONFIG, workspace: { ...WORKSPACE, extra: '../x' } }
  assert.throws(() => workspaceFolders({ config, io: ioWith() }), /project\.yaml/)
})

test('workspace: the main folder with spaces and unicode keeps them', () => {
  const main = resolve(join('/dev', 'mi repo ñ', 'main'))
  const io = ioWith({}, main)
  assert.equal(folders(workspaceFolders({ config: CONFIG, io })).ticket, at(WORKSPACE.ticket, main))
})

// Ticket 450 decision 3: the ticket folders are slots, `ticket` then `ticket2`.
const SECOND = '../second-wip'
const CONFIG2 = { ...CONFIG, workspace: { ...WORKSPACE, ticket2: SECOND } }

test('workspace: the ticket folders are ticket then ticket2, one constant', () => {
  assert.deepEqual(workspace.TICKET_FOLDERS, ['ticket', 'ticket2'])
  assert.ok(WORKSPACE_NAMES.includes('ticket2'))
  for (const name of workspace.TICKET_FOLDERS) assert.ok(WORKSPACE_NAMES.includes(name))
})

test('workspace: the default of ticket2 resolves against the main folder, beside the others', () => {
  const result = folders(workspaceFolders({ config: CONFIG2, io: ioWith() }))
  assert.equal(result.ticket2, at(SECOND))
  assert.equal(result.ticket, at(WORKSPACE.ticket))
  assert.equal(slashes(workspaceFolder('ticket2', { config: CONFIG2, io: ioWith() })), at(SECOND))
})

test('workspace: the local file overrides ticket2 like any other name', () => {
  const io = ioWith(local(['ticket2: ../elsewhere/second']))
  assert.equal(
    folders(workspaceFolders({ config: CONFIG2, io })).ticket2,
    at('../elsewhere/second'),
  )
})

test('workspace: ticket2 is checked like ticket (a folder inside the repo is an error)', () => {
  const valid = ioWith(local(['ticket2: ../fine']))
  assert.equal(folders(workspaceFolders({ config: CONFIG2, io: valid })).ticket2, at('../fine'))
  const io = ioWith(local(['ticket2: apps']))
  assert.throws(() => workspaceFolders({ config: CONFIG2, io }), /ticket2/)
})

test('workspace: ticket2 on the same folder as ticket is an error naming the file and both names', () => {
  const io = ioWith(local([`ticket2: ${WORKSPACE.ticket}`]))
  assert.throws(
    () => workspaceFolders({ config: CONFIG2, io }),
    /workspace\.local\.yaml: workspace\.ticket2 is the same folder as workspace\.ticket\b/,
  )
})
