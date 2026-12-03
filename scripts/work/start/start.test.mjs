// Over 300 lines: every case builds on startIo; a split would move it to a shared module.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pushEnv } from '../github-cli.mjs'
import {
  BOARD_API,
  BRANCH_15,
  COMMENTS,
  CONFIG,
  commentsOf,
  fakeIo,
  IDENTITY,
  ISSUE_15,
  PROGRESS,
  TOKEN,
  writeCalls,
} from '../work-test-support.mjs'
import { progressText, slugify, start } from './start.mjs'

const MASTER_SHA = 'f00dfeed00000000000000000000000000000000'
const refinementComment = (date) => ({
  id: 901,
  user: { login: 'workampo-agents[bot]', type: 'Bot' },
  body: `## Refinement (${date.slice(0, 10)})\n\n**Resultado:** Ready`,
  created_at: date,
  updated_at: date,
})
const RECENT_REFINEMENT = refinementComment('2026-11-10T09:00:00Z')

const commitMessage = (io) => io.calls.find((call) => call[1] === 'commit')?.[3]

function startIo(overrides = {}, options = {}) {
  return fakeIo(
    {
      ...IDENTITY,
      ...BOARD_API,
      'gh issue view 15': ISSUE_15,
      'gh api repos/worKampo/workampo/issues/15/parent': new Error('HTTP 404'),
      'git for-each-ref': '',
      'git branch --show-current': 'master\n',
      'git status --porcelain': '',
      'gh issue develop': '',
      'git ls-remote': '',
      'git fetch': '',
      'git rev-parse origin/master': `${MASTER_SHA}
`,
      'git switch': '',
      'git cat-file': new Error('missing'),
      'git add': '',
      'git commit': '',
      'git push': '',
      // A recent refinement and no later master commit, so the refinement-age check passes.
      [COMMENTS]: commentsOf([{ number: 15, comments: [RECENT_REFINEMENT] }]),
      'git log': '',
      ...overrides,
    },
    options,
  )
}

test('slug and branch name: ascii kebab-case, at most 40 chars, bugfix/ for type:bug', () => {
  assert.equal(slugify('Invitar por email a los miembros'), 'invitar-por-email-a-los-miembros')
  assert.equal(slugify('Añadir ¡facturación! (v2)'), 'anadir-facturacion-v2')
  const long = slugify('Show the members of a company with their roles and last activity')
  assert.ok(long.length <= 40 && !long.endsWith('-'), long)
  assert.equal(long, 'show-the-members-of-a-company-with-their')
  assert.equal(slugify('日本'), 'ticket')
  for (const slug of [long, slugify('x'.repeat(60))])
    assert.match(`feature/1-${slug}`, /^(feature|bugfix|hotfix)\/\d+-[a-z0-9-]+$/)
})

test('start refuses an issue without size: or closed, before writing anything', () => {
  const unsized = startIo({ 'gh issue view 15': { ...ISSUE_15, labels: [] } })
  assert.throws(() => start(unsized, { args: { numbers: [15] }, config: CONFIG }), /no size: label/)
  assert.deepEqual(writeCalls(unsized), [])

  const closed = startIo({ 'gh issue view 15': { ...ISSUE_15, state: 'CLOSED' } })
  assert.throws(() => start(closed, { args: { numbers: [15] }, config: CONFIG }), /closed/)

  const wrongUser = startIo({ 'gh api user': 'someone\n' })
  assert.throws(
    () => start(wrongUser, { args: { numbers: [15] }, config: CONFIG }),
    /Refusing to act/,
  )
  assert.deepEqual(writeCalls(wrongUser), [])
})

