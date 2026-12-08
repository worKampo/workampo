// Over 300 lines: every case builds on startIo; a split would move it to a shared module.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pushEnv } from '../github/push.mjs'
import { BOARD_API, fakeIo, IDENTITY, TOKEN, writeCalls } from '../test-support/fake-io.mjs'
import {
  BRANCH_15,
  COMMENTS,
  CONFIG,
  commentsOf,
  ISSUE_15,
  PROGRESS,
} from '../test-support/fixtures.mjs'
import {
  READING_ALL_SIZES,
  READING_COMPANIES,
  READING_FILES,
  READING_M_EXTRA,
} from '../test-support/reading.mjs'
import {
  inMain,
  inOrder,
  joined,
  ranIn,
  slashes,
  TICKET_DIR,
  ticketFolderFiles,
  workspaceGit,
} from '../work-test-support.mjs'
import { progressText, slugify, start } from './start.mjs'

const MASTER_SHA = 'f00dfeed00000000000000000000000000000000'
const TICKET = slashes(TICKET_DIR)
// What start changes, with `-C <main folder>` dropped (inMain): `-C <ticket folder>` stays visible.
const EFFECT =
  /^(git (-C \S+ )?(switch|checkout|fetch|add|commit|push|branch --no-track|worktree (add|prune))|gh (issue develop|project item-)|pnpm (-C \S+ |--dir \S+ )?install)/
const effects = (io) => inMain(io).filter((c) => EFFECT.test(c))
// A switch or checkout in the main folder (or the current one): start must never do it.
const switchesMain = (io) => inMain(io).filter((c) => /^git (switch|checkout)( |$)/.test(c))
const installAt = (io) =>
  joined(io).findIndex((c) =>
    /^pnpm (-C \S+ |--dir \S+ )?install --config\.confirm-modules-purge=false$/.test(c),
  )
const said = (io) => [...io.output, ...io.warnings].join('\n')
const refinementComment = (date) => ({
  id: 901,
  user: { login: 'workampo-agents[bot]', type: 'Bot' },
  body: `## Refinement (${date.slice(0, 10)})\n\n**Resultado:** Ready`,
  created_at: date,
  updated_at: date,
})
const RECENT_REFINEMENT = refinementComment('2026-11-10T09:00:00Z')

const commitMessage = (io) => {
  const call = io.calls.find((c) => c[0] === 'git' && c.includes('commit'))
  return call?.[call.indexOf('-m') + 1]
}

/**
 * ticket: the `ticket` folder, null when missing, else { branch, dirty }. mainBranch: the main folder's branch.
 */
