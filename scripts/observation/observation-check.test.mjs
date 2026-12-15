// Over 300 lines: the tests of the five files of scripts/observation/, kept whole since a test file is not code.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { test } from 'node:test'
import { pendingDeploys } from './deploys.mjs'
import { NOTHING_DEPLOYED, retriesClose, successTime, verdictFor } from './observation-check.mjs'
import { buildComment, healthSignal, judge, sentrySignal, uptimeSignal } from './signals.mjs'
import { fetchJson, readHealth, readSentry, sentryQuery, uptimeRange } from './sources.mjs'
import { marker, observationAuthors, ticketAction, verdictStep } from './tickets.mjs'

const config = { github: { account: 'workampo-dev', agentsApp: { name: 'workampo-agents' } } }
const HEALTH = 'https://app.example.com/health'
const NOW = new Date('2026-11-20T12:00:00Z')
const deploy = {
  sha: 'bbb',
  deployedAt: '2026-11-19T10:00:00Z',
  from: 'aaa',
  newerShas: ['ccc'],
}
const upMonitor = {
  stat: 'ok',
  monitors: [{ url: `${HEALTH}/`, status: 2, custom_uptime_ranges: '100.000' }],
}

function signalsFor({
  sentry = { issues: [] },
  uptime = { response: upMonitor },
  health = { sha: 'bbb' },
} = {}) {
  return {
    sentry: sentrySignal(sentry, deploy.sha),
    uptime: uptimeSignal(uptime, HEALTH),
    health: healthSignal(health, { deploy, descends: (sha) => sha === 'ccc' }),
  }
}

test('a deployment marked as nothing deployed has no success time, so it opens no window', () => {
  const statuses = [
    { state: 'success', created_at: '2026-11-19T10:05:00Z' },
    { state: 'inactive', description: NOTHING_DEPLOYED, created_at: '2026-11-19T10:04:00Z' },
  ]
  assert.equal(successTime(statuses), null)
  const deploys = [
    { sha: 'aaa', createdAt: '2026-11-18T09:00:00Z', deployedAt: '2026-11-18T09:05:00Z' },
    { sha: 'zzz', createdAt: '2026-11-18T10:00:00Z', deployedAt: successTime(statuses) },
    { sha: 'bbb', createdAt: '2026-11-18T11:00:00Z', deployedAt: '2026-11-18T11:05:00Z' },
  ]
  // The marked run is neither judged nor the "from" of the next release.
  assert.deepEqual(
    pendingDeploys(deploys, NOW).map(({ sha, from }) => ({ sha, from })),
    [
      { sha: 'aaa', from: null },
      { sha: 'bbb', from: 'aaa' },
    ],
  )
})

test('deploy.yml marks a prod run that deployed nothing with the description the window skips', () => {
  const workflow = readFileSync(
    new URL('../../.github/workflows/deploy.yml', import.meta.url),
    'utf8',
  )
  assert.ok(workflow.includes(`description='${NOTHING_DEPLOYED}'`))
})

test('successTime takes the first success status', () => {
  const statuses = [
    { state: 'success', created_at: '2026-11-19T10:05:00Z' },
    { state: 'in_progress', created_at: '2026-11-19T10:00:00Z' },
    { state: 'success', created_at: '2026-11-19T10:01:00Z' },
  ]
  assert.equal(successTime(statuses), '2026-11-19T10:01:00Z')
  assert.equal(successTime([{ state: 'failure', created_at: '2026-11-19T10:00:00Z' }]), null)
})

test('pendingDeploys keeps windows older than 24 hours, with the previous SHA and newer ones', () => {
  const deploys = [
    { sha: 'ccc', createdAt: '2026-11-20T09:00:00Z', deployedAt: null },
    { sha: 'bbb', createdAt: '2026-11-19T09:58:00Z', deployedAt: '2026-11-19T10:00:00Z' },
    { sha: 'xxx', createdAt: '2026-11-18T08:00:00Z', deployedAt: null },
    { sha: 'aaa', createdAt: '2026-11-18T09:58:00Z', deployedAt: '2026-11-18T10:00:00Z' },
    { sha: 'aaa', createdAt: '2026-11-18T11:00:00Z', deployedAt: '2026-11-18T11:02:00Z' },
  ]
  assert.deepEqual(pendingDeploys(deploys, NOW), [
    {
      sha: 'aaa',
      deployedAt: '2026-11-18T10:00:00Z',
      from: null,
      newerShas: ['ccc', 'bbb', 'aaa'],
    },
    { sha: 'bbb', deployedAt: '2026-11-19T10:00:00Z', from: 'aaa', newerShas: ['ccc'] },
  ])
  assert.deepEqual(
    pendingDeploys(deploys, new Date('2026-11-20T09:59:00Z')).map((d) => d.sha),
    ['aaa'],
  )
})

