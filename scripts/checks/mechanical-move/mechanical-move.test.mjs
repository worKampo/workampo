import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseRaw } from './mechanical-move.git.mjs'
import { mechanicalErrors, SHRINK_ONLY } from './mechanical-move.mjs'

import { PKG, pkg, UI, verify } from './mechanical-move.verify.test-support.mjs'

test('a file moved into its piece folder, with every import of it rewritten, is mechanical', () => {
  const result = verify({
    before: {
      [`${UI}/save-bar.tsx`]: "import { Field } from '../field'\nexport const SaveBar = 1\n",
      [`${UI}/edit-group.tsx`]: "import { SaveBar } from './save-bar'\nconst a = SaveBar\n",
      'packages/ui/src/forms/field/field.tsx': 'export const Field = 1\n',
    },
    after: {
      [`${UI}/save-bar/save-bar.tsx`]:
        "import { Field } from '../../field'\nexport const SaveBar = 1\n",
      [`${UI}/edit-group.tsx`]:
        "import { SaveBar } from './save-bar/save-bar'\nconst a = SaveBar\n",
      'packages/ui/src/forms/field/field.tsx': 'export const Field = 1\n',
    },
    renames: { [`${UI}/save-bar.tsx`]: `${UI}/save-bar/save-bar.tsx` },
  })

  assert.deepEqual(result, { errors: [], renamed: 1 })
})

test('any other change is not mechanical, and says where', () => {
  const { errors } = verify({
    before: { [`${UI}/a.ts`]: "import { b } from './b'\nconst x = b + 1\n", [`${UI}/b.ts`]: 'b' },
    after: {
      [`${UI}/a.ts`]: "import { b } from './b/b'\nconst x = b + 2\n",
      [`${UI}/b/b.ts`]: 'b',
    },
    renames: { [`${UI}/b.ts`]: `${UI}/b/b.ts` },
  })

  assert.equal(errors.length, 1)
  assert.match(errors[0], /^packages\/ui\/src\/forms\/editing\/a\.ts: line \d+ differs: .*b \+ 1/)
})

// One file moved one folder down, its text turned into another one with the same paths.
function changed({ before, after, path = 'scripts/x/x.mjs' }) {
  const to = path.replace('/x/', '/x/deep/')
  return verify({ before: { [path]: before }, after: { [to]: after }, renames: { [path]: to } })
    .errors
}

test('a change that only whitespace, a comment or a string tells apart is not mechanical', () => {
  const cases = [
    ['// note\nrevoke(user)\n', '// note revoke(user)\n'],
    ["const sep = ', '\n", "const sep = ','\n"],
    ['function f() {\n  return\n  value\n}\n', 'function f() {\n  return value\n}\n'],
    ['/* a */ run()\n', '/* a  */ run()\n'],
    [
      "import { x } from 'a'\nimport { x } from 'a'\nimport { y } from 'b'\n",
      "import { x } from 'a'\nimport { y } from 'b'\nimport { y } from 'b'\n",
    ],
    ["import './poly'\nrun()\n", "/*\nimport './poly'\n*/\nrun()\n"],
    ["import './a.css'\nimport './b.css'\n", "import './b.css'\nimport './a.css'\n"],
    ["if (role !== 'owner') deny()\n", "if (role! == 'owner') deny()\n"],
    ['f(a++ + b)\n', 'f(a + ++b)\n'],
    ['function f() {\n  return !ok\n}\n', 'function f() {\n  return\n  !ok\n}\n'],
    [
      'function f() {\n  return /* c */ deny()\n}\n',
      'function f() {\n  return /* c */\n  deny()\n}\n',
    ],
    ['if (a) /x  y/.test(s)\n', 'if (a) /x y/.test(s)\n'],
    ["load('./x.ts')\n", "load('⟦file:scripts/x/x.ts⟧')\n"],
  ]
  for (const [before, after] of cases)
    assert.equal(changed({ before, after }).length, 1, `${before} -> ${after}`)
  const jsx = ['<p>{n} items</p>', '<p>Total: <b>x</b></p>'].map((text) =>
    changed({
      path: 'scripts/x/x.tsx',
      before: `export const P = () => ${text}\n`,
      after: `export const P = () => ${text.replace(': ', ':').replace('} ', '}')}\n`,
    }),
  )
  assert.deepEqual(
    jsx.map((errors) => errors.length),
    [1, 1],
  )
  const shell = changed({
    path: 'scripts/x/x.sh',
    before: 'run \\\n  --flag\n',
    after: 'run \\ \n  --flag\n',
  })
  assert.equal(shell.length, 1)
  const yaml = changed({ path: 'scripts/x/x.yml', before: 'key:\n  b: 1\n', after: 'key:\nb: 1\n' })
  assert.equal(yaml.length, 1)
})

