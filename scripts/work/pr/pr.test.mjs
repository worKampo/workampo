// Over 300 lines: every case builds on prIo; a split would move it to a shared module.
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { sep } from 'node:path'
import { test } from 'node:test'
import { closeComment } from '../close/close.mjs'
import { progressText } from '../start/start.mjs'
import {
  BRANCH_15,
  COMMENTS,
  CONFIG,
  commentsOf,
  fakeIo,
  IDENTITY,
  ISSUE_15,
  PROGRESS,
  slashes,
  TOKEN,
  writeCalls,
} from '../work-test-support.mjs'
import { pr, prBody, progressComment, prTitle, tagIssue } from './pr.mjs'

test('@wip(#n) becomes @issue(#n) only for the ticket', () => {
  assert.equal(
    tagIssue('@wip(#15)\nRule: a\n@wip(#150)\n@wip(#16)\n@wip(#15)', 15),
    '@issue(#15)\nRule: a\n@wip(#150)\n@wip(#16)\n@issue(#15)',
  )
})

test('PR title by type, body with PRD and ticket, close comment', () => {
  assert.equal(prTitle(ISSUE_15), 'feat: invitar por email a los miembros')
  assert.equal(
    prTitle({ title: 'Login fails.', labels: [{ name: 'type:bug' }] }),
    'fix: login fails',
  )
  assert.equal(prTitle({ title: 'Bump x', labels: [{ name: 'type:chore' }] }), 'chore: bump x')
  assert.equal(prTitle({ title: 'Spike', labels: [] }), 'chore: spike')
  assert.equal(
    prTitle(ISSUE_15, 'feat(companies): invite by email'),
    'feat(companies): invite by email',
  )

  assert.match(
    prBody({ number: 15, parent: 12 }),
    /^PRD #12\nTicket #15\n\n## Summary\n\n<!-- .*--body-file/,
  )
  assert.equal(
    prBody({ number: 15, parent: null, summary: 'Adds X.\n' }),
    'PRD: none\nTicket #15\n\n## Summary\n\nAdds X.\n',
  )
  assert.equal(
    prBody({ number: 15, parent: null, summary: '## Summary\n\nAdds X.\n' }),
    'PRD: none\nTicket #15\n\n## Summary\n\nAdds X.\n',
  )
  assert.equal(
    prBody({ number: 15, parent: null, summary: '## Summary\n\n    indented\n' }),
    'PRD: none\nTicket #15\n\n## Summary\n\n    indented\n',
  )
  assert.equal(
    prBody({ number: 15, parent: null, summary: '    ## Summary\n    code\n' }),
    'PRD: none\nTicket #15\n\n## Summary\n\n    ## Summary\n    code\n',
  )

  assert.equal(closeComment(), 'Closed as completed by `pnpm work close`.')
  assert.match(closeComment('Check X first'), /\n\nProposed learning: Check X first$/)
})

const SPEC = 'Rule: invite @wip(#15)\nRule: other @issue(#3)'
// A real summary, so the person's command is printed (ticket 268).
const WITH_SUMMARY = {
  'modules/_core/docs/companies.md': SPEC,
  'modules/_core/docs/access.md': 'Rule: x',
  'summary.md': 'Adds invitations.',
}
const PLAN = 'PRD #12 · Ticket #15\n\nDesign.'
const TASKS = '# Tasks\n\n| ID | Task |\n| --- | --- |\n| T1 | Do it |\n\nWaves: 1'

function prIo(overrides = {}, options = {}) {
  return fakeIo(
    {
      ...IDENTITY,
      'git branch --show-current': `${BRANCH_15}\n`,
      'git status --porcelain': '',
      'gh issue view 15': ISSUE_15,
      'gh api repos/worKampo/workampo/issues/15/parent': '12\n',
      'pnpm check': '',
      'git cat-file -e HEAD:': '',
      'git show HEAD:.work/PROGRESS.md': PROGRESS,
      'git show HEAD:.work/plan.md': PLAN,
      'git show HEAD:.work/tasks.md': TASKS,
      'git rm': '',
      'git add': '',
      'git commit': '',
      'git push': '',
      'gh pr list': [],
      'gh pr create': 'https://github.com/worKampo/workampo/pull/50\n',
      'gh pr comment': '',
      'gh project': new Error('missing project scope'),
      ...overrides,
    },
    {
      files: { 'modules/_core/docs/companies.md': SPEC, 'modules/_core/docs/access.md': 'Rule: x' },
      ...options,
    },
  )
}

