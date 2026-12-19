import { describe, expect, it } from 'vitest'
import { loadListConfigDefaults } from '../test-support/planned.test-support'
import { sampleConfig } from '../test-support/sample-list.test-support'

// Ticket #395, «Configuración completa desde el principio»: every option has the prototype's default.
// `config/list-config-defaults.ts` does not exist yet, so each test is `it.fails` until T3 builds it.
const ALL_ITEMS = ['save', 'columns', 'sort', 'reset', 'export']

describe('resolveListConfig defaults', () => {
  it.fails('a list without `limit` is the main list, with the URL, every menu item, front export and views', async () => {
    const { resolveListConfig } = await loadListConfigDefaults()
    const resolved = resolveListConfig(sampleConfig())

    expect(resolved.main).toBe(true)
    expect(resolved.url).toBe(true)
    expect(resolved.menu).toEqual(ALL_ITEMS)
    expect(resolved.export).toBe('front')
    expect(resolved.viewsOn).toBe(true)
  })

  it.fails('the pager is on by default', async () => {
    const { resolveListConfig } = await loadListConfigDefaults()

    expect(resolveListConfig(sampleConfig()).pager).toBeTruthy()
  })

  it.fails('the first column is locked and no other one is', async () => {
    const { resolveListConfig } = await loadListConfigDefaults()
    const resolved = resolveListConfig(sampleConfig())

    expect(resolved.columns.map((column) => column.locked === true)).toEqual([
      true,
      false,
      false,
      false,
      false,
    ])
  })

  it.fails('a column the config locks stays locked beside the first one', async () => {
    const { resolveListConfig } = await loadListConfigDefaults()
    const config = sampleConfig()
    const columns = config.columns.map((column) =>
      column.id === 'status' ? { ...column, locked: true } : column,
    )
    const resolved = resolveListConfig({ ...config, columns })

    expect(resolved.columns.filter((column) => column.locked).map((column) => column.id)).toEqual([
      'name',
      'status',
    ])
  })

  it.fails('a list with `limit` is not main: no URL, no views, no pager, and only the sort item as its columns sort', async () => {
    const { resolveListConfig } = await loadListConfigDefaults()
    const resolved = resolveListConfig(sampleConfig({ limit: 5 }))

    expect(resolved.main).toBe(false)
    expect(resolved.url).toBe(false)
    expect(resolved.viewsOn).toBe(false)
    expect(resolved.pager).toBe(false)
    expect(resolved.menu).toEqual(['sort'])
  })

  it.fails('a list that is not main and whose columns do not sort has no menu items', async () => {
    const { resolveListConfig } = await loadListConfigDefaults()
    const config = sampleConfig({ limit: 5 })
    const columns = config.columns.map(({ sort: _sort, ...column }) => column)
    const resolved = resolveListConfig({
      ...config,
      columns,
      spec: { ...config.spec, sortable: ['name'] },
    })

    expect(resolved.menu).toEqual([])
  })

  it.fails('`main: false` takes a list out of the main behaviour even without `limit`', async () => {
    const { resolveListConfig } = await loadListConfigDefaults()
    const resolved = resolveListConfig(sampleConfig({ main: false }))

    expect(resolved.main).toBe(false)
    expect(resolved.url).toBe(false)
    expect(resolved.viewsOn).toBe(false)
  })

  it.fails('what the config declares wins over the default: url, menu, export, pager, viewsOn', async () => {
    const { resolveListConfig } = await loadListConfigDefaults()
    const resolved = resolveListConfig(
      sampleConfig({ url: false, menu: ['columns'], export: 'off', pager: false, viewsOn: false }),
    )

    expect(resolved.main).toBe(true)
    expect(resolved.url).toBe(false)
    expect(resolved.menu).toEqual(['columns'])
    expect(resolved.export).toBe('off')
    expect(resolved.pager).toBe(false)
    expect(resolved.viewsOn).toBe(false)
  })

  it.fails('a menu that leaves `sort` out has no sort item', async () => {
    const { resolveListConfig } = await loadListConfigDefaults()

    expect(resolveListConfig(sampleConfig({ menu: ['reset'] })).menu).not.toContain('sort')
    expect(resolveListConfig(sampleConfig({ limit: 3, menu: ['reset'] })).menu).toEqual(['reset'])
  })

  it.fails('`url: true` on a list that is not main keeps the URL', async () => {
    const { resolveListConfig } = await loadListConfigDefaults()

    expect(resolveListConfig(sampleConfig({ main: false, url: true })).url).toBe(true)
  })

  it.fails('keeps what the config declares and does not change the config it was given', async () => {
    const { resolveListConfig } = await loadListConfigDefaults()
    const config = sampleConfig({
      views: [{ id: 'all', label: 'Todos', set: {} }],
      startView: 'all',
      start: { role: ['admin'] },
    })
    const before = JSON.stringify(config.columns.map((column) => column.locked))
    const resolved = resolveListConfig(config)

    expect(resolved.views).toEqual(config.views)
    expect(resolved.startView).toBe('all')
    expect(resolved.start).toEqual({ role: ['admin'] })
    expect(JSON.stringify(config.columns.map((column) => column.locked))).toBe(before)
  })

  it.fails('a list with no columns resolves without error', async () => {
    const { resolveListConfig } = await loadListConfigDefaults()
    const resolved = resolveListConfig(sampleConfig({ columns: [] }))

    expect(resolved.columns).toEqual([])
  })
})

describe('resolveListConfig sortable columns', () => {
  it.fails('throws when a sortable column is not in `spec.sortable`, naming it', async () => {
    const { resolveListConfig } = await loadListConfigDefaults()
    const config = sampleConfig()
    const spec = { ...config.spec, sortable: ['name', 'role', 'joined'] }

    expect(() => resolveListConfig({ ...config, spec })).toThrow(/status/)
  })

  it.fails('does not throw for a column that cannot sort, nor for a sortable key without a column', async () => {
    const { resolveListConfig } = await loadListConfigDefaults()
    const config = sampleConfig()
    const spec = { ...config.spec, sortable: [...config.spec.sortable, 'created'] }

    expect(() => resolveListConfig({ ...config, spec })).not.toThrow()
  })
})