test('a renamed file with its text unchanged is checked too, and may not take the place of another', () => {
  const relocated = verify({
    before: {
      'p/a.ts': "import { c } from './config'\n",
      'p/sub/x.ts': '',
      'q/config.ts': 'other',
      'p/config.ts': 'mine',
    },
    after: {
      'p/sub/a.ts': "import { c } from './config'\n",
      'p/sub/x.ts': '',
      'p/sub/config.ts': 'other',
      'p/config.ts': 'mine',
    },
    renames: { 'p/a.ts': 'p/sub/a.ts', 'q/config.ts': 'p/sub/config.ts' },
  })
  const swapped = verify({
    before: { 'p/a.ts': 'a', 'p/b.ts': 'b' },
    after: { 'p/b.ts': 'a', 'p/c.ts': 'b' },
    renames: { 'p/a.ts': 'p/b.ts', 'p/b.ts': 'p/c.ts' },
  })

  assert.match(relocated.errors.join('\n'), /^p\/sub\/a\.ts: line 1 differs/)
  assert.deepEqual(swapped.errors, ['p/b.ts: takes the place of p/b.ts'])
})

test('a rename may not move a check, a workflow, a test kind or a critical path', () => {
  const renamed = ([from, to], extra = {}) =>
    verify({
      before: { [from]: 'x', ...extra },
      after: { [to]: 'x', ...extra },
      renames: { [from]: to },
    }).errors
  const critical = {
    'docs/procedures/critical-paths.md': '## Level 2\n\n- `scripts/deploy/**` - deploys\n',
  }

  assert.match(renamed(['.github/workflows/ci.yml', 'docs/ci.yml']).join(), /a protected folder/)
  assert.match(renamed(['docs/w.yml', '.github/workflows/w.yml']).join(), /a protected folder/)
  assert.match(
    renamed(['.claude/settings.json', 'docs/settings.json']).join(),
    /a protected folder/,
  )
  assert.match(renamed(['scripts/x/x.test.mjs', 'scripts/x/x.mjs']).join(), /its kind changes/)
  assert.match(
    renamed(['scripts/a/vitest.config.ts', 'scripts/b/vitest.config.ts']).join(),
    /a configuration/,
  )
  assert.match(renamed(['notes.ts', 'scripts/notes.ts']).join(), /a file at the repo root/)
  assert.match(renamed(['packages/a/x.ts', 'packages/b/x.ts']).join(), /it leaves packages\/a/)
  assert.match(
    renamed(['scripts/deploy/d.mjs', 'scripts/misc/d.mjs'], critical).join(),
    /critical path/,
  )
  assert.deepEqual(renamed(['scripts/deploy/d.mjs', 'scripts/deploy/d/d.mjs'], critical), [])
  const core = 'modules/_core/src'
  assert.match(
    renamed([`${core}/app/web/q.test.ts`, `${core}/server/use-cases/q.test.ts`]).join(),
    /a test leaves modules\/_core\/src\/app\/web\/, where its runner looks/,
  )
  assert.deepEqual(renamed([`${core}/domain/q.test.ts`, `${core}/domain/q/q.test.ts`]), [])
})

test('only the file a path names may change, never how the path is written', () => {
  const written = (old, now) =>
    verify({
      before: { 'scripts/a.mjs': old, 'scripts/deploy/d.mjs': 'd', 'docs/x.md': 'x' },
      after: { 'scripts/a.mjs': now, 'scripts/deploy/d.mjs': 'd', 'docs/y/x.md': 'x' },
      renames: { 'docs/x.md': 'docs/y/x.md' },
    }).errors

  assert.match(written("'scripts/deploy/' + n", "'scripts/deploy' + n").join(), /differs/)
  assert.match(written("new URL('../', u)", "new URL('..', u)").join(), /differs/)
  assert.match(written("'scripts/deploy/d.mjs'", "'scripts/deploy/d'").join(), /differs/)
  assert.match(written("'./deploy/d.mjs'", "'/scripts/deploy/d.mjs'").join(), /differs/)
  assert.deepEqual(written("const d = './deploy/d.mjs'", "const d = './deploy/d.mjs'"), [])
})

