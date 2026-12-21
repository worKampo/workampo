import assert from 'node:assert/strict'
import { test } from 'node:test'
import { apply, nameKey } from '../../packages/db/backfills/2026-12-21-units-names-nfc.mjs'

// Note 573: the units written before names were kept in NFC get their name, kind and sibling key in NFC.
const DECOMPOSED = 'Almace\u0301n Norte'
const unit = (fields) => ({
  id: 'u1',
  parent_id: 'root',
  name: 'Almacén Norte',
  kind: 'Área',
  name_key: 'almacén norte',
  ...fields,
})

test('a name or a kind with an accent typed apart is written in NFC, with the key of the NFC name, only while the row still holds what was read', () => {
  assert.deepEqual(apply([unit({ name: DECOMPOSED, name_key: DECOMPOSED.toLowerCase() })]), [
    `UPDATE core_units SET name = 'Almacén Norte', kind = 'Área', name_key = 'almacén norte' WHERE id = 'u1' AND name IS '${DECOMPOSED}' AND kind = 'Área' AND name_key IS '${DECOMPOSED.toLowerCase()}'`,
  ])
  assert.equal(apply([unit({ kind: 'A\u0301rea' })]).length, 1)
})

test('a unit already in NFC writes nothing, so a rerun changes nothing', () => {
  assert.deepEqual(apply([unit({})]), [])
})

test('the root keeps its null key', () => {
  assert.deepEqual(
    apply([unit({ parent_id: null, name: 'Northwind', kind: '', name_key: null })]),
    [],
  )
})

test('the copy of nameKey folds case and a final sigma like the domain, on the NFC name', () => {
  assert.equal(nameKey(DECOMPOSED), nameKey('ALMACÉN NORTE'))
  assert.equal(nameKey('ΟΣ'), nameKey('ος'))
})
