import assert from 'node:assert/strict'
import { test } from 'node:test'
import { deploy, githubOutput } from '../deploy.mjs'
import { DEPLOYED, deploysOf, fakeIo, SHA } from '../deploy.test-support.mjs'

const OLDER = 'dddddddddddddddddddddddddddddddddddddddd'
// Staging already serves this SHA: its first run published it and failed afterwards.
const again = (options) => fakeIo({ deployed: SHA, affected: [], ...options })
const versionReads = (calls) => calls.filter((c) => ['versions', 'deployments'].includes(c.args[0]))

test('E4 a run started again after publishing finds what staging served before', async () => {
  // Published twice, and with a version that a changed secret left without a tag.
  const { io, calls } = again({ versions: [OLDER, DEPLOYED, undefined, SHA, SHA] })

  const result = await deploy({ env: 'stg', all: false }, io)

  assert.equal(result.previous, DEPLOYED)
  assert.deepEqual(deploysOf(calls), [])
  // The workflow runs the smoke because `from` is this same SHA.
  assert.equal(githubOutput(result), `deployed=false\nfrom=${SHA}\ncurrent=true\n`)
})

test('a version uploaded and never served is not the previous one', async () => {
  const { io } = again({ versions: [DEPLOYED, OLDER, SHA], neverServed: [OLDER] })

  const result = await deploy({ env: 'stg', all: false }, io)

  assert.equal(result.previous, DEPLOYED)
})

test('without a known previous version the deploy still ends well', async () => {
  for (const versions of [[SHA], ['v1', SHA], [], new Error('HTTP 502')]) {
    const { io } = again({ versions })
    assert.equal((await deploy({ env: 'stg', all: false }, io)).previous, '')
  }
})

test('any other run does not ask for the versions', async () => {
  for (const [env, options] of [
    ['prod', { deployed: SHA, affected: [] }],
    ['stg', { affected: [] }],
    ['stg', {}],
  ]) {
    const { io, calls } = fakeIo({ versions: [DEPLOYED, SHA], ...options })
    await deploy({ env, all: false }, io)
    assert.deepEqual(versionReads(calls), [])
  }
})
