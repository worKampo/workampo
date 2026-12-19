import type { ComponentType } from 'react'
import type {
  BulkBarProps,
  Change,
  DataListProps,
  DataTableProps,
  FiguresSummaryProps,
  FilterButtonProps,
  FilterPanelProps,
  KeptRows,
  Labels,
  ListBulkAction,
  ListColumn,
  ListConfig,
  ListCounts,
  ListEmptyProps,
  ListFigure,
  ListFiguresProps,
  ListFilterGroup,
  ListFilterOption,
  ListPage,
  ListPagerProps,
  ListSearchProps,
  ListSpec,
  ListState,
  ListToolbarProps,
  ListUrl,
  Member,
  TableMenuProps,
} from './planned-types.test-support'

const load = <T>(path: string): Promise<T> => import(/* @vite-ignore */ path)

export async function loadDataList() {
  return (await load<{ DataList: ComponentType<DataListProps> }>('../../data-list')).DataList
}
export async function loadDataTable() {
  return (await load<{ DataTable: ComponentType<DataTableProps> }>('../../table/data-table'))
    .DataTable
}
export async function loadFilterButton() {
  return (
    await load<{ FilterButton: ComponentType<FilterButtonProps> }>('../../filters/filter-button')
  ).FilterButton
}
export async function loadFilterPanel() {
  return (
    await load<{ FilterPanel: ComponentType<FilterPanelProps> }>('../../filters/filter-panel')
  ).FilterPanel
}
export async function loadListPager() {
  return (await load<{ ListPager: ComponentType<ListPagerProps> }>('../../parts/list-pager'))
    .ListPager
}
export async function loadListFigures() {
  return (await load<{ ListFigures: ComponentType<ListFiguresProps> }>('../../parts/list-figures'))
    .ListFigures
}
export async function loadFiguresSummary() {
  return (
    await load<{ FiguresSummary: ComponentType<FiguresSummaryProps> }>(
      '../../parts/figures-summary',
    )
  ).FiguresSummary
}
export async function loadListEmpty() {
  return (await load<{ ListEmpty: ComponentType<ListEmptyProps> }>('../../parts/list-empty'))
    .ListEmpty
}
export async function loadBulkBar() {
  return (await load<{ BulkBar: ComponentType<BulkBarProps> }>('../../parts/bulk-bar')).BulkBar
}
export async function loadListToolbar() {
  return (
    await load<{ ListToolbar: ComponentType<ListToolbarProps> }>('../../toolbar/list-toolbar')
  ).ListToolbar
}
export async function loadListSearch() {
  return (await load<{ ListSearch: ComponentType<ListSearchProps> }>('../../toolbar/list-search'))
    .ListSearch
}
export async function loadTableMenu() {
  return (await load<{ TableMenu: ComponentType<TableMenuProps> }>('../../toolbar/table-menu'))
    .TableMenu
}

export async function loadListUrl() {
  return load<ListUrl>('../../state/list-url')
}
