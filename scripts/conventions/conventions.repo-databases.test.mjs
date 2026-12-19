import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as rules from './api-rules.mjs'
import { conventionErrors } from './conventions.mjs'

// Ticket #455, E16 (ADR-0095 point 7): a list reads one database, so a repo never imports the schema of
// DB_GLOBAL and the one of a shard at once. The rule is `repoDatabaseErrors({ path, text })` of
// api-rules.mjs, run by conventions.mjs. Each test is `todo` until T7 builds it.
const T7 = { todo: 'T7 of #455: repoDatabaseErrors in api-rules.mjs' }

const REPO = 'modules/_core/src/server/use-cases/companies/_repo/company-creation.d1.repo.ts'
const GLOBAL = "import { companies, memberships } from '#server/db/schema/global.d1'"
const SHARD = "import { assignments, members } from '#server/db/schema/shard.d1'"

function repoDatabaseErrors(file) {
  if (typeof rules.repoDatabaseErrors !== 'function')
    throw new Error('api-rules.mjs has no repoDatabaseErrors yet')

  return rules.repoDatabaseErrors(file)
}

test(
  'E16 a repo that imports the schemas of DB_GLOBAL and of a shard is an error naming the file',
  T7,
  () => {
    const errors = repoDatabaseErrors({ path: REPO, text: `${GLOBAL}\n${SHARD}\n` })

    assert.equal(errors.length, 1)
    assert.ok(errors[0].startsWith(REPO), errors[0])
    assert.match(errors[0], /global\.d1/)
    assert.match(errors[0], /shard\.d1/)
  },
)

test('E16 a repo that imports one schema is fine', T7, () => {
  assert.deepEqual(repoDatabaseErrors({ path: REPO, text: `${GLOBAL}\n` }), [])
  assert.deepEqual(
    repoDatabaseErrors({
      path: 'modules/_core/src/server/use-cases/companies/_repo/company-shard-creation.d1.repo.ts',
      text: `${SHARD}\n`,
    }),
    [],
  )
})

test(
  'E16 shard.d1.repo.ts, which imports only the global shards table to resolve a binding, is fine',
  T7,
  () => {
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
  },
)

test('E16 the imports are found across lines, with types and in any order', T7, () => {
  const text = [
    "import { shardClient } from '../../_shared/_repo/shard.d1.repo'",
    'import {',
    '  assignments,',
    '  type companyProfiles,',
    "} from '#server/db/schema/shard.d1'",
    "import { users } from '#server/db/schema/global.d1'",
  ].join('\n')

  assert.equal(repoDatabaseErrors({ path: REPO, text }).length, 1)
})

test('E16 importing a repo of the other database is not importing its schema', T7, () => {
  const text = [
    GLOBAL,
    "import { companyProfileRepo } from './company-profile.d1.repo'",
    "import { shardClient } from '../../_shared/_repo/shard.d1.repo'",
  ].join('\n')

  assert.deepEqual(repoDatabaseErrors({ path: REPO, text }), [])
})

test(
  'E16 only repos are checked: logic, routes and tests that read both are not this rule',
  T7,
  () => {
    const both = `${GLOBAL}\n${SHARD}\n`
    for (const path of [
      'modules/_core/src/server/use-cases/companies/creation/create-company/create-company.logic.ts',
      'modules/_core/src/server/use-cases/companies/creation/create-company/create-company.databases.int.test.ts',
      'modules/_core/src/server/db/schema/index.ts',
    ])
      assert.deepEqual(repoDatabaseErrors({ path, text: both }), [], path)
  },
)

test('E16 a repo of any module is checked', T7, () => {
  const path = 'modules/ganado/src/server/use-cases/herds/_repo/herd.d1.repo.ts'

  assert.equal(repoDatabaseErrors({ path, text: `${GLOBAL}\n${SHARD}\n` }).length, 1)
})

test('E16 the whole run reports the repo that imports both schemas', T7, () => {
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