test('start branches from master without linking it to the issue, writes and commits PROGRESS.md, moves the card, pushes with the App token', () => {
  const io = startIo({}, { env: { GH_TOKEN: TOKEN } })
  start(io, { args: { numbers: [15] }, config: CONFIG })
  assert.deepEqual(writeCalls(io), [
    'git fetch https://github.com/worKampo/workampo.git refs/heads/master:refs/remotes/origin/master',
    `git switch --no-track -c ${BRANCH_15} ${MASTER_SHA}`,
    'git add -- .work/PROGRESS.md',
    'git commit -m chore: start ticket 15\n\nRefs: #15\nPRD: #12',
    'gh project item-add 1 --owner worKampo --format json --url https://github.com/worKampo/workampo/issues/15',
    'gh project item-edit --id I1 --project-id P1 --field-id F1 --single-select-option-id O-Define',
    `git push https://github.com/worKampo/workampo.git ${BRANCH_15}`,
  ])
  assert.deepEqual(io.envs, [pushEnv(TOKEN), pushEnv(TOKEN)])
  assert.ok(!io.calls.flat().some((arg) => arg.includes(TOKEN)))

  // A re-run after a pushed but not checked out branch reuses it instead of creating another.
  const rerun = startIo(
    { 'git ls-remote': `abc\trefs/heads/${BRANCH_15}\n` },
    { env: { GH_TOKEN: TOKEN } },
  )
  start(rerun, { args: { numbers: [15] }, config: CONFIG })
  assert.deepEqual(writeCalls(rerun).slice(0, 2), [
    `git fetch https://github.com/worKampo/workampo.git refs/heads/${BRANCH_15}:refs/remotes/origin/${BRANCH_15}`,
    `git switch ${BRANCH_15}`,
  ])
  for (const run of [io, rerun])
    assert.ok(!writeCalls(run).some((c) => c.startsWith('gh issue develop')))

  const [progress] = Object.values(io.writes)
  assert.ok(Object.keys(io.writes)[0].endsWith('.work/PROGRESS.md'))
  assert.equal(
    progress,
    `# Progress

PRD #12 · Ticket #15 invitar-por-email-a-los-miembros · Branch: ${BRANCH_15}
Step: Define › Discover
Done in this step: —
In progress: —
Next: Discover: research the intent, then Specify (docs/process/cycle.md)
Waiting for human: —
Open questions: —
Updated: 2026-11-18 10:42
`,
  )
  assert.ok(!io.output.join('\n').includes(TOKEN))
})

