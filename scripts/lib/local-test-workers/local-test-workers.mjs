// The most Vitest workers of a local run (note 632). With one per core, the tests of modules/_core run out
// of time on the person's machine, different ones each run, and pass alone; with 5 they all pass.
const LOCAL_MAX_WORKERS = '5'

/**
 * Called by each vitest.config.ts before Vitest reads the variable, which sets the limit of all its
 * projects at once (a root `maxWorkers` does not reach them). CI keeps Vitest's default, and a value set
 * by hand wins.
 */
export function limitLocalTestWorkers(env = process.env) {
  if (env.CI || env.VITEST_MAX_WORKERS) return
  env.VITEST_MAX_WORKERS = LOCAL_MAX_WORKERS
}
