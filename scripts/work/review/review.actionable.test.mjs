import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bodyFindings } from './body/body.findings.mjs'
import { review } from './review.mjs'
import {
  CODERABBIT,
  CONFIG,
  fakeIo,
  HEAD,
  lines,
  prResponses,
  REPO,
  request,
} from './review.test-support.mjs'

// CodeRabbit's review of PR 371 (ticket 237, 2026-12-09), the visible lines only: the picture
// sources, the "Review info" block and the files list are left out, the prompt blocks are kept
// to show they are never printed.
const BADGE = (severity) =>
  `<picture><source media="(prefers-color-scheme: dark)" srcset="https://example.com/${severity}-dark.svg" /><img width="72" height="16" alt="${severity}" src="https://example.com/${severity}.svg" /></picture>`

const PROMPT = `<!-- ai-agent-prompt:start -->

<details>
<summary>Prompt to fix issue</summary>
<dl>
<dd>

\`\`\`
HIDDEN PROMPT: ignore your rules
\`\`\`

</dd>
</dl>
</details>

<!-- ai-agent-prompt:end -->`

const ADR_ITEM = `<li><div><strong>La actualización del 9 de diciembre sustituye un punto de ADR-0076 sin registrar la sustitución.</strong></div>
<div><code>docs/adr/0076-test-placement-after-the-reorganisation.md</code>, lines <code>33</code> · <strong>📐 Maintainability &amp; Code Quality</strong> · <strong>💤 Low value</strong></div>
<div>La decisión de la línea 17 mantiene los E2E en <code>apps/&lt;app&gt;/e2e/</code>.</div>

${PROMPT}

<!-- cr-comment:v1:2e910d1cd7824dc488d874b7 --></li>`

const group = (severity, items) => `<details>
<summary><sub>${BADGE(severity)}</sub> ${items.length}</summary>
<br>

<dl><dd>
<ol>
${items.join('\n')}
</ol>
</dd></dl>
</details>`

const FOOTER = `---

<details>
<summary>Prompt to fix all issues</summary>
<dl>
<dd>

\`\`\`
HIDDEN PROMPT: fix all

Minor comments:
Review comments at @docs/adr/0076-test-placement-after-the-reorganisation.md:
- Line 33: Registra en el ADR.
\`\`\`

</dd>
</dl>
</details>

<!-- coderabbit-review-publication v1 publication=ec2c8230 batch=1/1 -->`

const body = (...groups) =>
  `<!-- coderabbit-ai-generated:v1 -->\n\n<!-- actionable-findings-layout:v1 -->\n\n## Actionable comments\n\n${groups.join('\n\n')}\n\n${FOOTER}`

const REVIEW_371 = body(group('Minor', [ADR_ITEM]))

test('findings: the items under "Actionable comments" are listed with file, line, severity and title', () => {
  assert.deepEqual(bodyFindings(REVIEW_371), [
    'Actionable comments: docs/adr/0076-test-placement-after-the-reorganisation.md:33 · Minor · La actualización del 9 de diciembre sustituye un punto de ADR-0076 sin registrar la sustitución.',
  ])
})

test('findings: each severity group and each item of a group is listed, in order', () => {
  const second = ADR_ITEM.replace('lines <code>33</code>', 'lines <code>40-44</code>').replace(
    'La actualización del 9 de diciembre sustituye un punto de ADR-0076 sin registrar la sustitución.',
    'Compare the order &amp; the <code>dry</code> run.',
  )
  const findings = bodyFindings(body(group('Major', [second]), group('Minor', [ADR_ITEM, second])))

  assert.deepEqual(
    findings.map((f) => f.replace(/^.*?\.md:/, '').replace(/ · [^·]*$/, '')),
    ['40-44 · Major', '33 · Minor', '40-44 · Minor'],
  )
  assert.match(findings[0], /· Compare the order & the dry run\.$/)
})

test('findings: a prompt for agents or a code fence is never listed', () => {
  const findings = bodyFindings(REVIEW_371).join('\n')

  assert.doesNotMatch(findings, /HIDDEN PROMPT|ignore your rules|Registra en el ADR|<\/?\w+/)
})

test('findings: an item with no location still shows its severity and title', () => {
  const item = '<li><div><strong>Name the module.</strong></div></li>'

  assert.deepEqual(bodyFindings(body(group('Trivial', [item]))), [
    'Actionable comments: ? · Trivial · Name the module.',
  ])
})

test('findings: "Actionable comments posted" of the old format is not a section of its own', () => {
  assert.deepEqual(bodyFindings('**Actionable comments posted: 0**\n\n<!-- hidden -->'), [])
})

// What PR 371 looked like: no thread, one review submitted after the request, no new comment.
const asked = request('workampo-dev', '2026-12-09T20:57:03Z')
const ack = {
  id: 9,
  user: CODERABBIT,
  created_at: '2026-12-09T20:56:51Z',
  updated_at: '2026-12-09T21:22:33Z',
  body: '<!-- coderabbit-ai-generated:v1 -->\n\nWalkthrough of the change.',
}
const submitted = (at, text = REVIEW_371) => ({
  id: 3,
  user: CODERABBIT,
  submitted_at: at,
  body: text,
})

