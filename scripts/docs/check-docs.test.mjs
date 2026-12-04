import assert from 'node:assert/strict'
import { test } from 'node:test'
import { adrHeader, anchors, brokenLinks, check, slug, wikilinks } from './check-docs.mjs'

const INDEX = [
  '| ADR | Title | Status |',
  '|---|---|---|',
  '| [ADR-0001](0001-a.md) | A | accepted |',
  '| [ADR-0002](0002-b.md) | B | accepted (partly replaced by ADR-0003) |',
  '| [ADR-0003](0003-c.md) | C | superseded by ADR-0004 |',
].join('\n')

const repo = (docs) => {
  const all = { 'docs/adr/README.md': INDEX, ...docs }
  return {
    files: new Set([...Object.keys(all), 'packages/ui/src/styles/tokens.css']),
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

test('links: existing files, directories, headings and external URLs pass', () => {
  const text = [
    '[a](b.md#second-part) [self](#top) [dir](../../packages/ui) [css](../../packages/ui/src/styles/tokens.css)',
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
    adr('docs/adr/0003-c.md', '---\nstatus: superseded by ADR-0004\ndate: 2026-11-10\n---'),
    [],
  )
  assert.deepEqual(adr('docs/adr/README.md', '# Index'), [])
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
