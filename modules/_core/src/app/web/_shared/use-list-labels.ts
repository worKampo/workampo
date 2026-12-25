import type { DataListLabels } from '@workampo/ui/data'
import { useTranslation } from 'react-i18next'

// Every text of the shared list, the same on every page (the package has none of its own).
export function useListLabels(): DataListLabels {
  const { t, i18n } = useTranslation('lists')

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
    views: t('labels.views'),
    viewButton: (name, edited) =>
      edited ? t('labels.view_button_edited', { name }) : t('labels.view_button', { name }),
    viewEdited: (name) => t('labels.view_edited', { name }),
    removeView: t('labels.remove_view'),
    predefinedViews: t('labels.predefined_views'),
    resetView: t('labels.reset_view'),
    viewFilters: (names) => t('labels.view_filters', { names: names.join(', ') }),
    viewFiltersCount: (count) => t('labels.view_filters_count', { count }),
    backToViewFilters: t('labels.back_to_view_filters'),
    backToViewDraft: t('labels.back_to_view_draft'),
    fromView: t('labels.from_view'),
    viewNote: (view, groups) =>
      t('labels.view_note', {
        view,
        groups: new Intl.ListFormat(i18n.language).format(
          groups.map((group) => group.toLocaleLowerCase(i18n.language)),
        ),
      }),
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
    clearSearchBackToView: t('labels.clear_search_back_to_view'),
    seeView: (name) => t('labels.see_view', { name }),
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
