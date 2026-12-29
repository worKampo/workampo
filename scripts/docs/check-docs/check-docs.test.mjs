import assert from 'node:assert/strict'
import { test } from 'node:test'
import { adrHeader } from './check-docs.adr-header.mjs'
import { anchors, brokenLinks, slug, wikilinks } from './check-docs.links.mjs'
import { check } from './check-docs.mjs'

const INDEX = [
  '| ADR | Title | Status |',
  '|---|---|---|',
  '| [ADR-0001](0001-a.md) | A | accepted |',
  '| [ADR-0002](0002-b.md) | B | accepted (partly replaced by ADR-0003) |',
].join('\n')

// The archive's own index: the superseded ADRs live in docs/adr/archive/ (ADR-less index rows only here).
const ARCHIVE_INDEX = [
  '| ADR | Title | Status |',
  '|---|---|---|',
  '| [ADR-0003](0003-c.md) | C | superseded by ADR-0004 |',
].join('\n')

const repo = (docs) => {
  const all = { 'docs/adr/README.md': INDEX, 'docs/adr/archive/README.md': ARCHIVE_INDEX, ...docs }
  return {
    files: new Set([...Object.keys(all), 'tools/ui/tokens.css']),
    read: (path) => all[path],
  }
}

// Every link case is written in docs/x/a.md.
const run = (text, docs = {}) => check(['docs/x/a.md'], repo({ 'docs/x/a.md': text, ...docs }))

test('slugs headings like GitHub', () => {
  assert.equal(slug('1. Start here'), '1-start-here')
  assert.equal(slug('`pnpm work` and [links](x.md)'), 'pnpm-work-and-links')
  assert.equal(slug('Definición de «Ready»'), 'definición-de-ready')
  assert.equal(slug('Flow by size: S, M & L'), 'flow-by-size-s-m--l')
  assert.equal(slug('Press <kbd>Esc</kbd>'), 'press-esc')
  assert.equal(slug('<<b>b>Odd</b>'), 'bodd')
})

test('anchors number repeated headings and skip code and frontmatter', () => {
  const text = [
    '---',
    'title: x',
    '---',
    '# Intro',
    '## Intro',
    '```',
    '# Not a heading',
    '```',
  ].join('\n')
  assert.deepEqual([...anchors(text)], ['intro', 'intro-1'])
  assert.ok(anchors('<a id="custom"></a>').has('custom'))
})

test('anchors: an HTML heading counts, the same one written as code does not', () => {
  const heading = '<h2 id="move">Move</h2>'
  assert.deepEqual([...anchors(heading)], ['move'])
  assert.deepEqual([...anchors(`\`\`\`html\n${heading}\n\`\`\`\nWrite \`${heading}\`.`)], [])
})

test('links: existing files, directories, headings and external URLs pass', () => {
  const text = [
    '[a](b.md#second-part) [self](#top) [dir](../../tools/ui) [css](../../tools/ui/tokens.css)',
    '[w](https://example.com/x.md) [m](mailto:a@example.com)',
    '[ref]: b.md#intro',
    '`[code](nope.md)` [tmp](../../.work/plan.md)',
    '# Top',
  ].join('\n')
  assert.deepEqual(run(text, { 'docs/x/b.md': '# Intro\n## Second part' }), [])
})

test('links: a missing file is reported with file and line', () => {
  assert.deepEqual(run('Intro\n[b](nope.md)'), ['docs/x/a.md:2: link to a missing file nope.md'])
  assert.deepEqual(run('[up](../../../outside.md)'), [
    'docs/x/a.md:1: link to a missing file ../../../outside.md',
  ])
})

test('links: a missing heading is reported, in another file or the same one', () => {
  assert.deepEqual(run('[b](b.md#gone)\n[s](#nowhere)', { 'docs/x/b.md': '# Here' }), [
    'docs/x/a.md:1: link to a missing heading b.md#gone',
    'docs/x/a.md:2: link to a missing heading #nowhere',
  ])
})

