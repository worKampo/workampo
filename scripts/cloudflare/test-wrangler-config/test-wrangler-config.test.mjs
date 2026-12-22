import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { testWranglerConfig, writeTestWranglerConfig } from './test-wrangler-config.mjs'

const config = {
  $schema: '../../node_modules/wrangler/config-schema.json',
  name: 'app-local',
  main: 'src/index.ts',
  assets: { directory: '../web/dist', not_found_handling: 'single-page-application' },
  d1_databases: [{ binding: 'DB_GLOBAL', database_id: 'local-global', migrations_dir: '../../db' }],
  kv_namespaces: [{ binding: 'LANDINGS', id: 'local-landings' }],
  queues: {
    producers: [{ binding: 'COPIES', queue: 'copies-local' }],
    consumers: [{ queue: 'copies-local', max_retries: 3, dead_letter_queue: 'copies-dlq-local' }],
  },
  env: { stg: { name: 'app-stg' } },
}

test('keeps the producers and drops the consumers, the environments and the schema', () => {
  const dir = resolve('/repo/apps/api')
  const result = testWranglerConfig(config, dir)
  assert.deepEqual(result.queues, { producers: config.queues.producers })
  assert.equal('env' in result, false)
  assert.equal('$schema' in result, false)
  assert.deepEqual(result.kv_namespaces, config.kv_namespaces)
})

test('makes the paths absolute from the Worker folder', () => {
  const dir = resolve('/repo/apps/api')
  const result = testWranglerConfig(config, dir)
  assert.equal(result.main, resolve(dir, 'src/index.ts'))
  assert.equal(result.assets.directory, resolve(dir, '../web/dist'))
  assert.equal(result.assets.not_found_handling, 'single-page-application')
  assert.equal(result.d1_databases[0].migrations_dir, resolve(dir, '../../db'))
})

test('writes the file under .wrangler/vitest and leaves no temporary file', () => {
  const dir = mkdtempSync(join(tmpdir(), 'test-wrangler-'))
  writeFileSync(join(dir, 'wrangler.jsonc'), `// a comment\n${JSON.stringify(config)}\n`)
  const path = writeTestWranglerConfig(dir, 'core')
  assert.equal(path, join(dir, '.wrangler', 'vitest', 'core.json'))
  assert.equal(JSON.parse(readFileSync(path, 'utf8')).queues.consumers, undefined)
  assert.deepEqual(readdirSync(join(dir, '.wrangler', 'vitest')), ['core.json'])
})