test('pr: @wip becomes @issue in the specs of a domain folder too', () => {
  const io = prIo({}, { files: { 'modules/_core/docs/companies/team.md': SPEC } })
  pr(io, { args: { numbers: [] }, config: CONFIG })
  assert.ok(Object.keys(io.writes)[0].endsWith('modules/_core/docs/companies/team.md'))
  assert.ok(writeCalls(io).includes('git add -- modules/_core/docs/companies/team.md'))
})

test('pr: check, @issue, temporaries removed in one commit, push, PR with body and labels, Plan and Progress comments', () => {
  const io = prIo()
  pr(io, { args: { numbers: [] }, config: CONFIG })
  assert.deepEqual(Object.entries(io.writes), [
    [Object.keys(io.writes)[0], 'Rule: invite @issue(#15)\nRule: other @issue(#3)'],
  ])
  assert.ok(Object.keys(io.writes)[0].endsWith('modules/_core/docs/companies.md'))
  const writes = writeCalls(io)
  assert.deepEqual(writes.slice(0, 4), [
    'git rm -r -q -- .work',
    'git add -- modules/_core/docs/companies.md',
    'git commit -m chore: remove ticket 15 temporaries before the PR\n\nRefs: #15\nPRD: #12',
    `git push -u origin ${BRANCH_15}`,
  ])
  assert.ok(io.calls.findIndex((c) => c[0] === 'pnpm') < io.calls.findIndex((c) => c[1] === 'rm'))
  assert.equal(
    writes[4],
    `gh pr create --repo worKampo/workampo --base master --head ${BRANCH_15} --title feat: invitar por email a los miembros --body-file - --label size:M --label type:feature --label area:companies`,
  )
  assert.match(io.inputs[0], /^PRD #12\nTicket #15\n\n## Summary\n/)
  assert.equal(io.inputs[1], `# Plan\n\n${PLAN}\n`)
  assert.match(
    io.inputs[2],
    /^# Progress\n[\s\S]*Updated: 2026-11-18\n\n## Tasks\n\n\| ID \| Task \|\n\| --- \| --- \|\n\| T1 \| Do it \|\n$/,
  )
  assert.match(
    io.output.join('\n'),
    /PR opened: https:\/\/github\.com\/worKampo\/workampo\/pull\/50/,
  )
  assert.match(io.warnings.join('\n'), /Set the card to Review by hand/)
})

test('pr uses --title and --body-file and refuses off a ticket branch or with changes', () => {
  const io = prIo(
    {},
    { files: { 'modules/_core/docs/companies.md': SPEC, 'summary.md': 'Adds invitations.' } },
  )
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
  assert.match(
    writeCalls(io).find((c) => c.startsWith('gh pr create')),
    /--title feat\(companies\): invite /,
  )
  assert.match(io.inputs[0], /## Summary\n\nAdds invitations\.\n$/)

  assert.throws(
    () =>
      pr(prIo({ 'git branch --show-current': 'master\n' }), {
        args: { numbers: [] },
        config: CONFIG,
      }),
    /not a ticket branch/,
  )
  assert.throws(
    () =>
      pr(prIo({ 'git status --porcelain': ' M a\n' }), { args: { numbers: [] }, config: CONFIG }),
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
  pr(io, { args: { numbers: [] }, config: CONFIG })
  assert.deepEqual(writeCalls(io), [`git push -u origin ${BRANCH_15}`])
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
  pr(partial, { args: { numbers: [] }, config: CONFIG })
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
  pr(io, { args: { numbers: [], bodyFile: './.work/summary.md' }, config: CONFIG })
  assert.match(io.inputs[0], /## Summary\n\nAdds invitations\.\n$/)
  const missing = prIo({}, { files: { 'modules/_core/docs/companies.md': SPEC } })
  assert.throws(() =>
    pr(missing, { args: { numbers: [], bodyFile: 'nowhere.md' }, config: CONFIG }),
  )
})

test('pr --dry-run writes nothing', () => {
  const io = prIo()
  pr(io, { args: { numbers: [], dryRun: true }, config: CONFIG })
  assert.deepEqual(writeCalls(io), [])
  assert.deepEqual(io.writes, {})
  const out = io.output.join('\n')
  assert.match(
    out,
    /Would replace @wip\(#15\) with @issue\(#15\) in modules\/_core\/docs\/companies\.md/,
  )
  assert.match(out, /Would run: gh pr create /)
  assert.match(out, /Would run: gh pr comment /)

  const agent = prIo({}, { env: { GH_TOKEN: TOKEN }, files: WITH_SUMMARY })
  pr(agent, { args: { numbers: [], dryRun: true, bodyFile: 'summary.md' }, config: CONFIG })
  assert.deepEqual(writeCalls(agent), [])
  assert.deepEqual(agent.writes, {})
  const agentOut = agent.output.join('\n')
  assert.match(agentOut, /Would write the PR body to .*workampo-pr-15\.md/)
  assert.ok(!agentOut.includes(TOKEN))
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
  assert.match(out, /comment "@coderabbitai review"/)
  assert.match(out, /run pnpm work pr again/i)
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
  pr(io, { args: { numbers: [] }, config: CONFIG })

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
  pr(rewrite, { args: { numbers: [], bodyFile: 'summary.md' }, config: CONFIG })
  const [, body] = Object.entries(rewrite.writes).find(([name]) =>
    name.endsWith('workampo-pr-15.md'),
  )
  assert.match(body, /## Summary\n\nAdds invitations\.\n$/)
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
  pr(io, { args: { numbers: [] }, config: CONFIG })

  const writes = writeCalls(io)
  assert.ok(!writes.some((c) => c.startsWith('gh pr create')))
  assert.equal(writes.filter((c) => c.startsWith('gh pr comment')).length, 2)
  assert.match(io.output.join('\n'), /PR already open/)
  assert.ok(io.calls.some((c) => c[0] === 'gh' && c[1] === 'project'))
})

test('the Progress comment of a new PR is at the review step, whatever PROGRESS.md said', () => {
  const progress = progressText({
    number: 7,
    slug: 'x',
    branch: 'feature/7-x',
    size: 'M',
    updated: '2026-11-24 10:00',
  })

  const comment = progressComment(progress, '| ID | Task |\n| T1 | a |')

  assert.match(comment, /^Step: Deliver › Pull request$/m)
  assert.match(comment, /^Next: review rounds with `pnpm work review <pr> --wait`/m)
  assert.doesNotMatch(comment, /Define › Discover/)
  assert.match(comment, /## Tasks\n\n\| ID \| Task \|/)
})

// GitHub reads a bare <pr> as an HTML tag and hides it.
test('progressComment: the review command is code, so GitHub shows <pr>', () => {
  const comment = progressComment('Step: x\nNext: y\n', '')

  assert.match(comment, /^Next: review rounds with `pnpm work review <pr> --wait`/m)
})

// Ticket 268: the person's command is never printed with the placeholder summary.
const PLACEHOLDER = /--body-file <summary.md>/
const printsCreate = (io) => io.output.some((line) => line.includes('gh pr create'))

test('pr with the agents token and no summary refuses and prints no gh pr create', {
  todo: 'ticket 268',
}, () => {
  const io = prIo({}, { env: { GH_TOKEN: TOKEN } })
  assert.throws(() => pr(io, { args: { numbers: [] }, config: CONFIG }), PLACEHOLDER)
  assert.equal(printsCreate(io), false)
})

test('pr with the agents token refuses a kept body whose summary is still the placeholder', {
  todo: 'ticket 268',
}, () => {
  const kept = prBody({ number: 15, parent: 12 })
  const io = prIo(
    {},
    {
      env: { GH_TOKEN: TOKEN },
      files: { 'modules/_core/docs/companies.md': SPEC, 'workampo-pr-15.md': kept },
    },
  )
  assert.throws(() => pr(io, { args: { numbers: [] }, config: CONFIG }), PLACEHOLDER)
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
  pr(real, { args: { numbers: [] }, config: CONFIG })
  assert.equal(printsCreate(real), true)
})