test('links: a text of the public web links to a guide by its address', () => {
  const content = 'apps/marketing/src/content'
  const entry = `${content}/changelog/2027-01-15-one/es.md`
  const links = (text) =>
    check(
      [entry],
      repo({ [entry]: text, [`${content}/docs/es/structure.md`]: '<h2 id="move">Mover</h2>' }),
    )

  assert.deepEqual(links('[a](/es/docs/structure/) [b](/es/docs/structure/#move)'), [])
  assert.deepEqual(links('[a](/es/docs/gone/)\n[b](/es/docs/structure/#gone)'), [
    `${entry}:1: link to a missing file /es/docs/gone/`,
    `${entry}:2: link to a missing heading /es/docs/structure/#gone`,
  ])
  // In any other document it is the path of a file of the repo.
  assert.equal(run('[a](/es/docs/structure/)').length, 1)
})

test('wikilinks: reported outside code, ignored inside it', () => {
  const doc = { path: 'a.md', text: 'See [[ADR-0001]].\n`[[ok]]`\n```toml\n[[ok]]\n```' }
  assert.deepEqual(wikilinks(doc), [
    { line: 1, message: 'wikilink [[ADR-0001]]: use a markdown link' },
  ])
  assert.deepEqual(wikilinks({ path: 'a.md', text: 'See [ADR-0001](a.md).' }), [])
})

const adr = (path, header) => adrHeader({ path, text: `${header}\n# ADR\n` }, repo({}))

test('ADR header: valid status, date and index row pass', () => {
  assert.deepEqual(adr('docs/adr/0001-a.md', '---\nstatus: accepted\ndate: 2026-11-10\n---'), [])
  assert.deepEqual(
    adr('docs/adr/0002-b.md', '---\nstatus: accepted\ndate: 2026-11-10\nrelated: [1]\n---'),
    [],
  )
  assert.deepEqual(
    adr('docs/adr/archive/0003-c.md', '---\nstatus: superseded by ADR-0004\ndate: 2026-11-10\n---'),
    [],
  )
  assert.deepEqual(adr('docs/adr/README.md', '# Index'), [])
  assert.deepEqual(adr('docs/adr/archive/README.md', '# Archive'), [])
})

test('ADR archive: a superseded ADR lives in docs/adr/archive/, and only a superseded one', () => {
  assert.deepEqual(
    adr('docs/adr/0003-c.md', '---\nstatus: superseded by ADR-0004\ndate: 2026-11-10\n---'),
    [
      {
        line: 1,
        message:
          'ADR-0003 is superseded: move it to docs/adr/archive/ and its row to the archive index',
      },
    ],
  )
  assert.deepEqual(
    adr('docs/adr/archive/0001-a.md', '---\nstatus: accepted\ndate: 2026-11-10\n---'),
    [
      {
        line: 1,
        message:
          'ADR-0001 is in docs/adr/archive/ but its status is "accepted", not superseded by ADR-NNNN',
      },
      { line: 1, message: 'ADR-0001 is archived but still has a row in docs/adr/README.md' },
      { line: 1, message: 'ADR-0001 has no row in docs/adr/archive/README.md' },
    ],
  )
})

test('ADR archive: an archived ADR has no row in the main index', () => {
  assert.deepEqual(
    adr('docs/adr/archive/0001-a.md', '---\nstatus: superseded by ADR-0004\ndate: 2026-11-10\n---'),
    [
      { line: 1, message: 'ADR-0001 is archived but still has a row in docs/adr/README.md' },
      { line: 1, message: 'ADR-0001 has no row in docs/adr/archive/README.md' },
    ],
  )
})

