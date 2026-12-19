import { describe, expect, it } from 'vitest'
import { loadListQuery, loadListState } from '../test-support/planned.test-support'
import { sampleConfig } from '../test-support/sample-list.test-support'

// Ticket #395, «El estado de la tabla va y vuelve de la URL y de la API con el contrato de listados» (#394):
// `state/list-query.ts` does not exist yet, so each test is `it.fails` until T3 builds it.
const config = sampleConfig()

describe('listStateToQuery', () => {
  it.fails("the list at rest asks with the spec's defaults, the single group with its default value", async () => {
    const { listStateToQuery } = await loadListQuery()
    const { defaultListState } = await loadListState()

    expect(listStateToQuery(config, defaultListState(config))).toEqual({
      page: 1,
      pageSize: 50,
      q: '',
      sort: 'name',
      filters: { period: ['30d'] },
    })
  })

  it.fails('carries the search, sort, page and page size as the API names them', async () => {
    const { listStateToQuery } = await loadListQuery()
    const query = listStateToQuery(config, {
      q: 'Zoë 山田',
      sort: '-joined',
      page: 3,
      pageSize: 25,
      f: {},
      hidden: [],
    })

    expect(query).toMatchObject({ q: 'Zoë 山田', sort: '-joined', page: 3, pageSize: 25 })
  })

  it.fails("carries the filters, drops the empty groups and keeps a single group's other value", async () => {
    const { listStateToQuery } = await loadListQuery()
    const query = listStateToQuery(config, {
      q: '',
      sort: 'name',
      page: 1,
      pageSize: 50,
      f: { role: ['admin', 'owner'], status: [], period: ['7d'] },
      hidden: [],
    })

    expect(query.filters).toEqual({ role: ['admin', 'owner'], period: ['7d'] })
  })

  it.fails('a single group on its default still comes out, resolved by the spec', async () => {
    const { listStateToQuery } = await loadListQuery()
    const query = listStateToQuery(config, {
      q: '',
      sort: 'name',
      page: 1,
      pageSize: 50,
      f: { period: ['30d'] },
      hidden: [],
    })

    expect(query.filters).toEqual({ period: ['30d'] })
  })

  it.fails("does not send the hidden columns nor any key beyond the contract's five", async () => {
    const { listStateToQuery } = await loadListQuery()
    const query = listStateToQuery(config, {
      q: '',
      sort: 'name',
      page: 1,
      pageSize: 50,
      f: {},
      hidden: ['role', 'joined'],
    })

    expect(Object.keys(query).sort()).toEqual(['filters', 'page', 'pageSize', 'q', 'sort'])
  })

  it.fails("resolves with the list's own spec: another default sort and another single default", async () => {
    const { listStateToQuery } = await loadListQuery()
    const spec = {
      ...config.spec,
      defaultSort: '-joined',
      filters: {
        ...config.spec.filters,
        period: { options: ['7d', '30d', '90d'], single: { default: '90d' } },
      },
    }
    const other = sampleConfig({ spec })
    const query = listStateToQuery(other, {
      q: '',
      sort: '',
      page: 1,
      pageSize: 50,
      f: {},
      hidden: [],
    })

    expect(query.sort).toBe('-joined')
    expect(query.filters).toEqual({ period: ['90d'] })
  })

  it.fails('a list with no filters sends none', async () => {
    const { listStateToQuery } = await loadListQuery()
    const spec = { ...config.spec, filters: {} }
    const { filters: _filters, ...rest } = sampleConfig()
    const plain = { ...rest, spec }
    const query = listStateToQuery(plain, {
      q: '',
      sort: 'name',
      page: 1,
      pageSize: 50,
      f: {},
      hidden: [],
    })

    expect(query.filters).toEqual({})
  })
})
