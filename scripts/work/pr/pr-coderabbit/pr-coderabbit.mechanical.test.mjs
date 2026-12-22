import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TOKEN } from '../../test-support/fake-io.mjs'
import { CONFIG } from '../../test-support/fixtures.mjs'

const MODE = { ...CONFIG, work: { ...CONFIG.work, noCustomers: true } }

import {
  MODE as MACHINE_MODE,
  prIo as machineIo,
} from '../machine-account/machine-account.test-support.mjs'
import { pr } from '../pr.mjs'
import { BEHIND, prFakeIo, prResponses, REPO, sources, YAML } from '../pr.test-support.mjs'

const REPOSITORY = 'worKampo/workampo'

// ADR-0106: a branch the mechanical-move verifier passes has no 100-file limit and no CodeRabbit.

const FILES = { 'summary.md': 'Moves every piece into its folder.', '.coderabbit.yaml': YAML }
const WITH = { numbers: [], title: 'refactor: one folder per piece', bodyFile: 'summary.md' }
const BY_PERSON = { ...WITH, byPerson: true }

function prIo({ changed, mechanical, files = FILES }) {
  const verifier = mechanical
    ? 'Mechanical move: 3 files renamed'
    : new Error('Not a mechanical move')
  const responses = { ...prResponses({ tasks: '# Tasks\n\nWaves: 1', changed }), node: verifier }

  return prFakeIo(responses, { env: { GH_TOKEN: TOKEN }, files })
}

const lineAfterCreate = (io) => {
  const lines = io.output.join('\n').split('\n')

  return lines[lines.findIndex((line) => line.includes('gh pr create')) + 1]
}

test('a mechanical move over 100 files is not refused, and CodeRabbit is not asked', () => {
  const io = prIo({ changed: sources(400), mechanical: true })
  pr(io, { args: BY_PERSON, config: MODE })

  assert.match(
    lineAfterCreate(io),
    /mechanical-move verifier passes .* green CI are enough \(ADR-0106\)/,
  )
  assert.ok(
    io.calls.some((call) => call[0] === 'node' && call[1].endsWith('mechanical-move.base.mjs')),
  )
  assert.doesNotMatch(io.output.join('\n'), /Trigger review/)
  assert.match(io.output.join('\n'), /gh pr create .*--label 'mechanical'/)
})

test('a branch the verifier refuses keeps the 100-file limit', () => {
  const io = prIo({ changed: sources(101), mechanical: false })

  assert.throws(() => pr(io, { args: BY_PERSON, config: MODE }), /101 reviewable files/)
})

test('out of the no-customers mode, or with a spec to tag, a move keeps the limit and CodeRabbit', () => {
  const pilot = prIo({ changed: sources(101), mechanical: true })
  const spec = { ...FILES, 'modules/_core/docs/companies.md': 'Rule: invite @wip(#15)' }
  const tagging = prIo({ changed: sources(100), mechanical: true, files: spec })

  assert.throws(() => pr(pilot, { args: WITH, config: CONFIG }), /101 reviewable files/)
  assert.throws(() => pr(tagging, { args: BY_PERSON, config: MODE }), /101 reviewable files/)
  assert.ok(!pilot.calls.some((call) => call[0] === 'node'))
})

// A rerun on PR 61, already open, with `reviews` on it and its labels.
function rerun({ reviews, labels = 'type:chore' }) {
  const open = [{ url: `https://github.com/${REPOSITORY}/pull/61`, number: 61 }]
  const io = machineIo({
    changed: sources(3),
    overrides: {
      node: 'Mechanical move: 3 files renamed',
      'gh pr list': open,
      [`gh api ${REPO}/issues/61/comments`]: '',
      [`gh api ${REPO}/pulls/61 --jq .user.login`]: 'workampo-agent\n',
      [`gh api ${REPO}/pulls/61 --jq [.labels`]: `${labels}\n`,
      [`gh api ${REPO}/pulls/61/reviews --jq length`]: `${reviews}\n`,
      [`gh api ${REPO}/pulls/61/reviews`]: '',
    },
  })
  pr(io, { args: WITH, config: MACHINE_MODE })
  const label = io.calls.findIndex((call) => call.join(' ').endsWith('issues/61/labels --input -'))
  assert.ok(label >= 0, io.calls.map((call) => call.join(' ')).join('\n'))

  return JSON.parse(io.options[label].input).labels
}

test('a rerun makes an open PR mechanical only when it has the label or no review yet', () => {
  assert.ok(rerun({ reviews: 0 }).includes('mechanical'), 'its labelling had failed')
  assert.ok(rerun({ reviews: 2, labels: 'mechanical' }).includes('mechanical'))
  assert.ok(!rerun({ reviews: 2 }).includes('mechanical'), 'a reviewed PR stays a normal one')
})

test('a spec that the merge of master brings is tagged and committed too', () => {
  const files = { ...FILES }
  const responses = {
    ...prResponses({ tasks: '# Tasks\n\nWaves: 1', changed: sources(3) }),
    node: new Error('Not a mechanical move'),
    [BEHIND]: '1\n',
    'git merge': () => {
      files['modules/_core/docs/units.md'] = 'Rule: move a unit @wip(#15)'
      return ''
    },
    'git diff --name-only --diff-filter=U': '',
  }
  const io = prFakeIo(responses, { env: { GH_TOKEN: TOKEN }, files })
  pr(io, { args: BY_PERSON, config: MODE })
  const added = io.calls.find((call) => call[0] === 'git' && call[1] === 'add')

  assert.ok(Object.keys(io.writes).some((path) => path.endsWith('units.md')))
  assert.ok(added?.includes('modules/_core/docs/units.md'), JSON.stringify(added))
})

test('a mechanical PR stops before writing a spec that the merge of master brought', () => {
  const files = { ...FILES }
  const responses = {
    ...prResponses({ tasks: '# Tasks\n\nWaves: 1', changed: sources(3) }),
    node: 'Mechanical move: 3 files renamed',
    [BEHIND]: '1\n',
    'git merge': () => {
      files['modules/_core/docs/units.md'] = 'Rule: move a unit @wip(#15)'
      return ''
    },
    'git diff --name-only --diff-filter=U': '',
  }
  const io = prFakeIo(responses, { env: { GH_TOKEN: TOKEN }, files })

  assert.throws(() => pr(io, { args: BY_PERSON, config: MODE }), /run pnpm work pr again/)
  assert.deepEqual(
    Object.keys(io.writes).filter((path) => path.endsWith('units.md')),
    [],
  )
  assert.ok(!io.calls.some((call) => call[1] === 'push'))
})
