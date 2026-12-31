import ts from 'typescript'

// No table name carries a plural (ADR-0098 §5, note 657), and each CHECK starts with the name of its table:
// read from the Drizzle schema of each module.
// Every code file of a module, not only its schema folder: a table declared elsewhere does not escape.
const MODULE_FILE = /^modules\/[^/]+\/src\/(?!.*\.(?:test|test-support)\.ts$).+\.ts$/
// Singular words that end in "s": access, address; analysis, diagnosis; and these. A new one goes here.
const SINGULAR_IN_S = /(?:ss|sis|^(?:alias|bonus|census|news|series|species|status|virus))$/
const PLURAL_WITHOUT_S = /^(?:people|children)$/

const isPlural = (word) =>
  PLURAL_WITHOUT_S.test(word) || (word.endsWith('s') && !SINGULAR_IN_S.test(word))

// Each table with its CHECKs. A name is null when it is not a plain string. Read from the syntax tree, also
// through an alias or the namespace of the import: a comment or a string is not a table.
function tablesOf(text) {
  if (!text.includes('sqliteTable')) return []
  const calls = { sqliteTable: new Set(['sqliteTable']), check: new Set(['check']) }
  const tables = []
  const nameOf = ({ arguments: [name] }) =>
    name && ts.isStringLiteralLike(name) ? name.text : null
  const visit = (node, table) => {
    let current = table
    if (ts.isImportSpecifier(node)) calls[node.propertyName?.text]?.add(node.name.text)
    if (ts.isCallExpression(node)) {
      const called = node.expression.getText().split('.').at(-1)
      if (calls.sqliteTable.has(called)) {
        current = { name: nameOf(node), checks: [] }
        tables.push(current)
      } else if (table && calls.check.has(called)) table.checks.push(nameOf(node))
    }
    ts.forEachChild(node, (child) => visit(child, current))
  }
  visit(ts.createSourceFile('schema.ts', text, ts.ScriptTarget.Latest, true))

  return tables
}

function nameErrors({ name, checks }) {
  if (name === null) return ["a table's name must be a plain string, to be checked"]
  const word = name.split('_').find(isPlural)

  return [
    ...(word ? [`table "${name}" has a plural, "${word}": name it by what one row is`] : []),
    ...checks
      .filter((check) => !check?.startsWith(`${name}_`))
      .map((check) =>
        check === null
          ? `a CHECK of "${name}" must have a plain string as its name, to be checked`
          : `the CHECK "${check}" must be named after its table and column: "${name}_<column>"`,
      ),
  ]
}

export const tableNameErrors = ({ files, read }) =>
  files
    .filter((path) => MODULE_FILE.test(path))
    .flatMap((path) =>
      tablesOf(read(path))
        .flatMap(nameErrors)
        .map((error) => `${path}: ${error}`),
    )
