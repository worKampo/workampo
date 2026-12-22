import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { criticalFiles, isCommentOnly, levelOf, parseCriticalPaths } from './critical-paths.mjs'

// Whether a file whose content goes from the first text to the second only changes comments.
const same = (file, ...[before, after]) => isCommentOnly(file, { before, after })

test('reads "- `glob`" lines with the level of their `## Level N` heading', () => {
  const text = [
    '# Critical paths',
    '- `before/**` - no heading yet',
    '## Level 2',
    'text `x`',
    '  - `indented`',
    '- `deploy/**` - infra',
    '### Detail',
    '- `hooks/**`',
    '## Level 1',
    '- `db/**`',
    '## Notes',
    '- `after/**`',
  ].join('\n')
  assert.deepEqual(parseCriticalPaths(text), [
    { glob: 'before/**', level: 1 },
    { glob: 'deploy/**', level: 2 },
    { glob: 'hooks/**', level: 2 },
    { glob: 'db/**', level: 1 },
    { glob: 'after/**', level: 1 },
  ])
  assert.deepEqual(parseCriticalPaths(null), [])
})

test('a file takes the strictest level that matches it', () => {
  const paths = [
    { glob: 'scripts/**', level: 2 },
    { glob: 'scripts/db/**', level: 1 },
  ]
  assert.equal(levelOf('scripts/db/x.mjs', paths), 1)
  assert.equal(levelOf('scripts/deploy/x.mjs', paths), 2)
  assert.equal(levelOf('apps/x.ts', paths), 0)
})

test('a path matches its glob whatever its case, and ** and * take dot folders', () => {
  const paths = [
    { glob: 'packages/DB/migrations/**', level: 1 },
    { glob: 'modules/*/src/billing/**', level: 1 },
  ]
  assert.equal(levelOf('Packages/db/Migrations/0001_x.sql', paths), 1)
  assert.equal(levelOf('packages/db/migrations/.x/0001_x.sql', paths), 1)
  assert.equal(levelOf('modules/.hidden/src/billing/a.ts', paths), 1)
})

test('comments, blank lines and spacing of JS, TS and JSONC do not count', () => {
  const after = '// note\n/**\n * Why.\n */\nconst  x = 1 /* inline */\n\n'
  assert.ok(same('a.ts', 'const x = 1\n', after))
  assert.ok(same('a.mjs', 'run()', '/* a */ run() // b'))
  const tsx = 'const v = <a>{/* note */}text</a>'
  assert.ok(same('v.tsx', 'const v = <a>{}text</a>', tsx))
  assert.ok(same('w.jsonc', '{ "a": 1 }', '{\n  // binding\n  "a": 1\n}\n'))
})

test('any comment in a strict .json counts; its spacing and blank lines do not', () => {
  assert.ok(!same('w.json', '{"a":1}', '// x\n{"a":1}'))
  assert.ok(!same('w.json', '{ "a": 1 }', '{ /* x */ "a": 1 }'))
  assert.ok(!same('w.json', '// x\n{"a":1}', '{"a":1}'))
  assert.ok(!same('w.json', '// x\n{"a":1}', '// y\n{"a":1}'))
  assert.ok(same('w.json', '{"a":1}', '{\n\n  "a": 1\n}\n'))
  assert.ok(same('w.jsonc', '{"a":1}', '// x\n{"a":1}'))
})

// The entries of the real file: one names member.d1.repo.ts at level 1.
const DOC = new URL('../../../docs/procedures/critical-paths.md', import.meta.url)
const REAL = parseCriticalPaths(readFileSync(DOC, 'utf8'))
const REPO = 'modules/_core/src/server/use-cases/companies/_repo/member.d1.repo'

test('an entry naming one script file covers its stem with every script extension', () => {
  assert.equal(levelOf(`${REPO}.ts`, REAL), 1)
  for (const ext of ['.tsx', '.jsx', '.js', '.mts', '.mjs', '.cts', '.cjs', '.json', '.TSX'])
    assert.equal(levelOf(`${REPO}${ext}`, REAL), 1, ext)
  for (const ext of ['.ts', '.js', '.json']) assert.equal(levelOf(`${REPO}/index${ext}`, REAL), 1)
  for (const other of ['.reporter.ts', '.md', '.ts.bak', '/other.ts', '/x/index.ts'])
    assert.equal(levelOf(`${REPO}${other}`, REAL), 0, other)
})

test('an entry naming one script file covers its stem with no extension', () => {
  const listed = [
    'modules/_core/src/server/use-cases/companies/require-member.middleware',
    REPO,
    'modules/_core/src/server/use-cases/companies/workspace/_shared/workspace.router',
    'modules/_core/src/domain/_shared/slug/slug',
  ]
  for (const stem of listed) assert.equal(levelOf(stem, REAL), 1, stem)
  for (const composite of ['slug.tsx.ts', 'slug.ts.tsx', 'slug.js.ts', 'slug.ts.ts'])
    assert.equal(levelOf(`modules/_core/src/domain/_shared/${composite}`, REAL), 0, composite)
})

