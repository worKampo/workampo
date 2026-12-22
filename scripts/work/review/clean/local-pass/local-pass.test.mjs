import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fakeIo } from '../../../test-support/fake-io.mjs'
import { headPasses, parsePasses, passesFileOf, recordLocalPass } from './local-pass.mjs'

// Note 618: before the PR, the reviewer's pass is kept in .work/passes-<n>.md at the head it saw;
// `pnpm work pr` refuses one of another head, unless master brought only docs since.
const HEAD = 'a'.repeat(40)
const OLD = 'b'.repeat(40)
const FILE = passesFileOf(618)
const BASE = {
  'git branch --show-current': 'feature/618-harness-batch\n',
  'git rev-parse HEAD': `${HEAD}\n`,
  'git status --porcelain': '',
}
const ioWith = (responses = {}, files = {}) => fakeIo({ ...BASE, ...responses }, { files })
const written = (io) => Object.entries(io.writes).find(([path]) => path.endsWith(FILE))?.[1]
const since = (sha) => `git log --no-merges --format=%s ${sha}..HEAD ^origin/master`
const REMOVAL = 'chore: remove ticket 618 temporaries before the PR'

test('a clean pass is recorded at the head the reviewer saw', () => {
  const io = ioWith()
  recordLocalPass(io, { kind: true, seen: HEAD })
  assert.equal(written(io), `Reviewer pass: clean at ${HEAD}\n`)
  const security = ioWith({}, { [FILE]: `Reviewer pass: clean at ${HEAD}\n` })
  recordLocalPass(security, { kind: 'security', seen: HEAD })
  assert.deepEqual(security.warnings, [])
  assert.deepEqual(parsePasses(written(security)), [
    { kind: null, sha: HEAD },
    { kind: 'security', sha: HEAD },
  ])
})

test('a pass of another head or with uncommitted changes is not recorded', () => {
  assert.throws(() => recordLocalPass(ioWith(), { kind: true, seen: OLD }), /not bbbbbbb/)
  const dirty = ioWith({ 'git status --porcelain': ' M a.mjs\n' })
  assert.throws(() => recordLocalPass(dirty, { kind: true, seen: HEAD }), /uncommitted/)
  assert.equal(written(dirty), undefined)
})

test('with no passes file there is nothing to check', () => {
  assert.deepEqual(headPasses(ioWith(), { number: 618 }).kinds, [])
})

test('a pass of an older head with own commits since is refused', () => {
  const io = ioWith(
    { [since(OLD)]: 'fix: something\n' },
    { [FILE]: `Reviewer pass: clean at ${OLD}\n` },
  )
  assert.throws(
    () => headPasses(io, { number: 618 }),
    /plain reviewer pass is of bbbbbbb, not of the head aaaaaaa/,
  )
})

test('a pass holds when master brought only docs since it (N#580)', () => {
  const io = ioWith(
    { [since(OLD)]: '', [`git diff --name-only ${OLD} HEAD`]: 'docs/learnings.md\n' },
    { [FILE]: `Reviewer pass: clean at ${OLD}\nReviewer pass (security): clean at ${HEAD}\n` },
  )
  assert.deepEqual(headPasses(io, { number: 618 }), {
    kinds: [null, 'security'],
    seen: HEAD,
    ticket: 618,
  })
  assert.match(io.output.join('\n'), /only master's docs or this PR's removal of \.work came in/)
  assert.equal(
    written(io),
    `Reviewer pass: clean at ${HEAD}\nReviewer pass (security): clean at ${HEAD}\n`,
  )
})

test('a pass does not hold when master brought code since it', () => {
  const io = ioWith(
    { [since(OLD)]: '', [`git diff --name-only ${OLD} HEAD`]: 'docs/a.md\nscripts/b.mjs\n' },
    { [FILE]: `Reviewer pass (security): clean at ${OLD}\n` },
  )
  assert.throws(() => headPasses(io, { number: 618 }), /security reviewer pass is of bbbbbbb/)
})

test('a security pass with no plain pass at the head is recorded with a warning', () => {
  const io = ioWith({}, { [FILE]: `Reviewer pass: clean at ${OLD}\n` })
  recordLocalPass(io, { kind: 'security', seen: HEAD })
  assert.match(io.warnings.join('\n'), /No plain reviewer pass at aaaaaaa .*merge needs both/)
  assert.ok(written(io).endsWith(`Reviewer pass (security): clean at ${HEAD}\n`))
})

// CodeRabbit on PR #622: `pnpm work pr` commits the removal of .work/ after checking the passes, so a
// rerun saw them at the head before it and refused them.
test("a pass holds across pr's own commit that removes .work and tags the specs", () => {
  const io = ioWith(
    {
      [since(OLD)]: `${REMOVAL}\n`,
      [`git diff --name-only ${OLD} HEAD`]: '.work/plan.md\nmodules/_core/docs/units.md\n',
    },
    { [FILE]: `Reviewer pass: clean at ${OLD}\n` },
  )
  assert.deepEqual(headPasses(io, { number: 618 }).kinds, [null])
  const other = ioWith(
    {
      [since(OLD)]: `${REMOVAL}\nfix: more\n`,
      [`git diff --name-only ${OLD} HEAD`]: '.work/plan.md\n',
    },
    { [FILE]: `Reviewer pass: clean at ${OLD}\n` },
  )
  assert.throws(() => headPasses(other, { number: 618 }), /plain reviewer pass is of bbbbbbb/)
})

test('on a rerun with the PR open a pass of another head only warns and is left out', () => {
  const io = ioWith({ [since(OLD)]: 'fix: more\n' }, { [FILE]: `Reviewer pass: clean at ${OLD}\n` })
  assert.deepEqual(headPasses(io, { number: 618, strict: false }).kinds, [])
  assert.match(
    io.warnings.join('\n'),
    /plain reviewer pass is of bbbbbbb, not of the head aaaaaaa: not posted/,
  )
  assert.equal(written(io), undefined)
})
