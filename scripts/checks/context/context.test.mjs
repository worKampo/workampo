import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { branchTicket, createContext, defaultRun } from './context.mjs'
import { parseAddedLines, parseLog, parseNameStatus } from './git-output.mjs'
import { context, failure, issueJson, logOf, RENOVATE } from './test-support.mjs'

test('reads the ticket from the branch', () => {
  assert.equal(branchTicket('feature/15-invite-by-email'), 15)
  assert.equal(branchTicket('hotfix/3-x'), 3)
  assert.equal(branchTicket('feature/invite'), null)
  assert.equal(branchTicket('feature/15-Invite'), null)
})

test('parses commits with their files and Reopen trailers', () => {
  const commits = parseLog(
    logOf([{ sha: 'a1', reopens: ['7', '8'], files: ['x.ts', 'docs/y.md'] }]),
  )
  assert.deepEqual(commits[0].files, ['x.ts', 'docs/y.md'])
  assert.deepEqual(commits[0].reopens, ['7', '8'])
  assert.deepEqual(parseLog(logOf([{ sha: 'a2' }]))[0].reopens, [])
  assert.equal(commits[0].isMerge, false)
  assert.equal(parseLog(logOf([{ sha: 'a3', parents: 'p1 p2' }]))[0].isMerge, true)
})

test('reads name-status -z with renames, deletions and odd names', () => {
  const text = 'M\0a.ts\0R087\0old/x.ts\0new/x.ts\0D\0gone.ts\0A\0dir/"q"\ttab.ts\0'
  assert.deepEqual(parseNameStatus(text), [
    { status: 'M', paths: ['a.ts'] },
    { status: 'R', paths: ['old/x.ts', 'new/x.ts'] },
    { status: 'D', paths: ['gone.ts'] },
    { status: 'A', paths: ['dir/"q"\ttab.ts'] },
  ])
})

test('keeps only added lines with their line, across hunks', () => {
  const diff = [
    'diff --git a/a.ts b/a.ts',
    '--- a/a.ts',
    '+++ b/a.ts',
    '@@ -0,0 +4,2 @@',
    '+one',
    '++two',
    '@@ -9 +11 @@',
    '-gone',
    '\\ No newline at end of file',
    '+three',
  ].join('\n')
  assert.deepEqual(parseAddedLines(diff, 'a.ts'), [
    { file: 'a.ts', line: 4, text: 'one' },
    { file: 'a.ts', line: 5, text: '+two' },
    { file: 'a.ts', line: 11, text: 'three' },
  ])
})

test('added lines that look like file headers stay content of the real file', () => {
  const diff = [
    'diff --git a/a.ts b/a.ts',
    '--- a/a.ts',
    '+++ b/a.ts',
    '@@ -1,2 +1,4 @@',
    '--- a/README.md',
    '+++ b/README.md',
    '-- x',
    '++++ b/x',
    '+++ /dev/null',
    '+plain',
  ].join('\n')
  assert.deepEqual(
    parseAddedLines(diff, 'a.ts').map(({ file, text }) => [file, text]),
    [
      ['a.ts', '++ b/README.md'],
      ['a.ts', '+++ b/x'],
      ['a.ts', '++ /dev/null'],
      ['a.ts', 'plain'],
    ],
  )
  assert.throws(() => parseAddedLines('@@ -1 +1,2 @@\n+only one', 'a.ts'), /truncated/)
})

test('binary files add no lines', () => {
  const diff =
    'diff --git a/i.png b/i.png\nindex 1..2 100644\nBinary files a/i.png and b/i.png differ\n'
  assert.deepEqual(parseAddedLines(diff, 'i.png'), [])
})

