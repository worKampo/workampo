import assert from 'node:assert/strict'
import { test } from 'node:test'
import { moveToDone, readOpenPr } from './gh.mjs'

const repository = 'worKampo/workampo'
const config = {
  github: {
    organization: 'worKampo',
    board: 'https://github.com/orgs/worKampo/projects/1',
  },
}

test('the open PR of a ticket is that of its own branch, never of a fork', () => {
  const pr = (ref, repo = repository) => JSON.stringify({ url: ref, ref, repo })
  const io = (...prs) => ({ run: () => prs.join('\n') })
  const read = (...prs) => readOpenPr(io(...prs), { repository, number: 41 })
  assert.equal(read(pr('feature/412-x'), pr('feature/41-x', 'someone/workampo')), null)
  assert.equal(read(pr('feature/412-x'), pr('feature/41-x')).ref, 'feature/41-x')
})

function board({ fields, env }) {
  const [calls, warnings] = [[], []]
  const answers = { view: { id: 'P' }, 'field-list': { fields }, 'item-add': { id: 'I' } }
  const io = {
    env,
    log() {},
    warn: (text) => warnings.push(text),
    // biome-ignore lint/complexity/useMaxParams: it is execFileSync's (file, args, options).
    run: (_, args, options) => {
      calls.push({ args, token: options?.env.GH_TOKEN })
      return JSON.stringify(answers[args[1]] ?? '')
    },
  }
  moveToDone(io, { issueUrl: 'url', config })
  return { calls, warnings }
}

test('the card moves to Done with the token of the board, not with the one of the job', () => {
  const fields = [{ name: 'Status', id: 'F', options: [{ name: 'Done', id: 'D' }] }]
  const { calls, warnings } = board({ fields, env: { GH_TOKEN: 'job', BOARD_TOKEN: 'board' } })
  assert.deepEqual(warnings, [])
  assert.ok(calls.every((call) => call.token === 'board'))
  assert.match(calls.at(-1).args.join(' '), /item-edit --id I --project-id P --field-id F .* D$/)
})

test('a board that cannot be updated warns and nothing else', () => {
  assert.match(board({ fields: [], env: {} }).warnings[0], /by hand/)
})
