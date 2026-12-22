import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { sep } from 'node:path'
import { test } from 'node:test'
import { slashes } from '../_shared/work-test-support.mjs'
import { TOKEN, writeCalls } from '../test-support/fake-io.mjs'
import { BRANCH_15, COMMENTS, CONFIG, commentsOf, PROGRESS } from '../test-support/fixtures.mjs'
import { pr } from './pr.mjs'
import { FETCH, prFakeIo, prResponses } from './pr.test-support.mjs'
import { prBody } from './pr-text/pr-text.mjs'

const SPEC = 'Rule: invite @wip(#15)\nRule: other @issue(#3)'
// A real summary, so the person's command is printed (ticket 268).
const WITH_SUMMARY = {
  'modules/_core/docs/companies.md': SPEC,
  'modules/_core/docs/access.md': 'Rule: x',
  'summary.md': 'Adds invitations.',
}
const WITH = { numbers: [], title: 'feat: invite by email', bodyFile: 'summary.md' }
const PLAN = 'PRD #12 · Ticket #15\n\nDesign.'
const TASKS = '# Tasks\n\n| ID | Task |\n| --- | --- |\n| T1 | Do it |\n\nWaves: 1'

function prIo(overrides = {}, options = {}) {
  return prFakeIo(
    { ...prResponses({ plan: PLAN, tasks: TASKS }), ...overrides },
    {
      env: { GH_TOKEN: TOKEN },
      files: { 'modules/_core/docs/companies.md': SPEC, 'modules/_core/docs/access.md': 'Rule: x' },
      ...options,
    },
  )
}

test('pr: @wip becomes @issue in the specs of a domain folder too', () => {
  const io = prIo(
    {},
    { files: { 'modules/_core/docs/companies/team.md': SPEC, 'summary.md': 'x' } },
  )
  pr(io, { args: WITH, config: CONFIG })
  assert.ok(Object.keys(io.writes)[0].endsWith('modules/_core/docs/companies/team.md'))
  assert.ok(writeCalls(io).includes('git add -- modules/_core/docs/companies/team.md'))
})

test('pr: check, @issue, temporaries removed in one commit, push, the person opens the PR', () => {
  const io = prIo({}, { files: WITH_SUMMARY })
  pr(io, { args: WITH, config: CONFIG })
  assert.ok(Object.keys(io.writes)[0].endsWith('modules/_core/docs/companies.md'))
  assert.equal(
    io.writes[Object.keys(io.writes)[0]],
    'Rule: invite @issue(#15)\nRule: other @issue(#3)',
  )
  assert.deepEqual(writeCalls(io), [
    FETCH,
    'git rm -r -q -- .work',
    'git add -- modules/_core/docs/companies.md',
    'git commit -m chore: remove ticket 15 temporaries before the PR\n\nRefs: #15\nPRD: #12',
    `git push https://github.com/worKampo/workampo.git ${BRANCH_15}`,
  ])
  assert.ok(io.calls.findIndex((c) => c[0] === 'pnpm') < io.calls.findIndex((c) => c[1] === 'rm'))
  assert.match(io.output.join('\n'), /gh pr create --repo worKampo\/workampo/)
})

