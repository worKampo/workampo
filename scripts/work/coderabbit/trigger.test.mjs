import assert from 'node:assert/strict'
import { test } from 'node:test'
import { boxComments, findBox, parseEdits, tickBody, triggerState } from './trigger.mjs'
import { isUnanswered } from './trigger-poll.mjs'

// The pure parts of CodeRabbit's "Trigger review" box: finding it, ticking only its line, the edit
// history, whether a request was already made, and the no-reaction rule.

const CODERABBIT = { login: 'coderabbitai[bot]', type: 'Bot' }
const TRUSTED = ['workampo-dev', 'workampo-agents[bot]']
const line = (mark = ' ', id = 'e9bb8d72') =>
  `- [${mark}] <!-- {"checkboxId":"${id}"} --> Trigger review`
const body = (box) =>
  ['Walkthrough.', '', '> [!IMPORTANT]', `> ${box}`, '>', `> ${line(' ', 'other')} more`].join('\n')
const comment = (text, user = CODERABBIT) => ({ id: 1, user, created_at: AT(60), body: text })
const AT = (minutesAgo) =>
  new Date(Date.parse('2026-12-14T12:00:00Z') - minutesAgo * 60_000).toISOString()
const NOW = Date.parse('2026-12-14T12:00:00Z')

test('findBox finds the box line, quoted or not, with free spaces in the HTML comment', () => {
  assert.deepEqual(findBox(body(line())), { at: 3, isTicked: false })
  assert.deepEqual(findBox(line()), { at: 0, isTicked: false })
  assert.deepEqual(findBox(`a\r\n${line('x')}\r\n`), { at: 1, isTicked: true })
  assert.deepEqual(findBox(line('X')), { at: 0, isTicked: true })
  const spaced = '>   - [ ] <!--   { "checkboxId" : "any id" }   --> Trigger review'
  assert.deepEqual(findBox(spaced), { at: 0, isTicked: false })
})

test('findBox ignores other boxes, an empty id and a line with more text', () => {
  assert.equal(findBox('- [ ] <!-- {"checkboxId":"a"} --> Another option'), null)
  assert.equal(findBox('- [ ] <!-- {"checkboxId":""} --> Trigger review'), null)
  assert.equal(findBox(`${line()} now`), null)
  assert.equal(findBox(`text ${line()}`), null)
  assert.equal(findBox(undefined), null)
})

test('tickBody ticks only the box line and keeps every other byte', () => {
  const before = body(line())
  const after = tickBody(before)
  assert.equal(after, before.replace(`> ${line()}`, `> ${line('x')}`))
  assert.ok(after.includes(`> ${line(' ', 'other')} more`))
  assert.equal(
    tickBody('a\r\n- [ ] <!-- {"checkboxId":"b"} --> Trigger review\r\nz'),
    'a\r\n- [x] <!-- {"checkboxId":"b"} --> Trigger review\r\nz',
  )
})

test('tickBody gives null for a ticked box or no box', () => {
  assert.equal(tickBody(body(line('x'))), null)
  assert.equal(tickBody('no box here'), null)
})

test("boxComments keeps only CodeRabbit's comments holding a box, ticked or not", () => {
  const ticked = comment(body(line('x')))
  const forged = comment(body(line()), { login: 'stranger', type: 'User' })
  const fake = comment(body(line()), { login: 'coderabbitai[bot]', type: 'User' })
  assert.deepEqual(boxComments([comment('summary'), ticked, forged, fake]), [ticked])
})

test('parseEdits reads the editors with any [bot] suffix removed', () => {
  const output = JSON.stringify({
    data: {
      node: {
        userContentEdits: {
          nodes: [
            { editedAt: AT(1), editor: { login: 'workampo-agents[bot]' } },
            { editedAt: AT(2), editor: { login: 'coderabbitai' } },
            { editedAt: AT(3), editor: null },
          ],
        },
      },
    },
  })
  assert.deepEqual(parseEdits(output), [
    { at: AT(1), login: 'workampo-agents' },
    { at: AT(2), login: 'coderabbitai' },
    { at: AT(3), login: '' },
  ])
  assert.deepEqual(parseEdits('{"data":{"node":null}}'), [])
})

const box = comment(body(line()))
const state = (setup) =>
  triggerState({ comments: [box], reviews: [], edits: [], trusted: TRUSTED, ...setup })

