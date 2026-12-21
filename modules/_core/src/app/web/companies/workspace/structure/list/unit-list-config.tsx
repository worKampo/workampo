import { defineList } from '@workampo/protocol/list-query'
import type { ListColumn, ListConfig } from '@workampo/ui/data'
import { type ReactNode, useMemo } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import type { UnitList, UnitRow } from '#app/use-cases/companies/units/units.types'
import { Badge } from '../../../../_shared/layout/badge'
import { UnitCell } from './unit-cell'
import { adminOf, stateTest } from './unit-filters'
import { UnitRowMenu } from './unit-row-menu'
import { unitStatus } from './unit-status'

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

type Handlers = {
  onOpen: (id: string) => void
  onAddInside: (id: string) => void
  onMove: (id: string) => void
  onDeactivate: (id: string) => void
  onReactivate: (id: string) => void
}

// The list's declaration: columns, filters, figures and the tree, from the answer of the API and the person's scope.
// The administrators' names, «De {unit}» when the unit has none of its own, or the «no administrator» badge on an active unit with none; nothing to show for the
// company, for a caller who sees no accesses, nor «no administrator» on a deactivated unit.
type AdminTexts = { none: string; from: (unit: string) => ReactNode }
const adminsCell = (row: UnitRow, { none, from }: AdminTexts) => {
  if (row.isRoot || row.hasAdmin === undefined) return null
  if (row.adminFrom !== undefined) return from(row.adminFrom)
  if (row.hasAdmin) return (row.admins ?? []).map((admin) => admin.name).join(', ')

  return unitStatus(row) === 'noAdmin' ? <Badge tone="warn">{none}</Badge> : '—'
}

export function useUnitListConfig(units: UnitList, handlers: Handlers): ListConfig<UnitRow> {
  const { t } = useTranslation('structure')
  const { onOpen, onAddInside, onMove, onDeactivate, onReactivate } = handlers
  const sees = units.scope.manageAnywhere || units.scope.branch !== null

  return useMemo(() => {
    const byId = new Map(units.items.map((row) => [row.id, row]))
    const inside = new Map<string, number>()
    for (const row of units.items) {
      if (row.parentId) inside.set(row.parentId, (inside.get(row.parentId) ?? 0) + 1)
    }
    const columns: ListColumn<UnitRow>[] = [
      {
        id: 'name',
        label: t('list.col_unit'),
        width: 380,
        locked: true,
        cell: (row, query) => (
          <UnitCell row={row} inside={inside.get(row.id) ?? 0} query={query} onOpen={onOpen} />
        ),
      },
      {
        id: 'kind',
        label: t('list.filter_kind'),
        width: 140,
        cell: (row) => (row.isRoot ? null : <Badge>{row.kind}</Badge>),
      },
      ...(sees
        ? [
            {
              id: 'admins',
              label: t('list.col_admins'),
              width: 240,
              cell: (row: UnitRow) =>
                adminsCell(row, {
                  none: t('list.no_admin'),
                  from: (unit) => (
                    <Trans
                      t={t}
                      i18nKey="list.admin_from"
                      values={{ unit }}
                      components={{ name: <bdi /> }}
                    />
                  ),
                }),
            },
          ]
        : []),
      {
        id: 'actions',
        label: t('list.col_actions'),
        width: 64,
        locked: true,
        cell: (row) => (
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
    ]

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
      columns,
      search: { label: t('list.search'), placeholder: t('list.search'), text: (row) => row.name },
      filters: [
        {
          id: 'kind',
          label: t('list.filter_kind'),
          options: units.kinds.map((kind) => ({ value: kind, label: kind })),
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
      figures: [
        {
          id: 'active',
          label: t('list.figure_active'),
          set: { state: ['active'] },
          value: units.counts.active,
        },
        ...(sees
          ? [
              {
                id: 'no-admin',
                label: t('list.figure_no_admin'),
                set: { state: ['active'], admin: ['without'] },
                value: units.counts.noAdmin,
              },
            ]
          : []),
        {
          id: 'off',
          label: t('list.figure_off'),
          set: { state: ['off'] },
          value: units.counts.off,
        },
        {
          id: 'all',
          label: t('list.figure_all'),
          set: { state: ['all'] },
          value: units.counts.all,
        },
      ],
      tree: { parent: (row) => row.parentId },
      reference: (row) => row.isRoot,
      pager: false,
      emptyText: t('list.empty_text'),
    }

    return config
  }, [units, sees, t, onOpen, onAddInside, onMove, onDeactivate, onReactivate])
}
