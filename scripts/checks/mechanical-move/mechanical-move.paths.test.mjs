import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PKG, pkg, verify } from './mechanical-move.verify.test-support.mjs'

test('a package export with a * in its target twice names the file Node resolves', () => {
  const exportsOf = { './*': './src/*/*.ts' }
  const result = verify({
    before: {
      [PKG]: pkg(exportsOf),
      'packages/ui/src/menu/menu.ts': 'm',
      'apps/web/src/a.ts': "import '@workampo/ui/menu'\n",
    },
    after: {
      [PKG]: pkg(exportsOf),
      'packages/ui/src/menu/menu.ts': 'm',
      'apps/web/src/x/a.ts': "import '@workampo/ui/menu'\n",
    },
    renames: { 'apps/web/src/a.ts': 'apps/web/src/x/a.ts' },
  })
  const moved = verify({
    before: {
      [PKG]: pkg(exportsOf),
      'packages/ui/src/menu/menu.ts': 'm',
      'apps/web/src/a.ts': "import '@workampo/ui/menu'\n",
    },
    after: {
      [PKG]: pkg(exportsOf),
      'packages/ui/src/menu/menu/menu.ts': 'm',
      'apps/web/src/a.ts': "import '@workampo/ui/menu'\n",
    },
    renames: { 'packages/ui/src/menu/menu.ts': 'packages/ui/src/menu/menu/menu.ts' },
  })

  assert.deepEqual(result.errors, [])
  assert.match(moved.errors.join(), /apps\/web\/src\/a\.ts: line \d+ differs/)
})

test('a division that reads like a path, a folder named by "/" and a shell script stay as they are', () => {
  const data = { 'scripts/data/item.txt': 'i', 'scripts/data.ts': 'd' }
  const division = verify({
    before: { ...data, 'scripts/run.mjs': 'const n = scripts/data\n' },
    after: {
      'scripts/parts/data/item.txt': 'i',
      'scripts/data.ts': 'd',
      'scripts/run.mjs': 'const n = scripts/parts/data\n',
    },
    renames: { 'scripts/data/item.txt': 'scripts/parts/data/item.txt' },
  })
  const folder = verify({
    before: { ...data, 'scripts/run.mjs': "readdirSync('./data/')\n" },
    after: {
      'scripts/data/item.txt': 'i',
      'scripts/other.ts': 'd',
      'scripts/run.mjs': "readdirSync('./other/')\n",
    },
    renames: { 'scripts/data.ts': 'scripts/other.ts' },
  })
  const shell = verify({
    before: { ...data, 'scripts/run.sh': 'cat scripts/data/item.txt\n' },
    after: {
      'scripts/parts/data/item.txt': 'i',
      'scripts/data.ts': 'd',
      'scripts/run.sh': 'cat scripts/parts/data/item.txt\n',
    },
    renames: { 'scripts/data/item.txt': 'scripts/parts/data/item.txt' },
  })

  assert.match(division.errors.join(), /scripts\/run\.mjs: line \d+ differs/)
  assert.match(folder.errors.join(), /scripts\/run\.mjs: line \d+ differs/)
  assert.deepEqual(shell.errors, [
    'scripts/run.sh: a shell script changes; move it with its text unchanged',
  ])
})

test('code Biome is told not to format moves only unchanged', () => {
  const data = { 'scripts/data/item.txt': 'i' }
  const result = verify({
    before: {
      ...data,
      'scripts/run.mjs': '// biome-ignore format: kept\nconst n = scripts/data\n',
    },
    after: {
      'scripts/parts/data/item.txt': 'i',
      'scripts/run.mjs': '// biome-ignore format: kept\nconst n = scripts/parts/data\n',
    },
    renames: { 'scripts/data/item.txt': 'scripts/parts/data/item.txt' },
  })

  const lint = verify({
    before: {
      ...data,
      'scripts/run.mjs': '// biome-ignore lint format: k\nconst n = scripts/data\n',
    },
    after: {
      'scripts/parts/data/item.txt': 'i',
      'scripts/run.mjs': '// biome-ignore lint format: k\nconst n = scripts/parts/data\n',
    },
    renames: { 'scripts/data/item.txt': 'scripts/parts/data/item.txt' },
  })
  const unchanged = ['scripts/run.mjs: Biome may not format it; move it with its text unchanged']

  assert.deepEqual(result.errors, unchanged)
  assert.deepEqual(lint.errors, unchanged)
})

test('a file larger than Biome formats by default is formatted too', () => {
  const big = `export const rows = [${'1, '.repeat(600_000)}]\n`
  const result = verify({
    before: { 'scripts/data/item.txt': 'i', 'scripts/run.mjs': `${big}const n = scripts/data\n` },
    after: {
      'scripts/parts/data/item.txt': 'i',
      'scripts/run.mjs': `${big}const n = scripts/parts/data\n`,
    },
    renames: { 'scripts/data/item.txt': 'scripts/parts/data/item.txt' },
  })

  assert.match(result.errors.join(), /scripts\/run\.mjs: line \d+ differs/)
})
