// The code conventions that are not imports, checked over every tracked file (issue 111).
//   node scripts/conventions/conventions.mjs
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  databaseBindingErrors,
  databaseTypeErrors,
  providerHostErrors,
  rawEnvErrors,
  repoDatabaseErrors,
  routerErrors,
} from './api-rules/api-rules.mjs'
import {
  arbitraryValueErrors,
  handwrittenTextErrors,
  pageClassErrors,
  selfSavingErrors,
} from './conventions.web-rules.mjs'
import {
  componentExportErrors,
  fileLengthErrors,
  inlineIconErrors,
  privateComponentErrors,
  testFileLengthErrors,
} from './file-rules/file-rules.mjs'
import { htmlStripErrors, isHtmlStripScope } from './html-strip/html-strip.mjs'
import {
  exportPatternErrors,
  moduleExportKeyErrors,
  moduleGateErrors,
  reexportErrors,
  selfImportErrors,
} from './package-rules/package-rules.mjs'
import { pieceFolderErrors } from './piece-folders/piece-folders.mjs'
import {
  hookMirrorErrors,
  layerFolderErrors,
  srcLayoutErrors,
} from './structure-rules/structure-rules.mjs'
import { PLURAL_TABLES, tableNameErrors } from './table-names/table-names.mjs'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))

const PER_FILE = [
  routerErrors,
  rawEnvErrors,
  repoDatabaseErrors,
  databaseBindingErrors,
  databaseTypeErrors,
  providerHostErrors,
  handwrittenTextErrors,
  arbitraryValueErrors,
  pageClassErrors,
  selfSavingErrors,
  exportPatternErrors,
  moduleExportKeyErrors,
  moduleGateErrors,
  reexportErrors,
  fileLengthErrors,
  testFileLengthErrors,
  componentExportErrors,
  privateComponentErrors,
  inlineIconErrors,
]

export function conventionErrors({ files, read, domains, pluralTables = [] }) {
  const scanned = files.filter((path) => /\.(ts|tsx|mjs|css)$|\/package\.json$/.test(path))

  return [
    ...srcLayoutErrors({ files, domains }),
    ...pieceFolderErrors(files),
    ...hookMirrorErrors(files),
    ...layerFolderErrors(files),
    ...selfImportErrors({ files, read }),
    ...tableNameErrors({ files, read, exceptions: pluralTables }),
    // Apart from the rest: it also looks at the .astro and .js files.
    ...files
      .filter(isHtmlStripScope)
      .flatMap((path) => htmlStripErrors({ path, text: read(path) })),
    ...scanned.flatMap((path) => {
      const text = read(path)

      return PER_FILE.flatMap((rule) => rule({ path, text }))
    }),
  ]
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], {
    cwd: ROOT,
    encoding: 'utf8',
  })
    .split('\n')
    // ls-files -c still lists a tracked file deleted in the working tree.
    .filter((path) => path && existsSync(`${ROOT}${path}`))
  // The domains are the living specs' files (modules/_core/docs/<domain>.md).
  const domains = readdirSync(new URL('../../modules/_core/docs', import.meta.url))
    .filter((name) => name.endsWith('.md') && name !== 'README.md')
    .map((name) => name.replace(/\.md$/, ''))
  const errors = conventionErrors({
    files,
    read: (path) => readFileSync(`${ROOT}${path}`, 'utf8'),
    domains,
    pluralTables: PLURAL_TABLES,
  })

  for (const error of errors) console.error(error)
  if (errors.length) process.exit(1)
  console.log('conventions ok')
}
