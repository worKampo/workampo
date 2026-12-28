import assert from 'node:assert/strict'
import { test } from 'node:test'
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
