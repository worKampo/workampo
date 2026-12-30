import ts from 'typescript'

// No table name carries a plural (ADR-0098 §5, note 657): read from the Drizzle schema of each module.
// Every code file of a module, not only its schema folder: a table declared elsewhere does not escape.
const MODULE_FILE = /^modules\/[^/]+\/src\/(?!.*\.(?:test|test-support)\.ts$).+\.ts$/
// Singular words that end in "s": access, address; analysis, diagnosis; and these. A new one goes here.
const SINGULAR_IN_S = /(?:ss|sis|^(?:alias|bonus|census|news|series|species|status|virus))$/
const PLURAL_WITHOUT_S = /^(?:people|children)$/

// The tables that were plural before the rule, until they are renamed (ADR-0098). The list only shrinks:
// a new table is named in the singular, never added here.
export const PLURAL_TABLES = [
  'core_users',
  'core_identities',
  'core_sessions',
  'core_rate_limit_counters',
  'core_shards',
  'core_companies',
  'core_company_contacts',
  'core_company_creation_requests',
  'core_memberships',
  'core_roles',
  'core_role_permissions',
  'core_dead_letters',
  'core_audit_events',
  'core_members',
  'core_units',
  'core_assignments',
  'core_company_profiles',
  'core_audit_event_units',
]

const isPlural = (word) =>
  PLURAL_WITHOUT_S.test(word) || (word.endsWith('s') && !SINGULAR_IN_S.test(word))

// The names given to `sqliteTable`, also through an alias or the namespace of its import; null for one
// that is not a plain string. Read from the syntax tree: a comment or a string is not a table.
function tableNames(text) {
  if (!text.includes('sqliteTable')) return []
  const calls = new Set(['sqliteTable'])
  const names = []
  const visit = (node) => {
    if (ts.isImportSpecifier(node) && node.propertyName?.text === 'sqliteTable')
      calls.add(node.name.text)
    if (ts.isCallExpression(node) && calls.has(node.expression.getText().split('.').at(-1))) {
      const [name] = node.arguments
      names.push(name && ts.isStringLiteralLike(name) ? name.text : null)
    }
    ts.forEachChild(node, visit)
  }
  visit(ts.createSourceFile('schema.ts', text, ts.ScriptTarget.Latest, true))

  return names
}

export function tableNameErrors({ files, read, exceptions }) {
  const tables = files
    .filter((path) => MODULE_FILE.test(path))
    .flatMap((path) => tableNames(read(path)).map((name) => ({ path, name })))
  const names = new Set(tables.map(({ name }) => name))

  return [
    ...tables
      .filter(({ name }) => !exceptions.includes(name))
      .flatMap(({ path, name }) => {
        if (name === null) return [`${path}: a table's name must be a plain string, to be checked`]
        const word = name.split('_').find(isPlural)

        return word
          ? [`${path}: table "${name}" has a plural, "${word}": name it by what one row is`]
          : []
      }),
    ...exceptions
      .filter((name) => !names.has(name))
      .map((name) => `table "${name}" is no longer in the schema: remove it from PLURAL_TABLES`),
  ]
}