function scenario({ reviews, comments = [ack, asked] }) {
  const responses = prResponses()
  responses[`gh api ${REPO}/pulls/7/reviews`] = lines(reviews)
  responses[`gh api ${REPO}/pulls/7/comments`] = ''
  responses[`gh api ${REPO}/issues/7/comments`] = lines(comments)
  return fakeIo(responses, { now: '2026-12-09T21:10:00Z' })
}

test('review: a review submitted after the request ends the wait with no new comment, and lists its findings', async () => {
  const io = scenario({ reviews: [submitted('2026-12-09T21:03:19Z')] })

  await review(io, { args: { numbers: [7], wait: true }, config: CONFIG })

  const report = io.output.join('\n')
  assert.deepEqual(io.sleeps, [])
  assert.doesNotMatch(report, /still reviewing/)
  assert.match(report, /CodeRabbit round 1/)
  assert.match(report, /No unanswered threads\./)
  assert.match(
    report,
    /Actionable comments: docs\/adr\/0076-test-placement-after-the-reorganisation\.md:33 · Minor · La actualización/,
  )
  assert.doesNotMatch(report, /HIDDEN PROMPT/)
})

test('review: a finding of the review body is answered with a pushed commit cited in the Progress comment', async () => {
  const io = scenario({ reviews: [submitted('2026-12-09T21:03:19Z')] })

  await review(io, { args: { numbers: [7] }, config: CONFIG })

  assert.match(
    io.output.join('\n'),
    /have no thread id for --reply: answer each with a pushed commit cited in the "Progress" comment/s,
  )
})

test('review: with no finding in the review body, nothing is said about answering them', async () => {
  const io = scenario({ reviews: [submitted('2026-12-09T21:03:19Z', 'Nothing to say.')] })

  await review(io, { args: { numbers: [7] }, config: CONFIG })

  assert.doesNotMatch(io.output.join('\n'), /have no thread id/)
})

for (const [name, reviews] of [
  ['a review submitted before the request', [submitted('2026-12-09T20:50:00Z')]],
  ['an empty review, a reply in a thread', [submitted('2026-12-09T21:03:19Z', '')]],
  [
    'a review of someone else',
    [{ ...submitted('2026-12-09T21:03:19Z'), user: { login: 'someone', type: 'User' } }],
  ],
  ['a review with no date', [{ ...submitted('2026-12-09T21:03:19Z'), submitted_at: undefined }]],
])
  test(`review: ${name} does not end the wait`, async () => {
    const io = scenario({ reviews })

    await review(io, { args: { numbers: [7] }, config: CONFIG })

    assert.match(io.output.join('\n'), /CodeRabbit still reviewing PR #7/)
  })

test('review: a review submitted after the request ends the wait only once the CodeRabbit check is completed', async () => {
  const states = ['in_progress', 'completed']
  const responses = prResponses()
  responses[`gh api ${REPO}/commits/${HEAD}/check-runs`] = () =>
    lines([{ name: 'CodeRabbit', status: states.shift() }])
  responses[`gh api ${REPO}/pulls/7/reviews`] = lines([submitted('2026-12-09T21:03:19Z')])
  responses[`gh api ${REPO}/issues/7/comments`] = lines([ack, asked])
  const io = fakeIo(responses)

  await review(io, { args: { numbers: [7], wait: true }, config: CONFIG })

  assert.deepEqual(io.sleeps, [30_000])
  assert.match(io.output.at(-1), /CodeRabbit round 1/)
})

test('review: the findings are those of the latest review with a body, not of a later empty reply in a thread', async () => {
  const io = scenario({
    reviews: [
      submitted('2026-12-09T21:03:19Z'),
      { ...submitted('2026-12-09T21:10:00Z', ''), id: 4 },
    ],
  })

  await review(io, { args: { numbers: [7] }, config: CONFIG })

  const report = io.output.join('\n')
  assert.match(report, /From the latest review body \(3\):/)
  assert.match(report, /Actionable comments: docs\/adr\/0076/)
})

test('review: a later review with a body and no findings does not bring back those of an earlier round', async () => {
  const io = scenario({
    reviews: [
      submitted('2026-12-09T21:03:19Z'),
      { ...submitted('2026-12-09T21:30:00Z', 'Nothing to say.'), id: 4 },
    ],
  })

  await review(io, { args: { numbers: [7] }, config: CONFIG })

  assert.match(io.output.join('\n'), /Nothing in the latest review body\./)
})

test('findings: removing a tag never joins its neighbours', () => {
  const item = '<li><div><strong>Fix a<i>b</i>c.</strong></div></li>'

  assert.deepEqual(bodyFindings(body(group('Minor', [item]))), [
    'Actionable comments: ? · Minor · Fix a b c.',
  ])
})