test('a regular expression that escapes a slash or ends at a $ is not a path, and still parses', () => {
  const regex = 'export const r = [/open\\./, /scripts\\/deploy\\/d\\.mjs/, /scripts$/]\n'
  const result = verify({
    before: {
      'scripts/a.mjs': `${regex}import x from './x.mjs'\n`,
      'scripts/x.mjs': 'x',
      'scripts/deploy/d.mjs': 'd',
    },
    after: {
      'scripts/a.mjs': `${regex}import x from './x/x.mjs'\n`,
      'scripts/x/x.mjs': 'x',
      'scripts/deploy/d.mjs': 'd',
    },
    renames: { 'scripts/x.mjs': 'scripts/x/x.mjs' },
  })

  assert.deepEqual(result.errors, [])
})

test('a path before a template hole or a string escape is still a path', () => {
  // A template URL with a hole after its folder, a command string that ends in an escape, and a
  // path before an escaped quote in YAML, which no formatter rewrites.
  const text = ({ url, command }) =>
    `export const u = new URL(\`${url}\${n}.json\`, import.meta.url)\nexport const c = '${command}\\n'\n`
  const yaml = (command) => `message: "Run \\"${command}\\""\n`
  const run = ({ quoted = 'node scripts/x/x.mjs', ...paths }) =>
    verify({
      before: {
        'scripts/a.mjs': text({ url: './data/', command: 'node scripts/x.mjs' }),
        'scripts/data/d.json': '{}',
        'scripts/w.yml': yaml('node scripts/x.mjs'),
        'scripts/x.mjs': 'x',
      },
      after: {
        'scripts/a/a.mjs': text(paths),
        'scripts/data/d.json': '{}',
        'scripts/w.yml': yaml(quoted),
        'scripts/x/x.mjs': 'x',
      },
      renames: { 'scripts/a.mjs': 'scripts/a/a.mjs', 'scripts/x.mjs': 'scripts/x/x.mjs' },
    }).errors
  const moved = { url: '../data/', command: 'node scripts/x/x.mjs' }

  assert.deepEqual(run(moved), [])
  assert.ok(run({ ...moved, url: './data/' }).length > 0)
  assert.ok(run({ ...moved, command: 'node scripts/x.mjs' }).length > 0)
  assert.ok(run({ ...moved, quoted: 'node scripts/x.mjs' }).length > 0)
})

test('a pair git missed keeps its mode, and a source file with a NUL is still compared', () => {
  const pair = (modes) =>
    mechanicalErrors({
      changes: [
        { status: 'D', from: 'scripts/x.sh', to: 'scripts/x.sh', modes: [modes[0], '000000'] },
        { status: 'A', from: 'scripts/y/x.sh', to: 'scripts/y/x.sh', modes: ['000000', modes[1]] },
      ],
      oldFiles: ['scripts/x.sh'],
      newFiles: ['scripts/y/x.sh'],
      readOld: () => 'echo hi\n',
      readNew: () => 'echo hi\n',
    }).errors
  const code = verify({
    before: { 'scripts/a.mjs': "import './b.mjs'\n// \0\n", 'scripts/b.mjs': 'b' },
    after: { 'scripts/x/a.mjs': "import './b.mjs'\n// \0\n", 'scripts/b.mjs': 'b' },
    renames: { 'scripts/a.mjs': 'scripts/x/a.mjs' },
  }).errors

  assert.deepEqual(pair(['100644', '100644']), [])
  assert.match(pair(['100644', '120000']).join(), /its mode changes/)
  assert.match(code.join(), /scripts\/x\/a\.mjs: line \d+ differs/)
})

test('a mode, a binary file or a path with a line break is not a move', () => {
  const changes = (change) =>
    mechanicalErrors({
      changes: [{ status: 'R', from: 'a/x.bin', to: 'a/y/x.bin', same: false, ...change }],
      oldFiles: ['a/x.bin'],
      newFiles: ['a/y/x.bin'],
      readOld: () => 'x\0\u00ff',
      readNew: () => 'x\0\u00fe',
    }).errors

  assert.deepEqual(changes({ same: true, modes: ['100644', '100644'] }), [])
  assert.match(changes({}).join(), /a binary file changes/)
  assert.match(changes({ same: true, modes: ['100644', '100755'] }).join(), /its mode changes/)
  assert.match(changes({ same: true, to: 'a/y\nz.bin' }).join(), /a line break/)
})

test('the repo root named from a script one folder deeper is the same root', () => {
  const errors = changed({
    before: "const ROOT = new URL('../../', import.meta.url)\n",
    after: "const ROOT = new URL('../../../', import.meta.url)\n",
  })

  assert.deepEqual(errors, [])
})