test('start: S goes to Build, bugs to bugfix/, the parent comes from the sub-issue API, the person pushes to origin', () => {
  const io = startIo({
    'gh issue view 15': {
      ...ISSUE_15,
      body: '',
      labels: [{ name: 'size:S' }, { name: 'type:bug' }],
    },
    'gh api repos/worKampo/workampo/issues/15/parent': '7\n',
  })
  start(io, { args: { numbers: [15] }, config: CONFIG })
  const writes = writeCalls(io)
  assert.deepEqual(writes.slice(0, 2), [
    'git fetch origin refs/heads/master:refs/remotes/origin/master',
    `git switch --no-track -c bugfix/15-invitar-por-email-a-los-miembros ${MASTER_SHA}`,
  ])

  // The person's re-run also reuses a branch pushed from elsewhere since the last fetch.
  const rerun = startIo({ 'git ls-remote': `abc\trefs/heads/${BRANCH_15}\n` })
  start(rerun, { args: { numbers: [15] }, config: CONFIG })
  assert.deepEqual(writeCalls(rerun).slice(0, 2), [
    `git fetch origin refs/heads/${BRANCH_15}:refs/remotes/origin/${BRANCH_15}`,
    `git switch ${BRANCH_15}`,
  ])
  assert.ok(!writes.some((c) => c.startsWith('gh issue develop')))
  assert.match(commitMessage(io), /Refs: #15\nPRD: #7$/)
  assert.match(Object.values(io.writes)[0], /^PRD #7 · Ticket #15 .*\nStep: Build › Implement$/m)
  assert.ok(
    writes.includes(
      'gh project item-edit --id I1 --project-id P1 --field-id F1 --single-select-option-id O-Build',
    ),
  )
  assert.equal(writes.at(-1), 'git push -u origin bugfix/15-invitar-por-email-a-los-miembros')
  assert.equal(
    progressText({
      number: 3,
      slug: 'x',
      branch: 'feature/3-x',
      parent: null,
      size: 'S',
      updated: 'u',
    }).split('\n')[2],
    'Ticket #3 x · Branch: feature/3-x',
  )
})

test('start again on an existing branch does not create it or PROGRESS.md twice', () => {
  const io = startIo({
    'git for-each-ref': `${BRANCH_15}\n`,
    [`git show ${BRANCH_15}:.work/PROGRESS.md`]: PROGRESS,
    'git branch --show-current': `${BRANCH_15}\n`,
    [`git cat-file -e ${BRANCH_15}:.work/PROGRESS.md`]: '',
  })
  start(io, { args: { numbers: [15] }, config: CONFIG })
  const writes = writeCalls(io)
  assert.ok(
    !writes.some((c) => /^(gh issue develop|git switch|git commit|git add)/.test(c)),
    writes.join('\n'),
  )
  assert.deepEqual(io.writes, {})
  assert.match(io.output.join('\n'), /already on/)

  const elsewhere = startIo({
    'git for-each-ref': `origin/${BRANCH_15}\n`,
    [`git show origin/${BRANCH_15}:.work/PROGRESS.md`]: PROGRESS,
    [`git cat-file -e origin/${BRANCH_15}:.work/PROGRESS.md`]: '',
    'git switch': '',
  })
  start(elsewhere, { args: { numbers: [15] }, config: CONFIG })
  assert.equal(writeCalls(elsewhere)[0], `git switch ${BRANCH_15}`)
  assert.ok(!writeCalls(elsewhere).some((c) => c.startsWith('gh issue develop')))
})

test('start --dry-run prints every action, writes nothing and never prints the token', () => {
  const io = startIo({}, { env: { GH_TOKEN: TOKEN } })
  start(io, { args: { numbers: [15], dryRun: true }, config: CONFIG })
  assert.deepEqual(writeCalls(io), [])
  assert.deepEqual(io.writes, {})
  const out = io.output.join('\n')
  assert.match(out, new RegExp(`Would run: git switch --no-track -c feature/15-.* ${MASTER_SHA}\n`))
  assert.ok(!out.includes('gh issue develop'))
  assert.match(out, /Would run: git fetch https:\/\/github\.com\/worKampo\/workampo\.git /)
  assert.match(out, /Would write \.work\/PROGRESS\.md:\n# Progress/)
  assert.match(out, /Would run: git commit -m "chore: start ticket 15/)
  assert.match(out, /Would move the board card to Define/)
  assert.match(
    out,
    /Would run: GIT_CONFIG_VALUE_0=<GH_TOKEN header> git push https:\/\/github\.com\/worKampo/,
  )
  assert.ok(!out.includes(TOKEN))
})

const OLD_REFINEMENT = refinementComment('2026-11-03T10:00:00Z')
const withComments = (comments) => ({
  [COMMENTS]: commentsOf([{ number: 15, comments }]),
})
const startedWrites = (io) =>
  writeCalls(io).filter((c) => /^(git switch|git add|git commit|git push|gh project)/.test(c))
const patchCall = (io) =>
  io.calls.find((call) => call.includes('PATCH') && call.join(' ').includes('issues/comments/901'))

test('start reads the refinement and starts as today when it is recent with no later commit', async () => {
  const io = startIo()
  await start(io, { args: { numbers: [15] }, config: CONFIG })
  assert.ok(io.calls.some((call) => call.join(' ').includes('issues/15/comments')))
  assert.ok(startedWrites(io).some((c) => c.startsWith('git switch')))
  assert.equal(patchCall(io), undefined)
})

test('start stops on an old refinement before creating the branch or moving the card', async () => {
  const io = startIo(withComments([OLD_REFINEMENT]))
  await assert.rejects(
    async () => start(io, { args: { numbers: [15] }, config: CONFIG }),
    (error) => {
      assert.match(error.message, /15 days/)
      assert.match(error.message, /Definition of Ready/)
      assert.match(error.message, /--refined-ok/)
      return true
    },
  )
  assert.deepEqual(startedWrites(io), [])
  assert.deepEqual(io.writes, {})
})

test('start on a ticket whose branch exists resumes it without the refinement check', async () => {
  const readsComments = (io) =>
    io.calls.some((call) => call.join(' ').includes('issues/15/comments'))
  const local = startIo({
    ...withComments([OLD_REFINEMENT]),
    'git for-each-ref': `${BRANCH_15}\n`,
    [`git show ${BRANCH_15}:.work/PROGRESS.md`]: PROGRESS,
    [`git cat-file -e ${BRANCH_15}:.work/PROGRESS.md`]: '',
  })
  await start(local, { args: { numbers: [15] }, config: CONFIG })
  assert.ok(!readsComments(local))
  assert.ok(startedWrites(local).includes(`git switch ${BRANCH_15}`))

  const remote = startIo({
    ...withComments([OLD_REFINEMENT]),
    'git ls-remote': `abc\trefs/heads/${BRANCH_15}\n`,
  })
  await start(remote, { args: { numbers: [15] }, config: CONFIG })
  assert.ok(!readsComments(remote))
  assert.ok(startedWrites(remote).includes(`git switch ${BRANCH_15}`))
})

test('start stops on a later master commit to a named path, read from the real git log format', async () => {
  const log = [
    'commit 1111111aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa 2026-11-12T08:00:00+01:00',
    '',
    'apps/web/src/x.ts',
    '',
    'commit 2222222bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb 2026-11-11T08:00:00+01:00',
    '',
    'scripts/work/work.test.mjs',
    'README.md',
    '',
  ].join('\n')
  const io = startIo({
    'gh issue view 15': {
      ...ISSUE_15,
      body: 'Changes `scripts/work/work.mjs`, tests in `work.test.mjs`, served at `/api`.',
    },
    'git log': log,
  })
  await assert.rejects(
    async () => start(io, { args: { numbers: [15] }, config: CONFIG }),
    (error) => {
      assert.match(error.message, /master commit 2222222 touches scripts\/work\/work\.test\.mjs\./)
      assert.doesNotMatch(error.message, /1111111|README/)
      return true
    },
  )
  const gitLog = io.calls.find((call) => call[1] === 'log')
  assert.deepEqual(gitLog.slice(gitLog.indexOf('--') + 1), [
    'scripts/work/work.mjs',
    ':(glob)**/work.test.mjs',
  ])
  assert.deepEqual(startedWrites(io), [])
})

test('start branches from the exact master commit the refinement check saw, fetching once', async () => {
  const io = startIo({
    'gh issue view 15': { ...ISSUE_15, body: 'Changes `scripts/work/work.mjs`.' },
  })
  await start(io, { args: { numbers: [15] }, config: CONFIG })
  const lines = io.calls.map((call) => call.join(' '))
  const fetches = lines.filter((c) => c.startsWith('git fetch'))
  assert.deepEqual(fetches, ['git fetch origin refs/heads/master:refs/remotes/origin/master'])
  const fetchAt = lines.indexOf(fetches[0])
  const revParseAt = lines.indexOf('git rev-parse origin/master')
  const logAt = lines.findIndex((c) => c.startsWith('git log'))
  assert.ok(fetchAt < revParseAt && revParseAt < logAt, lines.join('\n'))
  assert.ok(lines[logAt].includes(` ${MASTER_SHA} -- `), lines[logAt])
  assert.ok(lines.includes(`git switch --no-track -c ${BRANCH_15} ${MASTER_SHA}`))
})

test('start stops without a "Refinement" comment and says so', async () => {
  const stranger = { ...RECENT_REFINEMENT, user: { login: 'someone', type: 'User' } }
  const io = startIo(withComments([stranger]))
  await assert.rejects(
    async () => start(io, { args: { numbers: [15] }, config: CONFIG }),
    /no "Refinement" comment/i,
  )
  assert.deepEqual(startedWrites(io), [])
})

test('start --refined-ok goes on after the review and dates the "Refinement" comment today', async () => {
  const io = startIo({ ...withComments([OLD_REFINEMENT]), 'gh api': '{}' })
  await start(io, { args: { numbers: [15], refinedOk: true }, config: CONFIG })
  const patch = patchCall(io)
  assert.ok(patch, io.calls.map((call) => call.join(' ')).join('\n'))
  assert.equal(patch[0], 'gh')
  assert.match([...patch, ...io.inputs].join('\n'), /## Refinement \(2026-11-18\)/)
  assert.ok(startedWrites(io).some((c) => c.startsWith('git switch')))
})

test('start --refined-ok --dry-run only prints the comment update', async () => {
  const io = startIo({ ...withComments([OLD_REFINEMENT]), 'gh api': '{}' })
  await start(io, { args: { numbers: [15], refinedOk: true, dryRun: true }, config: CONFIG })
  assert.equal(patchCall(io), undefined)
  assert.deepEqual(writeCalls(io), [])
  assert.match(io.output.join('\n'), /Would[^\n]*issues\/comments\/901/)
})

test('a failed push never shows the token or its header', () => {
  const env = pushEnv(TOKEN)
  const encoded = env.GIT_CONFIG_VALUE_0.split(' ').at(-1)
  assert.equal(Buffer.from(encoded, 'base64').toString(), `x-access-token:${TOKEN}`)
  const io = startIo(
    { 'git push': new Error(`fatal: ${TOKEN} ${env.GIT_CONFIG_VALUE_0}`) },
    { env: { GH_TOKEN: TOKEN } },
  )
  assert.throws(
    () => start(io, { args: { numbers: [15] }, config: CONFIG }),
    (error) => !error.message.includes(TOKEN) && !error.message.includes(encoded),
  )
})
