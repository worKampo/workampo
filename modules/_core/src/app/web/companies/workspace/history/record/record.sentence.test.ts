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
  await i18next.loadNamespaces('history')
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
})

describe('what an undo did, in a sentence', () => {
  const undoes = { id: 'e0', actor: { userId: 'u-Marc', name: 'Marc Puig', state: 'member' } }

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