test('ADR archive: the index row of an archived ADR is the archive index, with the same status', () => {
  assert.deepEqual(
    adr('docs/adr/archive/0003-c.md', '---\nstatus: superseded by ADR-0005\ndate: 2026-11-10\n---'),
    [
      {
        line: 1,
        message:
          'status "superseded by ADR-0005" but docs/adr/archive/README.md says "superseded by ADR-0004"',
      },
    ],
  )
  assert.deepEqual(
    adr('docs/adr/archive/0009-z.md', '---\nstatus: superseded by ADR-0004\ndate: 2026-11-10\n---'),
    [{ line: 1, message: 'ADR-0009 has no row in docs/adr/archive/README.md' }],
  )
})

test('ADR header: missing frontmatter, bad status or date are reported', () => {
  assert.deepEqual(adr('docs/adr/0001-a.md', '- Status: accepted'), [
    { line: 1, message: 'ADR without frontmatter (status, date)' },
  ])
  const problems = adr('docs/adr/0001-a.md', '---\nstatus: approved\ndate: 10/11/2026\n---').map(
    (p) => p.message,
  )
  assert.equal(problems.length, 2)
  assert.match(problems[0], /status "approved"/)
  assert.match(problems[1], /date "10\/11\/2026"/)
})

test('ADR header: the index must have a row with the same status', () => {
  assert.deepEqual(adr('docs/adr/0001-a.md', '---\nstatus: proposed\ndate: 2026-11-10\n---'), [
    { line: 1, message: 'status "proposed" but docs/adr/README.md says "accepted"' },
  ])
  assert.deepEqual(adr('docs/adr/0009-z.md', '---\nstatus: accepted\ndate: 2026-11-10\n---'), [
    { line: 1, message: 'ADR-0009 has no row in docs/adr/README.md' },
  ])
})

test('links: a link to a git-ignored file fails, since it is not in the file set', () => {
  assert.deepEqual(brokenLinks({ path: 'a.md', text: '[l](.dev.vars)' }, repo({})), [
    { line: 1, message: 'link to a missing file .dev.vars' },
  ])
})

test('ADR header: an impossible calendar date is reported', () => {
  assert.deepEqual(adr('docs/adr/0001-a.md', '---\nstatus: accepted\ndate: 2026-02-31\n---'), [
    { line: 1, message: 'ADR date "2026-02-31" is not YYYY-MM-DD' },
  ])
})

test('wikilinks: ignored inside a fence nested in a list item', () => {
  const doc = { path: 'a.md', text: '- Step\n\n    ```toml\n    [[ok]]\n    ```' }
  assert.deepEqual(wikilinks(doc), [])
})

// Ticket 262: no machine path or local folder name in a tracked file (ADR-0101).
// Every string the real rule rejects is built from parts, so this file passes it.
const loadLocalPaths = async () => (await import('../_shared/local-paths.mjs')).localPaths
const PROTO = ['..', 'prototype'].join('/')
const OLD_VERIFY = ['workampo', 'verify'].join('-')
const PROFILE = `name: x\nworkspace:\n  ticket: ../tkt-work\n  prototype: ${PROTO}\n  reference: ../old-code\n`
const pathsRepo = (docs = {}) => repo({ 'project.yaml': PROFILE, ...docs })
const lineOf = async (text, path = 'docs/x/a.md') => {
  const localPaths = await loadLocalPaths()
  return localPaths({ path, text }, pathsRepo()).map((p) => p.line)
}
const drive = (letter, rest) => `${letter}:${rest}`

for (const [name, text] of [
  ['a drive letter with a backslash', `Run it in ${drive('C', '\\Dev\\x')}.`],
  ['a drive letter with a slash', `(${drive('d', '/work/x')})`],
  ['a macOS home', `See ${['', 'Users', 'someone', 'x'].join('/')}`],
  ['a Linux home', `cd ${['', 'home', 'someone', ''].join('/')}`],
  ['a Linux home with a unicode name', `cd ${['', 'home', 'josé', 'x'].join('/')}`],
  ['a workspace default path', 'the folder ../tkt-work next to it'],
  ['a workspace default path with backslashes', 'cd ..\\tkt-work'],
  ['a default equal to its logical name, as a path', `open ${PROTO}/index.html`],
  ['a default folder name that differs from its logical name', 'the tkt-work folder'],
  ['the former verify folder name', `in ${OLD_VERIFY} now`],
])
  test(`localPaths: flags ${name}`, async () => {
    assert.deepEqual(await lineOf(`ok\n${text}`), [2])
  })

