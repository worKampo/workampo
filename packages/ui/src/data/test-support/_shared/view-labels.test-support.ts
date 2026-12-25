// The Spanish texts of the views (#396), with the ones of `LABELS`: `labels={{ ...LABELS, ...VIEW_LABELS }}`. The keys
// are the contract of `DataListLabels`.
const joined = (words: string[]) => new Intl.ListFormat('es').format(words)

export const VIEW_LABELS = {
  // The views button, its × and its menu.
  views: 'Vistas',
  viewButton: (name: string, edited: boolean) => `Vista: ${name}${edited ? ', editada' : ''}`,
  viewEdited: (name: string) => `${name} · Editada: hay cambios sin guardar`,
  removeView: 'Quitar la vista',
  predefinedViews: 'Predefinidas',
  resetView: 'Restablecer vista',
  // The filters button and its panel on a table with views.
  viewFilters: (names: string[]) => `Filtros de la vista: ${names.join(', ')}`,
  viewFiltersCount: (count: number) => `Filtros de la vista (${count})`,
  backToViewFilters: 'Volver a los filtros de la vista',
  backToViewDraft: 'Volver a los de la vista',
  fromView: 'de la vista',
  // The groups' labels, in their order.
  viewNote: (view: string, groups: string[]) =>
    `La vista «${view}» ya filtra por ${joined(groups.map((group) => group.toLowerCase()))}.`,
  // No results.
  clearSearchBackToView: 'Borrar búsqueda y volver a la vista',
  seeView: (name: string) => `Ver «${name}»`,
  // The saved views (#356): their group and items in the views button's menu, and their dialogs.
  savedViews: {
    group: 'Guardadas',
    save: 'Guardar vista…',
    saveChanges: 'Guardar cambios',
    saveAs: 'Guardar como nueva…',
    rename: 'Renombrar vista…',
    remove: 'Eliminar vista',
    full: 'Has llegado al máximo de vistas guardadas de esta tabla',
    saveTitle: 'Guardar vista',
    renameTitle: 'Renombrar vista',
    name: 'Nombre de la vista',
    nameRequired: 'Escribe un nombre para la vista',
    nameTaken: 'Ya hay una vista con ese nombre',
    removeTitle: (name: string) => `¿Eliminar la vista «${name}»?`,
    removeText: 'Se quita de tus vistas guardadas. Los datos de la tabla no cambian.',
    cancel: 'Cancelar',
    confirmSave: 'Guardar',
    confirmRemove: 'Eliminar',
  },
}
