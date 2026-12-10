// The bindings of the "server-workers" tests, set by vitest.config.ts. Declared here so the package
// never includes the Env of an app's Worker (apps/api/worker-configuration.d.ts).
declare namespace Cloudflare {
  interface Env {
    DB_GLOBAL: D1Database
    DB_SHARD_1: D1Database
    LANDINGS: KVNamespace
  }
}
