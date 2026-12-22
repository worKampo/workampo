// The Worker's configuration for the Vitest pools: apps/api/wrangler.jsonc's top level without its
// queue consumers. With them Miniflare delivers every batch to the Worker by itself and every request
// of the pool gets slower; a test hands its batch to the consumer itself (createMessageBatch). The
// pool's options are merged into the file's and cannot drop a consumer, hence a file without them.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { isAbsolute, join, resolve } from 'node:path'
import { stripJsonComments } from '../../deploy/deploy.wrangler-config.mjs'

// The pools run the top level (local); paths become absolute because the file is written elsewhere.
export function testWranglerConfig(config, dir) {
  const { $schema, env, queues, ...rest } = config
  const absolute = (path) => (isAbsolute(path) ? path : resolve(dir, path))
  return {
    ...rest,
    ...(rest.main && { main: absolute(rest.main) }),
    ...(rest.assets && { assets: { ...rest.assets, directory: absolute(rest.assets.directory) } }),
    ...(rest.d1_databases && {
      d1_databases: rest.d1_databases.map((db) =>
        db.migrations_dir ? { ...db, migrations_dir: absolute(db.migrations_dir) } : db,
      ),
    }),
    ...(queues?.producers && { queues: { producers: queues.producers } }),
  }
}

// Writes <dir>/.wrangler/vitest/<name>.json and returns its path. A temporary file and a rename, so a
// pool starting at the same time never reads a half-written file.
export function writeTestWranglerConfig(dir, name) {
  const config = JSON.parse(stripJsonComments(readFileSync(join(dir, 'wrangler.jsonc'), 'utf8')))
  const outDir = join(dir, '.wrangler', 'vitest')
  const path = join(outDir, `${name}.json`)
  const temporary = `${path}.${process.pid}.tmp`
  mkdirSync(outDir, { recursive: true })
  writeFileSync(temporary, `${JSON.stringify(testWranglerConfig(config, dir), null, 2)}\n`)
  renameSync(temporary, path)
  return path
}
