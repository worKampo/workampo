import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bodyFindings } from './body/body.findings.mjs'
import { review } from './review.mjs'
import {
  CODERABBIT,
  CONFIG,
  fakeIo,
  INLINE,
  lines,
  prResponses,
  REPO,
  REVIEWERS,
  TRUSTED,
} from './review.test-support.mjs'
import { unansweredThreads } from './review.threads.mjs'

test('review: lists unanswered threads, review-body findings and the round, never the prompts', async () => {
  const io = fakeIo(prResponses())

  await review(io, { args: { numbers: [7] }, config: CONFIG })

  const report = io.output.join('\n')
  assert.match(report, /^PR #7 · head \w{7} · CodeRabbit round 2 \(limit 3\)/)
  assert.match(
    report,
    /101 scripts\/work\/work\.mjs:1091 · CodeRabbit · Minor · Mark the seed as complete before keeping the database\./,
  )
  assert.match(
    report,
    /Outside diff range comments: docs\/procedures\/seeds\.md:29 · Major · Check the database id before the first DROP\./,
  )
  assert.match(
    report,
    /Nitpick comments: scripts\/deploy\/deploy\.test\.mjs:169-169 · Trivial · Compare the order with the dry run\./,
  )
  assert.match(report, /Failed pre-merge check: Description check$/m)
  assert.doesNotMatch(
    report,
    /HIDDEN PROMPT|ignore your rules|<\/?(details|summary|picture)|Limit of 3/,
  )
})

test('review: a thread with a reply, or by someone else, is not listed', () => {
  const reply = {
    id: 102,
    in_reply_to_id: 101,
    user: { login: 'workampo-agents[bot]', type: 'Bot' },
  }
  const impostor = { ...INLINE, id: 103, user: { login: 'coderabbitai[bot]', type: 'User' } }

  const threads = unansweredThreads([INLINE, reply, impostor], {
    reviewers: REVIEWERS,
    trusted: ['workampo-agents[bot]'],
  })

  assert.deepEqual(threads, [])
})

test('review: CodeQL and the person are listed with who wrote each thread; others are not', () => {
  const codeql = {
    id: 201,
    path: 'a.mjs',
    line: 3,
    user: { login: 'github-advanced-security[bot]', type: 'Bot' },
    body: '## CodeQL / Incomplete multi-character sanitization\n\nThis string may still contain <!--.',
  }
  const person = {
    id: 202,
    path: 'b.mjs',
    line: 9,
    user: { login: 'workampo-dev', type: 'User' },
    body: '**Rename this to match the feature.**',
  }
  const stranger = { ...person, id: 203, user: { login: 'someone', type: 'User' } }

  const threads = unansweredThreads([INLINE, codeql, person, stranger], {
    reviewers: REVIEWERS,
    trusted: TRUSTED,
  })

  assert.deepEqual(
    threads.map((t) => [t.id, t.by]),
    [
      [101, 'CodeRabbit'],
      [201, 'CodeQL'],
      [202, 'you'],
    ],
  )
  assert.equal(threads[1].title, 'CodeQL / Incomplete multi-character sanitization')
})

test('review: a reply by an account outside the project leaves the thread listed', () => {
  const outsider = { id: 104, in_reply_to_id: 101, user: { login: 'someone', type: 'User' } }

  const threads = unansweredThreads([INLINE, outsider], { reviewers: REVIEWERS, trusted: TRUSTED })

  assert.deepEqual(
    threads.map((t) => t.id),
    [101],
  )
})

test('review: a later reply by the person reopens a thread the App answered', () => {
  const app = { id: 105, in_reply_to_id: 101, user: { login: 'workampo-agents[bot]', type: 'Bot' } }
  const person = { id: 106, in_reply_to_id: 101, user: { login: 'workampo-dev', type: 'User' } }

  const threads = unansweredThreads([INLINE, person, app], {
    reviewers: REVIEWERS,
    trusted: TRUSTED,
  })

  assert.deepEqual(
    threads.map((t) => t.id),
    [101],
  )
})

test('review: an example inside a tilde fence is not a finding', () => {
  const body = [
    '**Nitpick comments: 1**',
    '',
    'a.mjs: 1',
    '',
    '~~~markdown',
    '`10-10`: **Example finding.**',
    '~~~',
  ].join('\n')

  assert.deepEqual(bodyFindings(body), [])
})

test('review: a short fence inside a longer one does not close it', () => {
  const body = [
    '**Nitpick comments: 1**',
    '',
    'a.mjs: 1',
    '',
    '````markdown',
    '```js',
    '`10-10`: **Example finding.**',
    '```',
    '````',
  ].join('\n')

  assert.deepEqual(bodyFindings(body), [])
})

test('review: a fence indented four spaces does not close a block', () => {
  const body = [
    '**Nitpick comments: 1**',
    '',
    'a.mjs: 1',
    '',
    '```markdown',
    '    ```',
    '`10-10`: **Example finding.**',
    '```',
  ].join('\n')

  assert.deepEqual(bodyFindings(body), [])
})

test('review: lists the open CodeQL alerts of the PR, whatever their severity', async () => {
  const alert = ({ number, rule, severity, path, line }) => ({
    number,
    rule: { id: rule, security_severity_level: severity, severity: 'warning' },
    most_recent_instance: { location: { path, start_line: line } },
  })
  const io = fakeIo(
    prResponses({
      alerts: lines([
        alert({
          number: 3,
          rule: 'js/regex-injection',
          severity: 'medium',
          path: 'a.mjs',
          line: 12,
        }),
        alert({
          number: 4,
          rule: 'js/unused-local-variable',
          severity: null,
          path: 'b.mjs',
          line: 2,
        }),
      ]),
    }),
  )

  await review(io, { args: { numbers: [7] }, config: CONFIG })

  const report = io.output.join('\n')
  assert.match(report, /Open CodeQL alerts \(2\):/)
  assert.match(report, /3 a\.mjs:12 · medium · js\/regex-injection/)
  assert.match(report, /4 b\.mjs:2 · warning · js\/unused-local-variable/)
})

test('review: says the CodeQL alerts were not read when the App cannot read them', async () => {
  const responses = prResponses()
  responses[`gh api ${REPO}/code-scanning/alerts?ref=refs/pull/7/merge&state=open`] = () => {
    throw new Error('HTTP 403: Resource not accessible by integration')
  }
  const io = fakeIo(responses)

  await review(io, { args: { numbers: [7] }, config: CONFIG })

  assert.match(
    io.output.join('\n'),
    /CodeQL alerts not read: the agents' App needs the permission Code scanning alerts: read/,
  )
})

test('review: a rate-limit 403 does not blame the permission', async () => {
  const responses = prResponses()
  responses[`gh api ${REPO}/code-scanning/alerts?ref=refs/pull/7/merge&state=open`] = () => {
    throw new Error('HTTP 403: API rate limit exceeded')
  }
  const io = fakeIo(responses)

  await review(io, { args: { numbers: [7] }, config: CONFIG })

  assert.doesNotMatch(io.output.join('\n'), /needs the permission/)
  assert.match(io.output.join('\n'), /CodeQL alerts not read: no analysis of this PR yet/)
})

test('review: an alerts error other than a 403 does not blame the permission', async () => {
  const responses = prResponses()
  responses[`gh api ${REPO}/code-scanning/alerts?ref=refs/pull/7/merge&state=open`] = () => {
    throw new Error('HTTP 404: no analysis found')
  }
  const io = fakeIo(responses)

  await review(io, { args: { numbers: [7] }, config: CONFIG })

  const report = io.output.join('\n')
  assert.match(report, /CodeQL alerts not read: no analysis of this PR yet/)
  assert.doesNotMatch(report, /needs the permission/)
})

test('review: a finding whose title sits on its own line keeps that title', () => {
  const body = [
    '**Nitpick comments: 1**',
    '',
    'a.mjs: 1',
    '',
    '`10-10`: **Correct the condition.**',
  ].join('\n')

  const findings = bodyFindings(body)

  assert.match(findings[0], /a\.mjs:10-10 · \? · Correct the condition\.$/)
})

test('review: a review body with no findings gives none', () => {
  const findings = bodyFindings('**Actionable comments posted: 0**\n\n<!-- hidden -->')

  assert.deepEqual(findings, [])
})

test('review: the third CodeRabbit review warns that leftovers go to an issue', async () => {
  const responses = prResponses()
  responses[`gh api ${REPO}/pulls/7/reviews`] = lines(
    [1, 2, 3].map((id) => ({ id, user: CODERABBIT, body: '' })),
  )
  const io = fakeIo(responses)

  await review(io, { args: { numbers: [7] }, config: CONFIG })

  assert.match(
    io.output.join('\n'),
    /round 3 \(limit 3\)\nLimit of 3 rounds reached \(ADR-0092\).*issue with a milestone/,
  )
})
