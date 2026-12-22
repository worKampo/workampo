import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MAIN, slashes, TICKET_DIR } from '../_shared/work-test-support.mjs'
import { CONFIG } from '../test-support/fixtures.mjs'
import { joined, movesFolder, said, untouched } from './verify.checks.test-support.mjs'
import { verify } from './verify.mjs'
import { BRANCH, HEAD, MARK, OLDER, TICKET, verifyIo } from './verify.test-support.mjs'

test('verify --pull refuses when nothing answers on the verify URL', async () => {
  const io = verifyIo({ serving: [false] })
  await assert.rejects(
    verify(io, { args: { numbers: [9], pull: true }, config: CONFIG }),
    /127\.0\.0\.1:8787/,
  )
  assert.deepEqual(movesFolder(io), [])
})

test('verify --pull checks the folder only: nothing to check out, no install, build, migration, seed or server', async () => {
  const io = verifyIo({ database: 'seeded', serving: [true], after: true })
  await verify(io, { args: { numbers: [9], pull: true }, config: CONFIG })
  const calls = joined(io)
  assert.ok(
    !calls.some((c) => /^pnpm |d1 migrations|d1 execute|seed\.mjs/.test(c)),
    calls.join('\n'),
  )
  assert.deepEqual(movesFolder(io), [])
  assert.deepEqual([io.removed, io.spawned, io.writes], [[], [], {}])
  assert.doesNotMatch(said(io), /pnpm work verify 9 --(fresh|keep)-data/)
})

for (const [name, state, message] of [
  ['uncommitted changes', { dirty: ' M a.ts\n' }, /uncommitted/],
  ['commits not pushed', { remote: OLDER }, /push|pull/i],
  ['a branch not pushed', { pushed: false }, /push/i],
  ['another branch', { folderBranch: 'feature/12-other' }, /feature\/12-other/],
])
  test(`verify --pull refuses a ticket folder with ${name}`, async () => {
    const io = verifyIo({ database: 'seeded', serving: [true], after: true, ...state })
    await assert.rejects(
      verify(io, { args: { numbers: [9], pull: true }, config: CONFIG }),
      message,
    )
    untouched(io)
  })

test('verify --pull refuses when the running check is another ticket or unknown', async () => {
  for (const running of [
    { number: 12, branch: 'feature/12-invite-by-email', commit: OLDER, dir: TICKET },
    { number: 9, branch: 'feature/9-old-name', commit: OLDER, dir: TICKET },
    null,
  ]) {
    const io = verifyIo({ database: 'seeded', serving: [true], after: true, running })
    await assert.rejects(
      verify(io, { args: { numbers: [9], pull: true }, config: CONFIG }),
      (error) => {
        assert.match(error.message, running ? new RegExp(`#${running.number} on`) : /unknown/)
        assert.match(error.message, /pnpm work verify 9 --fresh-data or --keep-data/)
        return true
      },
    )
    assert.deepEqual(movesFolder(io), [])
  }
})

test('a full verify run records its ticket, branch and commit for --pull', async () => {
  const io = verifyIo({ database: 'seeded' })
  await verify(io, { args: { numbers: [9], keepData: true }, config: CONFIG })
  assert.deepEqual(JSON.parse(io.writes[MARK]), {
    number: 9,
    branch: BRANCH,
    commit: HEAD,
    dir: TICKET_DIR,
  })
})

test('verify --pull warns to run verify again when the lockfile or the migrations changed since the mark', async () => {
  for (const [changed, what] of [
    ['pnpm-lock.yaml\n', /pnpm-lock\.yaml|lockfile/i],
    ['packages/db/migrations/global.d1/0012_add_x.sql\n', /migration/i],
  ]) {
    const io = verifyIo({ database: 'seeded', serving: [true], after: true, changed })
    await verify(io, { args: { numbers: [9], pull: true }, config: CONFIG })
    assert.match(said(io), what)
    assert.match(said(io), /pnpm work verify 9/)
    assert.ok(!joined(io).some((c) => /^pnpm install|d1 migrations/.test(c)))
    // The diff runs from the mark's commit, in the ticket folder.
    const diff = joined(io).find((c) => / diff /.test(` ${c} `))
    assert.ok(diff?.includes(OLDER), joined(io).join('\n'))
    assert.ok(diff.startsWith(`git -C ${TICKET} `), diff)
  }
})

test('verify --pull refuses a check started by run', async () => {
  const running = { branch: BRANCH, commit: HEAD, dir: TICKET }
  const io = verifyIo({ database: 'seeded', serving: [true], after: true, running })
  await assert.rejects(
    verify(io, { args: { numbers: [9], pull: true }, config: CONFIG }),
    /The running check is pnpm work run, not a ticket/,
  )
})

test('verify --pull refuses a running check of another folder, even with a matching mark in the ticket folder', async () => {
  // A verify 9 was stopped, then run started from the main folder on the same port.
  const running = { branch: 'master', commit: HEAD, dir: slashes(MAIN) }
  const io = verifyIo({ database: 'seeded', serving: [true], after: true, running })
  await assert.rejects(
    verify(io, { args: { numbers: [9], pull: true }, config: CONFIG }),
    /The running check is of .+, not the ticket folder/,
  )
})
