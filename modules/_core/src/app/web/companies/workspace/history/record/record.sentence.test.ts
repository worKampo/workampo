import type { TFunction } from 'i18next'
import i18next from 'i18next'
import { beforeAll, describe, expect, it } from 'vitest'
import type { HistoryEntry } from '#app/use-cases/companies/history/_shared/history.types'
import { initI18n } from '../../../../_shared/i18n/i18n'
import { entry } from '../history.page.test-support'
import { sentenceOf } from './record.sentence'

let t: TFunction<'history'>
beforeAll(async () => {
  await initI18n(['es-ES'])
  await i18next.loadNamespaces(['history', 'companies'])
  t = i18next.getFixedT(null, 'history')
})

const ROOT = { id: 'c1', name: 'Northwind', isRoot: true }
const SEDE = { id: 'ss', name: 'Sede Sur', isRoot: false }
const change = (field: string, { before = null, after }: { before?: unknown; after: unknown }) => ({
  field,
  before,
  after,
})
const said = (row: Record<string, unknown>) => sentenceOf(t, entry(1, row) as HistoryEntry)

describe('what happened, in a sentence', () => {
  it.each([
    [
      'core.company.created',
      [change('name', { after: 'Northwind' })],
      'Creó la empresa Northwind.',
    ],
    [
      'core.company.renamed',
      [change('name', { before: 'Northwind', after: 'Northwind Logistics' })],
      'Cambió el nombre de la empresa de Northwind a Northwind Logistics.',
    ],
    [
      'core.company.language_changed',
      [change('language', { before: 'es', after: 'en' })],
      'Cambió el idioma por defecto de Español a English.',
    ],
    [
      'core.company.time_zone_changed',
      [change('time_zone', { before: 'Europe/Madrid', after: 'Atlantic/Canary' })],
      'Cambió la zona horaria de Península y Baleares a Canarias.',
    ],
    // Of a country this version of the web does not know.
    [
      'core.company.time_zone_changed',
      [change('time_zone', { before: 'Europe/Madrid', after: 'America/Santiago' })],
      'Cambió la zona horaria de Península y Baleares a America/Santiago.',
    ],
    ['core.company.confirmed', [], 'Dio por buenos los datos de la empresa.'],
    ['core.units.confirmed', [], 'Dio por buena la estructura.'],
    [
      'core.units.created',
      [change('name', { after: 'Finanzas' }), change('kind', { after: 'Equipo' })],
      'Creó la unidad Finanzas (Equipo).',
    ],
    [
      'core.units.renamed',
      [change('name', { before: 'A', after: 'B' })],
      'Cambió el nombre de A a B.',
    ],
    [
      'core.units.kind_changed',
      [change('kind', { before: 'Sede', after: 'Área' })],
      'Cambió el tipo de Unidad 1 de Sede a Área.',
    ],
    [
      'core.units.moved',
      [change('parent', { before: ROOT, after: SEDE })],
      'Movió Unidad 1 dentro de Sede Sur.',
    ],
    [
      'core.units.moved',
      [change('parent', { before: SEDE, after: ROOT })],
      'Movió Unidad 1 al primer nivel de la empresa.',
    ],
    ['core.units.deactivated', [], 'Desactivó Unidad 1.'],
    ['core.units.reactivated', [], 'Reactivó Unidad 1.'],
    // From a module this version of the web does not know.
    ['other.thing.done', [], 'Hizo otro cambio: Unidad 1.'],
  ])('%s: %#', (...[action, changes, text]) => {
    expect(said({ action, changes })).toBe(text)
  })

  it('names the new owner', () => {
    const target = { type: 'member', userId: 'u', name: 'Marc Puig', state: 'member' }
    expect(said({ action: 'core.members.owner_assigned', target })).toBe(
      'Marc Puig quedó como propietario de la empresa.',
    )
  })

  it('@id:companies-360-6 says who the owner was and who it is now', () => {
    const person = (name: string) => ({ userId: `u-${name}`, name, state: 'member' })
    const target = { type: 'member', ...person('Luis Pérez') }
    const changes = [change('owner', { before: person('Ana Ruiz'), after: person('Luis Pérez') })]
    expect(said({ action: 'core.members.ownership_transferred', target, changes })).toBe(
      'Pasó la propiedad de la empresa de Ana Ruiz a Luis Pérez.',
    )
  })
})

const undoes = { id: 'e0', actor: { userId: 'u-Marc', name: 'Marc Puig', state: 'member' } }

describe('the access of a person, in a sentence', () => {
  const target = { type: 'member', userId: 'u', name: 'Ana Ruiz', state: 'member' }
  const access = { target, units: [SEDE] }
  const role = (before: string | null, after: string | null) => [
    { ...change('role', { before, after }), type: 'role' },
  ]

  it.each([
    ['given', role(null, 'viewer'), 'Dio acceso a Ana Ruiz como Lector en Sede Sur.'],
    [
      'changed',
      role('member', 'admin'),
      'Cambió el rol de Ana Ruiz en Sede Sur de Miembro a Administrador.',
    ],
    ['removed', role('member', null), 'Quitó a Ana Ruiz el acceso de Miembro en Sede Sur.'],
  ])('@id:companies-413-6 %s', (action, ...[changes, sentence]) => {
    expect(said({ ...access, action: `core.members.access_${action}`, changes })).toBe(sentence)
  })

  it.each([
    [
      'given',
      role('viewer', null),
      'Deshizo un cambio de Marc Puig: Ana Ruiz ya no tiene acceso en Sede Sur.',
    ],
    [
      'changed',
      role('admin', 'member'),
      'Deshizo un cambio de Marc Puig: Ana Ruiz vuelve a ser Miembro en Sede Sur.',
    ],
    [
      'removed',
      role(null, 'member'),
      'Deshizo un cambio de Marc Puig: Ana Ruiz vuelve a ser Miembro en Sede Sur.',
    ],
  ])('@id:companies-413-8 %s, undone', (action, ...[changes, sentence]) => {
    expect(said({ ...access, action: `core.members.access_${action}`, changes, undoes })).toBe(
      sentence,
    )
  })

  it('says who was removed from the company', () => {
    expect(said({ ...access, action: 'core.members.removed' })).toBe(
      'Quitó a Ana Ruiz de la empresa.',
    )
  })

  it('@id:access-768-4 says that someone left the company', () => {
    expect(said({ ...access, action: 'core.members.left' })).toBe('Salió de la empresa.')
  })

  it('names the whole company as such', () => {
    const changes = role(null, 'viewer')
    expect(said({ ...access, units: [ROOT], action: 'core.members.access_given', changes })).toBe(
      'Dio acceso a Ana Ruiz como Lector en Toda la empresa.',
    )
  })
})

describe('what an undo did, in a sentence', () => {
  it.each([
    [
      'core.units.renamed',
      [change('name', { before: 'Oficina Norte', after: 'Oficina Centro' })],
      'Deshizo un cambio de Marc Puig: el nombre vuelve a ser Oficina Centro.',
    ],
    [
      'core.units.kind_changed',
      [change('kind', { before: 'Zona', after: 'Almacén' })],
      'Deshizo un cambio de Marc Puig: Unidad 1 vuelve a ser Almacén.',
    ],
  ])('@id:companies-662-2 %s', (action, ...[changes, sentence]) => {
    expect(said({ action, changes, undoes })).toBe(sentence)
  })
})
