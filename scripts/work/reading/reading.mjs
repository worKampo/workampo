import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { sizeOf } from '../board.mjs'

const ROOT = fileURLToPath(new URL('../../../', import.meta.url))
const EVERY_SIZE = [
  ['docs/process/cycle.md', ['Flow by size', 'Mandatory stops', 'PR review']],
  ['docs/procedures/work.md', ['Review']],
  ['docs/learnings.md', ['General']],
]
const M_AND_L = [
  ['docs/process/cycle.md', ['Steps', 'Loops']],
  ['docs/agents/orchestrator.md', ['When to launch a subagent', 'Waves', 'Brief']],
]

// shortcut: a "#" line inside a code fence counts as a heading, upgrade if a doc needs it.
function sectionRange(text, name) {
  const lines = text.split('\n')
  if (lines.at(-1) === '') lines.pop()
  const heading = (line) => line.match(/^(#{1,6}) (.*)$/)
  const start = lines.findIndex((line) => heading(line)?.[2].trim() === name)
  if (start < 0) return null
  const level = heading(lines[start])[1].length
  const next = lines.findIndex((line, i) => i > start && (heading(line)?.[1].length ?? 9) <= level)
  return `${start + 1}-${next < 0 ? lines.length : next}`
}

export function readingFor({ size, areas, readFile }) {
  const read = (path) => {
    try {
      return readFile(path)
    } catch {
      return undefined
    }
  }
  const sections = [...EVERY_SIZE, ...(size === 'S' ? [] : M_AND_L)]
  const learnings = read('docs/learnings.md')
  const out = []
  for (const [path, names] of sections)
    for (const name of names) {
      const text = read(path)
      const range = text === undefined ? null : sectionRange(text, name)
      if (range) out.push(`${path}:${range} ${name}`)
    }
  for (const area of areas) {
    const range = learnings === undefined ? null : sectionRange(learnings, area)
    if (range) out.push(`docs/learnings.md:${range} ${area}`)
  }
  return out
}

// The block `start` and `resume` print: what the session reads, by the ticket's size and areas.
export function readingBlock(io, labels) {
  const areas = (labels ?? [])
    .map((label) => label.name)
    .filter((name) => name.startsWith('area:'))
    .map((name) => name.slice('area:'.length))
  const lines = readingFor({
    size: sizeOf(labels),
    areas,
    readFile: (path) => io.readFile(join(ROOT, path)),
  })
  return `Read:\n${lines.map((line) => `  ${line}`).join('\n')}`
}
