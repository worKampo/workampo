import { expect, it } from 'vitest'
import {
  ALMACEN_NORTE,
  FINANZAS,
  off,
  on,
  permissionsOf,
  ROOT,
  S,
  SEDE_NORTE,
  SEDE_SUR,
} from '../_shared/permissions.test-support'
import { seesPerson } from './sees-person'

// Ticket #721: whom each one sees in Equipo, for their record and for the changes of their accesses.

const held = (unitPath: string, isUnitActive = true) => ({ unitPath, isUnitActive })
const northAdmin = permissionsOf([on('admin', SEDE_NORTE)])

it('an admin of a branch sees whoever has an access in it, also with others outside', () => {
  expect(seesPerson(northAdmin, [held(SEDE_NORTE)])).toBe(true)
  expect(seesPerson(northAdmin, [held(SEDE_SUR), held(ALMACEN_NORTE)])).toBe(true)
})

it('an admin of a branch does not see whoever has none in it, or only on a unit turned off', () => {
  for (const accesses of [
    [],
    [held(SEDE_SUR), held(FINANZAS)],
    [held(ROOT)],
    [held(S)],
    [held(ALMACEN_NORTE, false), held(SEDE_SUR)],
  ])
    expect(seesPerson(northAdmin, accesses)).toBe(false)
})

it('whoever sees the whole company sees everyone, also with no active access', () => {
  for (const role of ['owner', 'admin'])
    for (const accesses of [[], [held(SEDE_SUR)], [held(SEDE_SUR, false)]])
      expect(seesPerson(permissionsOf([on(role, ROOT)]), accesses)).toBe(true)
})

it('whoever may see people nowhere sees no one', () => {
  for (const permissions of [
    permissionsOf([on('member', ROOT)]),
    permissionsOf([off('admin', SEDE_NORTE)]),
    permissionsOf([on('admin', ROOT)], { status: 'leaving' }),
  ])
    expect(seesPerson(permissions, [held(SEDE_NORTE)])).toBe(false)
})
