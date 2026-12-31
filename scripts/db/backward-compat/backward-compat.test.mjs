import assert from 'node:assert/strict'
import { test } from 'node:test'

import { compatPlan, newMigrations, runBaseTests, skipPending } from './backward-compat.mjs'

const GLOBAL = 'packages/db/migrations/global.d1'
const SHARD = 'packages/db/migrations/shard.d1'

test('new migrations are the added .sql files under packages/db/migrations', async () => {
  const entries = [
    { status: 'A', paths: [`${GLOBAL}/0012_add_users_title.sql`] },
    { status: 'A', paths: [`${SHARD}/0003_create_teams.sql`] },
    { status: 'A', paths: [`${GLOBAL}/meta/0012_snapshot.json`] },
    { status: 'M', paths: [`${GLOBAL}/meta/_journal.json`] },
    { status: 'M', paths: [`${GLOBAL}/0011_add_users_language.sql`] },
    { status: 'D', paths: [`${GLOBAL}/0010_add_users_name.sql`] },
    { status: 'A', paths: ['scripts/db/fixtures/seed.sql'] },
    { status: 'A', paths: [`${GLOBAL}/README.md`] },
    { status: 'R', paths: [`${GLOBAL}/0009_x.sql`, `${GLOBAL}/0013_add_users_role.sql`] },
  ]
  assert.deepEqual(newMigrations(entries), [
    `${GLOBAL}/0012_add_users_title.sql`,
    `${SHARD}/0003_create_teams.sql`,
    `${GLOBAL}/0013_add_users_role.sql`,
  ])
  assert.deepEqual(newMigrations([]), [])
})

const GRANTED = '## Updates\n\n- In force: `ADR-0033 exception: ticket 226`.\n'

test('without new migrations the compat test is skipped', async () => {
  const plan = compatPlan([], { readText: () => assert.fail('reads no file') })
  assert.equal(plan.action, 'skip')
  assert.equal(typeof plan.reason, 'string')
  assert.ok(plan.reason.length > 0)
})

test('an excepted migration beside one without the exception fails the plan', () => {
  const texts = {
    [`${GLOBAL}/0012_add_users_title.sql`]: '-- ticket: #226\nALTER TABLE `users` ADD `t` text;',
    [`${GLOBAL}/0013_rename_users.sql`]:
      '-- ticket: #226\n-- contract: ADR-0033 exception\nALTER TABLE `users` RENAME TO `core_users`;',
  }
  assert.throws(
    () =>
      compatPlan(Object.keys(texts), {
        readText: (path) => texts[path],
        baseAdr0033: GRANTED,
        branchTicket: 226,
      }),
    /0012_add_users_title\.sql/,
  )
})

test('new migrations all with the ADR-0033 exception skip it with a notice', async () => {
  const texts = {
    [`${GLOBAL}/0013_rename_users.sql`]:
      '-- ticket: #226\n-- contract: ADR-0033 exception\nALTER TABLE `users` RENAME TO `core_users`;',
  }
  const read = (path) => texts[path]
  const plan = compatPlan(Object.keys(texts), {
    readText: read,
    baseAdr0033: GRANTED,
    branchTicket: 226,
  })
  assert.equal(plan.action, 'skip')
  assert.match(plan.reason, /exception/i)
  assert.match(plan.reason, /0013_rename_users\.sql/)
  // A trailing space is still the header.
  const spaced = (path) => read(path).replace('exception\n', 'exception \n')
  assert.equal(
    compatPlan(Object.keys(texts), { readText: spaced, baseAdr0033: GRANTED, branchTicket: 226 })
      .action,
    'skip',
  )
  // Not granted by the base, or on another ticket's branch: the test runs.
  for (const [adr, ticket] of [
    ['## Updates\n\n- Nothing.\n', 226],
    [GRANTED, 300],
  ])
    assert.deepEqual(
      compatPlan(Object.keys(texts), { readText: read, baseAdr0033: adr, branchTicket: ticket }),
      { action: 'run' },
    )
})

test('a restart its base grants skips it with a notice, only on its ticket and taking one away', () => {
  const plan = (options) =>
    compatPlan([`${GLOBAL}/0000_create_user.sql`], {
      readText: () => '-- ticket: #805\nCREATE TABLE `user` (id text);',
      baseAdr0033: '## Updates\n\n- In force: `ADR-0033 restart: ticket 805`.\n',
      baseProject: 'customers: false',
      branchTicket: 805,
      removes: true,
      ...options,
    })

  assert.equal(plan().action, 'skip')
  assert.match(plan().reason, /ADR-0033 restart/)
  for (const options of [
    { branchTicket: 300 },
    { baseAdr0033: GRANTED },
    { baseProject: 'customers: true' },
    { removes: false },
  ])
    assert.deepEqual(plan(options), { action: 'run' })
})

