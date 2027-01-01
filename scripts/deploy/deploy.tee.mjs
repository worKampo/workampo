// Runs a command showing its output while it runs, and copies it to file descriptor 3, so the deploy can
// read why it failed. Usage: deploy.tee.mjs <file> [...args]
import { spawn } from 'node:child_process'
import { writeSync } from 'node:fs'

const COPY = 3
const [file, ...args] = process.argv.slice(2)

const child = spawn(file, args, { stdio: ['ignore', 'pipe', 'pipe'] })
for (const name of ['stdout', 'stderr'])
  child[name].on('data', (chunk) => {
    process[name].write(chunk)
    writeSync(COPY, chunk)
  })
child.on('error', (error) => {
  console.error(error.message)
  process.exitCode = 1
})
child.on('close', (code) => {
  process.exitCode = code ?? 1
})
