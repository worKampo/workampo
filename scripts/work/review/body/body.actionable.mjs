// `pnpm work review`: the findings of the review body's "Actionable comments" or "Review comments".
import { shorten, withoutHidden } from './body.review-text.mjs'

const ACTIONABLE = /^#{1,6}[ \t]+(?:Actionable|Review) comments[ \t]*$/m
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", apos: "'" }
const SEVERITY_WORD = /Critical|Major|Minor|Trivial/i

// CodeRabbit's newer review body: no per-file sections, one group per severity under
// "## Actionable comments" (the severity is the alt of the group's badge) with one <li> per
// finding. Two layouts: the older one has the bold title, then the file and the lines in <code>
// ("path", lines "a-b"); the one marked `actionable-findings-layout:v1` has the title as the text
// of a link and the place as `<code>path:a–b</code>`. In that one a link to `#discussion_r<id>`
// says the finding is an inline thread: the thread listing covers it, so it is not listed here.
// Since 2026-12-19 the section is "## Review comments", split by `####` headings ("Architecture
// Findings", "Inline Comments"): an inline finding links to `#finding-<id>` on CodeRabbit's site
// and is an inline thread too; an "Additional comments" group keeps the older <li> with its
// severity in bold; an architecture finding is a row with no place and its severity in a comment.
// Only those parts are read; the prompts for agents and the code blocks are dropped first. With
// `threadBodies` (the PR's review comments), a `#finding-` item whose title no thread holds is
// kept: the link alone does not prove the thread exists.
export function actionableFindings(body, { threadBodies } = {}) {
  const text = withoutHidden(body)
  const start = text.search(ACTIONABLE)
  if (start < 0) return []

  const section = text.slice(start).replace(ACTIONABLE, '')
  const end = section.search(/^---[ \t]*$/m)
  const items = []
  let severity = '?'
  let label = 'Actionable comments'

  for (const [, heading, badge, item, row] of (end < 0 ? section : section.slice(0, end)).matchAll(
    /^#{2,6}[ \t]+(.+?)[ \t]*$|<summary>(?:\s|&nbsp;)*<sub>[\s\S]*?alt="([^"]*)"|<li>([\s\S]*?)<\/li>|<!-- actionable-architecture-row:start -->([\s\S]*?)<!-- actionable-architecture-row:end -->/gm,
  )) {
    if (heading !== undefined) {
      label = sentenceCase(heading)
      continue
    }

    if (badge !== undefined) {
      severity = badge.match(SEVERITY_WORD)?.[0] ?? (badge || '?')
      continue
    }

    if (row !== undefined) {
      const rowSeverity = row.match(/<!-- severity:(\w+) -->/)?.[1]
      items.push(
        `${label}: ? · ${rowSeverity ? sentenceCase(rowSeverity) : severity} · ${shorten(plainText(row))}`,
      )
      continue
    }

    if (THREAD_LINK.test(item) && hasThread(item, threadBodies)) continue

    // A <div> holding only a bold text is the title; the line of the place is bold too.
    const title =
      item.match(/<div>\s*<strong>([\s\S]*?)<\/strong>\s*<\/div>/)?.[1] ??
      item.match(/<strong>([\s\S]*?)<\/strong>/)?.[1] ??
      linkText(item) ??
      textBeforePlace(item)
    const own = item.match(/<strong>\s*(Critical|Major|Minor|Trivial)\s*<\/strong>/)?.[1]
    items.push(
      `${label}: ${placeOf(item)} · ${own ?? severity} · ${shorten(plainText(title ?? ''))}`,
    )
  }

  return items
}

const comparable = (text) => text.replace(/[`*]/g, '').replace(/\s+/g, ' ').trim()

function hasThread(item, threadBodies) {
  if (!threadBodies || /#discussion_r\d+"/.test(item)) return true
  const title = comparable(plainText(linkText(item) ?? ''))
  return Boolean(title) && threadBodies.some((body) => comparable(body ?? '').includes(title))
}

function sentenceCase(text) {
  const lower = text.trim().toLowerCase()
  return lower.charAt(0).toUpperCase() + lower.slice(1)
}

const THREAD_LINK = /<a\s[^>]*href="[^"]*#(?:discussion_r\d+|finding-[0-9a-f]+)"/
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
      .replace(/&(amp|lt|gt|quot|#39|apos);/g, (_, name) => ENTITIES[name])
      .replace(/\s+/g, ' ')
      // What removing a tag leaves before a final mark: "<code>x</code>." is "x ." otherwise.
      .replace(/ ([.,;:!?)])(?=\s|$)/g, '$1')
      .trim()
  )
}
