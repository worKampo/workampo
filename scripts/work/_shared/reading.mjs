import { join } from 'node:path'
import { sizeOf } from '../board/board.ticket-fields.mjs'

// Only what the ticket touches (plan of 2026-12-19): the steps with their rules and the stops for every size,
// the build's for M and L, and the PR review only once the PR is open; the size is already decided.
const EVERY_SIZE = [
  ['docs/process/cycle.md', ['Steps', 'Mandatory stops']],
  ['docs/learnings.md', ['General']],
]
const M_AND_L = [
  ['docs/process/cycle.md', ['Loops']],
  ['docs/agents/orchestrator.md', ['When to launch a subagent', 'Waves', 'Brief']],
]
const AT_PR = [
  ['docs/process/cycle.md', ['PR review']],
  ['docs/procedures/work.md', ['Review']],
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

export function readingFor({ size, areas, readFile, hasPr = false }) {
  const read = (path) => {
    try {
      return readFile(path)
    } catch {
      return undefined
    }
  }
  const sections = [...EVERY_SIZE, ...(size === 'S' ? [] : M_AND_L), ...(hasPr ? AT_PR : [])]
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

// The block `start` and `resume` print: what the session reads, by the ticket's size, areas and PR.
export function readingBlock(io, { labels, dir, hasPr = false }) {
  const areas = (labels ?? [])
    .map((label) => label.name)
    .filter((name) => name.startsWith('area:'))
    .map((name) => name.slice('area:'.length))
  const lines = readingFor({
    size: sizeOf(labels),
    areas,
    readFile: (path) => io.readFile(join(dir, path)),
    hasPr,
  })
  return `Read:\n${lines.map((line) => `  ${line}`).join('\n')}`
}
