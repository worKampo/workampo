// ticket: #573
// Note 573 of the batch: a unit's name and kind are kept in NFC since this change, and the name's sibling key
// (`name_key`) is taken from that NFC name. A unit written before it with an accent typed apart («e» plus a
// combining accent) gets its name, kind and key in NFC, so the sibling check finds it. Only the rows that change
// are written, and only while they still hold what was read (a rename in between wins): a rerun writes nothing.
// The root's name is the company's, already NFC; its key stays null.
// Two siblings that only differed by how an accent was typed end with one key; the index is not unique, so
// nothing fails and the next rename of either asks for another name.
import { sqlLiteral } from '../../../scripts/db/_shared/d1.mjs'

export const description = 'Unit names and kinds in NFC, with their sibling key'
export const database = 'shard'

// Copies of personText and nameKey in modules/_core/src/domain: a backfill runs under plain Node and cannot
// import the module's domain.
const personText = (text) => text.trim().normalize('NFC')
export const nameKey = (name) => personText(name).toLocaleLowerCase('es').replaceAll('ς', 'σ')

export function select(limit, after) {
  return `SELECT id, parent_id, name, kind, name_key FROM core_units WHERE (${after} IS NULL OR id > ${after}) ORDER BY id LIMIT ${limit}`
}

export function apply(rows) {
  return rows.flatMap((row) => {
    const name = row.name === null ? null : personText(row.name)
    const kind = personText(row.kind)
    const key = row.parent_id === null || name === null ? row.name_key : nameKey(name)
    if (name === row.name && kind === row.kind && key === row.name_key) return []

    return [
      `UPDATE core_units SET name = ${sqlLiteral(name)}, kind = ${sqlLiteral(kind)}, name_key = ${sqlLiteral(key)} WHERE id = ${sqlLiteral(row.id)} AND name IS ${sqlLiteral(row.name)} AND kind = ${sqlLiteral(row.kind)} AND name_key IS ${sqlLiteral(row.name_key)}`,
    ]
  })
}