test('imports sorted again and wrapped by the formatter still count as only paths', () => {
  const { errors } = verify({
    before: {
      'scripts/x/x.mjs':
        "import { a } from '../lib/a.mjs'\nimport { b, c } from '../lib/z.mjs'\nrun()\n",
      'scripts/lib/a.mjs': '',
      'scripts/lib/z.mjs': '',
    },
    after: {
      'scripts/x/x.mjs':
        "import {\n  b,\n  c,\n} from '../lib/b-long-name/b-long-name.mjs'\nimport { a } from '../lib/a.mjs'\nrun()\n",
      'scripts/lib/a.mjs': '',
      'scripts/lib/b-long-name/b-long-name.mjs': '',
    },
    renames: { 'scripts/lib/z.mjs': 'scripts/lib/b-long-name/b-long-name.mjs' },
  })

  assert.deepEqual(errors, [])
})

test('links in docs, package exports and # imports follow the move', () => {
  const { errors } = verify({
    before: {
      'docs/a.md':
        'See [the bar](../packages/ui/src/forms/bar.tsx#top) and `packages/ui/src/forms/bar.tsx`.',
      [PKG]: pkg({ './forms': './src/forms/bar.tsx' }),
      'packages/ui/src/forms/bar.tsx': '',
      'modules/m/package.json': JSON.stringify({
        name: '@workampo/m',
        imports: { '#app/*': './src/app/*.ts' },
      }),
      'modules/m/src/app/x.ts':
        "import { y } from '#app/y'\nimport { f } from '@workampo/ui/forms'\n",
      'modules/m/src/app/y.ts': '',
    },
    after: {
      'docs/a.md':
        'See [the bar](../packages/ui/src/forms/bar/bar.tsx#top) and `packages/ui/src/forms/bar/bar.tsx`.',
      [PKG]: pkg({ './forms': './src/forms/bar/bar.tsx' }),
      'packages/ui/src/forms/bar/bar.tsx': '',
      'modules/m/package.json': JSON.stringify({
        name: '@workampo/m',
        imports: { '#app/*': './src/app/*.ts' },
      }),
      'modules/m/src/app/x.ts':
        "import { y } from '#app/y/y'\nimport { f } from '@workampo/ui/forms'\n",
      'modules/m/src/app/y/y.ts': '',
    },
    renames: {
      'packages/ui/src/forms/bar.tsx': 'packages/ui/src/forms/bar/bar.tsx',
      'modules/m/src/app/y.ts': 'modules/m/src/app/y/y.ts',
    },
  })

  assert.deepEqual(errors, [])
})

test('an added or a deleted file is not a move; a pair git missed is matched by its text', () => {
  const added = verify({ before: { 'a/b.ts': 'x' }, after: { 'a/b.ts': 'x', 'a/c.ts': 'y' } })
  const deleted = verify({ before: { 'a/b.ts': 'x', 'a/c.ts': 'y' }, after: { 'a/b.ts': 'x' } })
  const missed = verify({
    before: { 'a/b.ts': "import './c'", 'a/c.ts': "import './b'" },
    after: { 'a/b.ts': "import './c/c'", 'a/c/c.ts': "import '../b'" },
  })

  assert.deepEqual(added.errors, ['a/c.ts: added, not moved'])
  assert.deepEqual(deleted.errors, ['a/c.ts: deleted, not moved'])
  assert.deepEqual(missed, { errors: [], renamed: 1 })
})

test('the pending zones may only lose entries', () => {
  const [path] = SHRINK_ONLY
  const shrink = verify({ before: { [path]: '["a","b"]' }, after: { [path]: '["a"]' } })
  const grow = verify({ before: { [path]: '["a"]' }, after: { [path]: '["a","c"]' } })

  assert.deepEqual(shrink.errors, [])
  assert.deepEqual(grow.errors, [`${path}: may only lose entries`])
})

test('git diff --raw -z is read with renames', () => {
  const sha = (n) => String(n).repeat(40)
  const raw = `:100644 100644 ${sha(1)} ${sha(1)} R100\0a.ts\0b/a.ts\0:100644 100644 ${sha(2)} ${sha(3)} M\0c.ts\0`

  assert.deepEqual(parseRaw(raw), [
    { status: 'R', from: 'a.ts', to: 'b/a.ts', same: true, modes: ['100644', '100644'] },
    { status: 'M', from: 'c.ts', to: 'c.ts', same: false, modes: ['100644', '100644'] },
  ])
})
