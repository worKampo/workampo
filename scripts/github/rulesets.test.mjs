import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

// Ticket 230: what setup-repo.sh applies to GitHub must keep ADR-0041's guarantees.
const dir = new URL('../../.github/rulesets/', import.meta.url)
const rulesets = readdirSync(dir)
  .filter((name) => name.endsWith('.json'))
  .map((name) => JSON.parse(readFileSync(new URL(name, dir), 'utf8')))
const onMaster = rulesets.filter((r) => r.conditions.ref_name.include.includes('~DEFAULT_BRANCH'))
const types = (ruleset) => ruleset.rules.map((rule) => rule.type)

test('master still needs one approval, and no App can bypass any ruleset', () => {
  const approval = onMaster.flatMap((r) => r.rules).find((rule) => rule.type === 'pull_request')
  assert.ok(approval.parameters.required_approving_review_count >= 1)

  for (const ruleset of rulesets)
    for (const actor of ruleset.bypass_actors) {
      assert.notEqual(actor.actor_type, 'Integration', `${ruleset.name}: an App bypasses it`)
      assert.equal(actor.bypass_mode, 'pull_request', `${ruleset.name}: a bypass outside PRs`)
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
    assert.ok(holders.length, `no ruleset on master has ${type}`)
    for (const r of holders)
      assert.deepEqual(r.bypass_actors, [], `${r.name} lets ${type} be bypassed`)
  }
  const checks = onMaster
    .flatMap((r) => r.rules)
    .find((rule) => rule.type === 'required_status_checks')
  assert.ok(checks.parameters.required_status_checks.some((c) => c.context === 'check'))
})

test('the person can skip only the approval, as repository or organization admin', {
  todo: 'ticket 230',
}, () => {
  const master = rulesets.find((r) => r.name === 'master')
  assert.deepEqual(types(master), ['pull_request'])
  assert.deepEqual(master.bypass_actors.map((a) => a.actor_type).toSorted(), [
    'OrganizationAdmin',
    'RepositoryRole',
  ])
})
