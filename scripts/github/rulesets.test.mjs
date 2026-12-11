import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

// Ticket 230: what setup-repo.sh applies to GitHub must keep ADR-0093's guarantees.
const dir = new URL('../../.github/rulesets/', import.meta.url)
const rulesets = readdirSync(dir)
  .filter((name) => name.endsWith('.json'))
  .map((name) => JSON.parse(readFileSync(new URL(name, dir), 'utf8')))
// A disabled or "evaluate" ruleset, or one that excludes the default branch, protects nothing.
const onMaster = rulesets.filter(
  (r) =>
    r.enforcement === 'active' &&
    r.target === 'branch' &&
    r.conditions.ref_name.include.includes('~DEFAULT_BRANCH') &&
    !r.conditions.ref_name.exclude.length,
)
const types = (ruleset) => ruleset.rules.map((rule) => rule.type)
const ruleOf = (type) => onMaster.flatMap((r) => r.rules).find((rule) => rule.type === type)

test('master needs one approval by a code owner, after the last push', () => {
  const { parameters } = ruleOf('pull_request')
  assert.equal(parameters.required_approving_review_count, 1)
  assert.equal(parameters.require_code_owner_review, true)
  assert.equal(parameters.require_last_push_approval, true)
  assert.equal(parameters.dismiss_stale_reviews_on_push, true)
})

// A GitHub App can approve a PR it did not open; it can never be a code owner.
test('every file is owned by the project account, never by an App', () => {
  const owners = readFileSync(new URL('../../.github/CODEOWNERS', import.meta.url), 'utf8')
    .split('\n')
    .filter((line) => line.trim() && !line.startsWith('#'))
  assert.deepEqual(owners, ['* @workampo-dev'])
})

test('only the repository or organization admin may bypass a ruleset, and only on a PR', () => {
  for (const ruleset of rulesets)
    for (const actor of ruleset.bypass_actors) {
      assert.ok(
        ['RepositoryRole', 'OrganizationAdmin'].includes(actor.actor_type),
        `${ruleset.name}: ${actor.actor_type} bypasses it`,
      )
      assert.equal(actor.bypass_mode, 'pull_request', `${ruleset.name}: a bypass outside PRs`)
      // 5 is GitHub's id of the repository admin role; another id would widen the bypass.
      if (actor.actor_type === 'RepositoryRole') assert.equal(actor.actor_id, 5)
    }
})

test('the check, linear history, no deletion and no force push on master have no bypass', () => {
  const guarded = [
    'required_status_checks',
    'required_linear_history',
    'deletion',
    'non_fast_forward',
  ]
  for (const type of guarded) {
    const holders = onMaster.filter((r) => types(r).includes(type))
    assert.ok(holders.length, `no active ruleset on master has ${type}`)
    for (const r of holders)
      assert.deepEqual(r.bypass_actors, [], `${r.name} lets ${type} be bypassed`)
  }
  // The id is GitHub Actions': without it, anyone able to post a status named "check" passes it.
  const { parameters } = ruleOf('required_status_checks')
  assert.equal(parameters.strict_required_status_checks_policy, true)
  assert.deepEqual(parameters.required_status_checks, [
    { context: 'check', integration_id: 15368 },
    { context: 'check-pr', integration_id: 15368 },
  ])
})

test('the person can skip only the approval', () => {
  const master = rulesets.find((r) => r.name === 'master')
  assert.deepEqual(types(master), ['pull_request'])
  assert.deepEqual(master.bypass_actors.map((a) => a.actor_type).toSorted(), [
    'OrganizationAdmin',
    'RepositoryRole',
  ])
})

// setup-repo.sh applies the files in glob order: the checks must exist before master drops them.
test('master-checks.json is applied before master.json', () => {
  const names = readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .toSorted()
  assert.ok(names.indexOf('master-checks.json') < names.indexOf('master.json'))
})
