// knip with oxc-parser's raw transfer off: that mode allocates one large ArrayBuffer up front and
// fails with "Array buffer allocation failed" when memory is busy, even with enough free.
// A node launcher, not `VAR=1 knip`, so the script works in cmd, PowerShell and sh alike.
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

// knip exports no bin path: its bin sits next to dist/ in the package.
const bin = join(dirname(dirname(createRequire(import.meta.url).resolve('knip'))), 'bin', 'knip.js')
const { status } = spawnSync(process.execPath, [bin, ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: { ...process.env, KNIP_DISABLE_RAW_TRANSFER: '1' },
})
process.exit(status ?? 1)