test('pr uses --title and --body-file and refuses off a ticket branch or with changes', () => {
  const io = prIo({}, { files: WITH_SUMMARY })
  const readFile = io.readFile
  let readAt
  io.readFile = (path) => {
    if (path === 'summary.md') readAt = io.calls.length
    return readFile(path)
  }
  pr(io, {
    args: { numbers: [], title: 'feat(companies): invite', bodyFile: 'summary.md' },
    config: CONFIG,
  })
  assert.ok(readAt <= io.calls.findIndex((c) => c[1] === 'rm' || c[1] === 'commit'))
  assert.match(io.output.join('\n'), /--title 'feat\(companies\): invite' /)
  const body = Object.entries(io.writes).find(([name]) => name.endsWith('workampo-pr-15.md'))[1]
  assert.match(body, /## Summary\n\nAdds invitations\.\n\n## Test plan\n/)

  assert.throws(
    () =>
      pr(prIo({ 'git branch --show-current': 'master\n' }), {
        args: WITH,
        config: CONFIG,
      }),
    /not a ticket branch/,
  )
  assert.throws(
    () =>
      pr(prIo({ 'git status --porcelain': ' M a\n' }), {
        args: { numbers: [], title: 'feat: invite by email' },
        config: CONFIG,
      }),
    /uncommitted/,
  )
})

test('pr again after it opened the PR does not commit, open or comment twice', () => {
  const io = prIo(
    {
      'git cat-file -e HEAD:': new Error('missing'),
      'git log -1 --format=%H': 'abc123\n',
      'git show abc123^:.work/PROGRESS.md': PROGRESS,
      'git show abc123^:.work/plan.md': PLAN,
      'git show abc123^:.work/tasks.md': TASKS,
      'gh pr list': [{ url: 'https://github.com/worKampo/workampo/pull/50', number: 50 }],
      [COMMENTS]: commentsOf([
        {
          number: 50,
          comments: [
            { user: { login: 'workampo-agents[bot]', type: 'Bot' }, body: `# Plan\n\n${PLAN}` },
            { user: { login: 'workampo-agents[bot]', type: 'Bot' }, body: PROGRESS },
          ],
        },
      ]),
    },
    { files: { 'modules/_core/docs/companies.md': 'Rule: invite @issue(#15)' } },
  )
  pr(io, { args: { numbers: [], title: 'feat: invite by email' }, config: CONFIG })
  // Ticket 521: a rerun also fetches master, to merge it if the branch fell behind.
  assert.deepEqual(writeCalls(io), [
    FETCH,
    `git push https://github.com/worKampo/workampo.git ${BRANCH_15}`,
  ])
  assert.match(io.output.join('\n'), /PR already open/)

  const partial = prIo(
    {
      'git cat-file -e HEAD:': new Error('missing'),
      'git log -1 --format=%H': 'abc123\n',
      'git show abc123^:.work/PROGRESS.md': PROGRESS,
      'git show abc123^:.work/plan.md': PLAN,
      'git show abc123^:.work/tasks.md': TASKS,
      'gh pr list': [{ url: 'u', number: 50 }],
      [COMMENTS]: commentsOf([
        {
          number: 50,
          comments: [{ user: { login: 'someone', type: 'User' }, body: '# Plan\nfake' }],
        },
      ]),
    },
    { files: { 'modules/_core/docs/companies.md': 'Rule: invite @issue(#15)' } },
  )
  pr(partial, { args: { numbers: [], title: 'feat: invite by email' }, config: CONFIG })
  assert.deepEqual(writeCalls(partial).filter((c) => c.startsWith('gh pr comment')).length, 2)
})

test('pr again after the removal commit reads the summary in .work/ from history', () => {
  const io = prIo(
    {
      'git cat-file -e HEAD:': new Error('missing'),
      'git log -1 --format=%H': 'abc123\n',
      'git show abc123^:.work/PROGRESS.md': PROGRESS,
      'git show abc123^:.work/plan.md': PLAN,
      'git show abc123^:.work/tasks.md': TASKS,
      'git show abc123^:.work/summary.md': 'Adds invitations.',
    },
    { files: { 'modules/_core/docs/companies.md': 'Rule: invite @issue(#15)' } },
  )
  pr(io, {
    args: { numbers: [], title: 'feat: invite by email', bodyFile: './.work/summary.md' },
    config: CONFIG,
  })
  const body = Object.entries(io.writes).find(([name]) => name.endsWith('workampo-pr-15.md'))[1]
  assert.match(body, /## Summary\n\nAdds invitations\.\n\n## Test plan\n/)
  const missing = prIo({}, { files: { 'modules/_core/docs/companies.md': SPEC } })
  assert.throws(() =>
    pr(missing, {
      args: { numbers: [], title: 'feat: invite by email', bodyFile: 'nowhere.md' },
      config: CONFIG,
    }),
  )
})

test('pr --dry-run writes nothing', () => {
  const agent = prIo({}, { files: WITH_SUMMARY })
  pr(agent, {
    args: { numbers: [], title: 'feat: invite by email', dryRun: true, bodyFile: 'summary.md' },
    config: CONFIG,
  })
  assert.deepEqual(writeCalls(agent), [])
  assert.deepEqual(agent.writes, {})
  const agentOut = agent.output.join('\n')
  assert.match(agentOut, /Would write the PR body to .*workampo-pr-15\.md/)
  assert.ok(!agentOut.includes(TOKEN))
  assert.match(
    agentOut,
    /Would replace @wip\(#15\) with @issue\(#15\) in modules\/_core\/docs\/companies\.md/,
  )
})

// CodeRabbit skips PRs opened by a bot (ticket 130): with the agents' token the person opens it.
test('pr with the agents token leaves the PR to the person: body outside the repo, their command, nothing posted', () => {
  const io = prIo({}, { env: { GH_TOKEN: TOKEN }, files: WITH_SUMMARY })
  pr(io, {
    args: { numbers: [], title: "feat(companies): invite o'clock", bodyFile: 'summary.md' },
    config: CONFIG,
  })

  const writes = writeCalls(io)
  assert.ok(!writes.some((c) => c.startsWith('gh pr create')))
  assert.ok(!writes.some((c) => c.startsWith('gh pr comment')))
  assert.ok(!io.calls.some((c) => c[0] === 'gh' && c[1] === 'project'))
  assert.ok(writes.includes(`git push https://github.com/worKampo/workampo.git ${BRANCH_15}`))

  const [path, body] = Object.entries(io.writes).find(([name]) =>
    name.endsWith('workampo-pr-15.md'),
  )
  assert.ok(path.startsWith(slashes(tmpdir())))
  assert.match(body, /^PRD #12\nTicket #15\n\n## Summary\n/)
  const out = io.output.join('\n')
  assert.ok(
    out.includes(
      `gh pr create --repo worKampo/workampo --base master --head '${BRANCH_15}' --title 'feat(companies): invite o''clock' --body-file '${path.replaceAll('/', sep)}' --label 'size:M' --label 'type:feature' --label 'area:companies'`,
    ),
  )
  assert.match(out, /^ {2}cd -LiteralPath '.+[\\/]'$/m)
  assert.match(out, /tick .*Trigger review/i)
  assert.doesNotMatch(out, /@coderabbitai review/)
  // The person never runs a command that comments as the App (ticket 268).
  assert.match(out, /the session, never you, runs pnpm work pr again/)
  assert.ok(!out.includes(TOKEN))
})

test('pr with the agents token keeps an earlier body when run again without --body-file', () => {
  const io = prIo(
    {},
    {
      env: { GH_TOKEN: TOKEN },
      files: { 'modules/_core/docs/companies.md': SPEC, 'workampo-pr-15.md': 'x' },
    },
  )
  pr(io, { args: { numbers: [], title: 'feat: invite by email' }, config: CONFIG })

  assert.ok(!Object.keys(io.writes).some((name) => name.endsWith('workampo-pr-15.md')))
  assert.match(io.output.join('\n'), /Keeping the PR body in .*workampo-pr-15\.md/)

  const rewrite = prIo(
    {},
    {
      env: { GH_TOKEN: TOKEN },
      files: {
        'modules/_core/docs/companies.md': SPEC,
        'workampo-pr-15.md': 'x',
        'summary.md': 'Adds invitations.',
      },
    },
  )
  pr(rewrite, {
    args: { numbers: [], title: 'feat: invite by email', bodyFile: 'summary.md' },
    config: CONFIG,
  })
  const [, body] = Object.entries(rewrite.writes).find(([name]) =>
    name.endsWith('workampo-pr-15.md'),
  )
  assert.match(body, /## Summary\n\nAdds invitations\.\n\n## Test plan\n/)
})

test('pr with the agents token never adopts a PR from a fork with the same branch name', () => {
  const io = prIo(
    {
      'gh pr list': [
        { url: 'https://github.com/someone/workampo/pull/1', number: 51, isCrossRepository: true },
      ],
    },
    { env: { GH_TOKEN: TOKEN }, files: WITH_SUMMARY },
  )
  pr(io, { args: { numbers: [], title: 'feat: ‘x’', bodyFile: 'summary.md' }, config: CONFIG })

  assert.ok(!writeCalls(io).some((c) => c.startsWith('gh pr comment')))
  const out = io.output.join('\n')
  assert.doesNotMatch(out, /PR already open/)
  assert.match(out, /--title 'feat: ‘‘x’’'/)
})

test('pr with the agents token adopts a PR the person opened: comments and the card, no new PR', () => {
  const io = prIo(
    {
      'git cat-file -e HEAD:': new Error('missing'),
      'git log -1 --format=%H': 'abc123\n',
      'git show abc123^:.work/PROGRESS.md': PROGRESS,
      'git show abc123^:.work/plan.md': PLAN,
      'git show abc123^:.work/tasks.md': TASKS,
      'gh pr list': [{ url: 'https://github.com/worKampo/workampo/pull/50', number: 50 }],
      [COMMENTS]: commentsOf([{ number: 50, comments: [] }]),
    },
    {
      env: { GH_TOKEN: TOKEN },
      files: { 'modules/_core/docs/companies.md': 'Rule: invite @issue(#15)' },
    },
  )
  pr(io, { args: { numbers: [], title: 'feat: invite by email' }, config: CONFIG })

  const writes = writeCalls(io)
  assert.ok(!writes.some((c) => c.startsWith('gh pr create')))
  assert.equal(writes.filter((c) => c.startsWith('gh pr comment')).length, 2)
  assert.match(io.output.join('\n'), /PR already open/)
  assert.ok(io.calls.some((c) => c[0] === 'gh' && c[1] === 'project'))
})

// Ticket 268: the person's command is never printed with the placeholder summary.
const PLACEHOLDER = /--body-file <summary.md>/
const printsCreate = (io) => io.output.some((line) => line.includes('gh pr create'))

test('pr with the agents token and no summary refuses and prints no gh pr create', () => {
  const io = prIo({}, { env: { GH_TOKEN: TOKEN } })
  assert.throws(
    () => pr(io, { args: { numbers: [], title: 'feat: invite by email' }, config: CONFIG }),
    PLACEHOLDER,
  )
  assert.equal(printsCreate(io), false)
  assert.deepEqual(writeCalls(io), [])
  assert.ok(!io.calls.some((c) => c[0] === 'pnpm'))
})

test('pr refuses a whitespace-only --body-file before any change', () => {
  const io = prIo({}, { env: { GH_TOKEN: TOKEN }, files: { 'summary.md': ' \n\t\n' } })
  assert.throws(() => pr(io, { args: WITH, config: CONFIG }), PLACEHOLDER)
  assert.equal(printsCreate(io), false)
  assert.deepEqual(writeCalls(io), [])
  assert.ok(!io.calls.some((c) => c[0] === 'pnpm' || (c[0] === 'git' && c[1] === 'commit')))
  assert.ok(!io.calls.some((c) => c[0] === 'git' && c[1] === 'push'))
})

test('pr with the agents token refuses a kept body whose summary is still the placeholder', () => {
  const kept = prBody({ number: 15, parent: 12 })
  const io = prIo(
    {},
    {
      env: { GH_TOKEN: TOKEN },
      files: { 'modules/_core/docs/companies.md': SPEC, 'workampo-pr-15.md': kept },
    },
  )
  assert.throws(
    () => pr(io, { args: { numbers: [], title: 'feat: invite by email' }, config: CONFIG }),
    PLACEHOLDER,
  )
  assert.equal(printsCreate(io), false)

  const real = prIo(
    {},
    {
      env: { GH_TOKEN: TOKEN },
      files: {
        'modules/_core/docs/companies.md': SPEC,
        'workampo-pr-15.md': prBody({ number: 15, parent: 12, summary: 'Adds invitations.' }),
      },
    },
  )
  pr(real, { args: { numbers: [], title: 'feat: invite by email' }, config: CONFIG })
  assert.equal(printsCreate(real), true)
})

test('E1: the PR body links the trusted "Work log" comment of the issue, not an untrusted one', () => {
  const url = 'https://github.com/worKampo/workampo/issues/15#issuecomment-2'
  const comment = ({ login, type, htmlUrl }) =>
    JSON.stringify({ body: '## Work log\n\n- E1 ok', user: { login, type }, html_url: htmlUrl })
  const io = prIo(
    {
      'gh api repos/worKampo/workampo/issues/15/comments': [
        comment({ login: `${CONFIG.github.agentsApp.name}[bot]`, type: 'Bot', htmlUrl: url }),
        comment({ login: 'someone-else', type: 'User', htmlUrl: 'https://example.test/untrusted' }),
      ].join('\n'),
    },
    { files: WITH_SUMMARY },
  )
  pr(io, {
    args: { numbers: [], title: 'feat: invite by email', bodyFile: 'summary.md' },
    config: CONFIG,
  })
  const body = Object.entries(io.writes).find(([name]) => name.endsWith('workampo-pr-15.md'))[1]
  assert.match(
    body,
    new RegExp(`- Verification package: \\[the issue's "Work log" comment\\]\\(${url}\\)\\.`),
  )
  assert.ok(!body.includes('untrusted'))
})
