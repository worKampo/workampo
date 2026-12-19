import { describe, expect, it } from 'vitest'
import { loadListUnbuilt } from '../test-support/planned.test-support'
import { sampleConfig } from '../test-support/sample-list.test-support'

// Ticket #395: «Una prueba lista qué opciones declaradas por las pantallas no tienen aún implementación».
// `config/list-unbuilt.ts` does not exist yet, so each test is `it.fails` until T3 builds it.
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
  it.fails('lists what comes with each ticket: every option the config accepts and does not draw yet, with the ticket that builds it', async () => {
    const { UNBUILT_LIST_OPTIONS } = await loadListUnbuilt()

    expect(Object.keys(UNBUILT_LIST_OPTIONS)).toEqual(OPTIONS)
    for (const ticket of Object.values(UNBUILT_LIST_OPTIONS)) expect(ticket).toMatch(/^#\d+$/)
    expect(UNBUILT_LIST_OPTIONS['pager.more']).toBe('#462')
  })

  it.fails('names, of a config, the declared options that are not built', async () => {
    const { unbuiltListOptions } = await loadListUnbuilt()

    expect(unbuiltListOptions(declaresEverything())).toEqual(OPTIONS)
  })

  it.fails('lists nothing for a config that declares none of them', async () => {
    const { unbuiltListOptions } = await loadListUnbuilt()

    expect(unbuiltListOptions(sampleConfig())).toEqual([])
  })

  it.fails('lists only the ones declared, in the order of the table above', async () => {
    const { unbuiltListOptions } = await loadListUnbuilt()
    const config = sampleConfig({ export: 'front', menu: ['columns', 'export'], viewsOn: false })

    expect(unbuiltListOptions(config)).toEqual(['viewsOn', 'export', 'menu.export'])
  })

  it.fails('a menu without `save` and `export`, and a pager without `more`, declare nothing unbuilt', async () => {
    const { unbuiltListOptions } = await loadListUnbuilt()

    expect(
      unbuiltListOptions(sampleConfig({ menu: ['columns', 'sort', 'reset'], pager: false })),
    ).toEqual([])
  })
})
