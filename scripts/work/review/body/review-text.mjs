// The review body's text helpers shared by findings.mjs and actionable.mjs.
const TITLE_MAX = 160

// Without the prompts for agents and the code blocks.
export function withoutHidden(markdown) {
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

export function shorten(title) {
  if (!title) return '(no title)'
  return title.length > TITLE_MAX ? `${title.slice(0, TITLE_MAX - 1)}…` : title
}
