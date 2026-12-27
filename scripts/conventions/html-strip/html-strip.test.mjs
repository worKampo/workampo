import assert from 'node:assert/strict'
import { test } from 'node:test'
import { conventionErrors } from '../conventions.mjs'
import { htmlStripErrors } from './html-strip.mjs'

const PATH = 'scripts/x/x.mjs'
const errors = (text) => htmlStripErrors({ path: PATH, text })

test('removing or changing tags or comments with a regular expression fails', () => {
  for (const text of [
    String.raw`text.replace(/<!--[\s\S]*?-->/g, '')`,
    "text.replace(/<[^>]+>/g, '')",
    String.raw`text.replaceAll(/<\/?[a-z]+>/gi, '')`,
    "text.replace(/<(?:b|i)>/g, '*')",
    String.raw`text.replace(/<\s*script/i, '')`,
    String.raw`text.replace(/\<.*?\>/g, '')`,
    String.raw`text.replace(/\n|<\/p>/g, ' ')`,
    "text.replace(/<(?!br)[^>]+>/g, '')",
    String.raw`text.replace(/<(?!\/?(?:b|i)>)[^>]+>/g, '')`,
    'text.replace(/<[a-z][^>]*>/g, (tag) => tag.toUpperCase())',
    "text\n  .replace(\n    /<[^>]+>/g,\n    '',\n  )",
  ])
    assert.equal(errors(text).length, 1, text)
})

test('the same expression kept in a constant and used in a replace fails', () => {
  for (const text of [
    "const COMMENT = /<!--[^]*?-->/g\nconst rest = text.replace(COMMENT, '')",
    "const COMMENT: RegExp =\n  /<!--[^]*?-->/g\nconst rest = text.replace(COMMENT, '')",
    "const strip = (text) => text.replace(TAG, '')\nconst TAG = /<[^>]+>/g",
  ])
    assert.equal(errors(text).length, 1, text)
})

test('the message says the file, the line and how to do it', () => {
  const [error] = errors("const a = 1\n\nconst b = text.replace(/<[^>]+>/g, '')\n")
  assert.ok(error.startsWith(`${PATH}:3: `), error)
  assert.match(error, /split the text and keep what you want/)
})

test('reading, splitting and what is not a tag pass', () => {
  for (const text of [
    'const [, state] = text.match(/^<!-- pnpm-go (.*) -->/)',
    "const MARK = /<!--(.*)-->/\nconst found = MARK.exec(text)\nconst b = text.replace(OTHER, '')",
    "text.split('<').map((part) => part.slice(part.indexOf('>') + 1)).join('')",
    String.raw`text.replace(/\s+/g, ' ')`,
    "text.replace(/</g, '&lt;').replace(/>/g, '&gt;')",
    "text.replaceAll('<', '&lt;')",
    "text.replace(/<(?![a-z])/g, '&lt;')",
    String.raw`text.replace(/<(?!\/?(?:b|i)>)/g, '&lt;')`,
    'text.replace(/[<>&"]/g, escape)',
    "target.replace(/^<|>$/g, '')",
    String.raw`text.replace(/(?<=a)b|(?<!c)d|(?<year>\d+)/g, '')`,
    "text.replace(/a <= b/g, '')",
    "// text.replace(/<[^>]+>/g, '')",
  ])
    assert.deepEqual(errors(text), [], text)
})

test('it looks at the code of every folder, and never at a test file', () => {
  const text = "text.replace(/<[^>]+>/g, '')"
  const code = [
    'apps/marketing/src/site/site.head.astro',
    'modules/_core/src/app/web/menu.tsx',
    'packages/ui/src/_shared/cx.ts',
    'scripts/x/x.mjs',
  ]
  const outside = [
    'scripts/x/x.test.mjs',
    'modules/_core/src/domain/access/email.int.test.ts',
    'modules/_core/src/app/web/menu.test-support.ts',
    'modules/_core/e2e/acceptance/api/return-to.e2e.ts',
    'docs/example.mjs',
    'scripts/x/x.json',
  ]
  const found = conventionErrors({ files: [...code, ...outside], read: () => text, domains: [] })
  const paths = found.filter((e) => e.includes('HTML tags')).map((e) => e.split(':')[0])
  assert.deepEqual(paths, code)
})
