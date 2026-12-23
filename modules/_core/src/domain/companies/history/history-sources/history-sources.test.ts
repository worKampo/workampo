import { describe, expect, it } from 'vitest'
import { areaOf } from '../_shared/history-list'
import { type HistoryFilters, historySources } from './history-sources'

const companyId = 'company'
const none: HistoryFilters = {
  from: '2026-12-01T00:00:00.000Z',
  to: '2026-12-31T00:00:00.000Z',
  areas: [],
  actions: [],
  actorIds: [],
  targetIds: [],
  unitIds: [],
}
const sources = (filters: Partial<HistoryFilters>) =>
  historySources({ ...none, ...filters }, { companyId })
const asked = (filters: Partial<HistoryFilters>) => {
  const { own, support } = sources(filters)
  return [own && 'own', support && 'support'].filter(Boolean)
}

describe('historySources', () => {
  it('asks both with no filter, and with the ones both hold', () => {
    expect(asked({})).toEqual(['own', 'support'])
    expect(sources({ actions: ['core.units.moved'], targetIds: ['ana'] }).support).toEqual({
      from: none.from,
      to: none.to,
      actions: ['core.units.moved'],
      targetIds: ['ana'],
    })
  })

  it('a person asks only the company’s own entries, and support only its own', () => {
    expect(asked({ actorIds: ['ana'] })).toEqual(['own'])
    expect(asked({ actorIds: ['support'] })).toEqual(['support'])
    expect(sources({ actorIds: ['support', 'ana'] })).toMatchObject({
      own: { actorIds: ['ana'] },
      support: {},
    })
  })

  it('an area asks whoever holds it, and one that is no area asks nobody', () => {
    expect(asked({ areas: ['core.units'] })).toEqual(['own'])
    expect(asked({ areas: ['support'] })).toEqual(['support'])
    expect(sources({ areas: ['support', 'core.units'] }).own?.areas).toEqual(['core.units'])
    for (const area of ['core', 'core.', 'core.units.moved'])
      expect(asked({ areas: [area] })).toEqual([])
  })

  it('a unit leaves support out, and the root is no filter', () => {
    expect(asked({ unitIds: ['north'] })).toEqual(['own'])
    expect(asked({ unitIds: ['north', companyId] })).toEqual(['own', 'support'])
    expect(sources({ unitIds: ['north', companyId] }).own?.unitIds).toEqual([])
  })

  it('filters that no source holds together ask nobody', () => {
    expect(asked({ actorIds: ['support'], areas: ['core.units'] })).toEqual([])
    expect(asked({ actorIds: ['support'], unitIds: ['north'] })).toEqual([])
  })
})

describe('areaOf', () => {
  it('is the module and the resource of an event', () => {
    expect(areaOf('core.units.kind_changed')).toBe('core.units')
  })
})