test('added lines come from one diff per file named by the -z listing', () => {
  const calls = []
  const ctx = context({
    calls,
    routes: [
      [/^git diff --name-status -z/, 'M\0a.ts\0R090\0old.ts\0new.ts\0D\0gone.ts\0'],
      [/^git diff -U0 .* -- :\(literal\)a\.ts$/, '@@ -1 +1 @@\n-x\n+++ b/README.md\n'],
      [/^git diff -U0 .* -- :\(literal\)old\.ts :\(literal\)new\.ts$/, '@@ -0,0 +3 @@\n+y\n'],
    ],
  })
  assert.deepEqual(ctx.addedLines(), [
    { file: 'a.ts', line: 1, text: '++ b/README.md' },
    { file: 'new.ts', line: 3, text: 'y' },
  ])
  assert.deepEqual(ctx.changedFiles(), ['a.ts', 'old.ts', 'new.ts', 'gone.ts'])
  assert.equal(calls.filter((call) => call.includes('gone.ts') && call.includes('-U0')).length, 0)
})

// Ticket #505 changes these two tests on purpose: `contentOf` adds the head mode of the file, from
// `git ls-tree -z <head> -- <path>`, null where the file is not at the head.
const T4 = { todo: 'T4 of #505: contentOf gives the head mode, filesAtBase the folder' }

test(
  "one file's content at the merge base and at the head, with its head mode, each read once (#505)",
  T4,
  () => {
    const calls = []
    const ctx = context({
      calls,
      routes: [
        [/^git merge-base base head$/, 'mb\n'],
        [/^git show --no-textconv mb:/, 'old'],
        [/^git show --no-textconv head:/, 'new'],
        [/^git ls-tree -z head -- /, (args) => `100755 blob abc\t${args.at(-1)}\0`],
      ],
    })
    const sides = { before: 'old', after: 'new', mode: '100755' }
    assert.deepEqual(ctx.contentOf('a b/[x].ts'), sides)
    assert.deepEqual(ctx.contentOf('a b/[x].ts'), sides)
    ctx.contentOf('c.ts')
    assert.deepEqual(calls.toSorted(), [
      'git ls-tree -z head -- a b/[x].ts',
      'git ls-tree -z head -- c.ts',
      'git merge-base base head',
      'git show --no-textconv head:a b/[x].ts',
      'git show --no-textconv head:c.ts',
      'git show --no-textconv mb:a b/[x].ts',
      'git show --no-textconv mb:c.ts',
    ])
  },
)

test(
  'a side where the file does not exist is null, its mode too; any other git failure throws (#505)',
  T4,
  () => {
    const missing = (rev) => failure(128, `fatal: path 'a.ts' does not exist in '${rev}'\n`)
    const ctx = (headRoute, mode = '100644 blob abc\ta.ts\0') =>
      context({
        routes: [
          [/^git merge-base/, 'mb\n'],
          [/^git show --no-textconv mb:/, missing('mb')],
          [/^git show --no-textconv head:/, headRoute],
          [/^git ls-tree -z head -- /, mode],
        ],
      })
    assert.deepEqual(ctx('new').contentOf('a.ts'), { before: null, after: 'new', mode: '100644' })
    const onDisk = failure(128, "fatal: path 'a.ts' exists on disk, but not in 'head'\n")
    assert.deepEqual(ctx(onDisk, '').contentOf('a.ts'), { before: null, after: null, mode: null })
    const link = ctx('target.ts', '120000 blob abc\ta.ts\0').contentOf('a.ts')
    assert.equal(link.mode, '120000')
    const broken = failure(128, "fatal: invalid object name 'head'.\n")
    assert.throws(() => ctx(broken).contentOf('a.ts'), /exit 128/)
  },
)

