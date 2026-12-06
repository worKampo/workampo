import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyBlock, parseSyncArgs, renderBlock, syncIssue } from './sync.mjs'

const block = renderBlock([
  { id: 'T1', title: 'Core', status: 'done' },
  { id: 'T2', title: 'Next', status: 'todo' },
  { id: 'T3', title: 'Now', status: 'doing' },
])

test('renders done, todo and doing', () => {
  assert.equal(
    block,
    [
      '<!-- tasks:start -->',
      '- [x] T1 · Core',
      '- [ ] T2 · Next',
      '- [ ] T3 · Now · 🔄 in progress',
      '<!-- tasks:end -->',
    ].join('\n'),
  )
})

test('adds a Tasks section when the markers are missing', () => {
  assert.equal(applyBlock('Intent\n', block), `Intent\n\n## Tasks\n\n${block}\n`)
})

test('replaces only what is between the markers', () => {
  const body =
    'Intent\n\n## Tasks\n\n<!-- tasks:start -->\n- [ ] T1 · old\n<!-- tasks:end -->\n\nTail\n'
  assert.equal(applyBlock(body, block), `Intent\n\n## Tasks\n\n${block}\n\nTail\n`)
})

test('is idempotent', () => {
  const once = applyBlock('Intent', block)
  assert.equal(applyBlock(once, block), once)
})

test('parses the issue, the file and --dry-run, and rejects unknown options', () => {
  assert.deepEqual(parseSyncArgs(['15']), { issue: '15', file: '.work/tasks.md', dryRun: false })
  assert.deepEqual(parseSyncArgs(['15', 't.md', '--dry-run']), {
    issue: '15',
    file: 't.md',
    dryRun: true,
  })
  assert.throws(() => parseSyncArgs(['15', '--dryrun']), /Unknown option '--dryrun'/)
  assert.throws(() => parseSyncArgs(['--dry-run']), /usage: plan:sync/)
  assert.throws(() => parseSyncArgs(['15', 'a.md', 'b.md']), /usage: plan:sync/)
})

const TASKS = '# Tasks\n\n- [ ] T1 · First\n  - Files: a.js\n'
// A fake io: `token` is what app-token.mjs prints (an Error means it failed).
function syncIo({ env = {}, token = 'ghs_app' } = {}) {
  const io = {
    env,
    calls: [],
    out: [],
    seen: [],
    readFile: () => TASKS,
    log: (text) => io.out.push(text),
    // biome-ignore lint/complexity/useMaxParams: io.run keeps execFileSync's (file, args, options).
    run: (file, args, options) => {
      io.calls.push([file, ...args].join(' '))
      io.seen.push(io.env.GH_TOKEN)
      if (file === 'node') {
        if (token instanceof Error) throw token
        return `${token}\n`
      }
      return args[0] === 'issue' && args[1] === 'view' ? 'Intent' : (options?.input ?? '')
    },
  }
  return io
}
const RUN = { issue: '15', file: '.work/tasks.md', dryRun: false }

test('syncIssue without GH_TOKEN takes the App token and reads and writes the issue with it', () => {
  const io = syncIo()
  syncIssue(io, RUN)
  assert.match(io.calls[0], /^node .*app-token\.mjs$/)
  assert.deepEqual(
    io.calls.slice(1).map((call) => call.split(' ').slice(0, 3).join(' ')),
    ['gh issue view', 'gh issue edit'],
  )
  assert.deepEqual(io.seen.slice(1), ['ghs_app', 'ghs_app'])
  assert.deepEqual(io.out, ['#15 checklist updated'])
})

test('syncIssue with GH_TOKEN set uses it as it is, without asking for the App token', () => {
  const io = syncIo({ env: { GH_TOKEN: 'ghs_set' } })
  syncIssue(io, RUN)
  assert.ok(!io.calls.some((call) => call.startsWith('node ')))
  assert.deepEqual(new Set(io.seen), new Set(['ghs_set']))
})

test('syncIssue that cannot get the App token stops without calling gh, also with --dry-run', () => {
  for (const token of [new Error('no key'), '']) {
    for (const dryRun of [false, true]) {
      const io = syncIo({ token })
      assert.throws(
        () => syncIssue(io, { ...RUN, dryRun }),
        /agents' App and could not get its token/,
      )
      assert.ok(!io.calls.some((call) => call.startsWith('gh ')), io.calls.join('\n'))
    }
  }
})
