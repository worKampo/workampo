const EMPTY_VALUES = ['', '—', '-']

// "Key: value" lines of .work/PROGRESS.md or a "Progress" comment, keyed in lower case.
export function parseProgress(text) {
  const fields = {}
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^([A-Z][A-Za-z ]*):\s*(.*)$/)
    if (match) fields[match[1].toLowerCase()] = match[2].trim()
  }
  return fields
}

export function nextStep(progressText) {
  return progressText ? (parseProgress(progressText).next ?? null) : null
}

export function isSet(value) {
  return value != null && !EMPTY_VALUES.includes(String(value).trim())
}

export function taskCounts(body = '') {
  const boxes = [...body.matchAll(/^\s*[-*] \[([ xX])\]/gm)]
  return { done: boxes.filter((box) => box[1] !== ' ').length, total: boxes.length }
}

export function sizeOf(labels = []) {
  const label = labels.map((l) => l.name).find((name) => name.startsWith('size:'))
  return label ? label.slice('size:'.length) : '?'
}

export const hasLabel = (issue, name) => (issue.labels ?? []).some((label) => label.name === name)

export function ciSummary(rollup = []) {
  if (!rollup.length) return 'no checks'
  const failed = [
    'FAILURE',
    'ERROR',
    'CANCELLED',
    'TIMED_OUT',
    'ACTION_REQUIRED',
    'STARTUP_FAILURE',
  ]
  if (rollup.some((check) => failed.includes(check.conclusion ?? check.state))) return 'failing'
  const pending = rollup.some((check) =>
    check.state ? ['PENDING', 'EXPECTED'].includes(check.state) : check.status !== 'COMPLETED',
  )
  return pending ? 'pending' : 'passing'
}