test('Renovate needs its branch, every commit by its bot and the bot as PR author', () => {
  const bot = { sha: 'r1', email: RENOVATE, name: 'renovate[bot]' }
  const ctx = ({ ref, commits, prAuthor = 'renovate[bot]' }) =>
    context({
      env: { HEAD_REF: ref, PR_AUTHOR: prAuthor },
      routes: [[/^git log/, logOf(commits)]],
    })
  assert.equal(ctx({ ref: 'renovate/all-minor', commits: [bot] }).isRenovate(), true)
  assert.equal(
    ctx({ ref: 'renovate/all-minor', commits: [bot, { sha: 'h1' }] }).isRenovate(),
    false,
  )
  assert.equal(ctx({ ref: 'feature/9-x', commits: [bot] }).isRenovate(), false)
  assert.equal(
    ctx({ ref: 'renovate/all-minor', commits: [bot], prAuthor: 'mallory' }).isRenovate(),
    false,
  )
  assert.equal(
    ctx({ ref: 'renovate/all-minor', commits: [bot], prAuthor: null }).isRenovate(),
    false,
  )
})

test('an issue that does not exist is null, other gh failures throw', () => {
  const missing = context({ routes: [[/^gh api/, failure(1, 'gh: Not Found (HTTP 404)')]] })
  assert.equal(missing.issue(), null)
  const down = context({ routes: [[/^gh api/, failure(1, 'connection refused')]] })
  assert.throws(() => down.issue())
  const ok = context({ routes: [[/^gh api repos\/worKampo\/workampo\/issues\/9 /, issueJson()]] })
  assert.equal(ok.issue().state, 'open')
})

test('git grep without matches is empty', () => {
  const ctx = context({ routes: [[/^git grep/, failure(1)]] })
  assert.deepEqual(ctx.grep('@id:', ['apps']), [])
  const hit = context({ routes: [[/^git grep/, 'head:modules/_core/docs/a.md:3:  @id:a-1-1\n']] })
  assert.deepEqual(hit.grep('@id:', ['modules/_core/docs']), [
    { file: 'modules/_core/docs/a.md', line: 3, text: '  @id:a-1-1' },
  ])
})

