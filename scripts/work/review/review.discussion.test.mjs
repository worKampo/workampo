import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bodyFindings } from './body/body.findings.mjs'
import { review } from './review.mjs'
import {
  CODERABBIT,
  CONFIG,
  fakeIo,
  lines,
  prResponses,
  REPO,
  request,
} from './review.test-support.mjs'

// CodeRabbit's review 6278022696 of PR 374 (ticket 330, 2026-12-10), the visible lines only: the
// layout marked `actionable-findings-layout:v1`, the title as the text of a link to the inline
// thread, the place as `path:a–b` (en dash). The picture sources, the long blob URLs and the
// "Prompt to fix all issues" block are shortened or left out.
const BADGE = (severity) =>
  `<picture><img width="72" height="16" alt="${severity}" src="https://example.com/${severity}.svg" /></picture>`
const BLOB = 'https://github.com/worKampo/workampo/blob/088f5bd/docs/adr'

const item = ({ title, thread, place, anchor }) =>
  `<li><!-- actionable-inline:9a7e71 -->${
    thread
      ? `<a href="https://github.com/worKampo/workampo/pull/374#discussion_r${thread}">${title}</a>`
      : title
  } (<a href="${BLOB}/${anchor}"><code>${place}</code></a>)</li>`

const group = (severity, items) => `<details>
<summary><sub>${BADGE(severity)}</sub> ${items.length}</summary>
<br>

<dl><dd>
<ol>
${items.join('\n')}
</ol>
</dd></dl>
</details>`

const THREADS = [
  item({
    title: 'El evento de cambio de rol puede quedar en una base distinta de su cambio.',
    thread: 4870869073,
    place: 'docs/adr/0089-module-seams.md:49–50',
    anchor: '0089-module-seams.md#L49-L50',
  }),
  item({
    title: 'Limita la comprobación de prefijos a <code>DB_GLOBAL</code>.',
    thread: 4870869087,
    place: 'docs/adr/0089-module-seams.md:71',
    anchor: '0089-module-seams.md#L71-L71',
  }),
]

const NO_THREAD = item({
  title: 'Dos módulos pueden declarar el mismo namespace.',
  place: 'docs/adr/0089-module-seams.md:39–40',
  anchor: '0089-module-seams.md#L39-L40',
})

const FOOTER = `---

<!-- autofix_checkbox_start -->
- [ ] Ask CodeRabbit to fix comments on this review
<!-- autofix_checkbox_end -->

<details>
<summary>Prompt to fix all issues</summary>
<dl>
<dd>

\`\`\`
HIDDEN PROMPT: fix all
\`\`\`

</dd>
</dl>
</details>`

const body = (...groups) =>
  `<!-- coderabbit-ai-generated:v1 -->\n\n<!-- actionable-findings-layout:v1 -->\n\n## Actionable comments\n\n${groups.join('\n\n')}\n\n${FOOTER}`

test('findings: an item that links to an inline thread is not a body finding', () => {
  assert.deepEqual(
    bodyFindings(body(group('Major', [THREADS[0]]), group('Minor', [THREADS[1]]))),
    [],
  )
})

test('findings: an item with no thread link shows its place and its title, the place as path:a-b', () => {
  assert.deepEqual(bodyFindings(body(group('Minor', [THREADS[0], NO_THREAD]))), [
    'Actionable comments: docs/adr/0089-module-seams.md:39-40 · Minor · Dos módulos pueden declarar el mismo namespace.',
  ])
})

test('findings: the title of an item with no thread link is the text of its first link', () => {
  const linked = item({
    title: '<a href="https://example.com/why">Limita los prefijos a <code>DB_GLOBAL</code>.</a>',
    place: 'docs/adr/README.md:20',
    anchor: 'README.md#L20-L20',
  })

  assert.deepEqual(bodyFindings(body(group('Minor', [linked]))), [
    'Actionable comments: docs/adr/README.md:20 · Minor · Limita los prefijos a DB_GLOBAL.',
  ])
})

test('findings: the older layout still shows its bold title and its "lines" place', () => {
  const old =
    '<li><div><strong>Name the module.</strong></div><div><code>docs/a.md</code>, lines <code>40-44</code> · <strong>Low</strong></div></li>'

  assert.deepEqual(bodyFindings(body(group('Major', [old]))), [
    'Actionable comments: docs/a.md:40-44 · Major · Name the module.',
  ])
})

const asked = request('workampo-dev', '2026-12-10T10:00:00Z')
const thread = (id) => ({
  id,
  user: CODERABBIT,
  path: 'docs/adr/0089-module-seams.md',
  line: 49,
  body: `**Minor** · **Names the module.**`,
})
const appReply = (id, root) => ({
  id,
  in_reply_to_id: root,
  user: { login: 'workampo-agents[bot]', type: 'Bot' },
  body: 'Done in abc1234.',
})

function scenario(text, comments) {
  const responses = prResponses()
  responses[`gh api ${REPO}/pulls/7/reviews`] = lines([
    { id: 3, user: CODERABBIT, submitted_at: '2026-12-10T10:05:00Z', body: text },
  ])
  responses[`gh api ${REPO}/pulls/7/comments`] = lines(comments)
  responses[`gh api ${REPO}/issues/7/comments`] = lines([asked])
  return fakeIo(responses)
}

test('review: threads answered with the commit leave nothing to answer, though the body links to them', async () => {
  const io = scenario(body(group('Major', THREADS)), [
    thread(4870869073),
    thread(4870869087),
    appReply(4870869100, 4870869073),
    appReply(4870869101, 4870869087),
  ])

  await review(io, { args: { numbers: [7] }, config: CONFIG })

  const report = io.output.join('\n')
  assert.match(report, /No unanswered threads\./)
  assert.match(report, /Nothing in the latest review body\./)
  assert.doesNotMatch(report, /no thread id/)
})

test('review: only the items with no thread are listed as having no thread id', async () => {
  const io = scenario(body(group('Major', [...THREADS, NO_THREAD])), [thread(4870869073)])

  await review(io, { args: { numbers: [7] }, config: CONFIG })

  const report = io.output.join('\n')
  assert.match(report, /Unanswered threads \(1\):/)
  assert.match(report, /39-40 · Major · Dos módulos/)
  assert.equal(report.match(/Actionable comments:/g).length, 1)
  assert.match(report, /no thread id/)
})

test('review: a #finding- item stays listed unless a reviewer comment holds its title', async () => {
  const finding =
    '<li><a href="https://app.coderabbit.ai/x#finding-abc123">Check the copy first.</a></li>'
  const withTitle = (user) => ({ ...thread(4870869200), user, body: '**Check the copy first.**' })
  const stranger = { login: 'someone', type: 'User' }
  for (const [comments, listed] of [
    [[withTitle(stranger)], true],
    [[withTitle(CODERABBIT)], false],
  ]) {
    const io = scenario(body(group('Major', [finding])), comments)
    await review(io, { args: { numbers: [7] }, config: CONFIG })
    assert.equal(/Major · Check the copy first\./.test(io.output.join('\n')), listed)
  }
})
