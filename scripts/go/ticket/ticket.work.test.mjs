import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createConsole } from '../console/console.mjs'
import { Stop } from './ticket.errors.mjs'
import { work } from './ticket.work.mjs'

/** Runs an agent while the push fails with each of `failures`, the last one always; null works. */
async function watch(failures) {
  let shown = ''
  let commits = 0
  let end
  const left = [...failures]
  const job = {
    ...{ ticket: { number: 1 }, state: { branch: 'b' }, now: () => new Date() },
    view: createConsole({ out: { write: (text) => (shown += text) } }),
    files: { write() {} },
    diary: { sync: async () => {}, blocked: () => undefined },
    folder: {
      ...{ head: () => `sha${commits}`, ahead: () => 1 },
      push() {
        const failure = left.length > 1 ? left.shift() : left[0]
        if (failure) throw failure
        return `sha${commits}`
      },
    },
    async sleep() {
      commits++
      if (left.length <= 1) end({ isOk: true })
    },
    runAgent: () =>
      new Promise((done) => {
        end = done
      }),
  }
  const error = await work(job, 'x').catch((failure) => failure)
  return { lines: shown.trim().split('\n'), error }
}

const failed = (stderr) =>
  Object.assign(new Error(`Command failed: git push https://x\n${stderr}`), { status: 128, stderr })
const offline = () => failed('fatal: unable to access x: Could not resolve host')

test('GitHub not answering is one line when it starts and another when it is back', async () => {
  const { lines } = await watch([...Array.from({ length: 8 }, offline), null, null])
  assert.deepEqual(lines, [
    '! GitHub no responde. Lo sigo intentando',
    '✓ GitHub vuelve a responder',
  ])
})

test('an error of Git is one short line in Spanish, and another error is another line', async () => {
  const denied = () => failed('remote: Permission denied\nfatal: many\nlines')
  const { lines } = await watch([denied(), denied(), offline(), null, null])
  assert.deepEqual(lines, [
    '! Git falla en «push»: el detalle, en error.log. Lo sigo intentando',
    '! GitHub no responde. Lo sigo intentando',
    '✓ GitHub vuelve a responder',
  ])
})

test('a commit of someone else is told once, and stops the ticket when the agent ends', async () => {
  const foreign = () => new Stop('En GitHub hay commits')
  const { lines, error } = await watch(Array.from({ length: 4 }, foreign))
  assert.deepEqual(lines, [
    '! Hay algo en GitHub que no es de pnpm go: paro cuando acabe el agente',
  ])
  assert.ok(error instanceof Stop)
})