for (const [name, text] of [
  ['URLs', 'https://example.com/a and http://localhost:8787/health and https://github.com/x/y.git'],
  [
    'a URL with a path that names a home',
    `https://example.com${['', 'home', 'someone', ''].join('/')}`,
  ],
  ['the user profile variable', '%USERPROFILE%\\.workampo\\github-app.pem'],
  ['the App key folder under home', '~/.workampo/github-app.pem'],
  ['the logical names', 'The `ticket` folder, the `prototype` and the `reference` folders.'],
  ['the local file name', 'Set it in workspace.local.yaml.'],
  ['a file and line', 'scripts/work/verify.mjs:12 and a:b, D1: the database'],
  ['repo-relative paths', 'apps/api/.wrangler/verify and ../../tools/ui'],
])
  test(`localPaths: does not flag ${name}`, async () => {
    assert.deepEqual(await lineOf(text), [])
  })

test('localPaths: reads any tracked text file through check, code included, and skips binaries', async () => {
  const code = `const dir = '${OLD_VERIFY}'\n`
  const docs = {
    'scripts/x.mjs': code,
    'docs/x/b.png': `\u0000PNG ${OLD_VERIFY}`,
  }
  const problems = check(['scripts/x.mjs', 'docs/x/b.png'], pathsRepo(docs))
  assert.equal(problems.length, 1, problems.join('\n'))
  assert.match(problems[0], /^scripts\/x\.mjs:1: /)
})

test('localPaths: project.yaml may name its folders but not a machine path', () => {
  const home = ['', 'home', 'someone', 'repo'].join('/')
  const ok = check(['project.yaml'], pathsRepo({ 'project.yaml': `${PROFILE}# ${OLD_VERIFY}\n` }))
  assert.deepEqual(ok, [])
  const bad = check(['project.yaml'], pathsRepo({ 'project.yaml': `${PROFILE}# ${home}\n` }))
  assert.equal(bad.length, 1, bad.join('\n'))
  assert.match(bad[0], /^project\.yaml:\d+: /)
})

test('localPaths: the folder names of the local file are flagged too, when the file exists', () => {
  const docs = { 'docs/x/d.md': 'the my-own-wip folder\n' }
  const withLocal = (text) => ({ ...pathsRepo(docs), readLocal: () => text })
  assert.equal(check(['docs/x/d.md'], withLocal('workspace:\n  ticket: ../my-own-wip\n')).length, 1)
  assert.deepEqual(check(['docs/x/d.md'], withLocal(null)), [])
  assert.deepEqual(check(['docs/x/d.md'], pathsRepo(docs)), [])
  assert.deepEqual(check(['docs/x/d.md'], withLocal('workspace: [unclosed\n')), [])
})

test('localPaths: the check itself and .work/ are exempt; project.yaml only from its folder names', async () => {
  const text = `${OLD_VERIFY} ../tkt-work`
  const docs = {
    'project.yaml': `${PROFILE}# ${text}\n`,
    'scripts/docs/_shared/local-paths.mjs': text,
    '.work/plan.md': text,
    'docs/x/c.md': text,
  }
  const repoWith = repo(docs)
  const problems = check(
    ['project.yaml', 'scripts/docs/_shared/local-paths.mjs', '.work/plan.md', 'docs/x/c.md'],
    repoWith,
  )
  assert.ok(problems.length >= 1)
  assert.ok(
    problems.every((p) => p.startsWith('docs/x/c.md:')),
    problems.join('\n'),
  )
})
