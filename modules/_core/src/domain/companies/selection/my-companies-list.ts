import { defineList } from '@workampo/protocol/list-query'

export const myCompaniesList = defineList({
  sortable: ['name'],
  defaultSort: 'name',
  search: true,
  filters: {},
})
