// The reads of the sources: redirects, /health bodies and Sentry's 404.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { test } from 'node:test'
import { fetchJson, readHealth, readSentry } from './observation-check.sources.mjs'

const deploy = {
  sha: 'bbb',
  deployedAt: '2026-11-19T10:00:00Z',
  from: 'aaa',
  newerShas: ['ccc'],
}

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
