// HTML tags or comments removed with a regular expression: what is left can join into another tag, and
// CodeQL always reports it ("incomplete multi-character sanitization"). It looks for the usual forms;
// the rare ones are CodeQL's.
const IN_SCOPE = /^(?:apps|modules|packages|scripts)\/.+\.(?:[cm]?[jt]sx?|astro)$/
const TEST_FILE = /\.(?:test|e2e|contract|test-support)\.[^/]+$|\/(?:e2e|test-support)\//

export const isHtmlStripScope = (path) => IN_SCOPE.test(path) && !TEST_FILE.test(path)

const CLASS = String.raw`\[(?:\\.|[^\]\\\n])*\]`
const LITERAL = String.raw`\/(?![*/])(?:\\.|${CLASS}|[^/\\\n[])+\/[a-z]*`
const NAME = String.raw`[A-Za-z_$][\w$]*`
const CONSTANT = new RegExp(
  String.raw`\b(?:const|let|var)\s+(${NAME})\s*(?::[^=\n]+)?=\s*(${LITERAL})`,
  'g',
)
const CALL = new RegExp(String.raw`\.replace(?:All)?\(\s*(?:(${LITERAL})|(${NAME})\s*,)`, 'g')

// What can follow the `<` of a tag or a comment: its name, `/`, `!`, any character, or a class that
// takes letters or everything but some characters. Groups and spaces can come before it. The `<` of
// `(?<name>`, `(?<=` and `(?<!` is not of the text.
const TAG = /(?<!\(\?)<(?:\((?:\?[:=!])?|\\s[*+?]?)*(?:[a-z/!.]|\\[/!wS]|\[(?:\^|[^\]]*[a-z/!]))/i
const ESCAPE_OR_CLASS = new RegExp(String.raw`\\.|${CLASS}`, 'g')

// What `(?!…)` excludes is not removed: what counts is what follows it. It can have groups inside, one deep.
const NOT_GROUP = String.raw`\\.|${CLASS}|[^()\\[]`
const EXCLUDED = new RegExp(String.raw`\(\?!(?:${NOT_GROUP}|\((?:${NOT_GROUP})*\))*\)`, 'g')

// A `<` inside a class is one character alone, and an escaped one is a plain one.
const plainAngles = (part) => {
  if (part === '\\<') return '<'
  return part.startsWith('[') ? part.replaceAll('<', '') : part
}

// Without its last `/` and its flags, which would read as what follows a `<`.
const matchesTag = (literal) =>
  TAG.test(
    literal
      .slice(0, literal.lastIndexOf('/'))
      .replace(EXCLUDED, '')
      .replace(ESCAPE_OR_CLASS, plainAngles),
  )

const isComment = (line) => /^\s*(?:\/\/|\/?\*)/.test(line)

export function htmlStripErrors({ path, text }) {
  if (!isHtmlStripScope(path)) return []
  const constants = [...text.matchAll(CONSTANT)]
    .filter(([, , literal]) => matchesTag(literal))
    .map(([, name]) => name)

  return [...text.matchAll(CALL)]
    .filter(([, literal, name]) => (literal ? matchesTag(literal) : constants.includes(name)))
    .map(({ index }) => text.slice(0, index).split('\n').length)
    .filter((line) => !isComment(text.split('\n')[line - 1]))
    .map(
      (line) =>
        `${path}:${line}: removes or changes HTML tags or comments with a regular expression, and what is left can form another tag; split the text and keep what you want instead, for example text.split('<') and, of each part, what follows its '>'`,
    )
}