// A temporary repository with no hook and no inherited GIT_ variable, and a real context over it.
function tempRepo(prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  // A git hook (pre-commit runs this test) exports GIT_DIR and GIT_INDEX_FILE: inherited, they
  // point every call below at the real repository instead of the temporary one.
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')))
  const git = (...args) =>
    execFileSync(
      'git',
      [
        '-c',
        `core.hooksPath=${join(dir, 'no-hooks')}`,
        '-c',
        'user.name=t',
        '-c',
        'user.email=t@example.com',
        '-c',
        'commit.gpgSign=false',
        ...args,
      ],
      { cwd: dir, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    ).trim()
  return {
    git,
    write: (file, text) => writeFileSync(join(dir, file), text),
    commit: (message) => git('commit', '-q', '-a', '-m', message),
    contextAt: (base) =>
      createContext({
        env: { BASE_SHA: base, HEAD_SHA: git('rev-parse', 'HEAD') },
        run: (file, args) => defaultRun(file, args, { cwd: dir, env }),
      }),
    remove: () => rmSync(dir, { recursive: true, force: true }),
  }
}

test('a merge lists the files its resolution changed, not those the merged branch brought', () => {
  const { git, write, commit, contextAt, remove } = tempRepo('merge-files-')
  try {
    git('init', '-q', '-b', 'master')
    write('a.ts', '1')
    write('spec.ts', 's')
    git('add', '.')
    commit('chore: base')
    const base = git('rev-parse', 'HEAD')
    git('switch', '-q', '-c', 'branch')
    write('a.ts', '2')
    commit('feat: branch')
    git('switch', '-q', 'master')
    write('a.ts', '3')
    write('m.ts', 'm')
    git('add', '.')
    commit('feat: master')
    git('switch', '-q', 'branch')
    assert.throws(() => git('merge', '-q', '--no-verify-signatures', 'master'))
    write('a.ts', '4')
    write('spec.ts', 'changed in the resolution')
    git('add', '.')
    commit('chore: merge master')
    const merge = contextAt(base).commits().at(-1)
    assert.equal(merge.isMerge, true)
    assert.deepEqual(merge.files.toSorted(), ['a.ts', 'spec.ts'])
  } finally {
    remove()
  }
})

// Ticket #505 changes this test on purpose: the head mode joins the two sides.
test(
  "a file's two sides come from the merge base and the head, null where it is missing, with the head mode (#505)",
  T4,
  () => {
    const { git, write, commit, contextAt, remove } = tempRepo('content-of-')
    try {
      git('init', '-q', '-b', 'master')
      write('gone.ts', 'export const x = 1\n')
      git('add', '.')
      commit('chore: base')
      git('switch', '-q', '-c', 'branch')
      git('rm', '-q', 'gone.ts')
      write('added.ts', '// note\n')
      git('add', '.')
      commit('feat: branch')
      git('switch', '-q', 'master')
      write('later.ts', 'master only')
      git('add', '.')
      commit('feat: master')
      const base = git('rev-parse', 'HEAD')
      git('switch', '-q', 'branch')
      const ctx = contextAt(base)
      assert.deepEqual(ctx.contentOf('gone.ts'), {
        before: 'export const x = 1\n',
        after: null,
        mode: null,
      })
      assert.deepEqual(ctx.contentOf('added.ts'), {
        before: null,
        after: '// note\n',
        mode: '100644',
      })
      assert.deepEqual(ctx.contentOf('later.ts'), { before: null, after: null, mode: null })
    } finally {
      remove()
    }
  },
)

test(
  'filesAtBase and the head mode come from git: the folder at the merge base, not the head (#505)',
  T4,
  () => {
    const { git, write, contextAt, remove } = tempRepo('files-at-base-')
    try {
      git('init', '-q', '-b', 'master')
      git('config', 'core.autocrlf', 'false')
      git('config', 'core.symlinks', 'false')
      mkdirSync(join(git('rev-parse', '--show-toplevel'), 'db/x.d1/meta'), { recursive: true })
      write('db/x.d1/0000_a.sql', 'A')
      write('db/x.d1/0001_b.sql', 'B')
      write('db/x.d1/meta/0000_snapshot.json', '{}')
      write('target.txt', 'target.sql')
      git('add', '.')
      git('update-index', '--chmod=+x', 'db/x.d1/0001_b.sql')
      const oid = git('hash-object', '-w', 'target.txt')
      git('update-index', '--add', '--cacheinfo', `120000,${oid},db/x.d1/link.sql`)
      git('commit', '-q', '-m', 'chore: base')
      const base = git('rev-parse', 'HEAD')
      git('switch', '-q', '-c', 'branch')
      write('db/x.d1/0002_c.sql', 'C')
      git('add', 'db/x.d1/0002_c.sql')
      git('commit', '-q', '-m', 'feat: branch')
      const ctx = contextAt(base)
      const sql = ctx
        .filesAtBase('db/x.d1')
        .filter(({ path }) => path.endsWith('.sql'))
        .toSorted((a, b) => a.path.localeCompare(b.path))
      assert.deepEqual(sql, [
        { path: 'db/x.d1/0000_a.sql', mode: '100644', text: 'A' },
        { path: 'db/x.d1/0001_b.sql', mode: '100755', text: 'B' },
        { path: 'db/x.d1/link.sql', mode: '120000', text: 'target.sql' },
      ])
      assert.ok(!ctx.filesAtBase('db/x.d1').some(({ path }) => path.startsWith('db/x.d1/meta/')))
      assert.deepEqual(ctx.filesAtBase('db/none.d1'), [])
      assert.equal(ctx.contentOf('db/x.d1/0002_c.sql').mode, '100644')
      assert.equal(ctx.contentOf('db/x.d1/0001_b.sql').mode, '100755')
      assert.equal(ctx.contentOf('db/x.d1/link.sql').mode, '120000')
    } finally {
      remove()
    }
  },
)