test('triggerState: no request with an unticked box and no trusted edit, comment or review', () => {
  const s = state({
    edits: [
      { at: AT(1), login: 'coderabbitai' },
      { at: AT(2), login: 'stranger' },
    ],
  })
  assert.equal(s.isMade, false)
  assert.equal(s.edited, null)
  assert.deepEqual(s.boxes, [box])
})

for (const [name, setup] of [
  [
    "the person's comment",
    { comments: [box, comment('@coderabbitai review', { login: 'workampo-dev' })] },
  ],
  [
    "the App's comment",
    { comments: [box, comment('@coderabbitai review please', { login: 'workampo-agents[bot]' })] },
  ],
  ['a ticked box', { comments: [comment(body(line('x')))] }],
  [
    'a CodeRabbit review with a body',
    { reviews: [{ user: CODERABBIT, body: 'Actionable comments posted: 0' }] },
  ],
  ["the App's edit (GraphQL login)", { edits: [{ at: AT(1), login: 'workampo-agents' }] }],
  [
    "the person's edit under a newer CodeRabbit one",
    {
      edits: [
        { at: AT(1), login: 'coderabbitai' },
        { at: AT(9), login: 'workampo-dev' },
      ],
    },
  ],
])
  test(`triggerState: ${name} is a request already made`, () => {
    assert.equal(state(setup).isMade, true)
  })

for (const [name, setup] of [
  [
    "a stranger's comment",
    { comments: [box, comment('@coderabbitai review', { login: 'stranger' })] },
  ],
  ['an empty CodeRabbit review', { reviews: [{ user: CODERABBIT, body: '  ' }] }],
  ["someone else's review", { reviews: [{ user: { login: 'x', type: 'User' }, body: 'ok' }] }],
])
  test(`triggerState: ${name} is no request`, () => {
    assert.equal(state(setup).isMade, false)
  })

test('triggerState: the newest trusted edit is the one, whatever the order given', () => {
  const edits = [
    { at: AT(9), login: 'workampo-dev' },
    { at: AT(3), login: 'workampo-agents' },
    { at: AT(1), login: 'coderabbitai' },
  ]
  assert.deepEqual(state({ edits }).edited, { at: AT(3), login: 'workampo-agents' })
})

// The no-reaction rule: a tick 5 minutes old or more, nothing from CodeRabbit since.
const tick = (minutesAgo, more = []) => ({
  edited: { at: AT(minutesAgo), login: 'workampo-agents' },
  edits: [...more, { at: AT(minutesAgo), login: 'workampo-agents' }],
})
const quiet = (setup) =>
  isUnanswered({
    state: tick(6),
    check: {},
    comments: [box],
    reviews: [],
    trusted: TRUSTED,
    now: NOW,
    ...setup,
  })

test('isUnanswered: a tick 5 minutes ago or more with nothing since', () => {
  assert.equal(quiet({ state: tick(5) }), true)
  assert.equal(quiet({}), true)
  assert.equal(quiet({ state: tick(4.9) }), false)
  assert.equal(quiet({ state: { edited: null, edits: [] } }), false)
})

for (const [name, setup] of [
  ['a CodeRabbit check run started at the tick', { check: { startedAt: AT(6) } }],
  [
    'a CodeRabbit review with a body after it',
    { reviews: [{ user: CODERABBIT, body: 'x', submitted_at: AT(2) }] },
  ],
  [
    'a CodeRabbit comment after it',
    { comments: [box, { ...comment('Revisaré'), created_at: AT(2) }] },
  ],
  ['a CodeRabbit edit after it', { state: tick(6, [{ at: AT(1), login: 'coderabbitai' }]) }],
  [
    'a trusted request comment after it',
    {
      comments: [
        box,
        { ...comment('@coderabbitai review', { login: 'workampo-dev' }), created_at: AT(1) },
      ],
    },
  ],
])
  test(`isUnanswered: not with ${name}`, () => {
    assert.equal(quiet(setup), false)
  })

for (const [name, setup] of [
  ['a check run started before the tick', { check: { startedAt: AT(7) } }],
  [
    'an empty CodeRabbit review after it',
    { reviews: [{ user: CODERABBIT, body: '', submitted_at: AT(2) }] },
  ],
  [
    "a stranger's request after it",
    {
      comments: [
        box,
        { ...comment('@coderabbitai review', { login: 'stranger' }), created_at: AT(1) },
      ],
    },
  ],
])
  test(`isUnanswered: still unanswered with ${name}`, () => {
    assert.equal(quiet(setup), true)
  })
