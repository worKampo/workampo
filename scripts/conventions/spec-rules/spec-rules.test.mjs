import assert from 'node:assert/strict'
import { test } from 'node:test'
import { conventionErrors } from '../conventions.mjs'
import { srcLayoutErrors } from '../structure-rules/structure-rules.mjs'
import { specDomains } from './spec-rules.mjs'

const SPECS = [
  'modules/_core/docs/README.md',
  'modules/_core/docs/access.md',
  'modules/_core/docs/companies/README.md',
  'modules/_core/docs/companies/members.md',
  'docs/glossary.md',
]

test('a domain is a spec file or a folder of specs, named once', () => {
  assert.deepEqual(specDomains(SPECS), ['access', 'companies'])
})

test('a code folder is valid with the name of a folder of specs, not with the name of one of its files', () => {
  const layout = (folder) =>
    srcLayoutErrors({
      files: [`modules/_core/src/domain/${folder}/x.ts`],
      domains: specDomains(SPECS),
    })

  assert.deepEqual(layout('companies'), [])
  assert.equal(layout('members').length, 1)
  assert.equal(layout('helpers').length, 1)
})

test('a spec holds 500 lines at most, alone or in a folder; other docs have no limit', () => {
  const errors = (path, lines) =>
    conventionErrors({ files: [path], read: () => 'x\n'.repeat(lines), domains: [] })
  const members = 'modules/_core/docs/companies/members.md'

  assert.deepEqual(errors(members, 500), [])
  assert.deepEqual(errors(members, 501), [
    `${members}: 501 lines, more than 500; split it by topic`,
  ])
  assert.equal(errors('modules/_core/docs/access.md', 501).length, 1)
  assert.deepEqual(errors('docs/learnings.md', 501), [])
})
