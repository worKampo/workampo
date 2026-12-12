// The bindings of the "server-workers" tests, set by vitest.config.ts, and the main module the
// shared request helpers call (exports.default.fetch). Declared here so the package never
// includes the Env nor the main module of an app's Worker (apps/api/worker-configuration.d.ts).
declare namespace Cloudflare {
  interface Env {
    DB_GLOBAL: D1Database
    DB_SHARD_1: D1Database
    LANDINGS: KVNamespace
  }

  interface GlobalProps {
    mainModule: { default: ExportedHandler }
  }
}
