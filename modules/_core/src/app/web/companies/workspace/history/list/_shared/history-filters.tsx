import { Avatar } from '@workampo/ui/content'
import type { ListFilterGroup, ListFilterOption } from '@workampo/ui/data'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { HistoryEntry } from '#app/use-cases/companies/history/_shared/history.types'
import type { HistoryPerson } from '#app/use-cases/companies/history/list-people/list-people.hook'
import { useUnits } from '#app/use-cases/companies/units/list-units/list-units.hook'
import type { UnitRow } from '#app/use-cases/companies/units/units.types'
import { MAX_FILTER_VALUES, SUPPORT } from '#domain/companies/history/_shared/history-list'
import { coreAuditEvents } from '#module'
import {
  actionText,
  areaText,
  personText,
  type T,
  targetText,
} from '../../../_shared/history-names'
import { SupportBadge } from '../../../_shared/support-badge'
import { AreaBadge } from '../../_shared/area-badge'
import { DEFAULT_PERIOD, PERIODS, rangeText } from '../../history.period'

const AREAS = ['core.units', 'core.members', 'core.company', SUPPORT]
const NO_ROWS: UnitRow[] = []

// The six filters. A value that is no option, from an address or of something gone since, keeps a name to be removed by:
// the one an entry on screen gives it, or a general one.
export function useHistoryFilters({
  slug,
  items,
  people,
}: {
  slug: string
  items: HistoryEntry[]
  people: HistoryPerson[] | undefined
}): ListFilterGroup<HistoryEntry>[] {
  const { t, i18n } = useTranslation('history')
  const units = useUnits(slug).data?.items ?? NO_ROWS
  const { language } = i18n

  return useMemo(() => {
    const person = (row: HistoryPerson): ListFilterOption => ({
      value: row.userId,
      label: personText(t, row),
      avatar: <Avatar kind="person" name={row.name ?? undefined} size="sm" />,
    })
    const max = {
      values: MAX_FILTER_VALUES,
      text: t('filters.max', { count: MAX_FILTER_VALUES }),
    }
    const root = units.find((unit) => unit.isRoot)
    const places = placesOf(units)
    const actorNamed = (id: string) => {
      const actor = items.find(
        (entry) => entry.actor.type === 'person' && entry.actor.userId === id,
      )?.actor

      return actor?.type === 'person' ? personText(t, actor) : t('filters.other_person')
    }

    return [
      {
        id: 'period',
        label: t('filters.period'),
        single: { def: DEFAULT_PERIOD },
        keepWhenEmpty: true,
        options: PERIODS.map((value) => ({
          value,
          label: value === '1' ? t('filters.today') : t('filters.days', { days: value }),
        })),
        range: { label: t('filters.custom'), from: t('filters.from'), to: t('filters.to') },
        nameOf: (period) => rangeText(t, { period, language }),
      },
      {
        id: 'area',
        label: t('list.area'),
        all: t('filters.all'),
        options: AREAS.map((area) => ({
          value: area,
          label: areaText(t, area),
          ...(area === SUPPORT && { badge: <AreaBadge area={SUPPORT} /> }),
        })),
        nameOf: (area) => areaText(t, area),
      },
      {
        id: 'action',
        label: t('list.action'),
        all: t('filters.all'),
        search: t('filters.search_action'),
        options: Object.keys(coreAuditEvents).map((action) => ({
          value: action,
          label: actionText(t, action),
        })),
        nameOf: (action) => actionText(t, action),
      },
      {
        id: 'actorId',
        max,
        label: t('filters.actor'),
        all: t('filters.anyone'),
        search: t('filters.search_person'),
        options: withAvatars([
          { value: SUPPORT, label: t('people.support'), badge: <SupportBadge /> },
          ...(people ?? []).filter(({ isActor }) => isActor).map(person),
        ]),
        nameOf: actorNamed,
      },
      {
        id: 'targetId',
        max,
        label: t('list.about'),
        all: t('filters.everything'),
        search: t('filters.search_about'),
        options: withAvatars([
          ...(root
            ? [{ value: root.id, label: t('target.company'), avatar: place(root.name) }]
            : []),
          ...(people ?? []).filter(({ isTarget }) => isTarget).map(person),
          ...places
            .filter(({ unit }) => !unit.isRoot)
            .map(({ unit, under }) => ({
              value: unit.id,
              label: unit.name,
              avatar: place(unit.name),
              ...(under && { under }),
            })),
        ]),
        nameOf: (id) => targetNamed(t, { id, items }),
      },
      {
        id: 'unitId',
        max,
        label: t('list.where'),
        all: t('where.company'),
        search: t('filters.search_unit'),
        options: withAvatars(
          places.map(({ unit, depth, under }) => ({
            value: unit.id,
            label: unit.isRoot ? t('where.company') : unit.name,
            avatar: place(unit.name),
            depth,
            ...(under && { under }),
          })),
        ),
        nameOf: (id) =>
          items.flatMap((entry) => entry.units).find((unit) => unit.id === id)?.name ??
          t('filters.other_unit'),
      },
    ]
  }, [t, language, items, people, units])
}

// docs/design/patterns.md, «Filters»: an avatar only in a group with a search.
const withAvatars = (options: ListFilterOption[]) =>
  options.length > 6 ? options : options.map(({ avatar: _, ...option }) => option)

const place = (name: string) => <Avatar kind="company" name={name} size="sm" />

const targetId = ({ target }: HistoryEntry) =>
  target.type === 'member' ? target.userId : target.id

function targetNamed(t: T, { id, items }: { id: string; items: HistoryEntry[] }): string {
  const target = items.find((entry) => targetId(entry) === id)?.target

  return target ? targetText(t, target) : t('filters.other_target')
}

// The units as in the tree, each with how far in it goes and what is above it, the company left out.
function placesOf(units: UnitRow[]) {
  const seen = new Map<string, { depth: number; path: string }>()

  // The rows come in tree order, so a parent is always seen before its children.
  return units.map((unit) => {
    const above = seen.get(unit.parentId ?? '')
    const depth = above ? above.depth + 1 : 0
    const under = above?.path ?? ''
    const path = unit.isRoot ? '' : [under, unit.name].filter(Boolean).join(' › ')
    seen.set(unit.id, { depth, path })

    return { unit, depth, under }
  })
}
