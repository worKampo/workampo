import { describe, expect, it } from 'vitest'
import { sampleConfig } from '../../test-support/_shared/sample-list.test-support'
import { UNBUILT_LIST_OPTIONS, unbuiltListOptions } from './list-unbuilt'

// Ticket #395: «Una prueba lista qué opciones declaradas por las pantallas no tienen aún implementación».
const OPTIONS = [
  'views',
  'startView',
  'viewsOn',
  'export',
  'import',
  'pager.more',
  'menu.save',
  'menu.export',
]

const MORE_OPTIONS = [
  'limit',
  'more',
  'url',
  'views.saved',
  'onSave',
  'views.fig',
  'views.value',
  'views.status',
  'figures.view',
  'onExport',
  'pager.step',
  'pager.tail',
  'pager.end',
]

const declaresEverything = () =>
  sampleConfig({
    views: [{ id: 'all', label: 'Todos', set: {} }],
    startView: 'all',
    viewsOn: true,
    export: 'back',
    import: { template: 'members.csv' },
    pager: { more: true },
    menu: ['save', 'columns', 'sort', 'reset', 'export'],
  })

describe('unbuilt list options', () => {
  it('lists what comes with each ticket: every option the config accepts and does not draw yet, with the ticket that builds it', async () => {
    expect(Object.keys(UNBUILT_LIST_OPTIONS).slice(0, OPTIONS.length)).toEqual(OPTIONS)
    for (const ticket of Object.values(UNBUILT_LIST_OPTIONS)) expect(ticket).toMatch(/^#\d+$/)
    expect(UNBUILT_LIST_OPTIONS['pager.more']).toBe('#462')
  })

  it('names, of a config, the declared options that are not built', async () => {
    expect(unbuiltListOptions(declaresEverything())).toEqual(OPTIONS)
  })

  it('lists nothing for a config that declares none of them', async () => {
    expect(unbuiltListOptions(sampleConfig())).toEqual([])
  })

  it('lists only the ones declared, in the order of the table above', async () => {
    const config = sampleConfig({ export: 'front', menu: ['columns', 'export'], viewsOn: false })

    expect(unbuiltListOptions(config)).toEqual(['viewsOn', 'export', 'menu.export'])
  })

  it('a menu without `save` and `export`, and a pager without `more`, declare nothing unbuilt', async () => {
    expect(
      unbuiltListOptions(sampleConfig({ menu: ['columns', 'sort', 'reset'], pager: false })),
    ).toEqual([])
  })

  it('names the rest of the prototype options the config accepts and nothing draws yet, with their tickets', async () => {
    const views = [
      { id: 'all', label: 'Todos', set: {}, saved: true, fig: 'Todos', value: 1, status: 'ok' },
    ]
    const figures = [{ id: 'all', label: 'Todos', set: {}, view: 'Todos' }]
    const extra = {
      limit: 5,
      more: { label: () => 'Ver las 6' },
      url: true,
      onSave: () => undefined,
      onExport: () => undefined,
      pager: { step: 10, tail: 'fin', end: { label: 'Terminar', act: () => undefined } },
    }
    const config = { ...sampleConfig(), ...extra, views, figures }

    expect(Object.keys(UNBUILT_LIST_OPTIONS)).toEqual([...OPTIONS, ...MORE_OPTIONS])
    expect(unbuiltListOptions(config)).toEqual(['views', ...MORE_OPTIONS])
    expect(UNBUILT_LIST_OPTIONS.limit).toBe('#336')
    expect(UNBUILT_LIST_OPTIONS.url).toBe('#73')
  })
})
