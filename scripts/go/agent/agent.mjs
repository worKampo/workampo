// Runs one agent with a clean context and no window. The deal is the same for any of them: the
// prompt comes by standard input, it works in the ticket folder, and it leaves its plan, its diary
// and its commits there. Which one is `go.agent` in project.yaml, a command line:
//   claude --model opus     codex exec --full-auto -     gemini --yolo
import { spawn, spawnSync } from 'node:child_process'
import { createInterface } from 'node:readline'
import { claudeArgs, claudeEnv, claudeReader } from './agent.claude.mjs'

// An agent that prints nothing for this long is stuck.
const SILENCE = 60 * 60_000
const CREDENTIAL =
  /^(GH|GITHUB|CLOUDFLARE|SENTRY|WORKOS|UPTIMEROBOT|ANTHROPIC|CLAUDE|AI_AGENT|GIT_CONFIG)|TOKEN|SECRET|PASSWORD|_KEY$/i

/** The environment without credentials or what another agent's session left in it. */
export const cleanEnv = (env) =>
  Object.fromEntries(
    Object.entries(env).filter(([key]) => key === 'CLAUDE_CONFIG_DIR' || !CREDENTIAL.test(key)),
  )

export function isAlive(pid) {
  try {
    return process.kill(pid, 0)
  } catch {
    return false
  }
}

export function killTree(pid) {
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'])
  else if (isAlive(pid)) process.kill(-pid)
}

const plainReader = () => {
  const lines = []
  return {
    line: (line) => lines.push(line) > 0,
    result: () => ({ text: lines.slice(-20).join('\n') }),
  }
}

const readerOf = (line, view) =>
  /^claude\s/.test(`${line.trim()} `) ? claudeReader(view) : plainReader()

/** `view`: the console, told what the agent does if the agent tells it. */
export function runAgent({ line, prompt, cwd, view, onStart = () => {}, reader }) {
  reader ??= readerOf(line, view)
  const [command, ...own] = line.trim().split(/\s+/)
  const isClaude = command === 'claude'
  return new Promise((resolve, reject) => {
    const child = spawn(command, isClaude ? claudeArgs(own) : own, {
      cwd,
      env: { ...cleanEnv(process.env), ...(isClaude && claudeEnv()) },
      stdio: ['pipe', 'pipe', 'pipe'],
      detached: process.platform !== 'win32',
      // npm installs other agents as .cmd files, which Windows only starts through its shell; the
      // line is ours and the prompt is not in it.
      shell: process.platform === 'win32' && !isClaude,
    })
    onStart(child.pid)
    let errors = ''
    let timer
    const alive = () => {
      clearTimeout(timer)
      timer = setTimeout(() => killTree(child.pid), SILENCE)
    }
    alive()
    createInterface({ input: child.stdout }).on('line', (text) => {
      alive()
      // What is done stays in the folder, and the next `pnpm go` goes on from it.
      if (!reader.line(text)) killTree(child.pid)
    })
    child.stderr.on('data', (data) => {
      errors = (errors + data).slice(-2000)
    })
    child.on('error', reject)
    child.on('close', (code) => {
      clearTimeout(timer)
      resolve({ isOk: code === 0, errors, ...reader.result() })
    })
    child.stdin.on('error', () => {})
    child.stdin.end(prompt)
  })
}
