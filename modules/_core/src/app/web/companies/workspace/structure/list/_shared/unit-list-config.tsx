import { defineList } from '@workampo/protocol/list-query'
import type { ListConfig } from '@workampo/ui/data'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { UnitList, UnitRow } from '#app/use-cases/companies/units/units.types'
import { useKindName } from '../../../_shared/use-kind-name'
import { adminOf, stateTest } from '../unit-filters/unit-filters'
import { UnitCell } from './unit-cell'
import { UnitRowMenu } from './unit-row-menu'

const UNITS_SPEC = defineList({
  sortable: ['name'],
  defaultSort: 'name',
  search: true,
  filters: {
    kind: {},
    state: { options: ['active', 'off', 'all'], single: { default: 'active' } },
    admin: {},
  },
})

type ViewOf = {
  id: 'active' | 'no-admin' | 'off' | 'all'
  name: string
  set: Record<string, string[]>
}

type Handlers = {
  onOpen: (id: string) => void
  onAddInside: (id: string) => void
  onMove: (id: string) => void
  onDeactivate: (id: string) => void
  onReactivate: (id: string) => void
}

// The list's declaration: how each unit of the tree is drawn, the filters and the views, from the answer of the
// API and the person's scope.
export function useUnitListConfig(units: UnitList, handlers: Handlers): ListConfig<UnitRow> {
  const { t } = useTranslation('structure')
  const nameOf = useKindName()
  const { onOpen, onAddInside, onMove, onDeactivate, onReactivate } = handlers
  const sees = units.scope.manageAnywhere || units.scope.branch !== null

  return useMemo(() => {
    const byId = new Map(units.items.map((row) => [row.id, row]))
    const inside = new Map<string, number>()
    for (const row of units.items) {
      if (row.parentId) inside.set(row.parentId, (inside.get(row.parentId) ?? 0) + 1)
    }
    const values = {
      active: units.counts.active,
      'no-admin': units.counts.noAdmin,
      off: units.counts.off,
      all: units.counts.all,
    }
    const view = ({ id, name, set }: ViewOf) => ({
      id,
      label: name,
      set,
      fig: name,
      value: values[id],
    })
    const config: ListConfig<UnitRow> = {
      spec: UNITS_SPEC,
      noun: {
        one: t('list.noun_singular'),
        many: t('list.noun_plural'),
        none: t('list.noun_none'),
        all: t('list.noun_all'),
      },
      rowId: (row) => row.id,
      rowName: (row) => row.name,
      // A tree list draws no columns.
      columns: [],
      search: { label: t('list.search'), placeholder: t('list.search'), text: (row) => row.name },
      filters: [
        {
          id: 'kind',
          label: t('list.filter_kind'),
          options: units.kinds.map((kind) => ({ value: kind, label: nameOf(kind) })),
          of: (row) => row.kind,
        },
        {
          id: 'state',
          label: t('list.filter_state'),
          single: { def: 'active' },
          options: [
            { value: 'active', label: t('list.state_active') },
            { value: 'off', label: t('list.state_off') },
            { value: 'all', label: t('list.state_all') },
          ],
          test: stateTest,
        },
        ...(sees
          ? [
              {
                id: 'admin',
                label: t('list.filter_admin'),
                options: [
                  { value: 'with', label: t('list.admin_with') },
                  { value: 'without', label: t('list.admin_without') },
                ],
                of: adminOf,
              },
            ]
          : []),
      ],
      // Each one is a figure too, with the number the API counts.
      views: [
        view({ id: 'active', name: t('list.figure_active'), set: { state: ['active'] } }),
        ...(sees
          ? [
              view({
                id: 'no-admin',
                name: t('list.figure_no_admin'),
                set: { state: ['active'], admin: ['without'] },
              }),
            ]
          : []),
        view({ id: 'off', name: t('list.figure_off'), set: { state: ['off'] } }),
        view({ id: 'all', name: t('list.figure_all'), set: { state: ['all'] } }),
      ],
      startView: 'active',
      tree: {
        parent: (row) => row.parentId,
        label: t('list.tree_label', {
          company: units.items.find((row) => row.isRoot)?.name ?? '',
        }),
        row: (row, query) => (
          <UnitCell row={row} inside={inside.get(row.id) ?? 0} query={query} onOpen={onOpen} />
        ),
        actions: (row) => (
          <UnitRowMenu
            row={row}
            parentActive={byId.get(row.parentId ?? '')?.isActive !== false}
            onAddInside={onAddInside}
            onMove={onMove}
            onDeactivate={onDeactivate}
            onReactivate={onReactivate}
          />
        ),
      },
      reference: (row) => row.isRoot,
      pager: false,
      emptyText: t('list.empty_text'),
    }

    return config
  }, [units, sees, t, nameOf, onOpen, onAddInside, onMove, onDeactivate, onReactivate])
}
