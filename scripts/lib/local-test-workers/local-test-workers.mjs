// The most Vitest workers of a local run (note 632). With one per core, the tests of modules/_core run out
// of time on the person's machine, different ones each run, and pass alone; with 5 they all pass.
const LOCAL_MAX_WORKERS = '5'
// The command options that set the workers: `--maxWorkers=1`, `--no-file-parallelism`.
const WORKERS_OPTION = /^--(no-)?(max-?workers|file-?parallelism)(=|$)/i

/**
 * Called by each vitest.config.ts before Vitest reads the variable, which sets the limit of all its
 * projects at once (a root `maxWorkers` does not reach them). CI keeps Vitest's default, and a value set
 * by hand wins, in the variable or in the command: the variable would override the command's.
 */
export function limitLocalTestWorkers(env = process.env, argv = process.argv) {
  if (env.CI || env.VITEST_MAX_WORKERS) return
  if (argv.some((arg) => WORKERS_OPTION.test(arg))) return
  env.VITEST_MAX_WORKERS = LOCAL_MAX_WORKERS
}
