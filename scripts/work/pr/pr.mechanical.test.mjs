import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TOKEN } from '../test-support/fake-io.mjs'
import { CONFIG } from '../test-support/fixtures.mjs'
import { pr } from './pr.mjs'
import { prFakeIo, prResponses, sources, YAML } from './pr.test-support.mjs'

// ADR-0106: a branch the mechanical-move verifier passes has no 100-file limit and no CodeRabbit.

const FILES = { 'summary.md': 'Moves every piece into its folder.', '.coderabbit.yaml': YAML }
const WITH = { numbers: [], title: 'refactor: one folder per piece', bodyFile: 'summary.md' }

function prIo({ changed, mechanical }) {
  const verifier = mechanical
    ? 'Mechanical move: 3 files renamed'
    : new Error('Not a mechanical move')
  const responses = { ...prResponses({ tasks: '# Tasks\n\nWaves: 1', changed }), node: verifier }

  return prFakeIo(responses, { env: { GH_TOKEN: TOKEN }, files: FILES })
}

const lineAfterCreate = (io) => {
  const lines = io.output.join('\n').split('\n')

  return lines[lines.findIndex((line) => line.includes('gh pr create')) + 1]
}

test('a mechanical move over 100 files is not refused, and CodeRabbit is not asked', () => {
  const io = prIo({ changed: sources(400), mechanical: true })
  pr(io, { args: WITH, config: CONFIG })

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

  assert.throws(() => pr(io, { args: WITH, config: CONFIG }), /101 reviewable files, more than 100/)
})
