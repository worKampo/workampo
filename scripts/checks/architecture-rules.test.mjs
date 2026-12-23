// The rules of .dependency-cruiser.cjs whose paths a move can leave out without any error (note 632): each
// case is a small repo of files that import each other, checked with the real rules.
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { cruise } from 'dependency-cruiser'

const { forbidden } = createRequire(import.meta.url)('../../.dependency-cruiser.cjs')
const WEB = 'modules/_core/src/app/web'
const WORKSPACE = `${WEB}/companies/workspace`

// The importers `rule` refuses, of a repo where each file of `importers` imports `target`.
async function refused(rule, { target, importers }) {
  const baseDir = mkdtempSync(join(tmpdir(), 'architecture-rules-'))
  const write = (path, text) => {
    mkdirSync(dirname(join(baseDir, path)), { recursive: true })
    writeFileSync(join(baseDir, path), text)
  }
  const isPackage = target.startsWith('@')
  if (!isPackage) write(target, 'export const x = 1\n')
  for (const path of importers) {
    const up = '../'.repeat(path.split('/').length - 1)
    write(path, `import '${isPackage ? target : up + target}'\n`)
  }
  try {
    const { output } = await cruise(['.'], {
      baseDir,
      validate: true,
      ruleSet: { forbidden: forbidden.filter(({ name }) => name === rule) },
      tsPreCompilationDeps: true,
    })
    return output.summary.violations.map(({ from }) => from).sort()
  } finally {
    rmSync(baseDir, { recursive: true, force: true })
  }
}

test('a loose piece of a page is only for the files beside it, with a dot in its name or not', async () => {
  for (const [folder, piece] of [
    [`${WEB}/access/sign-in/code`, 'code.code-form.tsx'],
    [`${WEB}/companies/creation/new-company`, 'new-company.form.tsx'],
    [`${WORKSPACE}/structure`, 'structure.empty-tree.tsx'],
    [`${WORKSPACE}/structure`, 'structure.move-dialog.tsx'],
    [`${WORKSPACE}/structure`, 'structure-icons.tsx'],
  ]) {
    const others = [`${WORKSPACE}/workspace.route.ts`, `${WORKSPACE}/other/other.page.tsx`]
    assert.deepEqual(
      await refused('page-pieces-stay-in-their-page', {
        target: `${folder}/${piece}`,
        importers: [`${folder}/beside.tsx`, ...others],
      }),
      others.toSorted(),
      piece,
    )
  }
})

test("a piece in a folder of the page is the whole page's, and no other page's nor its feature's", async () => {
  const page = `${WORKSPACE}/company-shell`
  const others = [
    `${WEB}/access/sign-in/code/code.page.tsx`,
    `${WORKSPACE}/history/history.page.tsx`,
    `${WORKSPACE}/_shared/who.tsx`,
    `${WORKSPACE}/workspace.route.ts`,
  ]
  for (const piece of [
    '_shared/about-menu.tsx',
    '_shared/company-switcher.tsx',
    'record/record.facts.tsx',
  ])
    assert.deepEqual(
      await refused('page-pieces-stay-in-their-page', {
        target: `${page}/${piece}`,
        importers: [`${page}/company-shell.page.tsx`, `${page}/list/_shared/row.tsx`, ...others],
      }),
      others.toSorted(),
      piece,
    )
})

test("what a feature shares in its _shared/ is any of its pages'", async () => {
  assert.deepEqual(
    await refused('page-pieces-stay-in-their-page', {
      target: `${WORKSPACE}/_shared/who.tsx`,
      importers: [`${WORKSPACE}/history/history.page.tsx`, `${WORKSPACE}/structure/drawer/x.tsx`],
    }),
    [],
  )
})

test('only one file imports Sentry, whatever another one is called', async () => {
  const server = 'packages/server/src'
  assert.deepEqual(
    await refused('error-tracking-seam', {
      target: '@sentry/hono/cloudflare',
      importers: [
        `${server}/sentry-error-tracking.ts`,
        `${server}/sentry-other.ts`,
        `${server}/error-tracking/sentry-error-tracking.ts`,
      ],
    }),
    [`${server}/error-tracking/sentry-error-tracking.ts`, `${server}/sentry-other.ts`],
  )
})

test('only api-requests.ts itself, no name that starts like it, may import the test support', async () => {
  const server = 'packages/server/src'
  assert.deepEqual(
    await refused('no-tests-in-production', {
      target: `${server}/x.test-support.ts`,
      importers: [
        `${server}/api-requests.ts`,
        `${server}/api-requests.tsx`,
        `${server}/api-requests-ts.ts`,
      ],
    }),
    [`${server}/api-requests-ts.ts`, `${server}/api-requests.tsx`],
  )
})
