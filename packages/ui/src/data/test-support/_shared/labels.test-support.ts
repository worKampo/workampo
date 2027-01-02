import { VIEW_LABELS } from './view-labels.test-support'

// The Spanish texts the app gives the table in `labels` (the package has no Spanish of its own). Ticket #395, the issue's
// rules and the approved prototype. The keys are the contract of `DataListLabels`: a text that takes a number or a name is a
// function; the rest are strings.
export const LABELS = {
  ...VIEW_LABELS,
  // The filters button and its panel.
  filters: 'Filtros',
  filtersActive: (names: string[]) => `Filtros: ${names.join(', ')}`,
  filtersCount: (count: number) => `Filtros (${count})`,
  clearFilters: 'Quitar filtros',
  close: 'Cerrar',
  showResults: (total?: number) => (total === undefined ? 'Mostrar' : `Mostrar ${total}`),
  allOptions: 'Todos',
  andMore: (first: string, more: number) => `${first} y ${more} más`,
  filtersBack: 'Filtros',
  searchOptions: (group: string) => `Buscar ${group.toLowerCase()}`,
  clearSearchInput: 'Vaciar búsqueda',
  // The table menu «…».
  tableOptions: 'Opciones de la tabla',
  visibleColumns: 'Columnas visibles',
  sortBy: 'Ordenar por',
  direction: 'Dirección',
  directionWords: {
    text: ['Ascendente', 'Descendente'],
    state: ['Ascendente', 'Descendente'],
    number: ['Menor a mayor', 'Mayor a menor'],
    date: ['Más antiguos primero', 'Más recientes primero'],
  },
  resetTable: 'Restablecer tabla',
  // The figures and their summary in the page's subtitle.
  figures: 'Cifras',
  showFigures: 'Mostrar cifras',
  hideFigures: 'Ocultar cifras',
  // The pager.
  pagination: 'Paginación',
  rows: (size: number) => `Filas: ${size}`,
  rowsPerPage: 'Filas por página',
  range: ({ from, to, total }: { from: number; to: number; total: number }) =>
    `${from}–${to} de ${total}`,
  pageOf: (page: number, pages: number) => `Página ${page} de ${pages}`,
  page: (page: number) => `Página ${page}`,
  previousPage: 'Página anterior',
  nextPage: 'Página siguiente',
  loadMore: 'Cargar más',
  loadingMore: 'Cargando…',
  rowsPerLoad: 'Filas por carga',
  noMore: 'No hay más',
  // No results.
  emptyText: 'Prueba con otra búsqueda o quita los filtros.',
  clearSearch: 'Borrar búsqueda',
  clearFiltersEmpty: 'Borrar filtros',
  clearSearchAndFilters: 'Borrar búsqueda y filtros',
  // The selection and the bulk bar.
  selectAll: 'Seleccionar todos',
  clearSelection: 'Quitar selección',
  selectRow: (name: string) => `Seleccionar ${name}`,
  selected: (count: number) => (count === 1 ? '1 seleccionado' : `${count} seleccionados`),
  bulkActions: 'Acciones en lote',
  printSelected: 'Imprimir las marcadas',
  printedAt: () => '2 ene 2027, 10:30',
  // Under a short list.
  seeMore: (count: number) => `Ver ${count} más`,
  // A tree row's expand and collapse button.
  treeOpen: (name: string) => `Abrir ${name}`,
  treeClose: (name: string) => `Cerrar ${name}`,
  // A kept row that no longer matches.
  notMatchFilters: 'No coincide con los filtros',
  notMatchSearch: 'No coincide con la búsqueda',
}
