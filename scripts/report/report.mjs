// pnpm help:report: the pages of the app that have no help article yet (ticket #359).
// Runs the coverage test with HELP_REPORT=1; the missing keys are printed, never a failure.
import { spawnSync } from 'node:child_process'

const result = spawnSync(
  'pnpm',
  [
    '--filter',
    '@workampo/core',
    'test',
    '--project',
    'core',
    '--silent=false',
    'src/app/web/_shared/help/help-key/help-key.coverage.test.ts',
  ],
  {
    env: { ...process.env, HELP_REPORT: '1' },
    stdio: 'inherit',
    shell: process.platform === 'win32',
  },
)
process.exit(result.status ?? 1)
