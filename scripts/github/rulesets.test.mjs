import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { parse } from 'yaml'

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

// ADR-0102: in the no-customers mode the agents' App may bypass the approval of master (and only
// that ruleset), so `pnpm work merge` can merge S and M PRs; the checks still apply to it.
const project = parse(readFileSync(new URL('../../project.yaml', import.meta.url), 'utf8'))

// Why a bypass actor is not allowed, or null when it is.
export function bypassProblem({ ruleset, actor, appId, noCustomers }) {
  if (actor.bypass_mode !== 'pull_request') return 'a bypass outside PRs'
  if (['RepositoryRole', 'OrganizationAdmin'].includes(actor.actor_type)) {
    // 5 is GitHub's id of the repository admin role; another id would widen the bypass.
    return actor.actor_type === 'RepositoryRole' && actor.actor_id !== 5
      ? 'a role other than admin'
      : null
  }
  if (actor.actor_type !== 'Integration') return `${actor.actor_type} bypasses it`
  if (ruleset !== 'master') return 'the App bypasses a ruleset other than master'
  if (actor.actor_id !== appId) return 'an App other than the agents App bypasses it'
  if (noCustomers !== true) return 'the App still bypasses master with the no-customers mode off'
  return null
}

test('only the admin, and in no-customers mode the agents App, may bypass a ruleset, and only on a PR', () => {
  for (const ruleset of rulesets)
    for (const actor of ruleset.bypass_actors)
      assert.equal(
        bypassProblem({
          ruleset: ruleset.name,
          actor,
          appId: project.github.agentsApp.appId,
          noCustomers: project.work.noCustomers,
        }),
        null,
        `${ruleset.name}: ${actor.actor_type}`,
      )
})

test('the bypass rule allows the App only in master, with its id, on a PR and with the switch on', () => {
  const on = { appId: 7, noCustomers: true }
  const app = { actor_type: 'Integration', actor_id: 7, bypass_mode: 'pull_request' }
  assert.equal(bypassProblem({ ruleset: 'master', actor: app, ...on }), null)
  assert.match(
    bypassProblem({ ruleset: 'master', actor: app, ...{ ...on, noCustomers: false } }),
    /mode off/,
  )
  assert.match(
    bypassProblem({ ruleset: 'master', actor: app, ...{ ...on, noCustomers: undefined } }),
    /mode off/,
  )
  assert.match(bypassProblem({ ruleset: 'master-checks', actor: app, ...on }), /other than master/)
  assert.match(
    bypassProblem({ ruleset: 'master', actor: { ...app, actor_id: 8 }, ...on }),
    /other than the agents App/,
  )
  assert.match(
    bypassProblem({ ruleset: 'master', actor: { ...app, bypass_mode: 'always' }, ...on }),
    /outside PRs/,
  )
  assert.match(
    bypassProblem({
      ruleset: 'master',
      actor: { actor_type: 'Team', actor_id: 1, bypass_mode: 'pull_request' },
      ...on,
    }),
    /Team/,
  )
  assert.match(
    bypassProblem({
      ruleset: 'master',
      actor: { actor_type: 'RepositoryRole', actor_id: 4, bypass_mode: 'pull_request' },
      ...on,
    }),
    /other than admin/,
  )
})

test('with the no-customers switch on, the App is the only App bypass, on master; off, there is none', () => {
  const apps = (r) => r.bypass_actors.filter((a) => a.actor_type === 'Integration')
  const expected = project.work.noCustomers === true ? [project.github.agentsApp.appId] : []
  assert.deepEqual(
    apps(rulesets.find((r) => r.name === 'master')).map((a) => a.actor_id),
    expected,
  )
  for (const r of rulesets.filter((x) => x.name !== 'master')) assert.deepEqual(apps(r), [])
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

test('the person and the App can skip only the approval', () => {
  const master = rulesets.find((r) => r.name === 'master')
  assert.deepEqual(types(master), ['pull_request'])
  const kinds = ['OrganizationAdmin', 'RepositoryRole']
  if (project.work.noCustomers === true) kinds.unshift('Integration')
  assert.deepEqual(master.bypass_actors.map((a) => a.actor_type).toSorted(), kinds)
})

// setup-repo.sh applies the files in glob order: the checks must exist before master drops them.
test('master-checks.json is applied before master.json', () => {
  const names = readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .toSorted()
  assert.ok(names.indexOf('master-checks.json') < names.indexOf('master.json'))
})
