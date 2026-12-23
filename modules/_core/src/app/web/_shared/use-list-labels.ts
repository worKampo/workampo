import type { DataListLabels } from '@workampo/ui/data'
import { useTranslation } from 'react-i18next'

// Every text of the shared list, the same on every page (the package has none of its own).
export function useListLabels(): DataListLabels {
  const { t } = useTranslation('lists')

  return {
    filters: t('labels.filters'),
    filtersActive: (names) => t('labels.filters_active', { names: names.join(', ') }),
    filtersCount: (count) => t('labels.filters_count', { count }),
    clearFilters: t('labels.clear_filters'),
    close: t('labels.close'),
    showResults: (total) =>
      total === undefined ? t('labels.show_results') : t('labels.show_results_total', { total }),
    allOptions: t('labels.all_options'),
    andMore: (first, count) => t('labels.and_more', { first, count }),
    filtersBack: t('labels.filters_back'),
    searchOptions: (group) => t('labels.search_options', { group: group.toLowerCase() }),
    clearSearchInput: t('labels.clear_search_input'),
    tableOptions: t('labels.table_options'),
    visibleColumns: t('labels.visible_columns'),
    sortBy: t('labels.sort_by'),
    direction: t('labels.direction'),
    directionWords: {
      text: [t('labels.text_ascending'), t('labels.text_descending')],
      state: [t('labels.text_ascending'), t('labels.text_descending')],
      number: [t('labels.number_ascending'), t('labels.number_descending')],
      date: [t('labels.date_ascending'), t('labels.date_descending')],
    },
    resetTable: t('labels.reset_table'),
    figures: t('labels.figures'),
    showFigures: t('labels.show_figures'),
    hideFigures: t('labels.hide_figures'),
    pagination: t('labels.pagination'),
    rows: (size) => t('labels.rows', { size }),
    rowsPerPage: t('labels.rows_per_page'),
    range: ({ from, to, total }) => t('labels.range', { from, to, total }),
    pageOf: (page, pages) => t('labels.page_of', { page, pages }),
    page: (page) => t('labels.page', { page }),
    previousPage: t('labels.previous_page'),
    nextPage: t('labels.next_page'),
    loadMore: t('labels.load_more'),
    loadingMore: t('labels.loading_more'),
    rowsPerLoad: t('labels.rows_per_load'),
    noMore: t('labels.no_more'),
    emptyText: t('labels.empty_text'),
    clearSearch: t('labels.clear_search'),
    clearFiltersEmpty: t('labels.clear_filters_empty'),
    clearSearchAndFilters: t('labels.clear_search_and_filters'),
    selectAll: t('labels.select_all'),
    clearSelection: t('labels.clear_selection'),
    selectRow: (name) => t('labels.select_row', { name }),
    selected: (count) => t('labels.selected', { count }),
    bulkActions: t('labels.bulk_actions'),
    treeOpen: (name) => t('labels.tree_open', { name }),
    treeClose: (name) => t('labels.tree_close', { name }),
    notMatchFilters: t('labels.not_match_filters'),
    notMatchSearch: t('labels.not_match_search'),
  }
}
