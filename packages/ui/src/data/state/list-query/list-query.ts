import { type ListQuery, resolveListQuery } from '@workampo/protocol/list-query'
import type { ListConfig } from '../../config/_shared/list-config'
import type { ListState } from '../../data-list/data-list.types'

// The contract's five keys only: the hidden columns never go to the API.
export function listStateToQuery<Row>(config: ListConfig<Row>, state: ListState): ListQuery {
  return resolveListQuery(config.spec, {
    page: state.page,
    pageSize: state.pageSize,
    q: state.q,
    sort: state.sort,
    filters: state.f,
  })
}