test('new migrations without the exception run the compat test', async () => {
  const texts = {
    [`${GLOBAL}/0012_add_users_title.sql`]: '-- ticket: #60\nALTER TABLE `users` ADD `t` text;',
    [`${SHARD}/0003_drop_units_name.sql`]:
      '-- ticket: #61\n-- contract: #50\nALTER TABLE `units` DROP COLUMN `name`;',
  }
  assert.deepEqual(compatPlan(Object.keys(texts), { readText: (path) => texts[path] }), {
    action: 'run',
  })
})

test('the exception counts only as a header, never in the body', () => {
  const file = `${GLOBAL}/0012_add_users_title.sql`
  const text = [
    '-- ticket: #60',
    'ALTER TABLE `users` ADD `t` text;',
    '-- contract: ADR-0033 exception',
  ].join('\n')
  assert.deepEqual(
    compatPlan([file], { readText: () => text, baseAdr0033: GRANTED, branchTicket: 60 }),
    { action: 'run' },
  )
})

// Records what the runner does; `failOn` makes the first command containing it throw.
function fakeIo(failOn) {
  const [steps, envs] = [[], []]
  return {
    steps,
    envs,
    io: {
      env: { GIT_INDEX_FILE: '.git/index', GIT_DIR: '.git', PATH: '/bin' },
      // biome-ignore lint/complexity/useMaxParams: io.run keeps execFileSync's (file, args, options).
      run: (command, args, options) => {
        const line = [command, ...args].join(' ')
        steps.push(line)
        envs.push(options?.env)
        if (failOn && line.includes(failOn)) throw new Error(`failed: ${line}`)
      },
      tempDir: () => 'tmp/compat',
      remove: (path) => steps.push(`remove ${path.replaceAll('\\', '/')}`),
      copy: (from, to) => steps.push(`copy ${from} ${to.replaceAll('\\', '/')}`),
      skipPending: (dir) => steps.push(`skip pending ${dir}`),
      migrations: 'branch-migrations',
    },
  }
}

test("the base's D1 suites run against the branch's migrations, then the worktree goes", () => {
  const { io, steps } = fakeIo()
  runBaseTests('base-sha', io)
  assert.deepEqual(steps, [
    'git worktree add --detach tmp/compat base-sha',
    'remove tmp/compat/packages/db/migrations',
    'copy branch-migrations tmp/compat/packages/db/migrations',
    'skip pending tmp/compat',
    'pnpm install --frozen-lockfile --prefer-offline',
    'pnpm --filter @workampo/core exec vitest run --project core-api',
    'pnpm exec turbo run build --filter=@workampo/api^...',
    'pnpm --filter @workampo/api exec vitest run',
    'git worktree remove --force tmp/compat',
    'remove tmp/compat',
  ])
})

// Ticket #591: the base's red tests of the branch's own ticket pass with its migrations, and vitest fails an
// `it.fails` that passes. They test code the base does not have, so the base runs them skipped.
test("the base's it.fails tests run skipped, and nothing else changes", () => {
  const text = [
    "it.fails('a red test', async () => {})",
    "  test.fails('another', () => {})",
    "it('stays', () => expect(fails()).toBe(1))",
    "describe.fails ?? it.skip('already skipped', () => {})",
    'const x = { fails: 1 }; edit.fails(1)',
  ].join('\n')
  assert.equal(
    skipPending(text),
    [
      "it.skip('a red test', async () => {})",
      "  test.skip('another', () => {})",
      "it('stays', () => expect(fails()).toBe(1))",
      "describe.fails ?? it.skip('already skipped', () => {})",
      'const x = { fails: 1 }; edit.fails(1)',
    ].join('\n'),
  )
})

test('a failing base test fails the run and still removes the worktree', () => {
  const { io, steps } = fakeIo('--project core-api')
  assert.throws(() => runBaseTests('base-sha', io), /core-api/)
  assert.ok(steps.includes('git worktree remove --force tmp/compat'))
  assert.equal(steps.at(-1), 'remove tmp/compat')
  assert.ok(!steps.some((line) => line.includes('@workampo/api')))
})

test('a failed worktree add reports its own error and removes only the temp dir', () => {
  const { io, steps } = fakeIo('worktree add')
  assert.throws(() => runBaseTests('base-sha', io), /worktree add/)
  assert.deepEqual(steps, ['git worktree add --detach tmp/compat base-sha', 'remove tmp/compat'])
})

test('a failed worktree removal does not hide the failing test', () => {
  const { io, steps } = fakeIo('--project core-api')
  const failingRemove = {
    ...io,
    run: (command, args) => {
      if (args.includes('remove')) throw new Error('locked')
      return io.run(command, args)
    },
  }
  assert.throws(() => runBaseTests('base-sha', failingRemove), /core-api/)
  assert.equal(steps.at(-1), 'remove tmp/compat')
})

// Note 618: from the pre-commit the hook's GIT_INDEX_FILE would take the new worktree's index.
test("the worktree and the base's suites run without the hook's git variables", () => {
  const { io, envs } = fakeIo()
  runBaseTests('base-sha', io)
  assert.ok(envs.length > 0)
  for (const env of envs) assert.deepEqual(env, { PATH: '/bin' })
})
