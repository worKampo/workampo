// What a file holds (docs/process/code-conventions.md): its length and its components.
import { posix } from 'node:path'
import { isCode } from '../structure-rules/structure-rules.mjs'

const MAX_LINES = 200
const MAX_TEST_LINES = 400
const MAX_PRIVATE_COMPONENTS = 2
const IN_SCOPE = /^(?:apps|modules|packages)\//
const LENGTH_SCOPE = /^(?:apps|modules|packages|scripts)\//

const TEST_FILE = /\.(?:test\.(?:tsx?|mjs)|e2e\.ts|contract\.ts)$/

const inScope = (path) => IN_SCOPE.test(path) && isCode(path)
const isTsx = (path) => inScope(path) && path.endsWith('.tsx')
// A component is PascalCase; an ALL_CAPS name of two letters or more is a constant.
const isComponentName = (name) => /^[A-Z]$|^[A-Z][A-Za-z0-9]*[a-z]/.test(name)

const pascalCase = (base) =>
  base
    .split(/[-_.]/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')

export function fileLengthErrors({ path, text }) {
  if (!(LENGTH_SCOPE.test(path) && isCode(path))) return []
  const count = text.replace(/\n$/, '').split('\n').length

  return count > MAX_LINES
    ? [`${path}: ${count} lines, more than ${MAX_LINES}; split it by responsibility`]
    : []
}

export function testFileLengthErrors({ path, text }) {
  if (!(LENGTH_SCOPE.test(path) && TEST_FILE.test(path))) return []
  const count = text.replace(/\n$/, '').split('\n').length

  return count > MAX_TEST_LINES
    ? [`${path}: ${count} lines, more than ${MAX_TEST_LINES}; split it by scenario`]
    : []
}

// Names in `export { A, B as C }` lists: the local name (A, B) or the exported one (A, C).
function listExports(text, side) {
  const names = []
  for (const m of text.matchAll(/^export\s*\{([^}]*)\}/gm))
    for (const item of m[1].split(',')) {
      const part = item.trim().split(/\s+as\s+/)
      const exported = part.at(-1)
      const name = side === 'local' || exported === 'default' ? part[0] : exported
      if (name && !item.trim().startsWith('type ')) names.push(name)
    }

  return names
}

function exportedComponents(text) {
  const names = []
  for (const m of text.matchAll(
    /^export\s+(?:default\s+)?(?:async\s+)?(?:function\*?|const|class)\s+([A-Za-z_$][\w$]*)/gm,
  ))
    names.push(m[1])

  return [...names, ...listExports(text, 'exported')].filter(isComponentName)
}

export function componentExportErrors({ path, text }) {
  if (!isTsx(path)) return []
  const names = exportedComponents(text)
  if (names.length <= 1) return []
  if (path.startsWith('packages/ui/')) {
    const prefix = pascalCase(posix.basename(path, '.tsx'))
    if (names.every((name) => name.startsWith(prefix))) return []
  }

  return [
    `${path}: exports ${names.length} components (${names.join(', ')}); a .tsx exports one, so move the others to their own files`,
  ]
}

const PRIVATE_FUNCTION = /^(?:async\s+)?function\s+([A-Z][\w$]*)/gm
const PRIVATE_CONST =
  /^const\s+([A-Z][\w$]*)\s*(?::[^=\n]+)?=\s*(?:async\s+)?(?:\(|function\b|[a-z_$][\w$]*\s*=>|(?:memo|forwardRef)\b)/gm

export function privateComponentErrors({ path, text }) {
  if (!isTsx(path)) return []
  const listed = listExports(text, 'local')
  const names = [...text.matchAll(PRIVATE_FUNCTION), ...text.matchAll(PRIVATE_CONST)]
    .map((m) => m[1])
    .filter((name) => isComponentName(name) && !listed.includes(name))
  if (names.length <= MAX_PRIVATE_COMPONENTS) return []

  return [
    `${path}: ${names.length} components that are not exported (${names.join(', ')}), more than ${MAX_PRIVATE_COMPONENTS}; icons count; move them to their own files`,
  ]
}

// The files that may hold an `<svg>`: an icons file (`app-shell-icons.tsx`, `menu-icon.tsx`), the logo, and
// the helpers of tests. A component never draws its own icon (rule 4).
const SVG_FILE = /(?:^|[-/])icons?\.tsx$|\/logo-mark\.tsx$|\.test-support\.tsx$|\/test-support\//

// Block comments, and line comments that start a line or follow a space (not the `//` of a URL).
const COMMENTS = /\/\*[\s\S]*?\*\/|(?:^|\s)\/\/.*$/gm
// An `<svg` that starts a JSX element: after an opening bracket or operator, `return` or the start of a line,
// never inside a word, a string or a text (`an <svg>`, `"<svg>"`).
const SVG_ELEMENT = /(?:^|[(=?:,{>&|]|\breturn\b)\s*<svg[\s>/]/m

export function inlineIconErrors({ path, text }) {
  if (!isTsx(path) || SVG_FILE.test(path) || !SVG_ELEMENT.test(text.replace(COMMENTS, '')))
    return []

  return [
    `${path}: an <svg> inline in a component; move it to the icons file of its folder or family (rule 4 of "Short files of one kind")`,
  ]
}
