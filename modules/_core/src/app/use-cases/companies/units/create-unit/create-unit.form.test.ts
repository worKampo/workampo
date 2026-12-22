import { describe, expect, it } from 'vitest'
import { UNIT_KIND_MAX, UNIT_NAME_MAX } from '#domain/companies/units/unit-name/unit-name'
import { createUnitFormSchema } from './create-unit.form'

const reasons = (input: { name: string; kind: string }) =>
  createUnitFormSchema.safeParse(input).error?.issues.map((issue) => [issue.path[0], issue.message])

describe('createUnitFormSchema', () => {
  it('@id:companies-73-3 trims the name and the kind', () => {
    expect(createUnitFormSchema.parse({ name: '  Finanzas ', kind: ' Equipo ' })).toEqual({
      name: 'Finanzas',
      kind: 'Equipo',
    })
  })

  it('@id:companies-73-3 a blank name or kind is required', () => {
    expect(reasons({ name: '   ', kind: '' })).toEqual([
      ['name', 'required'],
      ['kind', 'required'],
    ])
  })

  it('@id:companies-73-3 a name or kind over its limit is too long, counting code points', () => {
    expect(
      reasons({ name: 'a'.repeat(UNIT_NAME_MAX + 1), kind: 'b'.repeat(UNIT_KIND_MAX + 1) }),
    ).toEqual([
      ['name', 'too_long'],
      ['kind', 'too_long'],
    ])
    expect(
      createUnitFormSchema.safeParse({ name: '😀'.repeat(UNIT_NAME_MAX), kind: 'x' }).success,
    ).toBe(true)
  })
})
