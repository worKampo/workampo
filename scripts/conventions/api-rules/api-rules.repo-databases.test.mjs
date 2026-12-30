import assert from 'node:assert/strict'
import { test } from 'node:test'
import { conventionErrors } from '../conventions.mjs'
import * as rules from './api-rules.mjs'

// Ticket #455, E16 (ADR-0095 point 7): a list reads one database, so a repo never imports the schema of
// DB_GLOBAL and the one of a shard at once. The rule is `repoDatabaseErrors({ path, text })` of
// api-rules.mjs, run by conventions.mjs.

const REPO = 'modules/_core/src/server/use-cases/companies/_repo/company-creation.d1.repo.ts'
const GLOBAL = "import { companies, memberships } from '#server/db/schema/global.d1'"
const SHARD = "import { memberAccesses, members } from '#server/db/schema/shard.d1'"

function repoDatabaseErrors(file) {
  if (typeof rules.repoDatabaseErrors !== 'function')
    throw new Error('api-rules.mjs has no repoDatabaseErrors yet')

  return rules.repoDatabaseErrors(file)
}

test('E16 a repo that imports the schemas of DB_GLOBAL and of a shard is an error naming the file', () => {
  const errors = repoDatabaseErrors({ path: REPO, text: `${GLOBAL}\n${SHARD}\n` })

  assert.equal(errors.length, 1)
  assert.ok(errors[0].startsWith(REPO), errors[0])
  assert.match(errors[0], /global\.d1/)
  assert.match(errors[0], /shard\.d1/)
})

test('E16 a repo that imports one schema is fine', () => {
  assert.deepEqual(repoDatabaseErrors({ path: REPO, text: `${GLOBAL}\n` }), [])
  assert.deepEqual(
    repoDatabaseErrors({
      path: 'modules/_core/src/server/use-cases/companies/_repo/company-shard-creation.d1.repo.ts',
      text: `${SHARD}\n`,
    }),
    [],
  )
})

test('E16 shard.d1.repo.ts, which imports only the global shards table to resolve a binding, is fine', () => {
  const text = [
    "import { globalDb } from '@workampo/server/db/d1-global-db'",
    "import { shardDb } from '@workampo/server/db/d1-shard-db'",
    "import { shards } from '#server/db/schema/global.d1'",
  ].join('\n')

  assert.deepEqual(
    repoDatabaseErrors({
      path: 'modules/_core/src/server/use-cases/_shared/_repo/shard.d1.repo.ts',
      text,
    }),
    [],
  )
})

test('E16 the imports are found across lines, with types and in any order', () => {
  const text = [
    "import { shardClient } from '../../_shared/_repo/shard.d1.repo'",
    'import {',
    '  memberAccesses,',
    '  type companyProfiles,',
    "} from '#server/db/schema/shard.d1'",
    "import { users } from '#server/db/schema/global.d1'",
  ].join('\n')

  assert.equal(repoDatabaseErrors({ path: REPO, text }).length, 1)
})

test('E16 relative imports of the schema files count too, with or without extension', () => {
  const globals = [
    "import { users } from '../../../db/schema/global.d1'",
    "import { users } from '../../../db/schema/global.d1.ts'",
    "import { memberships } from '../../../db/schema/global-memberships.d1'",
    "import { memberships } from '../../../db/schema/global-memberships.d1.ts'",
    GLOBAL,
  ]
  const shards = [
    "import { members } from '../../../db/schema/shard.d1'",
    "import { members } from '../../../db/schema/shard.d1.ts'",
    SHARD,
  ]
  for (const global of globals)
    for (const shard of shards)
      assert.equal(
        repoDatabaseErrors({ path: REPO, text: `${global}\n${shard}\n` }).length,
        1,
        `${global} + ${shard}`,
      )
})

test('E16 a relative import of one schema, or of a file named like it elsewhere, is fine', () => {
  for (const text of [
    "import { users } from '../../../db/schema/global.d1'\n",
    "import { members } from '../../../db/schema/shard.d1.ts'\n",
    "import { users } from '../../../db/schema/global.d1'\nimport { shardClient } from '../../_shared/_repo/shard.d1.repo'\n",
  ])
    assert.deepEqual(repoDatabaseErrors({ path: REPO, text }), [], text)
})

test('E16 importing a repo of the other database is not importing its schema', () => {
  const text = [
    GLOBAL,
    "import { companyProfileRepo } from './company-profile.d1.repo'",
    "import { shardClient } from '../../_shared/_repo/shard.d1.repo'",
  ].join('\n')

  assert.deepEqual(repoDatabaseErrors({ path: REPO, text }), [])
})

test('E16 an import written in a comment or a string is not an import', () => {
  for (const text of [
    `${GLOBAL}\n// ${SHARD}\n`,
    `${GLOBAL}\n/*\n${SHARD}\n*/\n`,
    `${GLOBAL}\nconst example = "${SHARD}"\n`,
    `${GLOBAL}\nconst example = \`${SHARD}\`\n`,
  ])
    assert.deepEqual(repoDatabaseErrors({ path: REPO, text }), [], text)
})

test('E16 a type-only import and an export from a schema count as imports', () => {
  for (const shard of [
    "import type { Member } from '#server/db/schema/shard.d1'",
    "export { members } from '#server/db/schema/shard.d1'",
  ])
    assert.equal(repoDatabaseErrors({ path: REPO, text: `${GLOBAL}\n${shard}\n` }).length, 1, shard)
})

test('E16 only repos are checked: logic, routes and tests that read both are not this rule', () => {
  const both = `${GLOBAL}\n${SHARD}\n`
  for (const path of [
    'modules/_core/src/server/use-cases/companies/creation/create-company/create-company.logic.ts',
    'modules/_core/src/server/use-cases/companies/creation/create-company/create-company.databases.int.test.ts',
    'modules/_core/src/server/db/schema/index.ts',
  ])
    assert.deepEqual(repoDatabaseErrors({ path, text: both }), [], path)
})

test('E16 a repo of any module is checked', () => {
  const path = 'modules/ganado/src/server/use-cases/herds/_repo/herd.d1.repo.ts'

  assert.equal(repoDatabaseErrors({ path, text: `${GLOBAL}\n${SHARD}\n` }).length, 1)
})

test('E16 the whole run reports the repo that imports both schemas', () => {
  const errors = conventionErrors({
    files: [REPO],
    read: () => `${GLOBAL}\n${SHARD}\n`,
    domains: ['companies'],
  })

  assert.ok(
    errors.some((error) => error.startsWith(REPO) && /shard\.d1/.test(error)),
    errors.join('\n'),
  )
})

test('E16 a split shard schema file counts as the shard schema, as a split global one does', () => {
  const text = `${GLOBAL}\nimport { members } from '#server/db/schema/shard-people.d1'\n`

  assert.equal(repoDatabaseErrors({ path: REPO, text }).length, 1)
})

test('E16 the whole run reports a repo that imports both schemas once', () => {
  const errors = conventionErrors({
    files: [REPO],
    read: () => `${GLOBAL}\n${SHARD}\n`,
    domains: ['companies'],
  }).filter((error) => error.startsWith(REPO))

  assert.equal(errors.length, 1, errors.join('\n'))
})