test('a clean window gives the clean comment with the marker', () => {
  const signals = signalsFor()
  assert.equal(judge(signals), true)
  const body = buildComment(deploy, signals)
  assert.match(body, /^## Observation window clean\n/)
  assert.match(body, /- Window: 2026-11-19T10:00:00Z to 2026-11-20T10:00:00.000Z/)
  assert.match(body, /- Sentry: no new issues first seen in bbb in prod/)
  assert.match(body, /- \/health: prod serves bbb/)
  assert.ok(body.endsWith(marker('bbb')))
})

test('a new Sentry issue needs the person, listed without its title', () => {
  const issue = { shortId: 'API-1', permalink: 'https://x.sentry.io/issues/1/', title: 'secret' }
  const signals = signalsFor({ sentry: { issues: [issue] } })
  assert.equal(judge(signals), false)
  const body = buildComment(deploy, signals)
  assert.match(body, /^## Observation window: needs the person\n/)
  assert.match(body, /1 new issue\(s\) first seen in bbb: API-1 https:\/\/x.sentry.io\/issues\/1\//)
  assert.doesNotMatch(body, /secret/)
  assert.ok(body.endsWith(marker('bbb')))
})

test('a monitor down or below 99.9% uptime needs the person', () => {
  const down = { stat: 'ok', monitors: [{ url: HEALTH, status: 9, custom_uptime_ranges: '100' }] }
  const flaky = { stat: 'ok', monitors: [{ url: HEALTH, status: 2, custom_uptime_ranges: '99.5' }] }
  assert.equal(judge(signalsFor({ uptime: { response: down } })), false)
  assert.equal(judge(signalsFor({ uptime: { response: flaky } })), false)
  assert.equal(uptimeSignal({ response: { stat: 'ok', monitors: [] } }, HEALTH).ok, false)
})

test('a missing token is not checked and the window is not clean', () => {
  const signals = signalsFor({
    sentry: { missing: 'SENTRY_READ_TOKEN' },
    uptime: { missing: 'UPTIMEROBOT_READ_KEY' },
  })
  assert.equal(judge(signals), false)
  const body = buildComment(deploy, signals)
  assert.match(body, /- Sentry: not checked: SENTRY_READ_TOKEN is not set/)
  assert.match(body, /- UptimeRobot: not checked: UPTIMEROBOT_READ_KEY is not set/)
})

test('/health serving a newer release is fine; an older, rolled back or unknown SHA is not', () => {
  assert.equal(judge(signalsFor({ health: { sha: 'ccc' } })), true)
  const rollback = { ...deploy, newerShas: ['aaa'] }
  assert.equal(healthSignal({ sha: 'aaa' }, { deploy: rollback, descends: () => false }).ok, false)
  assert.equal(judge(signalsFor({ health: { sha: 'aaa' } })), false)
  assert.equal(judge(signalsFor({ health: { error: 'HTTP 503' } })), false)
})

const OPEN = { state: 'open', state_reason: null }
const needsPerson = (login, { type, sha = 'bbb' }) => ({
  user: { login, type },
  body: `## Observation window: needs the person\n${marker(sha)}`,
})

test('a marker from a trusted author marks the window as judged', () => {
  const authors = observationAuthors(config)
  const action = (comment) => ticketAction(OPEN, { comments: [comment], sha: 'bbb', authors })
  assert.equal(action(needsPerson('github-actions[bot]', { type: 'Bot' })), 'skip')
  assert.equal(action(needsPerson('workampo-agents[bot]', { type: 'Bot' })), 'skip')
  assert.equal(action(needsPerson('workampo-dev', { type: 'User' })), 'skip')
  assert.equal(action(needsPerson('github-actions[bot]', { type: 'Bot', sha: 'aaa' })), 'judge')
})

test('a marker from an untrusted author is ignored', () => {
  const authors = observationAuthors(config)
  const comments = [
    needsPerson('stranger', { type: 'User' }),
    needsPerson('github-actions[bot]', { type: 'User' }),
  ]
  assert.equal(ticketAction(OPEN, { comments, sha: 'bbb', authors }), 'judge')
})

test('a clean verdict on a ticket still open retries the close, unless reopened after it', () => {
  const authors = observationAuthors(config)
  const clean = {
    user: { login: 'github-actions[bot]', type: 'Bot' },
    body: buildComment(deploy, signalsFor()),
    created_at: '2026-11-20T10:30:00Z',
  }
  const REOPENED = { state: 'open', state_reason: 'reopened' }
  const reopenedAt = (created_at) => [{ event: 'reopened', created_at }]
  assert.equal(ticketAction(OPEN, { comments: [clean], sha: 'bbb', authors }), 'close')
  assert.equal(
    ticketAction(REOPENED, {
      comments: [clean],
      sha: 'bbb',
      authors,
      events: reopenedAt('2026-11-20T11:00:00Z'),
    }),
    'skip',
  )
  assert.equal(
    ticketAction(REOPENED, {
      comments: [clean],
      sha: 'bbb',
      authors,
      events: reopenedAt('2026-11-20T09:00:00Z'),
    }),
    'close',
  )
})

test('a later verdict needing the person stops the retried close of a clean one', () => {
  const authors = observationAuthors(config)
  const clean = {
    user: { login: 'github-actions[bot]', type: 'Bot' },
    body: buildComment(deploy, signalsFor()),
    created_at: '2026-11-20T10:30:00Z',
  }
  const later = {
    ...needsPerson('github-actions[bot]', { type: 'Bot', sha: 'ccc' }),
    created_at: '2026-11-21T10:30:00Z',
  }
  const earlier = { ...later, created_at: '2026-11-19T10:30:00Z' }
  assert.equal(ticketAction(OPEN, { comments: [clean, later], sha: 'bbb', authors }), 'skip')
  assert.equal(ticketAction(OPEN, { comments: [earlier, clean], sha: 'bbb', authors }), 'close')
})

// ADR-0092: tickets close on staging, so a prod batch window judges closed tickets too.
const CLOSED = { state: 'closed', state_reason: 'completed' }

test('a closed ticket with no trusted verdict for the SHA is judged', () => {
  const authors = observationAuthors(config)
  const judgeOf = (comments) => ticketAction(CLOSED, { comments, sha: 'bbb', authors })
  assert.equal(judgeOf([]), 'judge')
  assert.equal(judgeOf([needsPerson('github-actions[bot]', { type: 'Bot', sha: 'aaa' })]), 'judge')
  assert.equal(judgeOf([needsPerson('stranger', { type: 'User' })]), 'judge')
  assert.equal(
    ticketAction({ state: 'closed', state_reason: null }, { comments: [], sha: 'bbb', authors }),
    'judge',
  )
})

test('a closed ticket with a verdict for the SHA is skipped, never closed or reopened', () => {
  const authors = observationAuthors(config)
  const clean = {
    user: { login: 'github-actions[bot]', type: 'Bot' },
    body: buildComment(deploy, signalsFor()),
    created_at: '2026-11-20T10:30:00Z',
  }
  const dirty = {
    ...needsPerson('github-actions[bot]', { type: 'Bot' }),
    created_at: '2026-11-20T10:30:00Z',
  }
  for (const comments of [[clean], [dirty]]) {
    assert.equal(ticketAction(CLOSED, { comments, sha: 'bbb', authors }), 'skip')
    // A reopen before the verdict does not make a closed ticket closable again.
    const events = [{ event: 'reopened', created_at: '2026-11-20T09:00:00Z' }]
    assert.equal(ticketAction(CLOSED, { comments, sha: 'bbb', authors, events }), 'skip')
  }
})

test('the verdict closes only a ticket still open on the read just before acting', () => {
  const judged = (issue) => ({ issue, action: 'judge' })
  assert.equal(verdictStep(judged(OPEN), true), 'close')
  // Open when the window was read, closed by the person meanwhile: commented, never closed again.
  assert.equal(verdictStep(judged(CLOSED), true), 'comment')
  assert.equal(verdictStep(judged(OPEN), false), 'comment')
  assert.equal(verdictStep({ issue: OPEN, action: 'skip' }, true), 'skip')
  assert.equal(verdictStep({ issue: OPEN, action: 'close' }, true), 'skip')
})

test('a window that is not clean says a failure is a new bug ticket (ADR-0092)', () => {
  const body = buildComment(deploy, signalsFor({ health: { error: 'HTTP 503' } }))
  assert.match(body, /^## Observation window: needs the person\n/)
  assert.match(body, /ADR-0092/)
  assert.match(body, /new bug ticket/i)
  assert.ok(body.endsWith(marker('bbb')))
})

test('Sentry and UptimeRobot read the deploy window, not one relative to the run', () => {
  const query = sentryQuery(deploy)
  assert.equal(query.get('query'), 'firstRelease:bbb')
  assert.equal(query.get('start'), '2026-11-19T10:00:00.000Z')
  assert.equal(query.get('end'), '2026-11-20T10:00:00.000Z')
  assert.equal(query.has('statsPeriod'), false)
  assert.equal(uptimeRange(deploy), '1795082400_1795168800')
})

test('an UptimeRobot error never puts request data in the public comment', () => {
  const key = ['ur', 'secret', 'value'].join('-')
  const result = { response: { stat: 'fail', error: { type: 'invalid_parameter', value: key } } }
  const signal = uptimeSignal(result, HEALTH)
  assert.equal(signal.ok, false)
  assert.ok(!signal.text.includes(key))
  assert.match(signal.text, /invalid_parameter/)
})

async function redirectingServer(fn) {
  const hits = []
  const server = createServer((req, res) => {
    hits.push(req.url)
    if (req.url === '/') res.writeHead(302, { Location: '/other' }).end()
    else res.writeHead(200, { 'Content-Type': 'application/json' }).end('{"sha":"bbb"}')
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  try {
    return { result: await fn(`http://127.0.0.1:${server.address().port}/`), hits }
  } finally {
    server.close()
  }
}

test('fetchJson does not follow a redirect', async () => {
  const { result, hits } = await redirectingServer((url) => fetchJson(url, { method: 'POST' }))
  assert.deepEqual(result, { error: 'request failed' })
  assert.deepEqual(hits, ['/'])
})

test('readHealth follows a redirect', async () => {
  const { result, hits } = await redirectingServer(readHealth)
  assert.deepEqual(result, { sha: 'bbb' })
  assert.deepEqual(hits, ['/', '/other'])
})

async function readHealthOf(body) {
  const server = createServer((_, res) =>
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(body),
  )
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  try {
    return await readHealth(`http://127.0.0.1:${server.address().port}/`)
  } finally {
    server.close()
  }
}

test('readHealth reports a JSON body without a usable sha as "no sha in the body"', async () => {
  for (const body of ['null', '{}', '{"sha":42}', '"ok"', '{"sha":""}', '{"sha":"  "}'])
    assert.deepEqual(await readHealthOf(body), { error: 'no sha in the body' }, body)
})

test('readHealth reports a body that is not JSON as a read error, not as a missing sha', async () => {
  const result = await readHealthOf('not json')
  assert.ok(result.error && result.error !== 'no sha in the body', JSON.stringify(result))
})

test('a prod environment with no events in Sentry has no new issues; a 404 without it is an error', async () => {
  const env = { SENTRY_READ_TOKEN: 't', SENTRY_ORG: 'o' }
  const fake = (...responses) => {
    const urls = []
    return {
      urls,
      get: async (url) => {
        urls.push(url)
        return responses.shift()
      },
    }
  }

  const noEnv = fake({ error: 'HTTP 404' }, { body: [{ shortId: 'X-1' }] })
  assert.deepEqual(await readSentry(env, { deploy, get: noEnv.get }), { issues: [] })
  assert.ok(noEnv.urls[0].includes('environment=prod'))
  assert.ok(!noEnv.urls[1].includes('environment='))

  const badOrg = fake({ error: 'HTTP 404' }, { error: 'HTTP 404' })
  assert.deepEqual(await readSentry(env, { deploy, get: badOrg.get }), { error: 'HTTP 404' })

  const down = fake({ error: 'HTTP 500' })
  assert.deepEqual(await readSentry(env, { deploy, get: down.get }), { error: 'HTTP 500' })
  assert.equal(down.urls.length, 1)
})

// A ticket with more PRs to come (label pr:more): the window judged one of its PRs, not the ticket.
test('a clean window on a pr:more ticket says it stays open and is never closed, then or later', () => {
  const MORE = { ...OPEN, labels: [{ name: 'pr:more' }] }
  const { step, body } = verdictFor(
    { issue: MORE, action: 'judge' },
    { deploy, signals: signalsFor() },
  )
  assert.equal(step, 'comment')
  assert.doesNotMatch(body, /Closing/)
  assert.match(body, /stays open: more PRs to come/)
  assert.ok(body.endsWith(marker('bbb')))
  const verdict = { user: { login: 'github-actions[bot]', type: 'Bot' }, body }
  const comments = [{ ...verdict, created_at: '2026-11-20T10:30:00Z' }]
  // Not even once the label is gone: that window judged a part, not the last PR.
  const authors = observationAuthors(config)
  assert.equal(ticketAction(OPEN, { comments, sha: 'bbb', authors }), 'skip')
  assert.equal(retriesClose({ issue: MORE, action: 'close' }), false)
  assert.equal(retriesClose({ issue: OPEN, action: 'close' }), true)
  assert.equal(retriesClose({ issue: OPEN, action: 'skip' }), false)
})

test('without pr:more a clean window closes as always; a window not clean only comments', () => {
  const clean = verdictFor({ issue: OPEN, action: 'judge' }, { deploy, signals: signalsFor() })
  assert.deepEqual(clean, { step: 'close', body: buildComment(deploy, signalsFor()) })
  const MORE = { ...OPEN, labels: [{ name: 'pr:more' }] }
  const signals = signalsFor({ health: { error: 'HTTP 503' } })
  const failing = verdictFor({ issue: MORE, action: 'judge' }, { deploy, signals })
  assert.deepEqual(failing, { step: 'comment', body: buildComment(deploy, signals) })
})