function startIo(overrides = {}, { ticket = null, mainBranch = 'master', ...options } = {}) {
  return fakeIo(
    {
      ...IDENTITY,
      ...BOARD_API,
      ...workspaceGit({ mainBranch, ticket }),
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
    {
      env: { GH_TOKEN: TOKEN },
      ...options,
      files: { ...(ticket ? ticketFolderFiles() : {}), ...options.files },
    },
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

  const wrongUser = startIo({ 'gh api /installation/repositories': '["other/repo"]' })
  assert.throws(
    () => start(wrongUser, { args: { numbers: [15] }, config: CONFIG }),
    /Refusing to act/,
  )
  assert.deepEqual(writeCalls(wrongUser), [])
})

test('start creates the branch from master without switching, adds the ticket folder on it, commits PROGRESS.md there, moves the card, pushes with the App token', () => {
  const io = startIo({}, { env: { GH_TOKEN: TOKEN } })
  start(io, { args: { numbers: [15] }, config: CONFIG })
  const done = effects(io)
  assert.ok(
    inOrder(done, [
      'git fetch https://github.com/worKampo/workampo.git refs/heads/master:refs/remotes/origin/master',
      `git branch --no-track ${BRANCH_15} ${MASTER_SHA}`,
      'git worktree prune',
      `git worktree add ${TICKET} ${BRANCH_15}`,
      `git -C ${TICKET} add -- .work/PROGRESS.md`,
      `git -C ${TICKET} commit -m chore: start ticket 15\n\nRefs: #15\nPRD: #12`,
      `git push https://github.com/worKampo/workampo.git ${BRANCH_15}`,
    ]),
    done.join('\n'),
  )
  assert.ok(
    inOrder(done, [
      'gh project item-add 1 --owner worKampo --format json --url https://github.com/worKampo/workampo/issues/15',
      'gh project item-edit --id I1 --project-id P1 --field-id F1 --single-select-option-id O-Define',
    ]),
  )
  assert.deepEqual(switchesMain(io), [])
  assert.ok(!done.some((c) => / switch /.test(c)), done.join('\n'))
  assert.ok(!done.some((c) => c.startsWith('gh issue develop')))

  // The fetch and the push carry the token in their environment, never in argv.
  const lines = joined(io)
  for (const index of [
    lines.findIndex((c) => c.startsWith('git fetch https://')),
    lines.findIndex((c) => /^git (-C \S+ )?push https:\/\//.test(c)),
  ])
    assert.deepEqual(io.options[index].env, pushEnv(TOKEN))
  assert.ok(!io.calls.flat().some((arg) => arg.includes(TOKEN)))

  // pnpm install runs in the ticket folder, after it is on the branch.
  const install = installAt(io)
  assert.ok(install > lines.findIndex((c) => c.startsWith('git worktree add')), lines.join('\n'))
  assert.equal(ranIn(io, install), TICKET)

  assert.deepEqual(Object.keys(io.writes), [`${TICKET}/.work/PROGRESS.md`])
  assert.equal(
    io.writes[`${TICKET}/.work/PROGRESS.md`],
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
  // It says where the ticket's session opens.
  assert.ok(slashes(said(io)).includes(TICKET), said(io))
  assert.ok(!said(io).includes(TOKEN))
})

test('start reuses a branch pushed but not local: fetches it and creates it from origin without switching', () => {
  const rerun = startIo(
    { 'git ls-remote': `abc\trefs/heads/${BRANCH_15}\n` },
    { env: { GH_TOKEN: TOKEN } },
  )
  start(rerun, { args: { numbers: [15] }, config: CONFIG })
  const done = effects(rerun)
  assert.ok(
    inOrder(done, [
      `git fetch https://github.com/worKampo/workampo.git refs/heads/${BRANCH_15}:refs/remotes/origin/${BRANCH_15}`,
      `git branch --no-track ${BRANCH_15} origin/${BRANCH_15}`,
      `git worktree add ${TICKET} ${BRANCH_15}`,
    ]),
    done.join('\n'),
  )
  assert.deepEqual(switchesMain(rerun), [])
  assert.ok(!done.some((c) => c.startsWith('gh issue develop')))
})

test('start refuses when the main folder is on the ticket branch, before changing anything', () => {
  const io = startIo({}, { mainBranch: BRANCH_15 })
  assert.throws(
    () => start(io, { args: { numbers: [15] }, config: CONFIG }),
    /switch the main folder to master first/,
  )
  assert.deepEqual(
    effects(io).filter((c) => !c.startsWith('git fetch')),
    [],
  )
  assert.deepEqual(io.writes, {})
})

test('start refuses a ticket folder on another branch with uncommitted changes', () => {
  const io = startIo({}, { ticket: { branch: 'feature/12-invite-by-email', dirty: ' M a.mjs\n' } })
  assert.throws(() => start(io, { args: { numbers: [15] }, config: CONFIG }), /uncommitted/)
  const done = effects(io)
  assert.ok(
    !done.some((c) => /(switch|worktree add|commit|push|gh project|install)/.test(c)),
    done.join('\n'),
  )
  assert.deepEqual(io.writes, {})
})

test('start switches a clean ticket folder on another branch with git -C, never adding a worktree', () => {
  const io = startIo({}, { ticket: { branch: 'feature/12-invite-by-email' } })
  start(io, { args: { numbers: [15] }, config: CONFIG })
  const done = effects(io)
  assert.ok(
    inOrder(done, [
      `git branch --no-track ${BRANCH_15} ${MASTER_SHA}`,
      `git -C ${TICKET} switch ${BRANCH_15}`,
      `git -C ${TICKET} add -- .work/PROGRESS.md`,
    ]),
    done.join('\n'),
  )
  assert.ok(!done.some((c) => c.startsWith('git worktree add')))
  assert.deepEqual(switchesMain(io), [])
  assert.equal(ranIn(io, installAt(io)), TICKET)
})

test('start with uncommitted changes in the current folder still starts: only the ticket folder counts', () => {
  const io = startIo({ 'git status --porcelain': ' M notes.md\n' })
  start(io, { args: { numbers: [15] }, config: CONFIG })
  assert.ok(effects(io).includes(`git worktree add ${TICKET} ${BRANCH_15}`))
  assert.deepEqual(switchesMain(io), [])
})

test('start: S goes to Build, bugs to bugfix/, the parent comes from the sub-issue API', () => {
  const io = startIo({
    'gh issue view 15': {
      ...ISSUE_15,
      body: '',
      labels: [{ name: 'size:S' }, { name: 'type:bug' }],
    },
    'gh api repos/worKampo/workampo/issues/15/parent': '7\n',
  })
  start(io, { args: { numbers: [15] }, config: CONFIG })
  const writes = effects(io)
  assert.ok(
    inOrder(writes, [
      'git fetch https://github.com/worKampo/workampo.git refs/heads/master:refs/remotes/origin/master',
      `git branch --no-track bugfix/15-invitar-por-email-a-los-miembros ${MASTER_SHA}`,
      `git worktree add ${TICKET} bugfix/15-invitar-por-email-a-los-miembros`,
    ]),
    writes.join('\n'),
  )

  // The person's re-run also reuses a branch pushed from elsewhere since the last fetch.
  const rerun = startIo({ 'git ls-remote': `abc\trefs/heads/${BRANCH_15}\n` })
  start(rerun, { args: { numbers: [15] }, config: CONFIG })
  assert.ok(
    inOrder(effects(rerun), [
      `git fetch https://github.com/worKampo/workampo.git refs/heads/${BRANCH_15}:refs/remotes/origin/${BRANCH_15}`,
      `git branch --no-track ${BRANCH_15} origin/${BRANCH_15}`,
    ]),
    effects(rerun).join('\n'),
  )
  assert.deepEqual(switchesMain(rerun), [])
  assert.ok(!writes.some((c) => c.startsWith('gh issue develop')))
  assert.match(commitMessage(io), /Refs: #15\nPRD: #7$/)
  assert.match(
    io.writes[`${TICKET}/.work/PROGRESS.md`] ?? '',
    /^PRD #7 · Ticket #15 .*\nStep: Build › Implement$/m,
  )
  assert.ok(
    writes.includes(
      'gh project item-edit --id I1 --project-id P1 --field-id F1 --single-select-option-id O-Build',
    ),
  )
  assert.ok(
    writes.some((c) =>
      /^git (-C \S+ )?push https:\/\/github\.com\/worKampo\/workampo\.git bugfix\/15-invitar-por-email-a-los-miembros$/.test(
        c,
      ),
    ),
    writes.join('\n'),
  )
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

test('start again on an existing branch with the ticket folder on it changes nothing', () => {
  const io = startIo(
    {
      'git for-each-ref': `${BRANCH_15}\n`,
      [`git show ${BRANCH_15}:.work/PROGRESS.md`]: PROGRESS,
      [`git cat-file -e ${BRANCH_15}:.work/PROGRESS.md`]: '',
    },
    { ticket: { branch: BRANCH_15 } },
  )
  start(io, { args: { numbers: [15] }, config: CONFIG })
  const done = effects(io)
  assert.ok(
    !done.some((c) =>
      /(gh issue develop|switch|worktree add|branch --no-track|commit| add )/.test(c),
    ),
    done.join('\n'),
  )
  assert.deepEqual(io.writes, {})
  assert.match(io.output.join('\n'), /already on/)
})

test('start again on a branch only on origin with PROGRESS.md creates it locally and puts the ticket folder on it', () => {
  const elsewhere = startIo(
    {
      'git for-each-ref': `origin/${BRANCH_15}\n`,
      [`git show origin/${BRANCH_15}:.work/PROGRESS.md`]: PROGRESS,
      [`git cat-file -e origin/${BRANCH_15}:.work/PROGRESS.md`]: '',
    },
    { ticket: { branch: 'master' } },
  )
  start(elsewhere, { args: { numbers: [15] }, config: CONFIG })
  const done = effects(elsewhere)
  const fetch = done.find((c) =>
    c.endsWith(` refs/heads/${BRANCH_15}:refs/remotes/origin/${BRANCH_15}`),
  )
  assert.ok(fetch?.startsWith('git fetch '), done.join('\n'))
  assert.ok(
    inOrder(done, [
      fetch,
      `git branch --no-track ${BRANCH_15} origin/${BRANCH_15}`,
      `git -C ${TICKET} switch ${BRANCH_15}`,
    ]),
    done.join('\n'),
  )
  assert.ok(!done.some((c) => /commit|gh issue develop/.test(c)))
  assert.deepEqual(switchesMain(elsewhere), [])
})

test('start --dry-run prints every action, writes nothing and never prints the token', () => {
  const io = startIo({}, { env: { GH_TOKEN: TOKEN } })
  start(io, { args: { numbers: [15], dryRun: true }, config: CONFIG })
  assert.deepEqual(writeCalls(io), [])
  assert.deepEqual(
    joined(io).filter((c) => /^(git (-C \S+ )?(worktree|branch --no-track|switch)|pnpm)/.test(c)),
    [],
  )
  assert.deepEqual(io.writes, {})
  const out = slashes(io.output.join('\n'))
  assert.match(
    out,
    new RegExp(`Would run: git (-C \\S+ )?branch --no-track feature/15-.* ${MASTER_SHA}\n`),
  )
  assert.match(out, /Would run: git (-C \S+ )?worktree add \S+ feature\/15-/)
  assert.doesNotMatch(out, /git switch/)
  assert.ok(!out.includes('gh issue develop'))
  assert.match(out, /Would run: git fetch https:\/\/github\.com\/worKampo\/workampo\.git /)
  assert.match(out, /Would write \S*\.work\/PROGRESS\.md:\n# Progress/)
  assert.match(out, /Would run: git (-C \S+ )?commit -m "chore: start ticket 15/)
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
  effects(io).filter((c) =>
    /^(git (-C \S+ )?(switch|add|commit|push|branch --no-track|worktree add)|gh project)/.test(c),
  )
const createsBranch = (io) => startedWrites(io).some((c) => c.startsWith('git branch --no-track'))
const patchCall = (io) =>
  io.calls.find((call) => call.includes('PATCH') && call.join(' ').includes('issues/comments/901'))

test('start reads the refinement and starts as today when it is recent with no later commit', async () => {
  const io = startIo()
  await start(io, { args: { numbers: [15] }, config: CONFIG })
  assert.ok(io.calls.some((call) => call.join(' ').includes('issues/15/comments')))
  assert.ok(createsBranch(io), startedWrites(io).join('\n'))
  assert.equal(patchCall(io), undefined)
})

test('start goes on with an old refinement and no later commit, without touching the comment (ADR-0083)', async () => {
  const io = startIo(withComments([OLD_REFINEMENT]))
  await start(io, { args: { numbers: [15] }, config: CONFIG })
  assert.ok(createsBranch(io), startedWrites(io).join('\n'))
  assert.equal(patchCall(io), undefined)
  assert.doesNotMatch(said(io), /days old/)
})

test('start stops on an old refinement only for a later commit, saying --refined-ok, before any write', async () => {
  const io = startIo({
    ...withComments([OLD_REFINEMENT]),
    'gh issue view 15': { ...ISSUE_15, body: 'Changes `scripts/work/work.mjs`.' },
    'git log':
      'commit 2222222bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb 2026-11-11T08:00:00+01:00\n\nscripts/work/work.mjs\n',
  })
  await assert.rejects(
    async () => start(io, { args: { numbers: [15] }, config: CONFIG }),
    (error) => {
      assert.match(error.message, /master commit 2222222 touches scripts\/work\/work\.mjs\./)
      assert.doesNotMatch(error.message, /days old/)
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
  assert.ok(startedWrites(local).includes(`git worktree add ${TICKET} ${BRANCH_15}`))
  assert.ok(!createsBranch(local))

  const remote = startIo({
    ...withComments([OLD_REFINEMENT]),
    'git ls-remote': `abc\trefs/heads/${BRANCH_15}\n`,
  })
  await start(remote, { args: { numbers: [15] }, config: CONFIG })
  assert.ok(!readsComments(remote))
  assert.ok(
    startedWrites(remote).includes(`git branch --no-track ${BRANCH_15} origin/${BRANCH_15}`),
  )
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
  const lines = inMain(io)
  const fetches = lines.filter((c) => c.startsWith('git fetch'))
  assert.deepEqual(fetches, [
    'git fetch https://github.com/worKampo/workampo.git refs/heads/master:refs/remotes/origin/master',
  ])
  const fetchAt = lines.indexOf(fetches[0])
  const revParseAt = lines.indexOf('git rev-parse origin/master')
  const logAt = lines.findIndex((c) => c.startsWith('git log'))
  assert.ok(fetchAt < revParseAt && revParseAt < logAt, lines.join('\n'))
  assert.ok(lines[logAt].includes(` ${MASTER_SHA} -- `), lines[logAt])
  assert.ok(lines.includes(`git branch --no-track ${BRANCH_15} ${MASTER_SHA}`), lines.join('\n'))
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
  assert.ok(createsBranch(io))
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

// Ticket 268: start prints what to read for the size and the domains, as line ranges, after its last line.
const afterRead = (io) =>
  said(io)
    .split('Read:')[1]
    ?.split('\n')
    .map((line) => line.trim()) ?? []

test('start prints the reading of its size and domain as line ranges, under "Read:" after its last line', () => {
  const io = startIo({}, { env: { GH_TOKEN: TOKEN }, files: READING_FILES })
  start(io, { args: { numbers: [15] }, config: CONFIG })
  const out = said(io)
  assert.ok(out.indexOf('Read:') > out.indexOf('open its session there'), out)
  const lines = afterRead(io)
  for (const line of [...READING_ALL_SIZES, ...READING_M_EXTRA, READING_COMPANIES])
    assert.ok(lines.includes(line), `${line} in ${lines.join(' | ')}`)
  assert.ok(!lines.some((line) => line.startsWith('docs/learnings.md') && /access/.test(line)))
})

test('start for an S ticket with no area label prints only the reading every size has', () => {
  const issue = { ...ISSUE_15, labels: [{ name: 'size:S' }, { name: 'type:feature' }] }
  const io = startIo(
    { 'gh issue view 15': issue },
    { env: { GH_TOKEN: TOKEN }, files: READING_FILES },
  )
  start(io, { args: { numbers: [15] }, config: CONFIG })
  const lines = afterRead(io).filter((line) => line.startsWith('docs/'))
  assert.deepEqual(lines.sort(), [...READING_ALL_SIZES].sort())
})

test('start ignores an area label with no section in the learnings and a missing section in a doc', () => {
  const issue = { ...ISSUE_15, labels: [{ name: 'size:M' }, { name: 'area:billing' }] }
  const files = { ...READING_FILES, 'docs/agents/orchestrator.md': '# Orchestrator\n## Waves\nw\n' }
  const io = startIo({ 'gh issue view 15': issue }, { env: { GH_TOKEN: TOKEN }, files })
  start(io, { args: { numbers: [15] }, config: CONFIG })
  const lines = afterRead(io).filter((line) => line.startsWith('docs/'))
  assert.ok(lines.includes('docs/agents/orchestrator.md:2-3 Waves'), lines.join(' | '))
  assert.ok(!lines.some((line) => /Brief|billing/.test(line)))
  assert.equal(lines.filter((line) => line.startsWith('docs/learnings.md')).length, 1)
})

// reading.mjs is pure: a section runs from its heading to the line before the next heading of the same or higher level.
const READING = '../reading/reading.mjs'
const readingFor = async (input) => {
  const { readingFor: read } = await import(READING)
  return read({ readFile: (path) => READING_FILES[path], ...input })
}

test('readingFor: line ranges of the sections every size reads, the M and L ones, and the area', async () => {
  const small = await readingFor({ size: 'S', areas: [] })
  assert.deepEqual([...small].sort(), [...READING_ALL_SIZES].sort())
  for (const size of ['M', 'L']) {
    const lines = await readingFor({ size, areas: ['companies'] })
    assert.deepEqual(
      [...lines].sort(),
      [...READING_ALL_SIZES, ...READING_M_EXTRA, READING_COMPANIES].sort(),
      size,
    )
  }
})

test('readingFor: an area without a section adds nothing and a missing section is skipped', async () => {
  const none = await readingFor({ size: 'S', areas: ['billing'] })
  assert.deepEqual([...none].sort(), [...READING_ALL_SIZES].sort())
  const lines = await readingFor({
    size: 'M',
    areas: [],
    readFile: (path) =>
      path === 'docs/agents/orchestrator.md' ? '# O\n## Waves\nw\n' : READING_FILES[path],
  })
  assert.ok(lines.includes('docs/agents/orchestrator.md:2-3 Waves'))
  assert.ok(!lines.some((line) => line.endsWith('Brief')))
})
