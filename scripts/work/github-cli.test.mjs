import assert from 'node:assert/strict'
import { join } from 'node:path'
import { test } from 'node:test'
import {
  boardFix,
  checkIdentity,
  ghCommand,
  personGhConfigDir,
  ticketFromBranch,
  usePersonGh,
  withLoginHint,
} from './github-cli.mjs'
import { CONFIG, fakeIo } from './work-test-support.mjs'

// A drive letter built from parts, so this file names no machine path (pnpm check, ADR-0043).
const DRIVE = ['C', ':'].join('')

test('a ticket branch gives its number', () => {
  assert.equal(ticketFromBranch('feature/15-invite-by-email'), 15)
  assert.equal(ticketFromBranch('bugfix/7-x'), 7)
  assert.equal(ticketFromBranch('hotfix/101-y'), 101)
  for (const branch of ['master', 'renovate/biome', 'feature/no-number', 'feat/15-x', undefined])
    assert.equal(ticketFromBranch(branch), null, branch)
})

test('identity: right email and project account pass', () => {
  const io = fakeIo({
    'git config user.email': `${CONFIG.github.commitEmail}\n`,
    'gh api user': 'workampo-dev\n',
  })
  assert.deepEqual(checkIdentity(CONFIG, io), [])
})

test('identity: wrong email refuses with the fix', () => {
  const io = fakeIo({
    'git config user.email': 'someone@example.com\n',
    'gh api user': 'workampo-dev\n',
  })
  const [problem, ...rest] = checkIdentity(CONFIG, io)
  assert.equal(rest.length, 0)
  assert.match(problem, /git config user\.email "1\+workampo-dev@users\.noreply\.github\.com"/)
})

test('identity: another gh account refuses with the login in the project gh config, never auth switch', () => {
  for (const login of ['other-user\n', new Error('not logged in')]) {
    const io = fakeIo(
      {
        'git config user.email': CONFIG.github.commitEmail,
        'gh api user': login,
      },
      { env: { GH_CONFIG_DIR: '/srv/p/.workampo/gh' } },
    )
    const problems = checkIdentity(CONFIG, io)
    assert.equal(problems.length, 1)
    assert.match(
      problems[0],
      /GH_CONFIG_DIR='\/srv\/p\/\.workampo\/gh' gh auth login -h github\.com -s project/,
    )
    assert.ok(!problems[0].includes('auth switch'))
  }
})

test('a gh error without a login in the project config adds the login command', () => {
  const env = { GH_CONFIG_DIR: '/srv/p/.workampo/gh' }
  const raw = 'gh issue failed: To get started with GitHub CLI, please run:  gh auth login'
  assert.match(
    withLoginHint(raw, env),
    /GH_CONFIG_DIR='\/srv\/p\/\.workampo\/gh' gh auth login -h github\.com -s project/,
  )
  assert.equal(withLoginHint('gh pr failed: HTTP 404', env), 'gh pr failed: HTTP 404')
  assert.equal(withLoginHint(raw, { GH_TOKEN: 'x' }), raw)
})

test('gh commands set the config dir for Git Bash and, in one cmd process, for PowerShell', () => {
  const command = ghCommand(`${DRIVE}\\Users\\A B\\it's\\gh`, 'auth login')
  assert.ok(command.includes(`GH_CONFIG_DIR='${DRIVE}\\Users\\A B\\it'\\''s\\gh' gh auth login`))
  assert.ok(
    command.includes(`cmd /c "set GH_CONFIG_DIR=${DRIVE}\\Users\\A B\\it's\\gh&& gh auth login"`),
  )
  assert.ok(!command.includes('$env:'))
})

test('the board hint names the project gh config for the person and the App permission for agents', () => {
  assert.match(
    boardFix({ GH_CONFIG_DIR: '/p/gh' }),
    /GH_CONFIG_DIR='\/p\/gh' gh auth refresh -s project/,
  )
  assert.match(boardFix({ GH_TOKEN: 'x' }), /App .*Projects.*Read and write/)
  assert.match(boardFix({ GH_TOKEN: 'x', GITHUB_ACTIONS: 'true' }), /no BOARD_TOKEN.*ADR-0069/)
  assert.match(boardFix({ GH_TOKEN: 'x', BOARD_TOKEN: 'b' }), /board App .*Projects/)
})

test('the person gh uses its own config dir and ignores GITHUB_TOKEN; the App token is kept', () => {
  const home = '/srv/p'
  assert.equal(personGhConfigDir({}, home), join(home, '.config', 'gh-workampo'))
  assert.equal(personGhConfigDir({ GH_CONFIG_DIR: '/custom/gh' }, home), '/custom/gh')
  assert.equal(personGhConfigDir({ GH_TOKEN: 'x' }, home), null)

  const person = { GITHUB_TOKEN: 'other-account' }
  usePersonGh(person, home)
  assert.deepEqual(person, { GH_CONFIG_DIR: join(home, '.config', 'gh-workampo') })
  const agent = { GH_TOKEN: 'x', GITHUB_TOKEN: 'y' }
  usePersonGh(agent, home)
  assert.deepEqual(agent, { GH_TOKEN: 'x', GITHUB_TOKEN: 'y' })
})

test('identity: GH_TOKEN must be an installation token of this repo, never the gh login', () => {
  const ok = fakeIo(
    {
      'git config user.email': CONFIG.github.commitEmail,
      'gh api /installation/repositories': '["worKampo/workampo"]',
    },
    { env: { GH_TOKEN: 'x' } },
  )
  assert.deepEqual(checkIdentity(CONFIG, ok), [])
  assert.ok(!ok.calls.some((call) => call.join(' ') === 'gh api user --jq .login'))

  for (const answer of [new Error('HTTP 403'), '["someone/else"]']) {
    const io = fakeIo(
      {
        'git config user.email': CONFIG.github.commitEmail,
        'gh api /installation/repositories': answer,
      },
      { env: { GH_TOKEN: 'x' } },
    )
    const problems = checkIdentity(CONFIG, io)
    assert.equal(problems.length, 1)
    assert.match(problems[0], /app-token\.mjs/)
    assert.ok(!problems[0].includes('GH_TOKEN=x'))
  }
})