test('a stem takes the strictest entry that names it; a glob ending in /** is unchanged', () => {
  const paths = [
    { glob: 'a/x.ts', level: 2 },
    { glob: 'a/x.mjs', level: 1 },
    { glob: 'db/**', level: 1 },
    { glob: 'b/w.jsonc', level: 2 },
  ]
  assert.equal(levelOf('a/x.js', paths), 1)
  assert.equal(levelOf('a/x/index.tsx', paths), 1)
  assert.equal(levelOf('db.ts', paths), 0)
  assert.equal(levelOf('db/index.ts', paths), 1)
  assert.equal(levelOf('b/w.json', paths), 0)
})

test('comments, blank lines and spacing of SQL do not count', () => {
  const after = '/* new */\nSELECT   1;\n-- end\n\n'
  assert.ok(same('m.sql', '-- old\nSELECT 1;', after))
  assert.ok(same('m.sql', "SELECT 'a b';", "SELECT /* c */ 'a b'; -- d\n"))
})

test('a template line starting with * or // is code, not a comment', () => {
  const query = (column) => `db.prepare(\`SELECT\n    ${column} FROM members WHERE user_id = ?\`)`
  assert.ok(!same('r.ts', query('id'), query('*')))
  const tail = (line) => `const s = \`\${a}\n${line}\n\``
  assert.ok(!same('r.ts', tail('// one'), tail('// two')))
  assert.ok(!same('r.ts', tail(' * one'), tail(' * two')))
  const plain = (line) => `const s = \`a\n${line}\n\``
  assert.ok(!same('r.ts', plain('// one'), plain('// two')))
  assert.ok(!same('r.ts', plain('/* one */'), plain('/* two */')))
})

test('a line starting with * outside a block comment is code', () => {
  assert.ok(!same('a.ts', 'const ttl = 60\n  * 60\n', 'const ttl = 60\n  * 0\n'))
  const generator = 'class A {\n  *[Symbol.iterator]() {}\n}\n'
  assert.ok(!same('a.ts', generator, 'class A {\n}\n'))
})

test('a // inside a regular expression or JSX text is code', () => {
  assert.ok(!same('a.ts', 'const r = /[//]/ || run(1)', 'const r = /[//]/ || run(2)'))
  const jsx = (call) => `const v = <a>// x {${call}()}</a>`
  assert.ok(!same('v.tsx', jsx('good'), jsx('evil')))
})

test('a -- or /* inside a SQL string or quoted name is code', () => {
  const insert = (text) => `INSERT INTO t VALUES ('a\n-- ${text}\n');`
  assert.ok(!same('m.sql', insert('b'), insert('c')))
  assert.ok(!same('m.sql', "SELECT 'it''s -- a';", "SELECT 'it''s -- b';"))
  assert.ok(!same('m.sql', "SELECT '/* a */';", "SELECT '/* b */';"))
  assert.ok(!same('m.sql', 'SELECT "a--b";', 'SELECT "a--c";'))
  assert.ok(!same('m.sql', 'SELECT `a--b`;', 'SELECT `a--c`;'))
  assert.ok(!same('m.sql', 'SELECT [a--b];', 'SELECT [a--c];'))
})

test('a block comment that wraps code, or code after a comment, counts', () => {
  assert.ok(!same('a.ts', 'check()\n', '/*\ncheck()\n*/\n'))
  assert.ok(!same('a.ts', '/* a */', '/* a */ run()'))
  assert.ok(!same('m.sql', 'SELECT 1;', '/*\nSELECT 1;\n*/'))
})

test('a shebang, a scan error or an unterminated SQL quote counts', () => {
  const shebang = (line) => `#!/usr/bin/env ${line}\nrun()\n`
  assert.ok(!same('a.mjs', shebang('node'), shebang('-S node --flag')))
  assert.ok(!same('a.ts', 'const v = (', 'const v = ( // x'))
  assert.ok(!same('m.sql', "SELECT 'a", "SELECT 'a -- b"))
  assert.ok(!same('m.sql', 'SELECT 1; /* a', 'SELECT 1; /* b'))
})

test('a comment that moves a line break the parser reads (ASI) counts', () => {
  assert.ok(
    !same(
      'a.ts',
      'function f() { return m && check() }',
      'function f() { return /*\n*/ m && check() }',
    ),
  )
  assert.ok(
    !same('a.ts', 'function f(c) { return isMember(c) }', 'function f(c) { return\n isMember(c) }'),
  )
  assert.ok(!same('a.mjs', 'a++\nb\n', 'a\n++b\n'))
  assert.ok(
    same(
      'a.ts',
      'function f() { return m && check() }',
      'function f() {\n  // why\n  return m && check()\n}',
    ),
  )
})

