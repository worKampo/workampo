import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inOrder, joined, ranIn, slashes } from '../_shared/work-test-support.mjs'
import { pushEnv } from '../github/push.mjs'
import { TOKEN, writeCalls } from '../test-support/fake-io.mjs'
import { BRANCH_15, CONFIG, ISSUE_15, PROGRESS } from '../test-support/fixtures.mjs'
import { progressText, slugify, start } from './start.mjs'
import {
  effects,
  installAt,
  MASTER_SHA,
  said,
  startIo,
  switchesMain,
  TICKET,
} from './start.test-support.mjs'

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

test('start creates the branch from master without switching, adds the ticket folder on it, writes PROGRESS.md there without a commit, moves the card, pushes with the App token', () => {
  const io = startIo({}, { env: { GH_TOKEN: TOKEN } })
  start(io, { args: { numbers: [15] }, config: CONFIG })
  const done = effects(io)
  assert.ok(
    inOrder(done, [
      'git fetch https://github.com/worKampo/workampo.git refs/heads/master:refs/remotes/origin/master',
      `git branch --no-track ${BRANCH_15} ${MASTER_SHA}`,
      'git worktree prune',
      `git worktree add ${TICKET} ${BRANCH_15}`,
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
  // It says where the coder session opens.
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

// The folder's ticket is closed, so the folder is free (an open one would hold it).
const CLOSED_12 = { 'gh issue view 12': { number: 12, state: 'CLOSED', body: '' } }

test('start refuses a ticket folder on another branch with uncommitted changes', () => {
  const io = startIo(CLOSED_12, {
    ticket: { branch: 'feature/12-invite-by-email', dirty: ' M a.mjs\n' },
  })
  assert.throws(() => start(io, { args: { numbers: [15] }, config: CONFIG }), /uncommitted/)
  const done = effects(io)
  assert.ok(
    !done.some((c) => /(switch|worktree add|commit|push|gh project|install)/.test(c)),
    done.join('\n'),
  )
  assert.deepEqual(io.writes, {})
})

test('start switches a clean ticket folder on another branch with git -C, never adding a worktree', () => {
  const io = startIo(CLOSED_12, { ticket: { branch: 'feature/12-invite-by-email' } })
  start(io, { args: { numbers: [15] }, config: CONFIG })
  const done = effects(io)
  assert.ok(
    inOrder(done, [
      `git branch --no-track ${BRANCH_15} ${MASTER_SHA}`,
      `git -C ${TICKET} switch ${BRANCH_15}`,
    ]),
    done.join('\n'),
  )
  assert.ok(!done.some((c) => c.startsWith('git worktree add')))
  assert.deepEqual(switchesMain(io), [])
  assert.equal(ranIn(io, installAt(io)), TICKET)
})

test("start removes what an earlier ticket left in .work/ of the folder, then writes this ticket's progress", () => {
  const older = PROGRESS.replace('Ticket #9 automation', 'Ticket #12 invite-by-email')
  const io = startIo(CLOSED_12, {
    ticket: { branch: 'feature/12-invite-by-email' },
    files: { [`${TICKET}/.work/PROGRESS.md`]: older, [`${TICKET}/.work/tasks.md`]: '# Tasks\n' },
  })
  const removed = []
  io.remove = (path) => removed.push(slashes(path))
  start(io, { args: { numbers: [15] }, config: CONFIG })
  for (const file of ['PROGRESS.md', 'plan.md', 'tasks.md'])
    assert.ok(removed.includes(`${TICKET}/.work/${file}`), removed.join('\n'))
  assert.match(io.writes[`${TICKET}/.work/PROGRESS.md`], /Ticket #15 /)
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
  assert.match(
    io.writes[`${TICKET}/.work/PROGRESS.md`] ?? '',
    /^PRD #7 · Ticket #15 .*\nStep: Build › Implement$/m,
  )
  // pnpm work commit builds the PRD trailer from here, never from GitHub.
  assert.ok(
    joined(io).includes(
      'git config branch.bugfix/15-invitar-por-email-a-los-miembros.workampoPrd 7',
    ),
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
  // .work/ is git-ignored: start commits nothing.
  assert.doesNotMatch(out, /Would run: git (-C \S+ )?(add|commit) /)
  assert.match(out, /Would move the board card to Define/)
  assert.match(
    out,
    /Would run: GIT_CONFIG_VALUE_0=<GH_TOKEN header> git push https:\/\/github\.com\/worKampo/,
  )
  assert.ok(!out.includes(TOKEN))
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
