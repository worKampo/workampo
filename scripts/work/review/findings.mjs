// `pnpm work review`: the items of the latest CodeRabbit review body.
const TITLE_MAX = 160
export const SEVERITY = /\*\*\s*(Critical|Major|Minor|Trivial)\s*\*\*/

// Short form of the review body's sections ("Nitpick comments", "Outside diff range comments",
// "Minor comments"…), of its "Actionable comments" and of its failed pre-merge checks, which
// CodeRabbit only lists inside the prompt block: from there only the check names are taken.
export function bodyFindings(body) {
  const lines = visibleLines(body)
  const findings = []
  let section = null
  let file = null

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const heading = line.match(
      /^(?:\*\*)?(?:⚠️\s*)?([A-Za-z ]+ comments)(?::\s*\d+|\s*\(\d+\))(?:\*\*)?$/,
    )
    if (heading) {
      section = heading[1]
      continue
    }

    const fileGroup = line.match(/^(\S+): \d+$/)
    if (fileGroup) file = fileGroup[1]
    const inFile = line.match(/^`(\d+(?:-\d+)?)`:\s*(.*)$/)
    const located = line.match(/^`([^`\s]+:\d+(?:-\d+)?)`$/)
    if (!section || !(inFile || located)) continue

    const rest = lines.slice(i + 1, i + 12)
    const where = inFile ? `${file ?? '?'}:${inFile[1]}` : located[1]
    const severity = [inFile?.[2] ?? '', ...rest].join('\n').match(SEVERITY)?.[1] ?? '?'
    findings.push(`${section}: ${where} · ${severity} · ${titleOf([inFile?.[2] ?? '', ...rest])}`)
  }

  return [
    ...actionableFindings(body),
    ...findings,
    ...failedChecks(body).map((name) => `Failed pre-merge check: ${name}`),
  ]
}

const ACTIONABLE = /^#{1,6}[ \t]+Actionable comments[ \t]*$/m
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" }

// CodeRabbit's newer review body: no per-file sections, one group per severity under
// "## Actionable comments" (the severity is the alt of the group's badge) with one <li> per
// finding. Two layouts: the older one has the bold title, then the file and the lines in <code>
// ("path", lines "a-b"); the one marked `actionable-findings-layout:v1` has the title as the text
// of a link and the place as `<code>path:a–b</code>`. In that one a link to `#discussion_r<id>`
// says the finding is an inline thread: the thread listing covers it, so it is not listed here.
// Only those parts are read; the prompts for agents and the code blocks are dropped first.
function actionableFindings(body) {
  const text = withoutHidden(body)
  const start = text.search(ACTIONABLE)
  if (start < 0) return []

  const section = text.slice(start).replace(ACTIONABLE, '')
  const end = section.search(/^---[ \t]*$/m)
  const items = []
  let severity = '?'

  for (const [, badge, item] of (end < 0 ? section : section.slice(0, end)).matchAll(
    /<summary>\s*<sub>[\s\S]*?alt="([^"]*)"|<li>([\s\S]*?)<\/li>/g,
  )) {
    if (item === undefined) {
      severity = badge || '?'
      continue
    }

    if (THREAD_LINK.test(item)) continue

    const title =
      item.match(/<strong>([\s\S]*?)<\/strong>/)?.[1] ?? linkText(item) ?? textBeforePlace(item)
    items.push(
      `Actionable comments: ${placeOf(item)} · ${severity} · ${shorten(plainText(title ?? ''))}`,
    )
  }

  return items
}

const THREAD_LINK = /<a\s[^>]*href="[^"]*#discussion_r\d+"/
const PLACE_CODE = /^\S+:\d+(?:[-–]\d+)?$/

// The first link that is not the one around the place.
function linkText(item) {
  return [...item.matchAll(/<a\s[^>]*>([\s\S]*?)<\/a>/g)]
    .map(([, inner]) => inner)
    .find((inner) => !/^\s*<code>[^<]*<\/code>\s*$/.test(inner))
}

// A title with no tag around it comes before the link around the place. Split on `<` and keep
// what follows each `>`, so a comment or tag is dropped without a regex that strips them.
function textBeforePlace(item) {
  return item
    .split(/\(?\s*<a\s[^>]*>\s*<code>/)[0]
    .split('<')
    .map((part, i) => (i === 0 ? part : part.slice(part.indexOf('>') + 1)))
    .join(' ')
}

function placeOf(item) {
  const old = item.match(/<code>([^<]*)<\/code>,?\s*lines?\s*<code>(\d+(?:-\d+)?)<\/code>/)
  if (old) return `${plainText(old[1])}:${old[2]}`

  for (const [, code] of item.matchAll(/<code>([^<]*)<\/code>/g)) {
    const place = plainText(code)
    if (PLACE_CODE.test(place)) return place.replace('–', '-')
  }

  return '?'
}

function plainText(html) {
  return (
    html
      // A space, not '', so removing a tag can never join its neighbours into a new one.
      .replace(/<[^>]*>/g, ' ')
      .replace(/&(amp|lt|gt|quot|#39);/g, (_, name) => ENTITIES[name])
      .replace(/\s+/g, ' ')
      // What removing a tag leaves before a final mark: "<code>x</code>." is "x ." otherwise.
      .replace(/ ([.,;:!?)])/g, '$1')
      .trim()
  )
}

function failedChecks(body) {
  const start = body.indexOf('Failed pre-merge checks:')
  if (start < 0) return []

  const block = body.slice(start).split(/\r?\n/).slice(1)
  const end = block.findIndex((line) => /^(---|```|After applying)/.test(line.trim()))

  return block
    .slice(0, end < 0 ? undefined : end)
    .map((line) => line.match(/^- (.+?):\s*$/)?.[1])
    .filter(Boolean)
}

// Drops the agent prompts, code blocks, HTML comments and tags; keeps non-empty text lines.
export function visibleLines(markdown) {
  const text = withoutHidden(markdown)
    // A space, not '', so removing a tag can never join its neighbours into a new one.
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]*>/g, ' ')

  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^(?:>\s*)+/, '').trim())
    .filter(Boolean)
}

// Without the prompts for agents and the code blocks.
function withoutHidden(markdown) {
  return (
    markdown
      .replace(/<!-- ai-agent-prompt:start -->[\s\S]*?<!-- ai-agent-prompt:end -->/g, '')
      // A fence closes only at a line of the same character at least as long, indented at most
      // three spaces (CommonMark); `>` prefixes are quoted lines.
      .replace(
        /^(?:>[ \t]?)* {0,3}((`|~)\2{2,})[^\n]*\n[\s\S]*?^(?:>[ \t]?)* {0,3}\1\2*[ \t]*$/gm,
        '',
      )
  )
}

// A finding's title is its first bold-only sentence; labels like "**Security Misconfiguration**"
// have no final punctuation.
export function titleOf(lines) {
  const bold = lines
    .map((line) => line.match(/^\*\*([^*]+)\*\*$/)?.[1].trim())
    .filter((text) => text && !SEVERITY.test(`**${text}**`))
  // CodeQL titles its comments with a heading ("## CodeQL / <rule>").
  const heading = lines.find((line) => line.startsWith('#'))?.replace(/^#+\s*/, '')
  const title = bold.find((text) => /[.!?]$/.test(text)) ?? bold[0] ?? heading ?? '(no title)'

  return shorten(title)
}

function shorten(title) {
  if (!title) return '(no title)'
  return title.length > TITLE_MAX ? `${title.slice(0, TITLE_MAX - 1)}…` : title
}