test('a comment the tools read (pure marks, ts and lint directives, bundler hints) counts', () => {
  const code = 'app.use(csrf())\n'
  assert.ok(!same('a.ts', code, `/* @__PURE__ */ ${code}`))
  assert.ok(!same('a.ts', code, `/* #__PURE__ */ ${code}`))
  assert.ok(!same('a.ts', code, `// @ts-nocheck\n${code}`))
  assert.ok(!same('a.ts', `// @ts-expect-error\n${code}`, code))
  assert.ok(!same('a.tsx', code, `/** @jsxImportSource x */\n${code}`))
  assert.ok(!same('a.ts', code, `// biome-ignore lint/x: y\n${code}`))
  assert.ok(!same('a.ts', code, `// eslint-disable-next-line\n${code}`))
  const load = (hint) => `const m = import(${hint}'./a.mjs')\n`
  assert.ok(!same('a.mjs', load(''), load('/* @vite-ignore */ ')))
  assert.ok(!same('a.mjs', load(''), load('/* webpackIgnore: true */ ')))
  // Moved to another call, or only on one side, it counts; unchanged where it was, it does not.
  const two = (first, second) => `${first}a()\n${second}b()\n`
  assert.ok(!same('a.ts', two('/* @__PURE__ */ ', ''), two('', '/* @__PURE__ */ ')))
  assert.ok(same('a.ts', two('/* @__PURE__ */ ', ''), two('// why\n/* @__PURE__ */ ', '')))
})

test('a triple-slash directive counts: TypeScript reads references and AMD names', () => {
  const code = 'export const a = 1\n'
  assert.ok(!same('a.ts', code, `/// <reference types="vite/client" />\n${code}`))
  assert.ok(!same('a.ts', `/// <reference path="./a.d.ts" />\n${code}`, code))
  assert.ok(!same('a.ts', code, `/// <amd-module name="a" />\n${code}`))
  assert.ok(!same('a.ts', code, `///<reference lib="dom" />\n${code}`))
  // A plain triple-slash comment is only a comment.
  assert.ok(same('a.ts', code, `/// why\n${code}`))
})

test('whitespace inside a SQL quote is code; outside it is only spacing', () => {
  assert.ok(!same('m.sql', "SELECT 'a  b';", "SELECT 'a b';"))
  assert.ok(!same('m.sql', 'SELECT "a  b";', 'SELECT "a b";'))
  assert.ok(!same('m.sql', "SELECT 'a\n\nb';", "SELECT 'a\nb';"))
  assert.ok(!same('m.sql', "SELECT ' a';", "SELECT 'a';"))
  assert.ok(same('m.sql', 'SELECT   1;', 'SELECT 1;'))
  assert.ok(same('m.sql', "SELECT  'a  b' ,  1;", "SELECT 'a  b' , 1;"))
})

test('YAML, shell and any other extension always count', () => {
  assert.ok(!same('ci.yml', 'a: 1\n', '# note\na: 1\n'))
  assert.ok(!same('run.sh', 'echo 1\n', 'echo 1\n'))
  assert.ok(!same('notes.zzz', '', '# x'))
})

test('a missing side reads as empty', () => {
  assert.ok(same('a.ts', null, '// only a note\n'))
  assert.ok(same('m.sql', '-- only a note\n', null))
  assert.ok(!same('a.ts', 'run()', null))
  assert.ok(!same('a.ts', null, null))
})

const PATHS = [
  { glob: 'db/**', level: 1 },
  { glob: 'deploy/**', level: 2 },
]

test('critical files by level, reading contents only of critical files', () => {
  const contents = {
    'db/a.sql': { before: '', after: 'SELECT 1;' },
    'db/b.sql': { before: '', after: '-- note' },
    'deploy/c.mjs': { before: 'run(1)', after: 'run(2)' },
  }
  const read = []
  const result = criticalFiles({
    files: ['db/a.sql', 'db/b.sql', 'deploy/c.mjs', 'apps/x.ts'],
    paths: PATHS,
    contentOf: (file) => {
      read.push(file)
      return contents[file]
    },
  })
  assert.deepEqual(result, { level1: ['db/a.sql'], level2: ['deploy/c.mjs'] })
  assert.deepEqual(read, ['db/a.sql', 'db/b.sql', 'deploy/c.mjs'])
})

test('added, renamed and deleted files compare against an empty side', () => {
  const contents = {
    'db/added.ts': { before: null, after: '/** Why. */\n' },
    'db/old.ts': { before: '// moved\n', after: null },
    'db/new.ts': { before: null, after: '// moved\n' },
    'db/gone.ts': { before: 'export const x = 1\n', after: null },
  }
  const result = criticalFiles({
    files: Object.keys(contents),
    paths: PATHS,
    contentOf: (file) => contents[file],
  })
  assert.deepEqual(result, { level1: ['db/gone.ts'], level2: [] })
})

test('a file whose content cannot be read counts', () => {
  const result = criticalFiles({
    files: ['db/null.ts', 'db/throws.ts', 'deploy/missing.mjs'],
    paths: PATHS,
    contentOf: (file) => {
      if (file === 'db/throws.ts') throw new Error('git failed')
      return file === 'db/null.ts' ? null : undefined
    },
  })
  assert.deepEqual(result, {
    level1: ['db/null.ts', 'db/throws.ts'],
    level2: ['deploy/missing.mjs'],
  })
})
